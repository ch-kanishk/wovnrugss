'use client';

import { useMemo, useState } from 'react';
import {
  MAX_COMBINATIONS, MAX_OPTIONS, MAX_VARIATIONS, SUGGESTED_VARIATIONS,
  combinations, variantKey, type Variation,
} from '@/lib/variations';

export interface VariantInput {
  options: string[];
  price: number | null; // paise
  stock: number | null;
  sku: string | null;
}

interface Props {
  initial?: {
    variations: Variation[];
    pricesVary: boolean;
    quantitiesVary: boolean;
    skusVary: boolean;
    variants: VariantInput[];
  };
  /** Tells the product form which of its own fields the variations take over. */
  onModeChange?: (mode: { pricesVary: boolean; quantitiesVary: boolean }) => void;
}

type Row = { price: string; stock: string; sku: string };
const EMPTY_ROW: Row = { price: '', stock: '', sku: '' };
type Draft = { index: number | null; name: string; custom: boolean; options: string[]; entry: string };

/**
 * Etsy-style variations: up to three (Size, Primary colour…), each with its own
 * options, and switches for whether prices, quantities and SKUs differ per
 * combination. Submitted to the server as one JSON field, `variationsJson`.
 */
export function VariationsEditor({ initial, onModeChange }: Props) {
  const [variations, setVariations] = useState<Variation[]>(initial?.variations ?? []);
  const [pricesVary, setPricesVary] = useState(initial?.pricesVary ?? false);
  const [quantitiesVary, setQuantitiesVary] = useState(initial?.quantitiesVary ?? false);
  const [skusVary, setSkusVary] = useState(initial?.skusVary ?? false);
  const [rows, setRows] = useState<Record<string, Row>>(() =>
    Object.fromEntries(
      (initial?.variants ?? []).map((v) => [
        variantKey(v.options),
        { price: v.price ? String(v.price / 100) : '', stock: v.stock != null ? String(v.stock) : '', sku: v.sku ?? '' },
      ])
    )
  );
  const [draft, setDraft] = useState<Draft | null>(null);
  const [picking, setPicking] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [bulk, setBulk] = useState<Row>({ price: '', stock: '', sku: '' });

  const combos = useMemo(() => combinations(variations), [variations]);
  const tooMany = combos.length > MAX_COMBINATIONS;
  const showTable = variations.length > 0 && (pricesVary || quantitiesVary || skusVary);

  const json = useMemo(
    () =>
      JSON.stringify({
        variations,
        pricesVary,
        quantitiesVary,
        skusVary,
        variants: combos.map((options) => {
          const row = rows[variantKey(options)];
          return {
            options,
            price: row?.price ? Number(row.price) : null,
            stock: row?.stock !== undefined && row.stock !== '' ? Math.max(0, Math.floor(Number(row.stock))) : null,
            sku: row?.sku?.trim() || null,
          };
        }),
      }),
    [variations, pricesVary, quantitiesVary, skusVary, combos, rows]
  );

  function toggle(which: 'prices' | 'quantities', value: boolean) {
    const next = { pricesVary, quantitiesVary, [which === 'prices' ? 'pricesVary' : 'quantitiesVary']: value };
    if (which === 'prices') setPricesVary(value); else setQuantitiesVary(value);
    onModeChange?.(variations.length ? next : { pricesVary: false, quantitiesVary: false });
  }

  function commitVariations(next: Variation[]) {
    setVariations(next);
    onModeChange?.(next.length ? { pricesVary, quantitiesVary } : { pricesVary: false, quantitiesVary: false });
  }

  function setRow(key: string, field: keyof Row, value: string) {
    setRows((prev) => ({ ...prev, [key]: { ...(prev[key] ?? EMPTY_ROW), [field]: value } }));
  }

  function applyBulk(field: keyof Row) {
    if (bulk[field] === '') return;
    setRows((prev) => {
      const next = { ...prev };
      for (const options of combos) {
        const key = variantKey(options);
        next[key] = { ...(next[key] ?? EMPTY_ROW), [field]: bulk[field] };
      }
      return next;
    });
  }

  /** Adds typed options; commas and new lines split, so a whole size chart can be pasted at once. */
  function addOptions(text: string, current: Draft): Draft {
    const seen = new Set(current.options.map((o) => o.toLowerCase()));
    const options = [...current.options];
    for (const part of text.split(/[\n,]+/)) {
      const option = part.trim().slice(0, 60);
      if (!option || seen.has(option.toLowerCase()) || options.length >= MAX_OPTIONS) continue;
      seen.add(option.toLowerCase());
      options.push(option);
    }
    return { ...current, options, entry: '' };
  }

  function saveDraft() {
    if (!draft) return;
    const done = draft.entry.trim() ? addOptions(draft.entry, draft) : draft;
    const name = done.name.trim();
    if (!name) return setDraftError('Give the variation a name.');
    if (!done.options.length) return setDraftError('Add at least one option.');
    if (variations.some((v, i) => i !== done.index && v.name.toLowerCase() === name.toLowerCase())) {
      return setDraftError(`You already have a “${name}” variation.`);
    }
    const entry = { name, options: done.options };
    commitVariations(done.index === null ? [...variations, entry] : variations.map((v, i) => (i === done.index ? entry : v)));
    setDraft(null);
    setDraftError('');
  }

  const used = new Set(variations.map((v) => v.name.toLowerCase()));

  return (
    <section className="card p-6">
      <input type="hidden" name="variationsJson" value={json} />
      <h2 className="mb-1 font-display text-xl">Variations</h2>
      <p className="mb-5 text-xs text-ink/50">
        Let buyers choose a size, colour or finish on one listing. Add up to {MAX_VARIATIONS} variations.
      </p>

      {variations.length > 0 && (
        <ul className="mb-4 space-y-3">
          {variations.map((v, i) => (
            <li key={v.name} className="flex items-start justify-between gap-4 border border-ink/10 p-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{v.name}</p>
                <p className="mt-0.5 text-xs text-ink/50">{v.options.length} {v.options.length === 1 ? 'option' : 'options'}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {v.options.slice(0, 8).map((o) => (
                    <span key={o} className="border border-ink/15 bg-sand/60 px-2 py-0.5 text-xs">{o}</span>
                  ))}
                  {v.options.length > 8 && <span className="px-1 py-0.5 text-xs text-ink/50">+{v.options.length - 8} more</span>}
                </div>
              </div>
              <div className="flex shrink-0 gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => { setDraft({ index: i, name: v.name, custom: true, options: v.options, entry: '' }); setPicking(false); setDraftError(''); }}
                  className="text-brand-700 hover:underline"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => { commitVariations(variations.filter((_, idx) => idx !== i)); setDraft(null); }}
                  className="text-red-600 hover:underline"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!draft && !picking && variations.length < MAX_VARIATIONS && (
        <button type="button" onClick={() => setPicking(true)} className="btn-outline px-4 py-2 text-xs">
          + Add a variation
        </button>
      )}

      {picking && (
        <div className="border border-ink/10 p-4">
          <p className="mb-3 text-sm font-semibold">Choose a variation</p>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_VARIATIONS.filter((s) => !used.has(s.toLowerCase())).map((s) => (
              <button
                key={s} type="button"
                onClick={() => { setDraft({ index: null, name: s, custom: false, options: [], entry: '' }); setPicking(false); }}
                className="rounded-full bg-sand px-4 py-2 text-xs font-medium hover:bg-ink hover:text-white"
              >
                {s}
              </button>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-4 text-xs">
            <button
              type="button"
              onClick={() => { setDraft({ index: null, name: '', custom: true, options: [], entry: '' }); setPicking(false); }}
              className="font-semibold text-brand-700 hover:underline"
            >
              + Create your own
            </button>
            <button type="button" onClick={() => setPicking(false)} className="text-ink/50 hover:text-ink">Cancel</button>
          </div>
        </div>
      )}

      {draft && (
        <div className="border border-ink/10 p-4">
          {draft.custom ? (
            <div>
              <label htmlFor="variation-name" className="label">Variation name</label>
              <input
                id="variation-name" value={draft.name} maxLength={40} placeholder="e.g. Size"
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
                className="input"
              />
            </div>
          ) : (
            <p className="text-sm font-semibold">{draft.name}</p>
          )}

          <label htmlFor="variation-option" className="label mt-4">Options ({draft.options.length})</label>
          <div className="flex gap-2">
            <input
              id="variation-option" value={draft.entry} placeholder="3x5 Feet/91x152 cm"
              onChange={(e) => setDraft({ ...draft, entry: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); setDraft(addOptions(draft.entry, draft)); }
              }}
              onPaste={(e) => {
                const text = e.clipboardData.getData('text');
                if (/[\n,]/.test(text)) { e.preventDefault(); setDraft(addOptions(text, draft)); }
              }}
              className="input"
            />
            <button type="button" onClick={() => setDraft(addOptions(draft.entry, draft))} className="btn-outline whitespace-nowrap px-4 py-2 text-xs">
              Add
            </button>
          </div>
          <p className="mt-1 text-[11px] text-ink/45">Press Enter after each option, or paste a list separated by commas or new lines.</p>

          {draft.options.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {draft.options.map((o, i) => (
                <li key={o} className="flex items-center gap-1 border border-ink/15 bg-sand/60 py-0.5 pl-2 pr-1 text-xs">
                  {o}
                  <button
                    type="button" aria-label={`Remove ${o}`}
                    onClick={() => setDraft({ ...draft, options: draft.options.filter((_, idx) => idx !== i) })}
                    className="px-1 text-ink/45 hover:text-red-600"
                  >×</button>
                </li>
              ))}
            </ul>
          )}

          {draftError && <p role="alert" className="mt-3 text-xs text-red-600">{draftError}</p>}
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={saveDraft} className="btn-primary px-4 py-2 text-xs">Done</button>
            <button type="button" onClick={() => { setDraft(null); setDraftError(''); }} className="btn-outline px-4 py-2 text-xs">Cancel</button>
          </div>
        </div>
      )}

      {variations.length > 0 && (
        <div className="mt-6 space-y-3 border-t border-ink/10 pt-5">
          <Switch label="Prices" checked={pricesVary} onChange={(v) => toggle('prices', v)} />
          <Switch label="Quantities" checked={quantitiesVary} onChange={(v) => toggle('quantities', v)} />
          <Switch label="SKUs" checked={skusVary} onChange={setSkusVary} />
        </div>
      )}

      {tooMany && (
        <p role="alert" className="mt-4 border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          These variations make {combos.length} combinations — the limit is {MAX_COMBINATIONS}. Remove some options.
        </p>
      )}

      {showTable && !tooMany && (
        <div className="mt-5 max-h-[520px] overflow-auto border border-ink/10">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-10 bg-sand text-[11px] uppercase tracking-wider text-ink/60">
              <tr>
                <th className="px-3 py-2 font-medium">{variations.map((v) => v.name).join(' / ')}</th>
                {pricesVary && <th className="w-32 px-3 py-2 font-medium">Price (₹) *</th>}
                {quantitiesVary && <th className="w-24 px-3 py-2 font-medium">Quantity</th>}
                {skusVary && <th className="w-40 px-3 py-2 font-medium">SKU</th>}
              </tr>
              {combos.length > 1 && (
                <tr className="border-t border-ink/10 bg-white normal-case tracking-normal">
                  <td className="px-3 py-2 text-xs text-ink/50">Fill every row</td>
                  {(['price', 'stock', 'sku'] as const).map((field) => {
                    const on = field === 'price' ? pricesVary : field === 'stock' ? quantitiesVary : skusVary;
                    if (!on) return null;
                    return (
                      <td key={field} className="px-3 py-2">
                        <div className="flex gap-1">
                          <input
                            aria-label={`Value for every ${field}`}
                            type={field === 'sku' ? 'text' : 'number'} min={0} step={field === 'price' ? '0.01' : 1}
                            value={bulk[field]} onChange={(e) => setBulk({ ...bulk, [field]: e.target.value })}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyBulk(field); } }}
                            className="input min-w-0 px-2 py-1 text-xs"
                          />
                          <button type="button" onClick={() => applyBulk(field)} className="text-xs text-brand-700 hover:underline">Apply</button>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-ink/10">
              {combos.map((options) => {
                const key = variantKey(options);
                const row = rows[key];
                const label = options.join(' / ');
                return (
                  <tr key={key}>
                    <td className="px-3 py-2 text-xs">{label}</td>
                    {pricesVary && (
                      <td className="px-3 py-1.5">
                        <input
                          aria-label={`Price for ${label}`} type="number" min={1} step="0.01" required
                          value={row?.price ?? ''} onChange={(e) => setRow(key, 'price', e.target.value)}
                          className="input px-2 py-1 text-xs"
                        />
                      </td>
                    )}
                    {quantitiesVary && (
                      <td className="px-3 py-1.5">
                        <input
                          aria-label={`Quantity for ${label}`} type="number" min={0} step={1}
                          value={row?.stock ?? ''} placeholder="0" onChange={(e) => setRow(key, 'stock', e.target.value)}
                          className="input px-2 py-1 text-xs"
                        />
                      </td>
                    )}
                    {skusVary && (
                      <td className="px-3 py-1.5">
                        <input
                          aria-label={`SKU for ${label}`} maxLength={80}
                          value={row?.sku ?? ''} onChange={(e) => setRow(key, 'sku', e.target.value)}
                          className="input px-2 py-1 font-mono text-xs"
                        />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm">
      <button
        type="button" role="switch" aria-checked={checked} aria-label={`${label} vary`}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-ink' : 'bg-ink/20'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
      <span><strong>{label}</strong> vary</span>
    </label>
  );
}
