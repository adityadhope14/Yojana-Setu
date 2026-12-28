/**
 * Copies pinned self-hosted Tesseract.js worker, WASM cores, language models
 * (eng, hin, mar), and pdf.js worker from node_modules into public/ocr and public/pdf.
 *
 * Zero CDN URLs, zero developer machine paths — runs identically on local dev and
 * clean Vercel builds inside `npm run build` / `predev`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

export const OCR_ASSET_MAP = [
  {
    src: 'node_modules/tesseract.js/dist/worker.min.js',
    dest: 'public/ocr/worker.min.js',
  },
  {
    src: 'node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js',
    dest: 'public/ocr/core/tesseract-core-lstm.wasm.js',
  },
  {
    src: 'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
    dest: 'public/ocr/core/tesseract-core-simd-lstm.wasm.js',
  },
  {
    src: 'node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js',
    dest: 'public/ocr/core/tesseract-core-relaxedsimd-lstm.wasm.js',
  },
  {
    src: 'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
    dest: 'public/ocr/lang/eng.traineddata.gz',
  },
  {
    src: 'node_modules/@tesseract.js-data/hin/4.0.0_best_int/hin.traineddata.gz',
    dest: 'public/ocr/lang/hin.traineddata.gz',
  },
  {
    src: 'node_modules/@tesseract.js-data/mar/4.0.0_best_int/mar.traineddata.gz',
    dest: 'public/ocr/lang/mar.traineddata.gz',
  },
  {
    src: 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs',
    dest: 'public/pdf/pdf.worker.min.mjs',
  },
];

export const BUILT_OCR_ASSETS = OCR_ASSET_MAP.map((a) => a.dest.replace(/^public\//, 'dist/'));

export function syncOcrAssets(rootDir = ROOT) {
  let copied = 0;
  let totalBytes = 0;

  for (const item of OCR_ASSET_MAP) {
    const srcPath = path.join(rootDir, item.src);
    const destPath = path.join(rootDir, item.dest);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Missing OCR/PDF runtime dependency: ${item.src}. Run npm install first.`);
    }
    const srcStat = fs.statSync(srcPath);
    if (srcStat.size === 0) {
      throw new Error(`Empty OCR/PDF runtime dependency: ${item.src}`);
    }
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    // Avoid redundant copies when size already matches
    if (!fs.existsSync(destPath) || fs.statSync(destPath).size !== srcStat.size) {
      fs.copyFileSync(srcPath, destPath);
      copied += 1;
    }
    totalBytes += srcStat.size;
  }

  return { fileCount: OCR_ASSET_MAP.length, copied, totalBytes };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const res = syncOcrAssets();
  console.log(
    `OCR/PDF assets synced: ${res.fileCount} files (${res.copied} updated, ${(res.totalBytes / (1024 * 1024)).toFixed(2)} MB total).`
  );
}
