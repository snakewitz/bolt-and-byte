import * as THREE from 'three';
import { canvasTexture, glow, mat, texMat, type ShopKit } from './shopKit';
import { ROOM } from './shopRoom';

/** Fictional shop-floor brands (real brands live in src/data only). */
const ART: { name: string; sub: string; c1: string; c2: string; kind: 'gpu' | 'pc' | 'net' | 'ram' | 'ssd' }[] = [
  { name: 'NOVA GX', sub: 'GRAPHICS CARD', c1: '#0e1a12', c2: '#3ddc84', kind: 'gpu' },
  { name: 'ARCLIGHT', sub: 'GAMING PC', c1: '#12121c', c2: '#7c5cff', kind: 'pc' },
  { name: 'VOLT-LINK', sub: 'WIFI ROUTER', c1: '#1b1b1b', c2: '#ff8a1f', kind: 'net' },
  { name: 'FLUX DDR5', sub: 'MEMORY KIT', c1: '#1a0f14', c2: '#ff4d6d', kind: 'ram' },
  { name: 'ZIPDRIVE', sub: 'NVME SSD', c1: '#0d1822', c2: '#2ec4ff', kind: 'ssd' },
];

function boxArt(i: number): THREE.MeshStandardMaterial {
  const a = ART[i % ART.length]!;
  const tex = canvasTexture(128, 128, (g) => {
    g.fillStyle = a.c1;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = a.c2;
    g.fillRect(0, 0, 128, 10);
    g.fillRect(0, 118, 128, 10);
    g.strokeStyle = a.c2;
    g.lineWidth = 4;
    if (a.kind === 'gpu') {
      for (const x of [38, 90]) { g.beginPath(); g.arc(x, 66, 22, 0, 7); g.stroke(); g.beginPath(); g.arc(x, 66, 6, 0, 7); g.stroke(); }
    } else if (a.kind === 'pc') {
      g.strokeRect(40, 24, 48, 80);
      g.fillStyle = a.c2; g.fillRect(48, 34, 32, 4); g.fillRect(48, 44, 32, 4);
    } else if (a.kind === 'net') {
      g.beginPath(); g.moveTo(34, 96); g.lineTo(64, 40); g.lineTo(94, 96); g.stroke();
      g.beginPath(); g.arc(64, 96, 24, 3.7, 5.7); g.stroke();
    } else if (a.kind === 'ram') {
      g.strokeRect(14, 50, 100, 30);
      g.fillStyle = a.c2; for (let k = 0; k < 6; k++) g.fillRect(22 + k * 16, 56, 10, 18);
    } else {
      g.strokeRect(20, 52, 88, 26);
      g.fillStyle = a.c2; g.fillRect(24, 58, 22, 14);
    }
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = 'bold 15px system-ui, sans-serif';
    g.fillText(a.name, 64, 30);
    g.font = '10px system-ui, sans-serif';
    g.fillText(a.sub, 64, 112);
  });
  return texMat(tex, 0.7);
}

function screenArt(i: number): THREE.MeshStandardMaterial {
  const tex = canvasTexture(128, 72, (g) => {
    const grd = g.createLinearGradient(0, 0, 128, 72);
    const sets: [string, string][] = [['#0b3d91', '#7c5cff'], ['#11998e', '#38ef7d'], ['#2c3e50', '#fd746c']];
    const [a, b] = sets[i % sets.length]!;
    grd.addColorStop(0, a); grd.addColorStop(1, b);
    g.fillStyle = grd; g.fillRect(0, 0, 128, 72);
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = 'bold 12px system-ui'; g.fillText('BOLT & BYTE', 8, 18);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(8, 30, 70, 5); g.fillRect(8, 42, 90, 5); g.fillRect(8, 54, 50, 5);
  });
  return texMat(tex, 0.4, 0.9);
}

function slatTexture(): THREE.CanvasTexture {
  return canvasTexture(64, 256, (g) => {
    g.fillStyle = '#d9dde1';
    g.fillRect(0, 0, 64, 256);
    for (let y = 0; y < 256; y += 32) { g.fillStyle = '#8f979f'; g.fillRect(0, y, 64, 4); g.fillStyle = '#f2f4f6'; g.fillRect(0, y + 4, 64, 2); }
  }, [4, 2]);
}

function herringbone(): THREE.CanvasTexture {
  return canvasTexture(512, 512, (g) => {
    for (let cy = 0; cy < 8; cy++) {
      for (let cx = 0; cx < 8; cx++) {
        const horizontal = (cx + cy) % 2 === 0;
        for (let k = 0; k < 4; k++) {
          const l = 52 + Math.random() * 10;
          g.fillStyle = `hsl(215, 6%, ${l}%)`;
          if (horizontal) g.fillRect(cx * 64 + 1, cy * 64 + k * 16 + 1, 62, 14);
          else g.fillRect(cx * 64 + k * 16 + 1, cy * 64 + 1, 14, 62);
        }
      }
    }
  }, [ (ROOM.maxX - ROOM.minX) / 2.2, (ROOM.maxZ - ROOM.counterZ) / 2.2]);
}

export function salesFloorMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: herringbone(), roughness: 0.5 });
}

/** The public part of the shop: slatwalls with screens and boxed PCs, glass display counters, a table, hanging sign. Decoration for now. */
export function buildSalesFloor(kit: ShopKit): void {
  const { minX, maxX, maxZ } = ROOM;
  const slat = texMat(slatTexture(), 0.7);
  const trim = mat(0x2a2d33, 0.5, 0.3);
  const black = mat(0x0c0d10, 0.4, 0.2);
  const shelfMat = mat(0xf0f2f4, 0.4);
  const arts = ART.map((_, i) => boxArt(i));
  const screens = [0, 1, 2].map(screenArt);

  // Side slatwalls with a ledge of boxes and a row of monitors; `dir` points into the room.
  const wall = (x: number, dir: 1 | -1, zFrom: number, zTo: number, artShift: number): void => {
    const zc = (zFrom + zTo) / 2;
    const len = zTo - zFrom;
    kit.box(0.05, 1.9, len, x - dir * 0.025, 1.45, zc, slat, { cast: false });
    kit.box(0.06, 0.06, len, x - dir * 0.03, 2.43, zc, trim, { cast: false });
    // ledges + boxes on the wall
    for (const [ly, yy] of [[0.95, 0], [1.4, 1]] as const) {
      kit.box(0.28, 0.03, len - 0.2, x - dir * 0.17, ly, zc, shelfMat, { cast: false });
      for (let k = 0; k < 6; k++) {
        const w = k % 2 === 0 ? 0.26 : 0.2;
        const h = yy === 0 ? 0.34 : 0.26;
        kit.box(0.16, h, w, x - dir * 0.17, ly + 0.015 + h / 2, zFrom + 0.45 + k * ((len - 0.9) / 5), arts[(k + yy + artShift) % arts.length]!, { cast: false });
      }
    }
    // monitors on the upper slats
    for (let k = 0; k < 3; k++) {
      const z = zFrom + 0.6 + k * ((len - 1.2) / 2);
      kit.box(0.03, 0.4, 0.66, x - dir * 0.065, 1.95, z, black, { cast: false });
      kit.box(0.005, 0.34, 0.6, x - dir * 0.082, 1.95, z, screens[(k + artShift) % 3]!, { cast: false, occlude: false });
    }
  };
  wall(maxX, 1, 1.9, 5.5, 0);
  wall(minX, -1, 1.9, 5.5, 2);

  // Glass display counters with boxes inside
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfe8f5, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.2, depthWrite: false });
  const island = (cx: number, cz: number, len: number, shift: number): void => {
    const d = 0.7;
    kit.box(len, 0.2, d, cx, 0.1, cz, mat(0x23262c, 0.6), { collide: true });
    kit.box(len, 0.03, d, cx, 0.45, cz, mat(0x30343b, 0.6), { cast: false });
    kit.box(len, 0.02, d + 0.04, cx, 0.96, cz, mat(0xdfe3e7, 0.3), { cast: false });
    kit.box(len, 0.74, d, cx, 0.58, cz, glass, { cast: false, occlude: false, block: true });
    const n = Math.floor(len / 0.3);
    for (let k = 0; k < n; k++) {
      const x = cx - len / 2 + 0.2 + k * ((len - 0.4) / (n - 1));
      kit.box(0.22, 0.26, 0.04, x, 0.6, cz - 0.1, arts[(k + shift) % arts.length]!, { cast: false });
      kit.box(0.2, 0.05, 0.16, x, 0.485, cz + 0.12, arts[(k + shift + 2) % arts.length]!, { cast: false });
    }
  };
  island(-2.3, 3.9, 2.2, 0);
  island(2.3, 3.9, 2.2, 3);

  // Round glass table with two stools by the window
  const tx = 3.1;
  const tz = 5.2;
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.03, 24), glass);
  table.position.set(tx, 0.75, tz);
  kit.group.add(table);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.74, 10), mat(0x2a2d33, 0.4, 0.5));
  leg.position.set(tx, 0.37, tz);
  kit.group.add(leg);
  kit.solid(tx - 0.5, tx + 0.5, tz - 0.5, tz + 0.5, 0.78);
  for (const sx of [-0.7, 0.7]) kit.box(0.34, 0.05, 0.34, tx + sx, 0.5, tz, mat(0xff8a1f, 0.6), { block: true });
  for (const sx of [-0.7, 0.7]) kit.box(0.06, 0.48, 0.06, tx + sx, 0.24, tz, trim, { cast: false });

  // Hanging sign over the counter, readable from both sides
  const signTex = canvasTexture(512, 128, (g) => {
    g.fillStyle = '#15171c'; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#ffb347'; g.lineWidth = 6; g.strokeRect(6, 6, 500, 116);
    g.fillStyle = '#ffb347'; g.font = 'bold 64px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('BOLT & BYTE', 256, 68);
  });
  const signMat = texMat(signTex, 0.5, 0.6);
  kit.plane(2.4, 0.6, -1.4, 2.3, ROOM.counterZ + 0.03, signMat, 0);
  kit.plane(2.4, 0.6, -1.4, 2.3, ROOM.counterZ - 0.03, signMat, Math.PI);
  for (const dx of [-1.1, 1.1]) kit.box(0.02, 0.5, 0.02, -1.4 + dx, 2.75, ROOM.counterZ, trim, { cast: false });

  // Window decal on the storefront glass
  const decal = canvasTexture(512, 128, (g) => {
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.font = 'bold 36px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('REPAIRS · BUILDS · UPGRADES', 256, 64);
  });
  const dm = new THREE.MeshBasicMaterial({ map: decal, transparent: true, depthWrite: false });
  kit.plane(2.4, 0.6, -2.3, 1.7, maxZ - 0.1, dm, Math.PI);
  kit.plane(2.4, 0.6, 2.3, 1.7, maxZ - 0.1, dm, Math.PI);

  // Open-sign neon next to the door
  kit.box(0.5, 0.2, 0.03, 1.0, 1.6, maxZ - 0.12, glow(0x3ddc84, 1.8), { cast: false });
}
