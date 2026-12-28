/**
 * Optional Sarvam AI integration (https://docs.sarvam.ai/).
 * Strictly server-only, disabled by default (requires SARVAM_ENABLED=true AND SARVAM_API_KEY).
 * Sends PUBLIC scheme text only — never profiles, documents, references, or admin remarks.
 */

const SARVAM_TRANSLATE_URL = 'https://api.sarvam.ai/translate';
const DEFAULT_MODEL = 'sarvam-translate:v1';

const LANG_MAP = {
  en: 'en-IN',
  mr: 'mr-IN',
  hi: 'hi-IN',
};

export function getSarvamStatus() {
  const keyPresent = Boolean(process.env.SARVAM_API_KEY?.trim());
  const enabledFlag = process.env.SARVAM_ENABLED === 'true';
  return {
    configured: keyPresent,
    enabled: keyPresent && enabledFlag,
    model: process.env.SARVAM_MODEL?.trim() || DEFAULT_MODEL,
    supportedLanguages: ['en-IN', 'mr-IN', 'hi-IN'],
    note:
      keyPresent && enabledFlag
        ? 'Sarvam AI translation enabled for public scheme text only.'
        : keyPresent
        ? 'SARVAM_API_KEY present but SARVAM_ENABLED is not true — running in zero-cost local mode.'
        : 'Optional SARVAM_API_KEY not configured — using reviewed local Marathi & English translations.',
  };
}

function extractNumericTokens(text) {
  return String(text || '').match(/\d[\d,.]*/g) || [];
}

/**
 * Translates public scheme text via Sarvam AI when explicitly enabled.
 * Always falls back cleanly without mutating numbers or URLs.
 */
export async function translatePublicText(
  text,
  { sourceLang = 'en', targetLang = 'mr', fetchImpl = fetch, timeoutMs = 6000 } = {}
) {
  const cleanText = String(text || '').trim();
  if (!cleanText || sourceLang === targetLang) {
    return {
      ok: true,
      mode: 'LOCAL_PASSTHROUGH',
      translatedText: cleanText,
      provider: 'local',
    };
  }

  const apiKey = process.env.SARVAM_API_KEY?.trim();
  const enabled = process.env.SARVAM_ENABLED === 'true';

  if (!apiKey || !enabled) {
    return {
      ok: false,
      mode: 'FALLBACK_LOCAL',
      reason: !apiKey ? 'missing_key' : 'disabled_by_default',
      translatedText: null,
      provider: 'local',
    };
  }

  const sourceCode = LANG_MAP[sourceLang] || 'en-IN';
  const targetCode = LANG_MAP[targetLang] || 'mr-IN';
  const model = process.env.SARVAM_MODEL?.trim() || DEFAULT_MODEL;
  const maxChars = model === 'mayura:v1' ? 1000 : 2000;
  const clipped = cleanText.slice(0, maxChars);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(SARVAM_TRANSLATE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        input: clipped,
        source_language_code: sourceCode,
        target_language_code: targetCode,
        model,
        mode: 'formal',
        numerals_format: 'international',
      }),
    });

    if (response.status === 429) {
      return { ok: false, mode: 'FALLBACK_LOCAL', reason: 'quota_exceeded', translatedText: null, provider: 'local' };
    }
    if (!response.ok) {
      return { ok: false, mode: 'FALLBACK_LOCAL', reason: `http_${response.status}`, translatedText: null, provider: 'local' };
    }

    const payload = await response.json();
    const output = payload?.translated_text;
    if (typeof output !== 'string' || !output.trim()) {
      return { ok: false, mode: 'FALLBACK_LOCAL', reason: 'invalid_output', translatedText: null, provider: 'local' };
    }

    // Safety check: confirm numeric tokens weren't silently corrupted or dropped
    const srcNums = extractNumericTokens(clipped);
    const outNums = extractNumericTokens(output);
    const missingNums = srcNums.filter((n) => !outNums.includes(n));
    if (missingNums.length > 0 && outNums.length < srcNums.length) {
      return {
        ok: false,
        mode: 'FALLBACK_LOCAL',
        reason: 'numeric_integrity_warning',
        translatedText: null,
        provider: 'local',
      };
    }

    return {
      ok: true,
      mode: 'SARVAM_AI',
      translatedText: output.trim(),
      model,
      provider: 'sarvam',
    };
  } catch (err) {
    const reason = err?.name === 'AbortError' ? 'timeout' : 'network_error';
    return {
      ok: false,
      mode: 'FALLBACK_LOCAL',
      reason,
      translatedText: null,
      provider: 'local',
    };
  } finally {
    clearTimeout(timer);
  }
}
