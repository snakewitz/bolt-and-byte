import { simulateBoot, type BootResult, type Rig } from '../sim/boot/boot';
import { mountedDef, slotsFor } from '../sim/machine/layout';
import type { SaveGame } from '../sim/core/save';
import type { CpuDef, GpuDef, RamDef, StorageDef } from '../sim/parts/types';
import type { PowerPanel } from '../ui/powerPanel';
import type { AudioManager } from './audio';
import type { BuildView } from './buildView';

export interface RigDeps {
  state: SaveGame;
  view: BuildView;
  audio: AudioManager;
  panel: PowerPanel;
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
  }

  press(): void {
    this.d.audio.switchClick();
    if (this.on) {
      this.off();
      this.refresh();
      return;
    }
    const r = this.sim(true, false);
    if (!r.powered && !r.shutdown) {
      this.d.toast(r.standby ? 'You press the power button... nothing happens' : 'Nothing happens');
      return;
    }
    if (r.warning) this.d.toast(r.warning);
    this.on = true;
    this.t = 0;
    this.res = r;
    if (r.beeps.length) setTimeout(() => this.d.audio.beeps(r.beeps), 500);
    if (r.shutdown) this.offIn = 1.2;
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

  update(dt: number, benchVisible: boolean): void {
    if (this.on) {
      this.t += dt;
      if (this.stressLeft > 0) {
        this.stressLeft -= dt;
        if (this.stressLeft <= 0 && !this.res?.shutdown) {
          this.d.toast(`Stress test passed (CPU peaked at ${this.res?.cpuTempC ?? 0}\u00b0C, ${this.res?.powerW ?? 0} W)`);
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
    this.d.view.spin = alive && !!this.res && (this.res.caseFans || this.res.cpuFan);
    this.d.audio.setFan(this.d.view.spin, this.stress ? 1 : 0, this.stress && alive && !!this.d.state.build.mounts['pcie-0']);
    this.d.view.setPower(r, this.on);
    this.d.panel.show(benchVisible);
    if (benchVisible) this.d.panel.render({ rig: this.d.state.rig, biosLines: this.biosLines(), res: this.res, on: this.on && !(this.res?.shutdown && this.t > 1.2), t: this.t, hints: this.d.hints(), stressRunning: this.stressRunning });
  }
}
