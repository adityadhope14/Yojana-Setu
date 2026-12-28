/**
 * Self-hosted, lazy-loaded browser OCR & PDF reading pipeline for voluntary Aadhaar autofill.
 *
 * PRIVACY & SECURITY INVARIANTS:
 * - Zero document bytes, crops, base64, hashes, filenames, QR data, photos, full addresses,
 *   PDF passwords, or raw OCR text leave this browser tab or enter storage/logs/telemetry.
 * - Uses ONLY self-hosted assets under `/ocr/` and `/pdf/` (never default CDN URLs).
 * - Tesseract cacheMethod is set to `'none'` so nothing is persisted in IndexedDB.
 * - Releases canvases, ImageBitmaps, PDF documents, and terminates workers immediately in `finally`.
 * - Never falls back to any hard-coded sample, hash map, filename, or mock lookup.
 */

import { parseAadhaarText, mergeAadhaarPassResults } from './aadhaarParser.js';

export const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB phone photo / PDF limit
const MAX_SOURCE_PIXELS = 48 * 1000 * 1000; // 48 MP safety bound
const MAX_CANVAS_EDGE = 2400; // Preserve sharp characters without exhausting RAM
const MIN_OCR_WIDTH = 1400; // Upscale small screenshots modestly so dates read reliably
const MAX_PDF_PAGES = 2;
const SCAN_TIMEOUT_MS = 45000;

function detectFileSignature(bytes) {
  if (bytes.length < 4) return 'EMPTY';
  // Reject SVG / HTML / XML / script payloads regardless of extension or MIME
  const headText = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 256))).trimStart().toLowerCase();
  if (
    headText.startsWith('<svg') ||
    headText.startsWith('<?xml') ||
    headText.startsWith('<!doctype html') ||
    headText.startsWith('<html') ||
    headText.startsWith('<script')
  ) {
    return 'UNSUPPORTED_MARKUP';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'PNG';
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'JPEG';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'WEBP';
  }
  if (headText.startsWith('%pdf-')) {
    return 'PDF';
  }
  // Detect HEIC / HEIF container boxes (`ftypheic`, `ftypheix`, `ftypmif1`, `ftypmsf1`, `ftyphevc`)
  if (bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = new TextDecoder('latin1').decode(bytes.subarray(8, 12)).toLowerCase();
    if (/^(heic|heix|hevc|hevx|heim|heis|hevm|hevs|mif1|msf1)$/.test(brand)) {
      return 'HEIC';
    }
  }
  return 'UNKNOWN';
}

function zeroCanvas(canvas) {
  if (!canvas) return;
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    // ignore
  }
}

function createPreparedCanvas(source, width, height, { rotateDeg = 0, enhance = 'clean' } = {}) {
  const rad = (rotateDeg * Math.PI) / 180;
  const swap = rotateDeg === 90 || rotateDeg === 270;
  const outW = swap ? height : width;
  const outH = swap ? width : height;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outW, outH);

  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  if (rad) ctx.rotate(rad);
  ctx.drawImage(source, -width / 2, -height / 2, width, height);
  ctx.restore();

  if (enhance === 'grayscale' || enhance === 'high-contrast') {
    const imgData = ctx.getImageData(0, 0, outW, outH);
    const data = imgData.data;
    // Compute mean luminance for adaptive contrast threshold
    let sumLum = 0;
    const stride = 16;
    let count = 0;
    for (let i = 0; i < data.length; i += 4 * stride) {
      sumLum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      count += 1;
    }
    const mean = count > 0 ? sumLum / count : 180;
    const threshold = Math.max(90, Math.min(200, mean * 0.88));

    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      let v;
      if (enhance === 'high-contrast') {
        v = lum < threshold ? Math.max(0, (lum / threshold) * 90) : Math.min(255, 195 + ((lum - threshold) / (255 - threshold)) * 60);
      } else {
        // Gentle linear stretch around midtones for clean OCR without losing thin Devanagari matras
        v = Math.max(0, Math.min(255, (lum - 128) * 1.3 + 140));
      }
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
    }
    ctx.putImageData(imgData, 0, 0);
  }
  return canvas;
}

async function decodeImageToCanvas(blob) {
  let bitmap = null;
  let imgEl = null;
  let objUrl = null;
  try {
    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      const srcW = bitmap.width;
      const srcH = bitmap.height;
      if (!srcW || !srcH || srcW * srcH > MAX_SOURCE_PIXELS) {
        throw new Error('IMAGE_BOUNDS');
      }
      const { w, h } = computeTargetSize(srcW, srcH);
      return {
        canvas: createPreparedCanvas(bitmap, w, h, { enhance: 'clean' }),
        width: w,
        height: h,
      };
    }
  } finally {
    bitmap?.close?.();
  }

  // Fallback for browsers without ImageBitmap orientation option
  objUrl = URL.createObjectURL(blob);
  try {
    imgEl = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('IMAGE_DECODE'));
      el.src = objUrl;
    });
    const srcW = imgEl.naturalWidth;
    const srcH = imgEl.naturalHeight;
    if (!srcW || !srcH || srcW * srcH > MAX_SOURCE_PIXELS) {
      throw new Error('IMAGE_BOUNDS');
    }
    const { w, h } = computeTargetSize(srcW, srcH);
    return {
      canvas: createPreparedCanvas(imgEl, w, h, { enhance: 'clean' }),
      width: w,
      height: h,
    };
  } finally {
    if (objUrl) URL.revokeObjectURL(objUrl);
    imgEl = null;
  }
}

function computeTargetSize(srcW, srcH) {
  const maxDim = Math.max(srcW, srcH);
  let scale = 1;
  if (maxDim > MAX_CANVAS_EDGE) {
    scale = MAX_CANVAS_EDGE / maxDim;
  } else if (srcW < MIN_OCR_WIDTH && maxDim * 2 <= MAX_CANVAS_EDGE) {
    scale = Math.min(2, MIN_OCR_WIDTH / srcW);
  }
  return {
    w: Math.max(1, Math.round(srcW * scale)),
    h: Math.max(1, Math.round(srcH * scale)),
  };
}

async function createLocalTesseractWorker(langs, signal) {
  if (signal?.aborted) throw new Error('CANCELLED');
  const { createWorker, OEM } = await import('tesseract.js');
  const origin = window.location.origin;
  const worker = await createWorker(langs, OEM.LSTM_ONLY, {
    workerPath: `${origin}/ocr/worker.min.js`,
    corePath: `${origin}/ocr/core`,
    langPath: `${origin}/ocr/lang`,
    gzip: true,
    cacheMethod: 'none',
    workerBlobURL: false,
    logger: () => {},
    errorHandler: () => {},
  });
  if (signal?.aborted) {
    await worker.terminate().catch(() => {});
    throw new Error('CANCELLED');
  }
  return worker;
}

function groupPdfTextItemsIntoLines(items = []) {
  // Group PDF text runs sharing nearly the same baseline Y coordinate into reading lines
  const lines = [];
  for (const item of items) {
    if (!item || typeof item.str !== 'string') continue;
    const text = item.str.trim();
    if (!text) continue;
    const y = Math.round((item.transform?.[5] ?? 0) / 4) * 4;
    const x = item.transform?.[4] ?? 0;
    let bucket = lines.find((l) => Math.abs(l.y - y) <= 5);
    if (!bucket) {
      bucket = { y, parts: [] };
      lines.push(bucket);
    }
    bucket.parts.push({ x, text });
  }
  return lines
    .sort((a, b) => b.y - a.y)
    .map((b) =>
      b.parts
        .sort((p1, p2) => p1.x - p2.x)
        .map((p) => p.text)
        .join(' ')
    )
    .join('\n');
}

async function runOcrOnCanvas(baseCanvas, { signal, timeoutDeadline }) {
  const passResults = [];
  let engWorker = null;
  let devWorker = null;
  const tempCanvases = [];

  const checkAbort = () => {
    if (signal?.aborted) throw new Error('CANCELLED');
    if (Date.now() > timeoutDeadline) throw new Error('TIMEOUT');
  };

  try {
    checkAbort();
    engWorker = await createLocalTesseractWorker('eng', signal);
    // Use sparse/auto layout PSM 3 on full cards
    await engWorker.setParameters({ tessedit_pageseg_mode: '3' });

    // Pass 1: clean original (EXIF-normalized, high-res)
    const cleanRes = await engWorker.recognize(baseCanvas);
    checkAbort();
    const p1 = parseAadhaarText(cleanRes?.data?.text || '');
    passResults.push(p1);

    const hasDobOrYear = (r) => Boolean(r.fields.dob || r.yearOnlyDob);
    let merged = mergeAadhaarPassResults(passResults);

    // Pass 2: gentle grayscale / high-contrast if DOB or Gender still missing
    if (!merged.fields.dob || !merged.fields.gender) {
      const grayCanvas = createPreparedCanvas(baseCanvas, baseCanvas.width, baseCanvas.height, { enhance: 'grayscale' });
      tempCanvases.push(grayCanvas);
      const r2 = await engWorker.recognize(grayCanvas);
      checkAbort();
      passResults.push(parseAadhaarText(r2?.data?.text || ''));
      merged = mergeAadhaarPassResults(passResults);
    }

    if (!merged.fields.dob || !merged.fields.gender) {
      const hcCanvas = createPreparedCanvas(baseCanvas, baseCanvas.width, baseCanvas.height, { enhance: 'high-contrast' });
      tempCanvases.push(hcCanvas);
      const r3 = await engWorker.recognize(hcCanvas);
      checkAbort();
      passResults.push(parseAadhaarText(r3?.data?.text || ''));
      merged = mergeAadhaarPassResults(passResults);
    }

    // Pass 3: Rotation recovery ONLY if no Aadhaar cues or no DOB+gender found yet (sideways / upside-down phone photo!)
    let bestRotationDeg = 0;
    if (!merged.cuesFound || (!hasDobOrYear(merged) && !merged.fields.gender)) {
      for (const deg of [90, 270, 180]) {
        checkAbort();
        const rotCanvas = createPreparedCanvas(baseCanvas, baseCanvas.width, baseCanvas.height, {
          rotateDeg: deg,
          enhance: 'clean',
        });
        tempCanvases.push(rotCanvas);
        const rr = await engWorker.recognize(rotCanvas);
        checkAbort();
        const pr = parseAadhaarText(rr?.data?.text || '');
        if (pr.cuesFound || pr.fields.dob || pr.fields.gender || pr.yearOnlyDob) {
          bestRotationDeg = deg;
          passResults.push(pr);
          merged = mergeAadhaarPassResults(passResults);
          if (merged.fields.dob && merged.fields.gender) break;
        }
      }
    }

    await engWorker.terminate().catch(() => {});
    engWorker = null;

    // Pass 4: Devanagari (Hindi + Marathi) model loaded strictly on demand ONLY when DOB or Gender still missing
    if ((!merged.fields.dob && !merged.yearOnlyDob) || !merged.fields.gender || (!merged.fields.state && /address/i.test(cleanRes?.data?.text || ''))) {
      checkAbort();
      const devCanvas = createPreparedCanvas(baseCanvas, baseCanvas.width, baseCanvas.height, {
        rotateDeg: bestRotationDeg,
        enhance: 'grayscale',
      });
      tempCanvases.push(devCanvas);
      devWorker = await createLocalTesseractWorker('hin+mar', signal);
      await devWorker.setParameters({ tessedit_pageseg_mode: '3' });
      const devRes = await devWorker.recognize(devCanvas);
      checkAbort();
      passResults.push(parseAadhaarText(devRes?.data?.text || ''));
      merged = mergeAadhaarPassResults(passResults);
    }

    return merged;
  } finally {
    if (engWorker) await engWorker.terminate().catch(() => {});
    if (devWorker) await devWorker.terminate().catch(() => {});
    for (const c of tempCanvases) zeroCanvas(c);
  }
}

async function processPdf(bytes, { password, signal, timeoutDeadline }) {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = `${window.location.origin}/pdf/pdf.worker.min.mjs`;

  const loadingTask = pdfjs.getDocument({
    data: bytes,
    password: password || undefined,
    isEvalSupported: false,
    disableAutoFetch: true,
    disableStream: true,
    useSystemFonts: false,
  });

  let pdfDoc = null;
  const renderedCanvases = [];
  try {
    pdfDoc = await loadingTask.promise;
    const pageCount = Math.min(pdfDoc.numPages || 0, MAX_PDF_PAGES);
    if (pageCount === 0) {
      return { status: 'no_fields_found', fields: {}, warnings: [] };
    }

    // 1. Try actual PDF text layer first (fast, zero OCR needed for digital e-Aadhaar PDFs)
    const textChunks = [];
    for (let p = 1; p <= pageCount; p += 1) {
      if (signal?.aborted) throw new Error('CANCELLED');
      const page = await pdfDoc.getPage(p);
      const tc = await page.getTextContent();
      textChunks.push(groupPdfTextItemsIntoLines(tc.items));
      page.cleanup();
    }
    const textResult = parseAadhaarText(textChunks.join('\n'));
    if (textResult.cuesFound && textResult.fields.dob && textResult.fields.gender) {
      return { status: 'ok', ...textResult };
    }

    // 2. Fallback to rendering scanned/image-only PDF pages locally and running OCR
    const passResults = textResult.cuesFound ? [textResult] : [];
    for (let p = 1; p <= pageCount; p += 1) {
      if (signal?.aborted) throw new Error('CANCELLED');
      if (Date.now() > timeoutDeadline) throw new Error('TIMEOUT');
      const page = await pdfDoc.getPage(p);
      const unscaled = page.getViewport({ scale: 1 });
      const targetScale = Math.min(2.5, MAX_CANVAS_EDGE / Math.max(unscaled.width, unscaled.height, 1));
      const viewport = page.getViewport({ scale: Math.max(1.2, targetScale) });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      renderedCanvases.push(canvas);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;
      page.cleanup();

      const pageOcr = await runOcrOnCanvas(canvas, { signal, timeoutDeadline });
      passResults.push(pageOcr);
      const soFar = mergeAadhaarPassResults(passResults);
      if (soFar.fields.dob && soFar.fields.gender && soFar.fields.state) break;
    }

    const finalRes = mergeAadhaarPassResults(passResults);
    return {
      status: Object.keys(finalRes.fields).length > 0 || finalRes.yearOnlyDob ? 'ok' : 'no_fields_found',
      ...finalRes,
    };
  } catch (err) {
    if (err?.name === 'PasswordException') {
      return {
        status: 'password_required',
        wrongPassword: err.code === 2,
        fields: {},
        warnings: [],
      };
    }
    throw err;
  } finally {
    for (const c of renderedCanvases) zeroCanvas(c);
    await pdfDoc?.destroy?.().catch(() => {});
  }
}

/**
 * Reads a user-selected image or PDF strictly inside the browser.
 * Never logs, transmits, or persists document data or OCR text.
 *
 * @param {File} file
 * @param {{ password?: string, signal?: AbortSignal }} [options]
 * @returns {Promise<{
 *   status: 'ok' | 'no_fields_found' | 'password_required' | 'unsupported_heic' | 'unsupported_type' | 'empty' | 'too_large' | 'corrupt' | 'timeout' | 'cancelled' | 'engine_error',
 *   fields: { dob?: string, gender?: string, state?: string, district?: string },
 *   yearOnlyDob?: string | null,
 *   warnings?: string[],
 *   conflictingFields?: string[],
 *   wrongPassword?: boolean,
 * }>}
 */
export async function scanAadhaarFile(file, options = {}) {
  const { password, signal } = options;
  if (!file || typeof file.arrayBuffer !== 'function' || !file.size) {
    return { status: 'empty', fields: {} };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { status: 'too_large', fields: {} };
  }

  const timeoutDeadline = Date.now() + SCAN_TIMEOUT_MS;
  let bytes = null;
  let baseCanvas = null;

  try {
    const buffer = await file.arrayBuffer();
    if (signal?.aborted) return { status: 'cancelled', fields: {} };
    bytes = new Uint8Array(buffer);

    const sig = detectFileSignature(bytes);
    if (sig === 'EMPTY') return { status: 'empty', fields: {} };
    if (sig === 'HEIC') return { status: 'unsupported_heic', fields: {} };
    if (sig === 'UNSUPPORTED_MARKUP' || sig === 'UNKNOWN') return { status: 'unsupported_type', fields: {} };

    if (sig === 'PDF') {
      const pdfRes = await processPdf(bytes, { password, signal, timeoutDeadline });
      return pdfRes;
    }

    // Raster image (PNG, JPEG, WebP) — respect EXIF orientation once via createImageBitmap
    const mimeMap = { PNG: 'image/png', JPEG: 'image/jpeg', WEBP: 'image/webp' };
    const blob = new Blob([bytes], { type: mimeMap[sig] });
    const decoded = await decodeImageToCanvas(blob);
    baseCanvas = decoded.canvas;

    const merged = await runOcrOnCanvas(baseCanvas, { signal, timeoutDeadline });
    if (Object.keys(merged.fields).length === 0 && !merged.yearOnlyDob) {
      return { status: 'no_fields_found', fields: {}, warnings: merged.warnings, conflictingFields: merged.conflictingFields };
    }
    return { status: 'ok', ...merged };
  } catch (err) {
    if (err?.message === 'CANCELLED' || signal?.aborted) return { status: 'cancelled', fields: {} };
    if (err?.message === 'TIMEOUT') return { status: 'timeout', fields: {} };
    if (err?.message === 'IMAGE_BOUNDS') return { status: 'too_large', fields: {} };
    if (err?.message === 'IMAGE_DECODE' || err?.name === 'InvalidPDFException') return { status: 'corrupt', fields: {} };
    // Never include raw OCR text or file metadata in error results
    return { status: 'engine_error', fields: {} };
  } finally {
    zeroCanvas(baseCanvas);
    if (bytes) {
      try {
        bytes.fill(0);
      } catch {
        // Detached buffer (transferred to pdf.js worker) — safe to ignore
      }
    }
    bytes = null;
  }
}
