import * as THREE from 'three';
import type { FaultId } from '../data/faults';
import { Rng } from '../sim/core/rng';
import { isShopOpen, MINUTES_PER_DAY, minuteOfDay, OPEN_MINUTE } from '../sim/core/time';
import type { SaveGame } from '../sim/core/save';
import { TRAIT_LABEL, DIAGNOSIS_FEE, evaluateQuote, generateJob, faultApplies, faultPresent, isRepaired, level, quoteTotal, settle, type Job, type Quote, type Settlement } from '../sim/jobs/jobs';
import { randomPc } from '../sim/jobs/randomPc';
import { newMachine } from '../sim/machine/machine';
import { tidiness } from '../sim/machine/tidy';
import { testingSlots, testPartName } from '../sim/diag/testKit';
import type { Effects } from '../sim/progress/progress';
import type { CustomerDialog } from '../ui/customerDialog';
import type { AudioManager } from './audio';
import type { CarryController } from './carry';
import type { InteractionSystem } from './interaction';
import { Person } from './models/person';

export interface JobDeps {
  state: SaveGame;
  rng: Rng;
  scene: THREE.Scene;
  interaction: InteractionSystem;
  carry: CarryController;
  dialog: CustomerDialog;
  audio: AudioManager;
  toast: (t: string) => void;
  /** Rebuild the bench after the machine was replaced. */
  reloadBench: () => void;
  fx: () => Effects;
  /** Tell the game a dialog opened/closed (frees the mouse). */
  dialogOpen: (open: boolean) => void;
  /** Test mode: keep a PC with a random fault on the workbench. */
  testPc: () => boolean;
}

const DOOR = new THREE.Vector2(0, 5.6);
const COUNTER_SPOT = new THREE.Vector2(-1.5, 2.1);
const SPEED = 1.5;

type NpcMode = 'entering' | 'waiting' | 'leaving';

/** Customers: arrivals, the walking NPC, the offer / pickup dialogs, quotes, payout. Rules live in sim/jobs. */
export class JobController {
  private npc: Person | null = null;
  private camera: THREE.Object3D | undefined;
  private npcMode: NpcMode = 'waiting';

  constructor(private d: JobDeps) {
    const s = d.state;
    // Restore the visible customer after loading a save.
    if (s.job && (s.job.state === 'offered' || (s.job.state === 'waiting-pickup' && s.job.returnAt !== null && s.gameMinutes >= s.job.returnAt))) this.spawnNpc(s.job, COUNTER_SPOT.x, COUNTER_SPOT.y, 'waiting');
  }

  private nextUid = (): string => `p${this.d.state.nextId++}`;

  /** True while a customer stands at the counter waiting to be talked to. */
  get waiting(): boolean {
    return !!this.npc && this.npcMode === 'waiting';
  }

  stats(): { xp: number; level: number; rating: number | null; done: number } {
    const s = this.d.state;
    const r = s.ratings.slice(-10);
    return { xp: s.xp, level: level(s.xp), rating: r.length ? r.reduce((a, b) => a + b, 0) / r.length : null, done: s.jobsDone };
  }

  // ---- customer figure ---------------------------------------------------

  /** The figure of a customer; the same customer always looks the same. */
  makePerson(customer: Job['customer']): Person {
    return new Person(customer);
  }

  private spawnNpc(job: Job, x: number, z: number, mode: NpcMode): void {
    this.removeNpc();
    const g = this.makePerson(job.customer);
    g.place(x, z, mode === 'waiting' ? Math.PI : Math.atan2(COUNTER_SPOT.x - x, COUNTER_SPOT.y - z));
    this.d.scene.add(g.group);
    this.npc = g;
    this.npcMode = mode;
    if (mode === 'waiting') this.registerTalk();
  }

  private registerTalk(): void {
    if (!this.npc) return;
    this.d.interaction.register({
      id: 'customer',
      name: this.d.state.job ? this.d.state.job.customer.name : 'Customer',
      object: this.npc.group,
      range: 3.2,
      modes: ['fps'],
      actions: [{ key: 'E', label: 'Talk', modes: ['fps'], run: () => this.talk() }],
    });
  }

  private removeNpc(): void {
    if (!this.npc) return;
    this.d.interaction.unregister('customer');
    this.d.scene.remove(this.npc.group);
    this.npc.dispose();
    this.npc = null;
  }

  private leave(): void {
    if (!this.npc) return;
    this.d.interaction.unregister('customer');
    this.npcMode = 'leaving';
  }

  private walk(dt: number, tx: number, tz: number): boolean {
    const p = this.npc!.group.position;
    const dx = tx - p.x;
    const dz = tz - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return true;
    // Turn first, then walk: nobody slides sideways
    const off = this.npc!.turnTo(Math.atan2(dx, dz), dt);
    const step = Math.min(dist, SPEED * dt * Math.max(0, 1 - off / 1.2));
    p.x += (dx / dist) * step;
    p.z += (dz / dist) * step;
    return step >= dist;
  }

  /** Waiting customers face the counter, or the player when they are being talked to from another side. */
  private face(dt: number): void {
    const n = this.npc!;
    this.camera ??= this.d.scene.children.find((o) => (o as THREE.Camera).isCamera);
    const eye = this.npcMode === 'waiting' ? this.camera?.position ?? null : null;
    if (eye) {
      const p = n.group.position;
      const to = Math.atan2(eye.x - p.x, eye.z - p.z);
      const front = Math.cos(to - Math.PI) > -0.1; // player roughly on the counter side
      n.turnTo(this.d.dialog.visible || !front ? to : Math.PI, dt, 5);
    }
    n.update(dt, eye);
  }

  // ---- per-frame ----------------------------------------------------------

  private emptyFor = 0;
  /** Case of the previous customer, so two in a row never bring the same one. */
  private lastCase: string | undefined;

  /** Test mode: a fresh broken PC appears whenever the workbench is empty. */
  private testBench(dt: number): void {
    const s = this.d.state;
    if (this.npc) this.removeNpc();
    if (s.build.caseUid) {
      this.emptyFor = 0;
      return;
    }
    this.emptyFor += dt;
    if (this.emptyFor < 1.5) return;
    this.emptyFor = 0;
    const g = generateJob(this.d.rng, Math.min(3, level(s.xp)), this.nextUid, s.gameMinutes, ++s.jobNo, { regulars: s.regulars, avoidCase: this.lastCase });
    this.lastCase = g.parts[g.machine.caseUid!]?.defId;
    Object.assign(s.parts, g.parts);
    s.build = g.machine;
    g.job.state = 'diagnosing';
    s.job = g.job;
    s.offer = null;
    s.hintCharges = this.d.fx().hintCharges;
    this.d.reloadBench();
    this.d.toast('Test PC on the workbench. Find the fault! (Tab: ticket)');
  }

  update(dt: number): void {
    const s = this.d.state;
    if (this.d.testPc()) {
      this.testBench(dt);
      return;
    }
    if (this.npc) {
      if (this.npcMode === 'entering' && this.walk(dt, COUNTER_SPOT.x, COUNTER_SPOT.y)) {
        this.npcMode = 'waiting';
        this.registerTalk();
        this.d.audio.bell();
      } else if (this.npcMode === 'leaving' && this.walk(dt, DOOR.x, DOOR.y)) this.removeNpc();
      if (this.npc) this.face(dt);
    }
    if (this.npc) return;
    const job = s.job;
    if (!job) {
      if (isShopOpen(s.gameMinutes) && s.gameMinutes >= s.nextArrival) this.arrive();
    } else if (job.state === 'waiting-pickup' && job.returnAt !== null && s.gameMinutes >= job.returnAt) {
      this.spawnNpc(job, DOOR.x, DOOR.y, 'entering');
      this.d.audio.bell();
      this.d.toast(`${job.customer.name} is back to pick up the PC`);
    }
  }

  private arrive(): void {
    const s = this.d.state;
    const tier = Math.min(3, level(s.xp));
    const g = generateJob(this.d.rng, tier, this.nextUid, s.gameMinutes, ++s.jobNo, { regulars: s.regulars, avoidCase: this.lastCase });
    this.lastCase = g.parts[g.machine.caseUid!]?.defId;
    g.job.budget = Math.round(g.job.budget * this.d.fx().budgetMul);
    s.job = g.job;
    s.offer = { machine: g.machine, parts: g.parts };
    this.spawnNpc(g.job, DOOR.x, DOOR.y, 'entering');
    this.d.audio.bell();
    this.d.toast(`${g.job.customer.name} walks into the shop`);
  }

  // ---- dialogs ------------------------------------------------------------

  /** E on the waiting customer. */
  talk(): void {
    const s = this.d.state;
    const job = s.job;
    if (!job) return;
    this.d.dialogOpen(true);
    const dlg = this.d.dialog;
    const c = job.customer;
    this.npc?.talk();
    if (job.state === 'offered') {
      dlg.show(c.name, c.color, `${job.symptom} Can you take a look?`, [
        { label: 'Accept job', run: () => this.accept() },
        { label: 'Decline', run: () => this.decline() },
      ], [job.returning ? 'Back again: a regular customer.' : '', TRAIT_LABEL[job.trait ?? 'normal'], `Diagnosis fee $${DIAGNOSIS_FEE}. Your workbench must be empty so the PC fits.`].filter(Boolean).join(' \u00b7 '));
    } else if (job.state === 'waiting-pickup') {
      const repaired = this.repaired();
      const st = this.adjusted(settle(job, repaired, (s.gameMinutes - job.startedAt) / 60, tidiness(s.build)));
      dlg.show(c.name, c.color, st.text, [{ label: `Collect $${st.pay + st.tip}`, run: () => this.collect(repaired) }], repaired ? `Rating ${st.rating}/5${st.tip ? ` \u00b7 tip $${st.tip}` : ''} \u00b7 +${st.xp} XP` : `Rating ${st.rating}/5 \u00b7 +${st.xp} XP`);
    }
  }

  /** Perks and upgrades: bigger tips, more XP. */
  private adjusted(st: Settlement): Settlement {
    const fx = this.d.fx();
    return { ...st, tip: Math.round(st.tip * fx.tipMul), xp: Math.round(st.xp * fx.xpMul) };
  }

  private nextGap(): number {
    const [a, b] = this.d.fx().arrival;
    return this.d.rng.int(a, b);
  }

  private hideDlg(): void {
    this.d.dialog.hide();
    this.d.dialogOpen(false);
  }

  /** Escape / click-away closes the dialog without choosing. */
  cancelDialog(): void {
    this.hideDlg();
  }

  private repaired(): boolean {
    const s = this.d.state;
    return !!s.build.caseUid && isRepaired(s.build, s.parts);
  }

  private accept(): void {
    const s = this.d.state;
    const job = s.job;
    const offer = s.offer;
    if (!job || !offer) return;
    if (s.build.caseUid) {
      this.hideDlg();
      this.d.toast('Clear your workbench first (take the case off the bench), then talk to the customer again');
      return;
    }
    Object.assign(s.parts, offer.parts);
    s.build = offer.machine;
    s.offer = null;
    job.state = 'diagnosing';
    s.hintCharges = this.d.fx().hintCharges;
    this.d.reloadBench();
    this.hideDlg();
    this.leave();
    this.d.toast("The customer's PC is on your workbench. Open the tablet (Tab) for the ticket.");
  }

  private decline(): void {
    const s = this.d.state;
    s.job = null;
    s.offer = null;
    s.nextArrival = s.gameMinutes + this.nextGap();
    this.hideDlg();
    this.leave();
  }

  private collect(repaired: boolean): void {
    const s = this.d.state;
    const job = s.job;
    if (!job) return;
    const st = this.adjusted(settle(job, repaired, (s.gameMinutes - job.startedAt) / 60, tidiness(s.build)));
    const before = level(s.xp);
    s.money += st.pay + st.tip;
    s.xp += st.xp;
    s.ratings.push(st.rating);
    if (st.rating >= 4 && !s.regulars.includes(job.customer.name) && s.regulars.length < 12) s.regulars.push(job.customer.name);
    s.jobsDone++;
    this.d.toast(`Paid $${st.pay + st.tip}  \u00b7  +${st.xp} XP`);
    if (level(s.xp) > before) this.d.toast(`Level up! You are now level ${level(s.xp)}`);
    this.finish(job);
    this.hideDlg();
    this.leave();
  }

  /** The customer takes their PC (and everything that belonged to it) away. */
  private finish(job: Job): void {
    const s = this.d.state;
    const drop = new Set<string>(job.uids);
    if (s.build.caseUid) drop.add(s.build.caseUid);
    for (const uid of Object.values(s.build.mounts)) drop.add(uid);
    for (const uid of drop) {
      const loose = s.items.some((i) => i.id === uid);
      const scrap = loose && !!s.parts[uid]?.fault && !(s.build.caseUid === uid || Object.values(s.build.mounts).includes(uid));
      if (scrap) {
        s.parts[uid]!.origin = 'used'; // the customer leaves the broken part behind: sell it as scrap or use it for swap tests
        continue;
      }
      if (loose) this.d.carry.removeItem(uid);
      delete s.parts[uid];
    }
    s.build = newMachine();
    this.d.reloadBench();
    s.job = null;
    s.nextArrival = s.gameMinutes + this.nextGap();
  }

  // ---- tablet actions -------------------------------------------------------

  sendQuote(q: Quote): string {
    const job = this.d.state.job;
    if (!job || job.state !== 'diagnosing') return 'There is nothing to quote right now.';
    if (!(q.price > 0)) return 'Enter a price first.';
    const r = evaluateQuote(job, q);
    job.rounds = (job.rounds ?? 0) + 1;
    job.lastReply = r.text;
    if (r.accept) {
      job.quote = q;
      job.state = 'repairing';
      job.counter = undefined;
      return `${job.customer.name}: ${r.text} (deal at $${quoteTotal(q)})`;
    }
    if (r.leave) {
      this.finish(job);
      return `${job.customer.name}: ${r.text}`;
    }
    job.counter = r.counter ?? undefined;
    return `${job.customer.name}: ${r.text}`;
  }

  notify(): string {
    const s = this.d.state;
    const job = s.job;
    if (!job || job.state !== 'repairing') return 'Nothing to notify.';
    const lent = testingSlots(s.build);
    if (lent.length) return `Your test ${testPartName(lent[0]!)} is still in the PC. Point at it and press B first.`;
    job.state = 'waiting-pickup';
    job.returnAt = s.gameMinutes + 30;
    return `${job.customer.name} will be back in about 30 minutes.`;
  }

  /** Spend a hint charge: shows the knowledge-base entry for the first fault. */
  useHint(): string {
    const s = this.d.state;
    const job = s.job;
    if (!job || job.state === 'offered' || s.hintCharges <= 0) return 'No hint charges left.';
    s.hintCharges--;
    job.hinted = true;
    return 'The hint is on your ticket now.';
  }

  /** Faults the hints should talk about: the ones that are still in the PC (the last one stays until the job is over). */
  hintFaults(): FaultId[] {
    const s = this.d.state;
    if (!s.job || s.job.state === 'offered') return [];
    const left = s.job.faults.filter((f) => faultPresent(f, s.build, s.parts));
    return left.length || this.repaired() ? left : s.job.faults.slice(-1);
  }

  /** Test hook: a random PC with exactly this fault on the workbench. */
  faultPc(fault: FaultId, seed: number): void {
    const s = this.d.state;
    for (let i = seed; ; i++) {
      if (!faultApplies(fault, randomPc(new Rng(i), 1 + (i % 3)))) continue;
      const g = generateJob(new Rng(i), 1 + (i % 3), this.nextUid, s.gameMinutes, 1, { faults: [fault] });
      Object.assign(s.parts, g.parts);
      s.build = g.machine;
      s.job = { ...g.job, state: 'diagnosing' };
      return this.d.reloadBench();
    }
  }

  skip(): string {
    const s = this.d.state;
    const job = s.job;
    if (job?.state === 'waiting-pickup' && job.returnAt !== null) {
      s.gameMinutes = Math.max(s.gameMinutes, job.returnAt);
      return 'Time passes...';
    }
    if (!job) {
      let t = Math.max(s.gameMinutes, s.nextArrival);
      if (!isShopOpen(t)) t = t - minuteOfDay(t) + (minuteOfDay(t) >= OPEN_MINUTE ? MINUTES_PER_DAY : 0) + OPEN_MINUTE;
      s.gameMinutes = t;
      return 'Time passes...';
    }
    if (job.state === 'offered') return 'A customer is waiting at the counter.';
    s.gameMinutes += 30;
    return '30 minutes pass...';
  }
}
