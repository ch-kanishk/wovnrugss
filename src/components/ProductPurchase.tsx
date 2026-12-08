'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AddToCartButton } from './AddToCartButton';
import { StickyBuyBar } from './StickyBuyBar';
import { Money } from './Money';
import type { CartLine } from '@/lib/cart';
import { variantKey, variantLabel, type Variation } from '@/lib/variations';

interface Props {
  product: {
    id: string; slug: string; name: string; sku: string; sizeLabel: string | null; image: string | null;
    price: number; compareAt: number | null; stock: number;
    pricesVary: boolean; quantitiesVary: boolean; skusVary: boolean;
  };
  variations: Variation[];
  variants: { id: string; options: string[]; price: number | null; stock: number | null; sku: string | null }[];
  /** Rendered between the price and the buy box (the short description). */
  children?: React.ReactNode;
}

/** Price, variation pickers and add-to-cart: everything that depends on the chosen options. */
export function ProductPurchase({ product, variations, variants, children }: Props) {
  const hasVariations = variations.length > 0 && variants.length > 0;
  const [chosen, setChosen] = useState<string[]>(() => variations.map((v) => (v.options.length === 1 ? v.options[0] : '')));
  const [prompt, setPrompt] = useState(false);

  const byKey = useMemo(() => new Map(variants.map((v) => [variantKey(v.options), v])), [variants]);
  const complete = hasVariations && chosen.every(Boolean);
  const variant = complete ? byKey.get(variantKey(chosen)) ?? null : null;

  const price = variant && product.pricesVary && variant.price ? variant.price : product.price;
  const stock = !hasVariations
    ? product.stock
    : !complete
      ? product.stock
      : !variant
        ? 0
        : product.quantitiesVary ? variant.stock ?? 0 : product.stock;
  const showFrom = hasVariations && product.pricesVary && !variant;
  const discount =
    !product.pricesVary && product.compareAt && product.compareAt > price
      ? Math.round(((product.compareAt - price) / product.compareAt) * 100)
      : 0;

  const line: CartLine = {
    productId: product.id,
    variantId: variant?.id ?? null,
    slug: product.slug,
    name: product.name,
    sku: (variant && product.skusVary && variant.sku) || product.sku,
    sizeLabel: variant ? variantLabel(variations, variant.options) : product.sizeLabel,
    image: product.image,
    price,
    quantity: 1,
  };

  /** A choice is unavailable when no in-stock combination contains it alongside the other picks. */
  function soldOut(index: number, option: string) {
    if (!product.quantitiesVary) return false;
    return !variants.some(
      (v) =>
        v.options[index] === option &&
        (v.stock ?? 0) > 0 &&
        chosen.every((c, i) => i === index || !c || v.options[i] === c)
    );
  }

  function askForOptions() {
    setPrompt(true);
    document.getElementById('variation-0')?.focus();
    document.getElementById('buy-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  const needsChoice = hasVariations && !complete;

  return (
    <>
      <div className="mt-5 flex items-baseline gap-3">
        <span className="text-2xl font-medium">
          {showFrom && <span className="mr-1.5 text-base font-normal text-ink/60">From</span>}
          <Money paise={price} />
        </span>
        {discount > 0 && (
          <>
            <span className="text-base text-ink/40 line-through"><Money paise={product.compareAt!} /></span>
            <span className="badge bg-brand-100 text-brand-800">Save {discount}%</span>
          </>
        )}
      </div>
      <p className="mt-1 text-xs text-ink/50">Inclusive of all taxes. Free shipping in India above ₹15,000.</p>

      {children}

      <div id="buy-box" className="mt-8 border-y border-ink/10 py-8">
        {hasVariations && (
          <div className="mb-6 space-y-4">
            {variations.map((v, i) => (
              <div key={v.name}>
                <label htmlFor={`variation-${i}`} className="label">{v.name}</label>
                <select
                  id={`variation-${i}`}
                  value={chosen[i]}
                  onChange={(e) => {
                    setChosen((prev) => prev.map((c, idx) => (idx === i ? e.target.value : c)));
                    setPrompt(false);
                  }}
                  className="input"
                >
                  <option value="">Select an option</option>
                  {v.options.map((o) => {
                    const out = soldOut(i, o);
                    return <option key={o} value={o} disabled={out}>{o}{out ? ' — sold out' : ''}</option>;
                  })}
                </select>
              </div>
            ))}
            {prompt && needsChoice && (
              <p role="alert" className="text-xs text-red-600">Please select {variations.filter((_, i) => !chosen[i]).map((v) => v.name.toLowerCase()).join(' and ')}.</p>
            )}
          </div>
        )}

        <AddToCartButton
          key={line.variantId ?? 'base'}
          stock={stock}
          line={line}
          onBlocked={needsChoice ? askForOptions : undefined}
        />
        <p className="mt-4 text-center text-sm text-ink/60">
          Need another size or colour?{' '}
          <Link href={`/custom-orders?rug=${product.slug}`} className="text-brand-700 underline underline-offset-2">
            Request a custom weave
          </Link>
        </p>
      </div>

      <StickyBuyBar line={line} stock={stock} from={showFrom} onBlocked={needsChoice ? askForOptions : undefined} />
    </>
  );
}
