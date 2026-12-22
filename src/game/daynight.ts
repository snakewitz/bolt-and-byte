import * as THREE from 'three';
import { daylight } from '../sim/core/time';
import type { Shop } from './shop';

const SKY_DAY = new THREE.Color(0x8ec5ff);
const SKY_NIGHT = new THREE.Color(0x0a0d18);
const WIN_DAY = new THREE.Color(0xbfe3ff);
const WIN_NIGHT = new THREE.Color(0x1a2745);
const SUN_DAY = new THREE.Color(0xfff1d6);
const SUN_LOW = new THREE.Color(0xff9a4d);
const tmp = new THREE.Color();

/** Updates sun, sky, window and ambient light from the game clock. */
export function applyDaylight(minutes: number, shop: Shop, scene: THREE.Scene): void {
  shop.setClock(minutes);
  const d = daylight(minutes);
  shop.sun.intensity = 0.05 + 2.6 * d;
  shop.sun.color.copy(SUN_LOW).lerp(SUN_DAY, Math.min(1, d * 1.6));
  shop.sun.position.y = 1.5 + 4 * d;
  shop.hemi.intensity = 0.06 + 0.2 * d;
  scene.environmentIntensity = 0.12 + 0.2 * d;
  shop.windowMat.emissive.copy(WIN_NIGHT).lerp(WIN_DAY, d);
  shop.windowMat.color.copy(shop.windowMat.emissive);
  shop.windowMat.emissiveIntensity = 0.35 + 0.55 * d;
  scene.background = tmp.copy(SKY_NIGHT).lerp(SKY_DAY, d).clone();
}
