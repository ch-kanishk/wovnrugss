/** Shared (client + server) helpers for Etsy-style product variations. */

export interface Variation { name: string; options: string[] }

export const MAX_VARIATIONS = 3;
export const MAX_OPTIONS = 70;
export const MAX_COMBINATIONS = 400;

/** Suggested variation names offered in the admin picker. */
export const SUGGESTED_VARIATIONS = [
  'Size', 'Primary colour', 'Secondary colour', 'Width', 'Length', 'Diameter',
  'Non-slip backing', 'Pattern', 'Type', 'Pile height',
];

const SEP = '\u001f';

/** Stable identity of one combination of options. */
export function variantKey(options: string[]) {
  return options.join(SEP);
}

/** Reads the Product.variations JSON column defensively. */
export function parseVariations(value: unknown): Variation[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v) => v && typeof v.name === 'string' && Array.isArray(v.options))
    .map((v) => ({ name: v.name as string, options: (v.options as unknown[]).map(String) }))
    .filter((v) => v.options.length > 0);
}

/** Every combination of options, in listing order. */
export function combinations(variations: Variation[]): string[][] {
  if (!variations.length) return [];
  return variations.reduce<string[][]>(
    (acc, v) => acc.flatMap((prefix) => v.options.map((o) => [...prefix, o])),
    [[]]
  );
}

/** "Size: 3x5 Feet · Colour: Ivory" */
export function variantLabel(variations: Variation[], options: string[]) {
  return variations.map((v, i) => `${v.name}: ${options[i] ?? ''}`).join(' · ');
}
