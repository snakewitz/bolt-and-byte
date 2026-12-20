import * as THREE from 'three';
import type { CaseDef } from '../../sim/parts/types';
import { box, mat, textTexture } from './kit';

export const WALL = 0.012;

export interface CaseShell {
  /** Everything except the left side panel. Front = +z, motherboard tray = +x. */
  body: THREE.Group;
  /** Left side panel (-x), centered on its own origin. */
  panel: THREE.Mesh;
  /** Where the panel's origin sits when attached. */
  panelAnchor: THREE.Vector3;
}

function frontTexture(d: CaseDef): THREE.CanvasTexture {
  const bg = `#${d.color.toString(16).padStart(6, '0')}`;
  const t = textTexture([], bg, '#fff', 128, 256);
  const c = t.image as HTMLCanvasElement;
  const g = c.getContext('2d')!;
  if (d.style === 'mesh') {
    g.fillStyle = '#0c0d10';
    for (let y = 14; y < 240; y += 5) for (let x = 14; x < 114; x += 5) g.fillRect(x, y, 3, 3);
  } else if (d.style === 'cube') {
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(24, 20, 80, 216);
  } else {
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.fillRect(20, 30, 88, 150);
  }
  g.fillStyle = '#ffb347';
  g.beginPath();
  g.arc(64, 238, 4, 0, 7);
  g.fill();
  t.needsUpdate = true;
  return t;
}

export function buildCaseShell(d: CaseDef): CaseShell {
  const [w, h, dd] = d.size;
  const body = new THREE.Group();
  const shell = mat(d.color, 0.45, 0.35);
  box(body, w, WALL, dd, shell, 0, h / 2 - WALL / 2, 0); // top
  box(body, w, WALL, dd, shell, 0, -h / 2 + WALL / 2, 0); // bottom
  box(body, WALL, h, dd, mat(0x2a2d33, 0.5, 0.4), w / 2 - WALL / 2, 0, 0); // right wall = motherboard tray
  box(body, w, h, WALL, shell, 0, 0, -dd / 2 + WALL / 2); // rear
  const front = new THREE.MeshStandardMaterial({ map: frontTexture(d), roughness: 0.5, metalness: 0.2 });
  box(body, w, h, WALL * 1.5, front, 0, 0, dd / 2 - WALL * 0.75);
  box(body, 0.1, 0.026, 0.004, mat(0x08090b, 0.5, 0.4), 0, 0.02, -dd / 2 + WALL + 0.002).position.y = h / 2 - 0.05; // I/O cutout shadow
  for (const s of body.children) (s as THREE.Mesh).userData['shell'] = true;
  const glass = d.style === 'mesh' || d.style === 'cube';
  const pm = new THREE.MeshStandardMaterial(glass ? { color: 0x20242b, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.55 } : { color: d.color, roughness: 0.4, metalness: 0.4 });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(WALL, h, dd), pm);
  panel.castShadow = !glass;
  panel.receiveShadow = true;
  panel.userData['shell'] = true;
  return { body, panel, panelAnchor: new THREE.Vector3(-w / 2 + WALL / 2, 0, 0) };
}

/** Closed case as a carriable item (body + attached panel). */
export function buildCaseItem(d: CaseDef): THREE.Group {
  const { body, panel, panelAnchor } = buildCaseShell(d);
  panel.position.copy(panelAnchor);
  body.add(panel);
  return body;
}
