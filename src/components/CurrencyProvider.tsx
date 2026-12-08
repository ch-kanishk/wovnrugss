'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BASE_CURRENCY, CURRENCIES, formatIn, type Rates } from '@/lib/currency';

const KEY = 'bonanzarugs.currency';

interface CurrencyContextValue {
  currency: string;
  setCurrency: (code: string) => void;
  format: (paise: number) => string;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

const INR_ONLY: CurrencyContextValue = {
  currency: BASE_CURRENCY,
  setCurrency: () => {},
  format: (paise) => formatIn(paise, BASE_CURRENCY, { INR: 1 }),
};

export function CurrencyProvider({ rates, children }: { rates: Rates; children: React.ReactNode }) {
  // Starts as INR so the first client render matches the server HTML.
  const [currency, setCurrencyState] = useState(BASE_CURRENCY);

  useEffect(() => {
    const read = () => {
      const saved = window.localStorage.getItem(KEY);
      setCurrencyState(saved && CURRENCIES.some((c) => c.code === saved) ? saved : BASE_CURRENCY);
    };
    read();
    window.addEventListener('storage', read);
    return () => window.removeEventListener('storage', read);
  }, []);

  const setCurrency = useCallback((code: string) => {
    window.localStorage.setItem(KEY, code);
    setCurrencyState(code);
  }, []);

  const value = useMemo(
    () => ({ currency, setCurrency, format: (paise: number) => formatIn(paise, currency, rates) }),
    [currency, setCurrency, rates]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  // Pages outside the store layout (the 404 page) have no provider: plain INR there.
  return useContext(CurrencyContext) ?? INR_ONLY;
}
