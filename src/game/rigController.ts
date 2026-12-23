import { simulateBoot, type BootResult, type Rig } from '../sim/boot/boot';
import { deriveRig } from '../sim/rig/wiring';
import { mountedDef, slotsFor } from '../sim/machine/layout';
import type { SaveGame } from '../sim/core/save';
import type { CpuDef, GpuDef, RamDef, StorageDef } from '../sim/parts/types';
import { fanMode, senses, type Sense } from '../sim/diag/senses';
import { guiltyParts, testPartName } from '../sim/diag/testKit';
import type { AudioManager } from './audio';
import type { BuildView } from './buildView';

const NO_KINDS: Sense['kind'][] = [];

export interface RigDeps {
  state: SaveGame;
  view: BuildView;
  audio: AudioManager;
  toast: (t: string) => void;
  hints: () => boolean;
}

/** Power state of the PC on the bench: wall socket, PSU switch, power button, stress test, monitor. */
export class RigController {
  on = false;
  t = 0;
  res: BootResult | null = null;
  private standby: BootResult | null = null;
  private stressLeft = 0;
  private offIn = -1;
  private stress = false;
  private odd: Sense[] = [];
  private kinds: Sense['kind'][] = [];
  /** Things the player notices one after the other after switching on: [seconds, text]. */
  private notes: [number, string][] = [];

  constructor(private d: RigDeps) {
    this.refresh();
  }

  private sim(pressed: boolean, stress: boolean): BootResult {
    const s = this.d.state;
    return simulateBoot({ m: s.build, parts: s.parts, rig: s.rig, faults: s.activeFaults, pressed, stress });
  }

  /** Recompute what the world looks like after a change. */
  refresh(): void {
    this.standby = this.sim(false, false);
    this.odd = senses(this.d.state.build, this.d.state.parts);
    this.kinds = this.odd.map((o) => o.kind);
    if (this.on) this.res = this.sim(true, this.stress);
  }

  /** Called whenever parts, cables or screws changed. */
  hardwareChanged(): void {
    if (this.on) {
      this.off();
      this.d.toast('The PC was switched off so you do not damage anything while working on it');
    }
    this.refresh();
  }

  /** Recompute the plug-related rig fields from the cables and monitor buttons. */
  syncWiring(): void {
    const s = this.d.state;
    Object.assign(s.rig, deriveRig(s.rig, s.wires, s.monitor));
    if (this.on && (!s.rig.ac || !s.rig.psuSwitch)) this.off();
    this.refresh();
  }

  setRig(patch: Partial<Rig>): void {
    Object.assign(this.d.state.rig, patch);
    if (this.on && (patch.ac === false || patch.psuSwitch === false)) this.off();
    this.refresh();
  }

  private off(): void {
    this.on = false;
    this.res = null;
    this.stress = false;
    this.stressLeft = 0;
    this.offIn = -1;
    this.notes = [];
  }

  /** What is odd about the part in this slot right now (only while the PC runs; the smell of coffee always). */
  oddAt(slot: string): string | null {
    return this.odd.find((o) => o.slot === slot && (o.kind === 'coffee' || (this.on && !!this.res?.powered)))?.text ?? null;
  }

  /** Does it work with the test part, and would it fail without? Then the case is solved. */
  private verdict(stress: boolean): string | null {
    const s = this.d.state;
    const bad = guiltyParts(s.build, s.parts, s.rig, stress);
    return bad.length ? `It works with your test ${testPartName(bad[0]!)}! So the ${testPartName(bad[0]!)} of this PC is broken.` : null;
  }

  press(): void {
    this.d.audio.pcButton();
    if (this.on) {
      this.off();
      this.refresh();
      return;
    }
    const r = this.sim(true, false);
    const burnt = this.odd.find((o) => o.kind === 'smoke');
    if (burnt) {
      this.d.audio.zap();
      this.d.view.fx.smoke();
    }
    if (!r.powered && !r.shutdown) {
      this.d.toast(burnt ? burnt.text : r.standby ? 'You press the power button... nothing happens' : 'Nothing happens');
      return;
    }
    const heard = this.odd.map((o) => o.text);
    if (r.shutdown) for (const h of heard) this.d.toast(h);
    this.on = true;
    this.t = 0;
    this.res = r;
    if (r.beeps.length) setTimeout(() => this.d.audio.beeps(r.beeps), 500);
    if (r.shutdown) this.offIn = 1.2;
    else this.notes = [...heard, ...(this.verdict(false) ? [this.verdict(false)!] : [])].map((t, i) => [2.4 + i * 3, t]);
  }

  runStress(): void {
    if (!this.on || this.res?.screen !== 'os') return;
    this.stress = true;
    this.stressLeft = 4;
    this.res = this.sim(true, true);
    if (this.res.shutdown) this.offIn = 2.5;
  }

  get stressRunning(): boolean {
    return this.stressLeft > 0;
  }

  biosLines(): string[] {
    const { state } = this.d;
    const m = state.build;
    const cpu = mountedDef(m, state.parts, 'cpu') as CpuDef | null;
    const gpu = mountedDef(m, state.parts, 'pcie-0') as GpuDef | null;
    const ram = slotsFor(m, state.parts).filter((s) => s.kind === 'dimm' && m.mounts[s.id]).map((s) => mountedDef(m, state.parts, s.id) as RamDef);
    const lines = [`CPU: ${cpu ? `${cpu.name} @ ${cpu.baseGhz} GHz` : 'not detected'}`, `Memory: ${ram.reduce((a, r) => a + r.gb, 0)} GB ${ram[0] ? `${ram[0].type}-${ram[0].mts}` : ''}`, `Graphics: ${gpu ? gpu.name : 'integrated / none'}`];
    for (const s of slotsFor(m, state.parts)) if (m.mounts[s.id] && (s.kind === 'm2' || s.kind === 'bay35' || s.kind === 'bay25')) lines.push(`Drive: ${(mountedDef(m, state.parts, s.id) as StorageDef).name}`);
    lines.push(`CPU temperature: ${this.res?.cpuTempC ?? 0}\u00b0C`, 'Boot order: 1. SSD/HDD  2. USB');
    return lines;
  }

  update(dt: number): void {
    if (this.on) {
      this.t += dt;
      if (this.notes[0] && this.t >= this.notes[0][0]) this.d.toast(this.notes.shift()![1]);
      if (this.stressLeft > 0) {
        this.stressLeft -= dt;
        if (this.stressLeft <= 0 && !this.res?.shutdown) {
          this.d.toast(`Stress test passed (CPU peaked at ${this.res?.cpuTempC ?? 0}\u00b0C, ${this.res?.powerW ?? 0} W)`);
          const v = this.verdict(true);
          if (v && !this.verdict(false)) this.d.toast(v);
          this.stress = false;
          this.res = this.sim(true, false);
        }
      }
      if (this.offIn >= 0) {
        this.offIn -= dt;
        if (this.offIn < 0) {
          const why = this.res?.shutdown;
          this.off();
          this.refresh();
          if (why) this.d.toast('The PC switched itself off');
        }
      }
    }
    const r = this.on ? this.res : this.standby;
    const alive = this.on && !!this.res && !this.res.shutdown;
    const { build, parts } = this.d.state;
    const live = alive ? this.res : null;
    this.d.view.fanMode = live ? (slot) => fanMode(build, parts, slot, live) : null;
    // fans get audibly faster when the processor runs hot
    const heat = live ? Math.max(0, Math.min(0.9, (live.cpuTempC - 60) / 35)) : 0;
    this.d.audio.setOdd(live?.powered ? this.kinds : NO_KINDS);
    this.d.audio.setFan(!!live?.powered, this.stress ? 1 : heat, this.stress && alive && !!this.d.state.build.mounts['pcie-0']);
    this.d.view.setPower(r, this.on);
  }
}
