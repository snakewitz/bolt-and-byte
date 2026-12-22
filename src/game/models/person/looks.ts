import { Color } from 'three';

/** How a customer looks. Derived only from name and colour, so the same person always looks the same. */
export type HairStyle = 'crop' | 'side' | 'quiff' | 'curly' | 'bob' | 'long' | 'ponytail' | 'bun' | 'balding';
export type Top = 'tee' | 'hoodie' | 'shirt' | 'jacket';

export interface Look {
  fem: boolean;
  /** Body height in meters. */
  height: number;
  /** 0 = slim, 1 = heavy. */
  build: number;
  skin: number;
  hair: number;
  style: HairStyle;
  eyes: number;
  /** 0 = slim jaw, 1 = square jaw. */
  jaw: number;
  /** Nose size factor. */
  nose: number;
  beard: 0 | 1 | 2; // none, stubble, full
  glasses: number | null;
  cap: number | null;
  bag: 'none' | 'backpack' | 'messenger';
  top: Top;
  /** Main garment colour (matches the dot in the dialog). */
  color: number;
  /** Shirt under a jacket / second colour. */
  accent: number;
  print: 0 | 1 | 2 | 3 | null;
  fabric: 'cloth' | 'plaid' | 'stripe';
  legs: number;
  denim: boolean;
  shoes: number;
}

type Fixed = Omit<Look, 'color'>;
const SKIN = [0xe9b48e, 0xdca278, 0xd09a70, 0xb57f55, 0x8a5a3a, 0x6b432b];
const HAIR = [0x2a1c14, 0x4a2f1d, 0x7a4e2b, 0xb98a4e, 0x16130f, 0x8c3f1f, 0x8d8a86];
const JEANS = 0x3b5378;
const DARK = 0x2b2f3a;
const CHINO = 0x8b7657;

const base: Fixed = { fem: false, height: 1.76, build: 0.3, skin: SKIN[1]!, hair: HAIR[1]!, style: 'crop', eyes: 0x5b3a22, jaw: 0.6, nose: 1, beard: 0, glasses: null, cap: null, bag: 'none', top: 'tee', accent: 0xe8e4da, print: null, fabric: 'cloth', legs: JEANS, denim: true, shoes: 0xe9e6de };

/** The regular faces of the neighbourhood. */
const PEOPLE: Record<string, Partial<Fixed>> = {
  Mia: { fem: true, height: 1.66, build: 0.15, skin: SKIN[0]!, hair: HAIR[5]!, style: 'bob', eyes: 0x3f7a52, jaw: 0.1, nose: 0.8, top: 'hoodie', print: 0, legs: DARK },
  Ben: { height: 1.83, build: 0.35, skin: SKIN[0]!, hair: HAIR[3]!, style: 'side', eyes: 0x3d6f9e, jaw: 0.75, beard: 1, top: 'jacket', accent: 0xe8e4da },
  Sofia: { fem: true, height: 1.69, build: 0.25, skin: SKIN[2]!, hair: HAIR[0]!, style: 'long', eyes: 0x4a2c18, jaw: 0.15, nose: 0.9, top: 'shirt', legs: 0x2f3b57, shoes: 0x7a4a32 },
  Luca: { height: 1.74, build: 0.15, skin: SKIN[2]!, hair: HAIR[0]!, style: 'quiff', jaw: 0.5, beard: 1, top: 'tee', print: 1, shoes: 0xc94f3d },
  Hannah: { fem: true, height: 1.72, build: 0.35, skin: SKIN[0]!, hair: HAIR[3]!, style: 'ponytail', eyes: 0x4b7fa8, jaw: 0.2, nose: 0.85, top: 'jacket', accent: 0xf0e2c8, bag: 'backpack' },
  Omar: { height: 1.8, build: 0.6, skin: SKIN[3]!, hair: HAIR[4]!, style: 'crop', eyes: 0x3a2314, jaw: 0.8, nose: 1.15, beard: 2, top: 'shirt', fabric: 'plaid', legs: DARK, shoes: 0x5a3a28 },
  Elena: { fem: true, height: 1.68, build: 0.4, skin: SKIN[1]!, hair: HAIR[1]!, style: 'bun', eyes: 0x6b4a2a, jaw: 0.25, glasses: 0x2a1a16, top: 'shirt', fabric: 'stripe', legs: 0x3a3f4c, denim: false, shoes: 0x2c2a2a, bag: 'messenger' },
  Noah: { height: 1.78, build: 0.2, skin: SKIN[5]!, hair: HAIR[4]!, style: 'curly', eyes: 0x2e1a10, jaw: 0.55, nose: 1.1, top: 'hoodie', print: 2 },
  Priya: { fem: true, height: 1.64, build: 0.2, skin: SKIN[4]!, hair: HAIR[4]!, style: 'long', eyes: 0x2e1a10, jaw: 0.1, nose: 0.9, glasses: 0xb8863a, top: 'tee', print: 3, legs: DARK },
  Jonas: { height: 1.85, build: 0.5, skin: SKIN[1]!, hair: HAIR[2]!, style: 'crop', eyes: 0x4f7d6a, jaw: 0.7, beard: 2, cap: 0x2b3142, top: 'hoodie', legs: CHINO, denim: false },
  Clara: { fem: true, height: 1.67, build: 0.65, skin: SKIN[0]!, hair: HAIR[6]!, style: 'bob', eyes: 0x4b7fa8, jaw: 0.35, glasses: 0x7a2f3a, top: 'jacket', accent: 0xdfe6ee, legs: CHINO, denim: false, shoes: 0x4a3328 },
  Tom: { height: 1.73, build: 0.95, skin: SKIN[0]!, hair: HAIR[6]!, style: 'balding', eyes: 0x4b6f8f, jaw: 0.6, nose: 1.2, glasses: 0x23262e, top: 'shirt', legs: CHINO, denim: false, shoes: 0x4a3328 },
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Dyed fabric instead of a pure screen colour. */
function fabric(color: number): number {
  const hsl = { h: 0, s: 0, l: 0 };
  const c = new Color(color);
  c.getHSL(hsl);
  return c.setHSL(hsl.h, hsl.s * 0.62, hsl.l * 0.8).getHex();
}

export function lookOf(c: { name: string; color: number }): Look {
  const known = PEOPLE[c.name];
  if (known) return { ...base, ...known, color: fabric(c.color) };
  // Unknown name: mix a new person from the name
  let h = hash(c.name);
  const pick = <T>(a: readonly T[]): T => {
    h = Math.imul(h ^ (h >>> 13), 1540483477) >>> 0;
    return a[h % a.length]!;
  };
  const src = PEOPLE[pick(Object.keys(PEOPLE))]!;
  return { ...base, ...src, skin: pick(SKIN), hair: pick(HAIR), build: pick([0.1, 0.3, 0.5, 0.8]), top: pick(['tee', 'hoodie', 'shirt', 'jacket']), color: fabric(c.color) };
}
