/**
 * Display currencies. Orders are always priced and charged in INR; other
 * currencies are an approximate conversion shown for convenience.
 */
export interface Currency { code: string; region: string; symbol: string }

export const BASE_CURRENCY = 'INR';

export const CURRENCIES: Currency[] = [
  { code: 'INR', region: 'India', symbol: '₹' },
  { code: 'USD', region: 'United States', symbol: '$' },
  { code: 'EUR', region: 'Europe', symbol: '€' },
  { code: 'GBP', region: 'United Kingdom', symbol: '£' },
  { code: 'AED', region: 'United Arab Emirates', symbol: 'د.إ' },
  { code: 'AUD', region: 'Australia', symbol: '$' },
  { code: 'CAD', region: 'Canada', symbol: '$' },
  { code: 'SGD', region: 'Singapore', symbol: '$' },
];

export type Rates = Record<string, number>; // 1 INR = rate units

/** Used only if the live rate feed is unreachable. Rough values; refreshed by getRates(). */
const FALLBACK_RATES: Rates = {
  INR: 1, USD: 0.0118, EUR: 0.0109, GBP: 0.0093, AED: 0.0433, AUD: 0.0181, CAD: 0.0163, SGD: 0.0158,
};

/** Live INR exchange rates, cached for 12 hours. Server-only (uses the Next fetch cache). */
export async function getRates(): Promise<Rates> {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/INR', {
      next: { revalidate: 43200 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    const rates: Rates = { ...FALLBACK_RATES };
    for (const { code } of CURRENCIES) {
      const rate = data?.rates?.[code];
      if (typeof rate === 'number' && rate > 0) rates[code] = rate;
    }
    rates.INR = 1;
    return rates;
  } catch {
    return FALLBACK_RATES;
  }
}

const LOCALES: Record<string, string> = { INR: 'en-IN', GBP: 'en-GB', EUR: 'en-IE', AUD: 'en-AU', CAD: 'en-CA', SGD: 'en-SG', AED: 'en-AE' };

/** Formats an INR amount (paise) in the shopper's display currency. */
export function formatIn(paise: number, code: string, rates: Rates) {
  const rate = rates[code];
  const currency = rate ? code : BASE_CURRENCY;
  const value = (paise / 100) * (rate ?? 1);
  return new Intl.NumberFormat(LOCALES[currency] ?? 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(currency === BASE_CURRENCY ? value : Math.ceil(value));
}
