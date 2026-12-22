import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { softBox } from '../geo';

/** Tenkeyless keyboard (ANSI, 87 keys) with a wrist rest. One mesh, one 1024x512 legend texture. Origin = desk level, back edge at -z. */
const U = 0.01905;
const TILE = 64;
const COLS = 16;
const TW = 1024;
const TH = 512;
type Key = { t: string; w: number; x: number; row: number; mod: boolean };

/** Rows as "legend:width"; a bare number is a gap in key units. */
const ROWS: (string | number)[][] = [
  ['Esc', 1, 'F1', 'F2', 'F3', 'F4', 0.5, 'F5', 'F6', 'F7', 'F8', 0.5, 'F9', 'F10', 'F11', 'F12', 0.25, 'Prt', 'Scr', 'Pau'],
  ['~|`', '!|1', '@|2', '#|3', '$|4', '%|5', '^|6', '&|7', '*|8', '(|9', ')|0', '_|-', '+|=', '\u2190 Back:2', 0.25, 'Ins', 'Home', 'PgUp'],
  ['Tab:1.5', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '{|[', '}|]', '||\\:1.5', 0.25, 'Del', 'End', 'PgDn'],
  ['Caps:1.75', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ':|;', '"|\'', '\u21b5 Enter:2.25'],
  ['\u21e7 Shift:2.25', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', '<|,', '>|.', '?|/', '\u21e7 Shift:2.75', 1.25, '\u2191'],
  ['Ctrl:1.25', '\u2756:1.25', 'Alt:1.25', ' :6.25', 'Alt:1.25', 'Fn:1.25', '\u2630:1.25', 'Ctrl:1.25', 0.25, '\u2190', '\u2193', '\u2192'],
];
const FULL = 18.25;

function keys(): Key[] {
  const out: Key[] = [];
  ROWS.forEach((r, row) => {
    let x = 0;
    for (const c of r) {
      if (typeof c === 'number') {
        x += c;
        continue;
      }
      const cut = c.lastIndexOf(':');
      const wide = cut > 0 && !Number.isNaN(Number(c.slice(cut + 1))) && c.length > cut + 1;
      const w = wide ? Number(c.slice(cut + 1)) : 1;
      const t = wide ? c.slice(0, cut) : c;
      out.push({ t, w, x: x + w / 2, row, mod: t.trim().length > 1 && !t.includes('|') || w > 1 });
      x += w;
    }
  });
  return out;
}

/** Keycap: wide skirt, narrower dished top with softened corners. UVs of the top show the legend tile, the sides a plain color. */
function cap(k: Key, i: number): THREE.BufferGeometry {
  const w = k.w * U - 0.0011;
  const d = U - 0.0011;
  const h = 0.0082;
  // rings from the skirt to the top: [inset x, inset z, height, corner]
  const rings = [[0, 0, 0, 0.0012], [0.0019, 0.0012, h * 0.82, 0.0024], [0.0029, 0.0021, h, 0.0028], [0.0055, 0.0045, h - 0.0005, 0.0022]] as const;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const tx = (i % COLS) * TILE;
  const ty = Math.floor(i / COLS) * TILE;
  const side: [number, number] = [(tx + 3) / TW, 1 - (ty + 3) / TH];
  const topW = d - 0.0042; // the legend tile covers a square in the middle of the cap
  const top = (x: number, z: number): [number, number] => {
    const u = Math.max(0.03, Math.min(0.97, x / topW + 0.5));
    const v = Math.max(0.03, Math.min(0.97, z / topW + 0.5));
    return [(tx + u * TILE) / TW, 1 - (ty + v * TILE) / TH];
  };
  const ring = ([ix, iz, y, c]: readonly [number, number, number, number]): [number, number, number][] => {
    const a = w / 2 - ix;
    const b = d / 2 - iz;
    const s = 0.0006 * (y / h); // tops sit slightly toward the back
    return ([[-a + c, b], [a - c, b], [a, b - c], [a, -b + c], [a - c, -b], [-a + c, -b], [-a, -b + c], [-a, b - c]] as const).map(([x, z]) => [x, y, z - s]);
  };
  const strip = (lo: [number, number, number][], hi: [number, number, number][], isTop: boolean): void => {
    const base = pos.length / 3;
    for (const p of [...lo, ...hi]) {
      pos.push(...p);
      uv.push(...(isTop ? top(p[0], p[2]) : side));
    }
    for (let n = 0; n < 8; n++) {
      const m = (n + 1) % 8;
      idx.push(base + n, base + m, base + 8 + m, base + n, base + 8 + m, base + 8 + n);
    }
  };
  const r = rings.map(ring);
  strip(r[0]!, r[1]!, false);
  strip(r[1]!, r[2]!, false);
  strip(r[2]!, r[3]!, true);
  const base = pos.length / 3;
  for (const p of r[3]!) {
    pos.push(...p);
    uv.push(...top(p[0], p[2]));
  }
  for (let n = 1; n < 7; n++) idx.push(base, base + n, base + n + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function legends(list: Key[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = TW;
  c.height = TH;
  const g = c.getContext('2d')!;
  g.fillStyle = '#17191d';
  g.fillRect(0, 0, TW, TH);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  list.forEach((k, i) => {
    const x = (i % COLS) * TILE;
    const y = Math.floor(i / COLS) * TILE;
    const accent = k.t === 'Esc';
    g.fillStyle = accent ? '#d9822b' : k.mod ? '#3a3f49' : '#565c68';
    g.fillRect(x, y, TILE, TILE);
    g.fillStyle = '#f2f4f7';
    const two = k.t.length === 3 && k.t[1] === '|';
    if (two) {
      g.font = 'bold 27px system-ui, sans-serif';
      g.fillText(k.t[0]!, x + TILE / 2, y + 18);
      g.fillText(k.t[2]!, x + TILE / 2, y + 45);
    } else {
      g.font = `bold ${k.t.length === 1 ? 40 : k.t.length < 4 ? 27 : 20}px system-ui, sans-serif`;
      g.fillText(k.t, x + TILE / 2, y + TILE / 2 + 2, TILE - 6);
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function buildKeyboard(): THREE.Mesh {
  const list = keys();
  const tilt = 0.06;
  const geos: THREE.BufferGeometry[] = [];
  const plain = (g: THREE.BufferGeometry, tile = 127): THREE.BufferGeometry => {
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ((tile % COLS) * TILE + TILE / 2) / TW, 1 - (Math.floor(tile / COLS) * TILE + TILE / 2) / TH);
    return g;
  };
  const cy = 0.0095;
  const deck = (g: THREE.BufferGeometry, x: number, y: number, z: number): void => void geos.push(plain(g).translate(x, y, z).rotateX(tilt).translate(0, cy, 0));
  // case: base with raised rim around the keys
  deck(softBox(0.36, 0.011, 0.13, { r: 0.003 }), 0, 0, 0);
  for (const s of [-1, 1]) deck(softBox(0.0052, 0.0085, 0.13, { r: 0.0018 }), s * 0.1774, 0.006, 0);
  deck(softBox(0.36, 0.0085, 0.0045, { r: 0.0018 }), 0, 0.006, -0.0628);
  deck(softBox(0.36, 0.0085, 0.0045, { r: 0.0018 }), 0, 0.006, 0.0628);
  deck(new THREE.CylinderGeometry(0.0032, 0.0042, 0.016, 12).rotateX(-Math.PI / 2), 0, 0, -0.071); // cable boot
  for (const s of [-1, 1]) geos.push(plain(softBox(0.03, 0.009, 0.012, { r: 0.002 })).translate(s * 0.14, 0.0045, -0.05));
  list.forEach((k, i) => {
    const x = (k.x - FULL / 2) * U;
    // rows 1-5 are contiguous, the function row sits a little further back
    const z = k.row === 0 ? -2.72 * U : (k.row - 2.62) * U;
    geos.push(cap(k, i).rotateX([0.06, 0.05, 0.02, 0, -0.03, -0.05][k.row]!).translate(x, 0.0062, z + 0.0005).rotateX(tilt).translate(0, cy, 0));
  });
  // padded wrist rest in front
  const rest = softBox(0.356, 0.016, 0.056, { r: 0.0075 });
  geos.push(plain(rest).translate(0, 0.008, 0.096));
  const merged = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  const m = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ map: legends(list), roughness: 0.55, metalness: 0.05 }));
  m.castShadow = m.receiveShadow = true;
  return m;
}
