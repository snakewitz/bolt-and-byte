import type { Target } from './cableFocus';
import * as THREE from 'three';
import { getPart } from '../data/parts';
import { TOOLS } from '../data/tools';
import { loupeAt, meterAt, psuTest } from '../sim/diag/diag';
import { borrowTestPart, isTesting, returnTestPart, testPartName } from '../sim/diag/testKit';
import { wipeStain } from '../sim/jobs/faultLogic';
import { checkMount } from '../sim/machine/compat';
import { fastenersFor, slotById } from '../sim/machine/layout';
import { canRemoveCase, canSetFastener, canUnmount, screwsHolding, installCase, mountPart, panelLocked, removeCase, setFastener, unmountPart } from '../sim/machine/machine';
import { isTied, setTied, tidiness, tooMessyToClose } from '../sim/machine/tidy';
import { CONN_LABEL, hasFreeCable, joinEnds, plug, portById, unplug } from '../sim/machine/ports';
import type { FastenerDef, ToolId, HotbarTool } from '../sim/machine/types';
import type { SaveGame } from '../sim/core/save';
import type { CaseDef, PartDef } from '../sim/parts/types';
import type { Rng } from '../sim/core/rng';
import type { Effects } from '../sim/progress/progress';
import type { Minigames } from '../ui/minigames';
import type { AudioManager } from './audio';
import type { BenchMachine } from './benchMachine';
import type { BuildView, Hit } from './buildView';
import type { CarryController } from './carry';

export interface Hover {
  hit: Hit;
  name: string;
  lines: string[];
  /** Object to glow (installed part). */
  object: THREE.Object3D | null;
}

export interface BuildDeps {
  state: SaveGame;
  machine: BenchMachine;
  view: BuildView;
  carry: CarryController;
  audio: AudioManager;
  mg: Minigames;
  toast: (t: string) => void;
  minigameMode: () => 'full' | 'quick' | 'auto';
  ring: HTMLElement;
  rng: Rng;
  fx: () => Effects;
  onChange?: () => void;
  /** What the player notices at this part right now (noise, smell), or the meaning of the lit fault light. */
  notice: (slot: string) => string | null;
  /** Setting: glow on the screws of the part under the cursor. */
  screwHints: () => boolean;
}

const TITLES = { cpu: 'Seat the CPU', ram: 'Seat the RAM stick', gpu: 'Seat the graphics card', cooler: 'Mount the cooler', paste: 'Apply thermal paste' } as const;
const toolName = (id: ToolId): string => TOOLS.find((t) => t.id === id)?.name ?? id;

/** Bench-mode logic: what is under the cursor, installing/removing parts, screwing. Rules live in sim/machine. */
export class BuildController {
  busy = false;
  /** Test hook: skip the minigames. */
  instant = false;
  private dirty = true;
  private lastTool: HotbarTool | null = null;
  private fmap: Map<string, FastenerDef> | null = null;
  private hold: { id: string; t: number; tick: number } | null = null;
  private warned: string | null = null;
  private cool = false;
  private lostFor = 0;
  /** Matching cable end the player aims at while holding a cable. */
  private target: Target | null = null;
  private tying = false;
  /** Port that keeps the plugged end of the cable in the hand: a cable's own end, or the socket that was clicked first. */
  heldCable: string | null = null;

  constructor(private d: BuildDeps) {
    d.machine.panelBlocked = () => (panelLocked(d.state.build) ? 'Undo the side panel thumbscrews first' : d.machine.leftOff && tooMessyToClose(d.state.build) ? 'The loose cables push the panel open. Press V to tie them all down.' : null);
    const def = this.caseDef();
    d.machine.setCase(def);
  }

  /** The whole machine was swapped (customer PC arrived / left): rebuild case and contents. */
  reload(): void {
    this.heldCable = null;
    this.d.machine.setCase(this.caseDef());
    this.invalidate();
  }

  invalidate(): void {
    this.dirty = true;
    this.fmap = null;
    this.d.onChange?.();
  }

  private caseDef(): CaseDef | null {
    const uid = this.d.state.build.caseUid;
    const inst = uid ? this.d.state.parts[uid] : undefined;
    return inst ? (getPart(inst.defId) as CaseDef) : null;
  }

  /** Rebuild the 3D contents when something changed. */
  sync(tool: HotbarTool): void {
    if (!this.dirty && tool === this.lastTool) return;
    this.dirty = false;
    this.lastTool = tool;
    if (this.heldCable && !portById(this.d.state.build, this.d.state.parts, this.heldCable)) this.heldCable = null;
    this.d.view.rebuild(this.d.state.build, this.d.state.parts, tool, this.heldCable);
  }

  heldDef(): PartDef | null {
    const id = this.d.state.heldId;
    const inst = id ? this.d.state.parts[id] : undefined;
    return inst ? getPart(inst.defId) : null;
  }

  private fastener(id: string): FastenerDef | undefined {
    this.fmap ??= new Map(fastenersFor(this.d.state.build, this.d.state.parts).map((f) => [f.id, f]));
    return this.fmap.get(id);
  }

  /** Describe the target under the ray (also drives the slot ghost preview). */
  hover(ray: THREE.Ray, tool: HotbarTool): Hover | null {
    const { state, view, machine } = this.d;
    this.target = this.heldCable && !machine.panelClosed ? view.cables.aim(ray) : null;
    const hit: Hit | null = this.target ? { kind: 'port', id: this.target.id, dist: 0.05 } : view.pick(ray, machine.panelClosed, this.heldDef()?.category ?? null);
    view.setHoverFastener(hit?.kind === 'fastener' ? hit.id : null);
    if (!hit) {
      view.hideGhost();
      return null;
    }
    const held = this.heldDef();
    const m = state.build;
    if (hit.kind !== 'slot') view.hideGhost();
    switch (hit.kind) {
      case 'fastener': {
        const f = this.fastener(hit.id);
        if (!f) return null;
        const tight = !!m.tight[f.id];
        const lines = f.tool === tool ? [`Hold LMB \u2013 ${tight ? 'unscrew' : 'screw in'}`] : [`Needs: ${toolName(f.tool)}`];
        return { hit, name: f.label + (tight ? '' : ' (missing)'), lines, object: null };
      }
      case 'port': {
        const p = portById(m, state.parts, hit.id);
        if (!p) return null;
        const dstSrc = p.side === 'dst' ? Object.entries(m.cables).find(([, v]) => v === p.id)?.[0] : undefined;
        const connected = p.side === 'src' ? !!m.cables[p.id] : !!dstSrc;
        const lines: string[] = [];
        if (this.heldCable) {
          const r = joinEnds(m, state.parts, this.heldCable, p.id);
          lines.push(r.ok ? 'LMB \u2013 Connect' : r.reason ?? "Doesn't fit");
        } else if (connected) lines.push('LMB \u2013 Unplug');
        else lines.push(p.side === 'src' ? 'LMB \u2013 Pick up cable' : 'LMB \u2013 Plug in a cable');
        const tieSrc = p.side === 'src' ? p.id : dstSrc;
        if (!this.heldCable && tieSrc) lines.push(isTied(m, tieSrc) ? 'E \u2013 Cut the cable tie' : `E \u2013 Tie the cable down (V ties all of them)`);
        if (tool === 'loupe') lines.push(`\u{1F50D} ${loupeAt(m, state.parts, { port: p.id }) ?? 'Looks fine.'}`);
        if (tool === 'multimeter') lines.push(`\u{1F4DF} ${meterAt(m, state.parts, state.rig, { port: p.id }) ?? 'Nothing to measure here.'}`);
        return { hit, name: `${p.label} [${CONN_LABEL[p.type]}]${connected ? ' (plugged)' : ''}`, lines, object: null };
      }
      case 'slot': {
        const s = slotById(m, state.parts, hit.id);
        if (!s) return null;
        if (!held || !s.accepts.includes(held.category)) {
          view.hideGhost();
          return { hit, name: `${s.label} (empty)`, lines: [], object: null };
        }
        const res = checkMount(m, state.parts, s, held);
        view.showGhost(s, held, res.level);
        const lines = res.level === 'blocked' ? [`Won't fit: ${res.messages[0]?.text ?? ''}`] : [`LMB \u2013 Install ${held.name}`, ...res.messages.slice(0, 2).map((x) => `\u26A0 ${x.text}`)];
        return { hit, name: s.label, lines, object: null };
      }
      case 'part': {
        const uid = m.mounts[hit.id];
        const inst = uid ? state.parts[uid] : undefined;
        if (!inst) return null;
        const lines: string[] = [];
        const borrowed = isTesting(m, hit.id);
        const odd = this.d.notice(hit.id);
        if (odd) lines.push(odd);
        if (hit.id === 'mobo' && inst.stains) lines.push(`E \u2013 Wipe the coffee away (${inst.stains} left)`);
        if (hit.id === 'mobo' && tool === 'multimeter' && inst.fault === 'cmos-battery') lines.push('E \u2013 Swap the battery');
        if (!borrowed && !held && !this.heldCable && this.d.screwHints()) view.hintScrews(screwsHolding(m, state.parts, hit.id));
        if (tool === 'loupe') lines.push(`\u{1F50D} ${loupeAt(m, state.parts, { slot: hit.id }) ?? 'Looks fine.'}`);
        else if (tool === 'multimeter') lines.push(`\u{1F4DF} ${meterAt(m, state.parts, state.rig, { slot: hit.id }) ?? 'Nothing to measure here.'}`);
        else if (tool === 'psutester') lines.push(hit.id === 'psu' ? 'LMB \u2013 Test the power supply' : 'Use the tester on the power supply');
        else if (tool === 'air') lines.push(hit.id === 'cooler' ? 'LMB \u2013 Blow the dust out' : 'Only the cooler collects dust that matters');
        else if (held?.category === 'paste' && hit.id === 'cpu') lines.push('LMB \u2013 Apply thermal paste');
        else if (!held) {
          const r = canUnmount(m, state.parts, hit.id);
          if (!borrowed) lines.push(r.ok ? 'LMB \u2013 Remove' : r.reason ?? "Can't remove this yet");
          const kit = testPartName(hit.id);
          if (kit) lines.push(borrowed ? `B \u2013 Put the PC's own ${kit} back` : `B \u2013 Try your test ${kit} instead`);
        }
        return { hit, name: borrowed ? `Your test ${testPartName(hit.id)}` : getPart(inst.defId).name, lines, object: view.partObject(hit.id) };
      }
      case 'shell': {
        const c = this.caseDef();
        const lines = ['LMB drag \u2013 rotate'];
        if (hit.id !== 'shell') lines.push(hit.id === 'back' ? 'X \u2013 Take the back panel off' : panelLocked(m) ? 'Undo the 2 thumbscrews on the back, then X opens it' : 'X \u2013 Take the side panel off');
        if (!held && c) lines.push(canRemoveCase(m).ok ? 'E \u2013 Lift case off the bench' : 'Take all parts out of the case first (E)');
        return { hit, name: c ? c.name : 'Build spot', lines, object: null };
      }
    }
  }

  /** Left click on a non-fastener target. Returns true when it handled the click. */
  press(h: Hover): boolean {
    if (this.busy) return true;
    if (h.hit.kind === 'port') {
      this.clickPort(h.hit.id);
      return true;
    }
    if (this.heldCable && h.hit.kind !== 'shell') {
      this.d.toast('Click a glowing socket to connect the cable (G puts it away)');
      return true;
    }
    if (h.hit.kind === 'slot') {
      if (!this.heldDef()) return false;
      void this.install(h.hit.id);
      return true;
    }
    if (h.hit.kind === 'part') {
      const tool = this.lastTool;
      if (tool === 'loupe' || tool === 'multimeter') return true;
      if (tool === 'psutester') {
        if (h.hit.id === 'psu') this.testPsu();
        return true;
      }
      if (tool === 'air') {
        this.blowDust(h.hit.id);
        return true;
      }
      if (this.heldDef()?.category === 'paste' && h.hit.id === 'cpu') void this.applyPaste();
      else if (!this.d.state.heldId) this.remove(h.hit.id);
      return true;
    }
    return h.hit.kind === 'fastener';
  }

  private testPsu(): void {
    const { state } = this.d;
    const r = psuTest(state.build, state.parts);
    if (!r) return this.fail('No power supply installed');
    this.d.audio.clack(0.2);
    this.d.toast(`PSU tester: ${r.text}`);
  }

  private blowDust(slot: string): void {
    const inst = this.d.state.parts[this.d.state.build.mounts[slot] ?? ''];
    if (slot !== 'cooler' || !inst) return this.fail('Dust only builds up in the CPU cooler.');
    if ((inst.dust ?? 0) < 0.05) return this.d.toast('Already clean.');
    inst.dust = 0;
    this.d.audio.whoosh();
    this.d.toast('Dust blown out of the cooler.');
    this.invalidate();
  }

  private clickPort(id: string): void {
    const { state } = this.d;
    const m = state.build;
    const p = portById(m, state.parts, id);
    if (!p) return;
    if (this.heldCable) {
      const r = joinEnds(m, state.parts, this.heldCable, id);
      if (!r.ok) return this.fail(r.reason ?? "That doesn't fit");
      plug(m, r.src, r.dst);
      this.heldCable = null;
      this.d.audio.seat();
      this.invalidate();
      return;
    }
    if (state.heldId) return this.fail('Put down what you are holding first');
    const src = p.side === 'src' ? p.id : Object.entries(m.cables).find(([, v]) => v === p.id)?.[0];
    const other = src ? m.cables[src] : undefined;
    if (src && other) {
      // the clicked end comes loose, the other end stays plugged in
      if (isTied(m, src)) state.ties++;
      unplug(m, src);
      this.heldCable = p.side === 'src' ? other : src;
    } else {
      if (p.side === 'dst' && !hasFreeCable(m, state.parts, id)) return this.fail(`No free ${CONN_LABEL[p.type]} cable in this PC`);
      this.heldCable = id;
    }
    this.d.toast(`You are holding a ${CONN_LABEL[p.type]} cable. Click a glowing spot for the other end (G puts it away).`);
    this.d.audio.clack(0.15);
    this.invalidate();
  }

  /** G: let go of the cable (it hangs loose from its stub). */
  dropCable(): boolean {
    if (!this.heldCable) return false;
    this.heldCable = null;
    this.invalidate();
    return true;
  }

  /** The held cable end follows the cursor. */
  followCursor(ray: THREE.Ray, h: Hover | null): void {
    if (!this.heldCable) return this.d.view.cables.setHeld(null, null);
    const pt = ray.at(Math.max(0.1, (h?.hit.dist ?? 0.5) - 0.02), new THREE.Vector3());
    this.d.view.cables.setHeld(this.heldCable, this.d.machine.tilt.worldToLocal(pt), h?.hit.kind === 'port' ? this.target : null);
  }

  /** Does E do something special on this target (tie a cable, swap the battery, lift an empty case)? Otherwise E turns the PC. */
  hasSecondary(h: Hover): boolean {
    if (h.hit.kind === 'port') return true;
    if (h.hit.kind === 'part' && h.hit.id === 'mobo') return true;
    return h.hit.kind === 'shell' && !this.d.state.heldId && !!this.caseDef() && canRemoveCase(this.d.state.build).ok;
  }

  /** E on the case: take it off the bench. */
  secondary(h: Hover): void {
    if (this.busy) return;
    if (h.hit.kind === 'port') return this.toggleTie(h.hit.id);
    if (h.hit.kind === 'part' && h.hit.id === 'mobo') return this.wipeCoffee() ? undefined : this.swapBattery();
    if (h.hit.kind !== 'shell' || this.d.state.heldId) return;
    const m = this.d.state.build;
    if (!this.caseDef()) return;
    const ok = canRemoveCase(m);
    if (!ok.ok) return this.fail(ok.reason ?? '');
    if (panelLocked(m)) return this.fail('Undo the side panel thumbscrews first');
    const uid = removeCase(m);
    this.d.machine.setCase(null);
    if (uid) this.giveToHands(uid);
    this.d.audio.clack(0.8);
    this.invalidate();
  }

  /** B: swap the part for the shop's test part, or put the PC's own part back. No screws needed. */
  swapTest(slot: string): void {
    const { state, audio, toast, view } = this.d;
    const kit = testPartName(slot);
    if (this.busy || !state.build.mounts[slot]) return;
    if (!kit) return toast('Your test kit holds a power supply, memory, a graphics card and a drive');
    if (state.heldId || this.heldCable) return this.fail('Put down what you are holding first');
    const back = isTesting(state.build, slot);
    if (back) returnTestPart(state.build, state.parts, slot);
    else borrowTestPart(state.build, state.parts, slot, () => `p${state.nextId++}`);
    audio.clack(0.4);
    this.invalidate();
    view.pop(slot);
    setTimeout(() => audio.seat(), this.instant ? 0 : 380);
    toast(back ? `The PC's own ${kit} is back in, pushed in firmly.` : `Your test ${kit} is in. Switch the PC on: does it work now? (B puts the old one back)`);
  }

  private wipeCoffee(): boolean {
    const { state, audio, toast } = this.d;
    const board = state.parts[state.build.mounts['mobo'] ?? ''];
    if (!board || !wipeStain(board)) return false;
    audio.wipe();
    if (!board.stains) {
      audio.seat();
      toast('Spotless! The motherboard is clean and dry again.');
    }
    this.invalidate();
    return true;
  }

  private swapBattery(): void {
    const { state } = this.d;
    const inst = state.parts[state.build.mounts['mobo'] ?? ''];
    if (!inst || inst.fault !== 'cmos-battery') return this.d.toast('The CMOS battery is fine. Measure it with the multimeter first.');
    if (state.batteries <= 0) return this.fail('No spare CR2032 batteries left.');
    state.batteries--;
    inst.fault = undefined;
    this.d.audio.clack(0.2);
    this.d.toast('You swapped the CMOS battery.');
    this.invalidate();
  }

  /** Touching sensitive parts without the wrist strap risks a static zap (never nagging: only a rare, noticeable snap). */
  private esdRisk(uid: string, category: string): void {
    const { state } = this.d;
    if (state.esdOn || !['cpu', 'ram', 'gpu', 'motherboard'].includes(category)) return;
    const mul = this.d.fx().esdMul;
    if (mul <= 0 || !this.d.rng.chance(0.04 * mul)) return;
    const inst = state.parts[uid];
    if (!inst) return;
    inst.fault = 'esd-damage';
    this.d.toast('A tiny static snap jumps from your fingertip to the part. (An ESD strap would have prevented that.)');
  }

  /** V: tie down every loose cable, one satisfying click after the other. */
  async tidyAll(): Promise<void> {
    const { state, audio, toast } = this.d;
    const m = state.build;
    if (this.tying || this.heldCable || !m.caseUid) return;
    if (this.d.machine.panelClosed) return toast('Open the PC first (X)');
    const loose = Object.keys(m.cables).filter((s) => !isTied(m, s));
    if (!loose.length) return toast(Object.keys(m.cables).length ? 'All cables are already tidy' : 'There are no plugged cables to tidy');
    this.tying = true;
    for (const src of loose) {
      if (state.build !== m || !m.cables[src]) continue;
      if (state.ties <= 0) {
        this.fail('No cable ties left. You can buy more on the tablet.');
        break;
      }
      state.ties--;
      setTied(m, src, true);
      audio.clack(0.35);
      this.invalidate();
      if (!this.instant) await new Promise((r) => setTimeout(r, 130));
    }
    this.tying = false;
    if (loose.every((s) => isTied(m, s))) audio.seat();
    toast(`Cable tidiness: ${tidiness(m)}/100`);
  }

  private toggleTie(portId: string): void {
    const { state } = this.d;
    const m = state.build;
    const p = portById(m, state.parts, portId);
    if (!p) return;
    const src = p.side === 'src' ? p.id : Object.entries(m.cables).find(([, v]) => v === p.id)?.[0];
    if (!src || !m.cables[src]) return this.fail('Plug the cable in first, then tie it down');
    if (isTied(m, src)) {
      setTied(m, src, false);
      state.ties++; // ties are reusable
      this.d.audio.clack(0.2);
    } else {
      if (state.ties <= 0) return this.fail('No cable ties left. You can buy more on the tablet.');
      state.ties--;
      setTied(m, src, true);
      this.d.audio.clack(0.5);
    }
    this.d.toast(`Cable tidiness: ${tidiness(m)}/100`);
    this.invalidate();
  }

  private fail(text: string): void {
    this.d.audio.error();
    this.d.toast(text);
  }

  private giveToHands(uid: string): void {
    const inst = this.d.state.parts[uid];
    if (!inst) return;
    this.d.carry.addItem({ id: uid, kind: inst.defId, x: 0, y: 1.2, z: -3, rotY: 0 }, true);
  }

  private async run(kind: keyof typeof TITLES): Promise<number> {
    if (this.instant) return 1;
    this.busy = true;
    try {
      const s = this.d.minigameMode();
      const quick = s === 'quick' || (s === 'auto' && this.d.state.minigameWins >= this.d.fx().quickAfter);
      const q = quick ? await this.d.mg.quick(TITLES[kind]) : kind === 'cooler' ? await this.d.mg.cooler() : kind === 'paste' ? await this.d.mg.paste() : await this.d.mg.seat(kind);
      if (!quick && q >= 0.8) this.d.state.minigameWins++;
      return Math.max(q, this.d.fx().qualityFloor);
    } finally {
      this.busy = false;
    }
  }

  async install(slotId: string): Promise<void> {
    const { state, machine, carry } = this.d;
    const def = this.heldDef();
    const uid = state.heldId;
    const slot = slotById(state.build, state.parts, slotId);
    if (!def || !uid || !slot) return;
    if (!slot.accepts.includes(def.category)) return this.fail(`${def.name} does not go into the ${slot.label.toLowerCase()}`);
    const res = checkMount(state.build, state.parts, slot, def);
    if (res.level === 'blocked') return this.fail(res.messages[0]?.text ?? "It doesn't fit");
    if (slot.kind === 'case') {
      installCase(state.build, uid, state.parts);
      machine.setCase(def as CaseDef);
    } else {
      const k = slot.kind === 'cpu' ? 'cpu' : slot.kind === 'dimm' ? 'ram' : slot.kind === 'pcie' ? 'gpu' : slot.kind === 'cooler' && def.category === 'cooler' && def.kind !== 'stock' ? 'cooler' : null;
      const q = k ? await this.run(k) : 1;
      if (state.heldId !== uid) return;
      const r = mountPart(state.build, state.parts, slot.id, uid, q);
      if (r.level === 'blocked') return this.fail(r.messages[0]?.text ?? "It doesn't fit");
      this.esdRisk(uid, def.category);
    }
    carry.removeItem(uid);
    this.d.audio.seat();
    if (res.level === 'issue') this.d.toast(`Installed, but: ${res.messages[0]?.text ?? ''}`);
    this.invalidate();
  }

  remove(slotId: string): void {
    const { state } = this.d;
    if (isTesting(state.build, slotId)) return this.fail(`This is your own test part. Press B to put the PC's ${testPartName(slotId)} back first.`);
    const ok = canUnmount(state.build, state.parts, slotId);
    if (!ok.ok) return this.fail(ok.reason ?? "Can't remove this yet");
    const uid = unmountPart(state.build, state.parts, slotId);
    if (uid) this.giveToHands(uid);
    this.d.audio.clack(0.4);
    this.invalidate();
  }

  private async applyPaste(): Promise<void> {
    const { state } = this.d;
    const uid = state.heldId;
    const inst = uid ? state.parts[uid] : undefined;
    if (!uid || !inst) return;
    if (state.build.mounts['cooler']) return this.fail('Take the cooler off first');
    const q = await this.run('paste');
    state.build.paste = q;
    inst.uses = (inst.uses ?? 1) - 1;
    this.d.audio.clack(0.2);
    if (inst.uses <= 0) {
      this.d.toast('The paste tube is empty now');
      this.d.carry.removeItem(uid);
    }
    this.invalidate();
  }

  /** Called every frame while a fastener is under the cursor (or not). */
  holdUpdate(dt: number, down: boolean, h: Hover | null, tool: HotbarTool, cursorPx: { x: number; y: number }): void {
    const ring = this.d.ring;
    const f = h?.hit.kind === 'fastener' ? this.fastener(h.hit.id) : undefined;
    if (!down) {
      this.hold = null;
      this.warned = null;
      this.cool = false;
      this.lostFor = 0;
    }
    // A small slip of the mouse must not throw away the progress: keep the hold for a moment
    if (this.hold && down && !this.cool && !this.busy && (!f || f.id !== this.hold.id)) {
      this.lostFor += dt;
      if (this.lostFor < 0.25) {
        ring.hidden = false;
        ring.style.left = `${cursorPx.x}px`;
        ring.style.top = `${cursorPx.y}px`;
        return;
      }
    } else this.lostFor = 0;
    if (!f || !down || this.cool || this.busy) {
      if (!f || !down) this.hold = null;
      ring.hidden = !this.hold;
      if (!this.hold) this.d.view.setProgress(null, 0);
      return;
    }
    const m = this.d.state.build;
    const tight = !!m.tight[f.id];
    const refuse = (msg: string, slip = false): void => {
      if (this.warned !== f.id) {
        this.warned = f.id;
        if (slip) this.d.audio.slip();
        else this.d.audio.error();
        this.d.toast(msg);
      }
      this.hold = null;
      this.d.view.setProgress(null, 0);
      ring.hidden = true;
    };
    if (f.tool !== tool) return refuse(`That needs the ${toolName(f.tool)} (keys 1-4)`, true);
    const can = canSetFastener(m, this.d.state.parts, f.id, !tight);
    if (!can.ok) return refuse(can.reason ?? "That doesn't work right now");
    if (!tight && this.d.state.screwBin[f.type] <= 0) return refuse('You are out of those screws. More arrive with the marketplace.');
    if (this.hold?.id !== f.id) {
      this.hold = { id: f.id, t: 0, tick: 0 };
      this.d.audio.screwTick(0);
    }
    const dur = (f.type === 'thumb' ? 0.35 : f.type === 'standoff' ? 0.6 : 0.8) * this.d.fx().holdMul;
    this.hold.t += dt / dur;
    this.hold.tick += dt;
    if (this.hold.tick > 0.11) {
      this.hold.tick = 0;
      this.d.audio.screwTick(Math.min(1, this.hold.t));
    }
    this.d.view.setProgress(f.id, Math.min(1, this.hold.t));
    ring.hidden = false;
    ring.style.left = `${cursorPx.x}px`;
    ring.style.top = `${cursorPx.y}px`;
    ring.style.setProperty('--p', `${Math.min(1, this.hold.t) * 360}deg`);
    if (this.hold.t >= 1) {
      setFastener(m, f.id, !tight);
      this.d.state.screwBin[f.type] += tight ? 1 : -1;
      this.d.audio.screwDone(tight);
      this.hold = null;
      this.cool = true;
      this.d.view.setProgress(null, 0);
      ring.hidden = true;
      this.invalidate();
    }
  }
}
