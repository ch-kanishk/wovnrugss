'use client';

import { useCurrency } from './CurrencyProvider';

/** An INR amount (paise) shown in the shopper's chosen currency. */
export function Money({ paise }: { paise: number }) {
  const { format } = useCurrency();
  // notranslate: page translation must not rewrite (or detach) price text.
  return <span className="notranslate" translate="no">{format(paise)}</span>;
}

/** Shown wherever a total appears while browsing in a currency other than INR. */
export function ChargedInInrNote({ paise, className }: { paise: number; className?: string }) {
  const { currency } = useCurrency();
  if (currency === 'INR') return null;
  const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(paise / 100);
  return (
    <p className={className}>
      {currency} prices are approximate. Your order is charged in Indian rupees:{' '}
      <span className="notranslate" translate="no">{inr}</span>.
    </p>
  );
}
