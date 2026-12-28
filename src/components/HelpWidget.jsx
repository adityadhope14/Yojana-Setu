import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, X, Send, Sparkles, ExternalLink, Loader2, ArrowRight, RotateCcw } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';

export function openSetuAssistant() {
  window.dispatchEvent(new CustomEvent('open-setu-assistant'));
}

export default function HelpWidget() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [showTip, setShowTip] = useState(true);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [activeTopic, setActiveTopic] = useState(null);
  const [activeSchemeSlug, setActiveSchemeSlug] = useState(null);
  const [messages, setMessages] = useState([]);
  const endRef = useRef(null);

  // Clear conversation memory whenever user logs in/out (no cross-user memory!)
  useEffect(() => {
    setActiveTopic(null);
    setActiveSchemeSlug(null);
    setMessages([]);
  }, [user?.id]);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  useEffect(() => {
    const handleOpen = () => {
      setOpen(true);
      setShowTip(false);
    };
    window.addEventListener('open-setu-assistant', handleOpen);
    return () => window.removeEventListener('open-setu-assistant', handleOpen);
  }, []);

  const welcomeMessage = {
    role: 'assistant',
    text:
      lang === 'mr'
        ? 'नमस्कार! सेतू सहाय्यकाला शिष्यवृत्ती, शैक्षणिक कर्ज, शेतकरी मदत, पेन्शन, कागदपत्रे किंवा अर्जाच्या स्थितीबाबत मराठीत किंवा इंग्रजीत विचारा.'
        : 'Hi! Ask Setu Assistant about student scholarships, education loans, farmer support, pensions, healthcare, documents, or application tracking.',
    mode: lang === 'mr' ? 'सेतू सहाय्यक · स्थानिक मार्गदर्शन' : 'Setu Assistant · Rule-based FAQ',
    citations: [],
    suggestedRoute: null,
  };

  const renderedMessages = messages.length > 0 ? messages : [welcomeMessage];

  const sendMessage = async (e) => {
    e?.preventDefault();
    const q = input.trim();
    if (!q || busy) return;
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setInput('');
    setBusy(true);
    try {
      const res = await api.chat(q, {
        lang,
        previousTopic: activeTopic,
        previousSchemeSlug: activeSchemeSlug,
      });
      if (res.activeTopic !== undefined) setActiveTopic(res.activeTopic);
      if (res.activeSchemeSlug !== undefined) setActiveSchemeSlug(res.activeSchemeSlug);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          mode: res.modelLabel || t('assistantName'),
          citations: res.citations || [],
          suggestedRoute: res.suggestedRoute || null,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err.message || (lang === 'mr' ? 'सध्या मदत उपलब्ध नाही. पुन्हा प्रयत्न करा.' : 'Setu Assistant is temporarily unavailable. Please try again.'),
          mode: 'Fallback',
          citations: [],
          suggestedRoute: null,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2">
      {open && (
        <div
          className="w-[350px] max-w-[calc(100vw-2.5rem)] rounded-md border border-welfare-line bg-white shadow-elevated overflow-hidden flex flex-col"
          role="dialog"
          aria-label={t('assistantName')}
        >
          <div className="flex items-center justify-between bg-navy px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-orange-300" />
              <div>
                <div className="text-sm font-bold leading-tight">{t('assistantName')}</div>
                <div className="text-[11px] text-blue-200">{t('assistantSub')}</div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTopic(null);
                    setActiveSchemeSlug(null);
                    setMessages([]);
                    setInput('');
                  }}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold text-blue-100 hover:bg-white/10 hover:text-white"
                  title={lang === 'mr' ? 'नवीन विषय सुरू करा' : 'Start a new topic'}
                >
                  <RotateCcw className="h-3 w-3" />
                  {lang === 'mr' ? 'नवीन विषय' : 'New topic'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded p-1 text-blue-100 hover:bg-white/10 hover:text-white"
                aria-label={t('close')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="h-80 overflow-y-auto p-3 space-y-3 bg-slate-50">
            {renderedMessages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-md px-3 py-2 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-navy text-white'
                      : 'bg-white border border-welfare-line text-slate-800 shadow-sm'
                  }`}
                >
                  <p className="whitespace-pre-line">{m.text}</p>
                  {m.citations?.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-slate-100 space-y-1">
                      {m.citations.map((c, i) => (
                        <a
                          key={i}
                          href={c.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-[11px] font-medium text-navy hover:underline"
                        >
                          <ExternalLink className="h-3 w-3 shrink-0" />
                          <span className="truncate">{c.title}</span>
                        </a>
                      ))}
                    </div>
                  )}
                  {m.suggestedRoute && (
                    <Link
                      to={m.suggestedRoute.to}
                      onClick={() => setOpen(false)}
                      className="mt-2 inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-1 text-[11px] font-bold text-navy hover:bg-blue-100"
                    >
                      {m.suggestedRoute.label} <ArrowRight className="h-3 w-3" />
                    </Link>
                  )}
                </div>
                {m.role === 'assistant' && m.mode && (
                  <span className="mt-0.5 text-[10px] text-slate-400">{m.mode}</span>
                )}
              </div>
            ))}
            {busy && (
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t('loading')}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={sendMessage} className="flex items-center gap-2 border-t border-welfare-line bg-white p-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('assistantPlaceholder')}
              className="flex-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs focus:border-navy focus:outline-none"
              maxLength={400}
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="inline-flex h-8 w-8 items-center justify-center rounded bg-saffron text-white hover:bg-saffron-hover disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {!open && showTip && (
        <div className="hidden sm:block relative rounded-md border border-welfare-line bg-white px-3.5 py-2 pr-7 shadow-card text-xs">
          <button
            type="button"
            onClick={() => setShowTip(false)}
            className="absolute right-1.5 top-1.5 text-slate-400 hover:text-slate-700"
            aria-label="Dismiss help tip"
          >
            <X className="h-3 w-3" />
          </button>
          <div className="font-bold text-slate-800">{t('assistantTipTitle')}</div>
          <div className="text-slate-500">{t('assistantTipSub')}</div>
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setShowTip(false);
        }}
        className="flex h-12 w-12 items-center justify-center rounded-full bg-saffron text-white shadow-elevated transition hover:bg-saffron-hover focus:outline-none focus:ring-2 focus:ring-navy focus:ring-offset-2"
        aria-label={open ? t('close') : t('assistantName')}
      >
        {open ? <X className="h-5 w-5" /> : <MessageSquare className="h-5 w-5" />}
      </button>
    </div>
  );
}
