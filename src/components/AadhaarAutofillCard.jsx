import React, { useRef } from 'react';
import { CreditCard, Upload, Loader2, CheckCircle2, AlertCircle, X, Lock, RotateCcw } from 'lucide-react';

/**
 * Single compact, P.A.T.S-inspired Aadhaar autofill card.
 *
 * - One click / keyboard activation opens the OS file picker synchronously inside
 *   the user gesture via an already-mounted native `<input type="file">`.
 * - Zero previews, zero Aadhaar digits, zero filenames, zero QR display, zero CDN links.
 * - OCR/PDF libraries are dynamically imported ONLY after the user selects a file.
 */
export default function AadhaarAutofillCard({
  lang = 'en',
  busy = false,
  status = null, // { tone: 'success'|'info'|'warn'|'error', text: string, canUndo?: boolean }
  passwordPrompt = false,
  wrongPassword = false,
  passwordValue = '',
  onPasswordChange,
  onPasswordSubmit,
  onPasswordCancel,
  onFileSelected,
  onCancel,
  onUndo,
}) {
  const isMr = lang === 'mr';
  const inputRef = useRef(null);

  const heading = isMr ? 'आधार कार्डवरून माहिती भरा' : 'Autofill from Aadhaar Card';
  const purpose = isMr
    ? 'माहिती भरण्यासाठी स्वतःचे आधार कार्ड निवडा. फोटो तुमच्या डिव्हाइसवरच राहतो.'
    : 'Choose your own card to fill in your details. The image stays on this device.';
  const buttonLabel = isMr ? 'आधार कार्डचा फोटो निवडा' : 'Upload Aadhaar Image';
  const readingLabel = isMr ? 'माहिती वाचत आहोत…' : 'Reading your card…';

  const handleTriggerClick = () => {
    if (busy || !inputRef.current) return;
    // Synchronous native picker trigger within the click/keyboard user gesture
    inputRef.current.click();
  };

  const handleInputChange = (e) => {
    const file = e.target.files?.[0] || null;
    // Clear immediately so re-selecting the exact same file always triggers onChange
    e.target.value = '';
    if (file) onFileSelected?.(file);
  };

  return (
    <section
      aria-label={heading}
      className="rounded-lg border border-[#F0DCBA] bg-[#FFF8EB] p-4 shadow-sm transition"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
        <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-saffron text-white shadow-sm"
            aria-hidden="true"
          >
            <CreditCard className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 leading-snug">
              {heading}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 leading-snug">
              {purpose}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          <input
            ref={inputRef}
            id="aadhaar-autofill-file-input"
            type="file"
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp,.pdf,application/pdf"
            className="sr-only"
            tabIndex={-1}
            onChange={handleInputChange}
          />
          {busy ? (
            <button
              key="aadhaar-cancel-btn"
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-navy focus:ring-offset-2"
            >
              <X className="h-4 w-4" />
              {isMr ? 'रद्द करा' : 'Cancel'}
            </button>
          ) : (
            <button
              key="aadhaar-upload-btn"
              type="button"
              onClick={handleTriggerClick}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-md bg-navy px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-navy-light focus:outline-none focus:ring-2 focus:ring-navy focus:ring-offset-2"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span>{buttonLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* Live reading indicator (no fake percentage!) */}
      {busy && (
        <div
          className="mt-3 flex items-center gap-2 border-t border-[#F0DCBA]/70 pt-2.5 text-xs font-medium text-navy"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
          <span>{readingLabel}</span>
        </div>
      )}

      {/* Optional inline password unlock for password-protected PDFs */}
      {!busy && passwordPrompt && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onPasswordSubmit?.();
          }}
          className="mt-3 border-t border-[#F0DCBA]/70 pt-3 flex flex-col sm:flex-row sm:items-center gap-2"
        >
          <div className="flex items-center gap-1.5 text-xs text-slate-700 sm:min-w-0 sm:flex-1">
            <Lock className="h-3.5 w-3.5 text-navy shrink-0" />
            <span>
              {wrongPassword
                ? isMr
                  ? 'चुकीचा पासवर्ड. पुन्हा प्रयत्न करा किंवा फोटो निवडा.'
                  : 'Password did not match. Try again or choose a clear image.'
                : isMr
                ? 'ही PDF पासवर्डने सुरक्षित आहे. स्थानिकरित्या उघडण्यासाठी पासवर्ड द्या किंवा फोटो निवडा.'
                : 'This PDF is password-protected. Enter the password to unlock locally, or choose an image instead.'}
            </span>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <input
              type="password"
              value={passwordValue}
              onChange={(e) => onPasswordChange?.(e.target.value)}
              placeholder={isMr ? 'PDF पासवर्ड' : 'PDF password'}
              autoComplete="off"
              className="flex-1 sm:w-36 min-h-[40px] rounded-md border border-slate-300 bg-white px-2.5 text-xs focus:border-navy focus:outline-none"
            />
            <button
              type="submit"
              disabled={!passwordValue}
              className="min-h-[40px] rounded-md bg-navy px-3 text-xs font-bold text-white hover:bg-navy-light disabled:opacity-50"
            >
              {isMr ? 'उघडा' : 'Unlock'}
            </button>
            <button
              type="button"
              onClick={onPasswordCancel}
              className="min-h-[40px] rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {isMr ? 'बंद करा' : 'Cancel'}
            </button>
          </div>
        </form>
      )}

      {/* Compact single-line result / retry message (no filename, preview, or ID digits) */}
      {!busy && !passwordPrompt && status?.text && (
        <div
          className={`mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0DCBA]/70 pt-2.5 text-xs ${
            status.tone === 'success'
              ? 'text-welfare-green font-semibold'
              : status.tone === 'error' || status.tone === 'warn'
              ? 'text-amber-900 font-medium'
              : 'text-slate-700 font-medium'
          }`}
          role={status.tone === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            {status.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-welfare-green" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
            )}
            <span>{status.text}</span>
          </span>
          {status.canUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-bold text-navy hover:bg-white/80 focus:outline-none focus:ring-2 focus:ring-navy"
            >
              <RotateCcw className="h-3 w-3" />
              {isMr ? 'पूर्ववत करा' : 'Undo'}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
