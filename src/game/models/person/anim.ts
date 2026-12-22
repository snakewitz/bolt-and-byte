import * as THREE from 'three';
import { Y } from './body';
import { B, mix, smooth } from './sculpt';

const L1 = Y.hip - Y.knee;
const L2 = Y.knee - Y.ankle;
/** Distance covered by one full cycle (two steps) and the share of it a foot stays on the ground. */
const STRIDE = 1.24;
const STANCE = 0.6;
const BALL = 0.12;
const HEEL = 0.055;
const TAU = Math.PI * 2;

/** Ankle position relative to the hip joint's ground point; pitch > 0 = toes down. Reused, never allocated. */
const foot = { z: 0, y: 0, pitch: 0 };

function stance(t: number): void {
  const flat = 0.31 - STRIDE * t;
  const p = t < 0.09 ? -0.3 * (1 - t / 0.09) : 0.78 * smooth(0.36, 0.64, t);
  const pivot = p < 0 ? -HEEL : BALL;
  const s = Math.sin(p);
  const c = Math.cos(p);
  foot.z = flat + pivot + Y.ankle * s - pivot * c;
  foot.y = Y.ankle * c + pivot * s;
  foot.pitch = p;
}

function gait(phase: number): void {
  const t = phase - Math.floor(phase);
  if (t <= STANCE) return stance(t);
  stance(STANCE);
  const { z, y, pitch } = foot;
  stance(0);
  const k = (t - STANCE) / (1 - STANCE);
  const e = smooth(0, 1, k);
  foot.z = mix(z, foot.z, e);
  foot.y = mix(y, foot.y, e) + 0.028 * Math.sin(k * Math.PI) ** 2;
  foot.pitch = mix(pitch, foot.pitch, smooth(0.05, 0.75, k));
}

const damp = (a: number, b: number, rate: number, dt: number): number => a + (b - a) * (1 - Math.exp(-rate * dt));
export const wrap = (a: number): number => a - TAU * Math.round(a / TAU);

/** Drives the skeleton: walking with planted feet, idling, blinking, looking and talking. No allocations. */
export class PersonAnim {
  private phase = 0;
  private walk = 0;
  private turn = 0;
  private time: number;
  private blinkAt = 1;
  private blink = 1;
  private yaw = 0;
  private pitch = 0;
  private talkT = 99;
  private lean = 0;
  private restY: number;

  constructor(private bones: THREE.Bone[], private build: number, seed: number) {
    this.time = seed % 97;
    this.restY = bones[B.hips]!.position.y;
  }

  /** Start a spoken line: moving mouth, nod and a hand gesture. */
  talk(): void {
    this.talkT = 0;
  }

  /** moved = distance walked, turned = radians turned (body units), look = where to look relative to the body. */
  update(dt: number, moved: number, turned: number, lookYaw: number, lookPitch: number, attentive: boolean): void {
    const b = this.bones;
    this.time += dt;
    this.talkT += dt;
    const t = this.time;
    const speed = dt > 0 ? moved / dt : 0;
    this.walk = damp(this.walk, Math.min(1, speed / 1.0), 9, dt);
    this.turn = damp(this.turn, dt > 0 ? Math.min(1, Math.abs(turned) / dt / 2) : 0, 8, dt);
    this.phase = (this.phase + moved / STRIDE + (moved > 0 ? 0 : Math.abs(turned) * 0.32)) % 1;
    const w = this.walk;
    const idle = 1 - w;
    const c = Math.cos(this.phase * TAU);
    const s = Math.sin(this.phase * TAU);

    // hips: bob, sway, slow weight shift
    const shift = idle * 0.02 * Math.sin(t * 0.45) * smooth(0, 0.5, Math.abs(Math.sin(t * 0.45)));
    const drop = -0.036 * w - 0.014 * w * Math.cos((this.phase - 0.05) * 2 * TAU) - 0.004 * idle - 0.012 * this.turn * idle;
    const side = shift + 0.018 * w * s;
    const hips = b[B.hips]!;
    hips.position.set(side, this.restY + drop, 0);
    const hy = 0.1 * w * -c;
    hips.rotation.set(0.02 * w, hy, -shift * 1.6 + 0.02 * w * s);

    // breathing and counter rotation of the chest
    const breath = Math.sin(t * 1.7);
    this.lean = damp(this.lean, attentive ? 0.03 : 0, 3, dt);
    b[B.spine]!.rotation.set(0.03 * w + this.lean, -hy * 0.9, shift * 1.2 - 0.02 * w * s);
    b[B.chest]!.rotation.set(-0.012 * breath * idle, -hy * 1.1, shift * 0.6);

    for (let i = 0; i < 2; i++) this.leg(i, side, drop, w, hips.rotation.y);

    // arms: opposite to the legs; one hand explains while talking
    const g = smooth(0.25, 0.8, this.talkT) * smooth(3.4, 2.5, this.talkT);
    const beat = Math.sin(this.talkT * 5.2);
    for (let i = 0; i < 2; i++) {
      const sg = i ? -1 : 1;
      const o = i * 3;
      const sw = c * sg; // leg i forward -> arm back
      const k = i ? g : g * 0.25;
      const out = sg * (0.1 + this.build * 0.07 + 0.004 * breath);
      b[B.arm + o]!.rotation.set(0.31 * w * sw + 0.03 * idle * (1 + sg * Math.sin(t * 0.7) * 0.4) - k * (0.45 + 0.05 * beat), sg * k * -0.1, out + sg * k * 0.08);
      b[B.fore + o]!.rotation.set(-0.2 - w * (0.16 + 0.2 * Math.max(0, -sw)) - k * (1.25 + 0.16 * beat), sg * k * 0.55, -sg * 0.04);
      b[B.hand + o]!.rotation.set(-k * 0.15 * beat, 0, -sg * 0.05 - sg * k * 0.25);
    }

    // head: look at the player, nod while talking
    const nod = 0.045 * smooth(0, 0.4, this.talkT) * smooth(3.6, 2.8, this.talkT) * Math.sin(this.talkT * 6.1);
    this.yaw = damp(this.yaw, Math.max(-1.05, Math.min(1.05, lookYaw)), 5, dt);
    this.pitch = damp(this.pitch, Math.max(-0.45, Math.min(0.4, lookPitch)), 5, dt);
    const sway = 0.02 * Math.sin(t * 0.8);
    b[B.neck]!.rotation.set(-this.pitch * 0.35 - this.lean * 0.5, this.yaw * 0.35 + hy * 0.4, sway * 0.5);
    b[B.head]!.rotation.set(-this.pitch * 0.65 + nod - 0.02 * w, this.yaw * 0.65 + hy * 0.4, sway + 0.03 * g * beat);

    // mouth and eyelids
    const say = smooth(0, 0.15, this.talkT) * smooth(2.9, 2.6, this.talkT);
    b[B.jaw]!.rotation.x = say * 0.085 * Math.abs(Math.sin(t * 9.5) * Math.sin(t * 5.3 + 1));
    this.blinkAt -= dt;
    if (this.blinkAt < 0) {
      this.blink = 0;
      this.blinkAt = 1.8 + 2.6 * (0.5 + 0.5 * Math.sin(t * 7.77)); // irregular, but needs no random numbers
    }
    this.blink = Math.min(1, this.blink + dt / 0.17);
    b[B.lids]!.rotation.x = 1.12 * Math.sin(this.blink * Math.PI);
  }

  /** Two-bone leg that puts the ankle where the gait wants it. */
  private leg(i: number, side: number, drop: number, w: number, hipYaw: number): void {
    const b = this.bones;
    const o = i * 3;
    gait(this.phase + i * 0.5);
    const lift = (1 - w) * this.turn * 0.05 * Math.max(0, Math.sin((this.phase + i * 0.5) * TAU));
    const z = foot.z * w;
    const y = mix(Y.ankle, foot.y, w) + lift;
    const pitch = foot.pitch * w;
    const dy = Y.hip + drop - y;
    const d = Math.min(L1 + L2 - 0.0005, Math.hypot(z, dy, side));
    const knee = Math.PI - Math.acos((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2));
    const aim = Math.atan2(z, dy) + Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
    const roll = Math.atan2(-side, dy);
    const thigh = b[B.thigh + o]!;
    thigh.rotation.set(-aim - 0.02 * w, -hipYaw + (1 - w) * (i ? -0.12 : 0.12), roll - b[B.hips]!.rotation.z);
    b[B.shin + o]!.rotation.x = knee;
    b[B.foot + o]!.rotation.set(pitch + aim - knee, 0, -roll);
  }
}
