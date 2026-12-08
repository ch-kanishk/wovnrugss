'use client';

import { useEffect, useState } from 'react';
import { useCurrency } from './CurrencyProvider';
import { CURRENCIES } from '@/lib/currency';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
];

declare global {
  interface Window {
    google?: any;
    googleTranslateElementInit?: () => void;
  }
}

function currentLanguage() {
  const match = document.cookie.match(/(?:^|;\s*)googtrans=\/en\/([a-z-]+)/i);
  const code = match?.[1] ?? 'en';
  return LANGUAGES.some((l) => l.code === code) ? code : 'en';
}

/** Google Translate reads this cookie on load; it has to be set on the bare and the dotted domain. */
function setLanguageCookie(code: string) {
  const host = window.location.hostname;
  const domains = ['', `; domain=${host}`, `; domain=.${host.split('.').slice(-2).join('.')}`];
  for (const domain of domains) {
    document.cookie =
      code === 'en'
        ? `googtrans=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT${domain}`
        : `googtrans=/en/${code}; path=/; max-age=31536000${domain}`;
  }
}

/**
 * Language and currency pickers. Languages other than English are machine
 * translated by Google Translate, whose script is loaded only once a shopper
 * picks one.
 */
export function LocaleSwitcher({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const { currency, setCurrency } = useCurrency();
  const [language, setLanguage] = useState('en');

  useEffect(() => {
    const lang = currentLanguage();
    setLanguage(lang);
    if (lang === 'en' || document.getElementById('google-translate-script')) return;

    window.googleTranslateElementInit = () => {
      new window.google.translate.TranslateElement(
        { pageLanguage: 'en', includedLanguages: LANGUAGES.map((l) => l.code).join(','), autoDisplay: false },
        'google_translate_element'
      );
    };
    if (!document.getElementById('google_translate_element')) {
      const holder = document.createElement('div');
      holder.id = 'google_translate_element';
      holder.style.display = 'none';
      document.body.appendChild(holder);
    }
    const script = document.createElement('script');
    script.id = 'google-translate-script';
    script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
    script.async = true;
    document.body.appendChild(script);
  }, []);

  function onLanguage(code: string) {
    setLanguageCookie(code);
    window.location.reload();
  }

  const select =
    tone === 'dark'
      ? 'notranslate cursor-pointer bg-ink py-1 text-[11px] font-medium tracking-wide text-white outline-none'
      : 'notranslate input cursor-pointer';

  return (
    <div className={tone === 'dark' ? 'flex items-center gap-4' : 'grid grid-cols-2 gap-2'}>
      <label className="sr-only" htmlFor={`language-${tone}`}>Language</label>
      <select id={`language-${tone}`} translate="no" value={language} onChange={(e) => onLanguage(e.target.value)} className={select}>
        {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
      </select>
      <label className="sr-only" htmlFor={`currency-${tone}`}>Currency</label>
      <select id={`currency-${tone}`} translate="no" value={currency} onChange={(e) => setCurrency(e.target.value)} className={select}>
        {CURRENCIES.map((c) => (
          <option key={c.code} value={c.code}>{c.region} ({c.code} {c.symbol})</option>
        ))}
      </select>
    </div>
  );
}
