/** What a person notices without any tool: sounds, smells, smoke, fans that move oddly. Pure rules; game/faultFx.ts and game/pcSounds.ts show and play them. */
import type { BootResult } from '../boot/boot';
import { getPart } from '../../data/parts';
import type { Parts } from '../machine/layout';
import { snagged } from '../machine/tidy';
import type { MachineState } from '../machine/types';
import type { StorageDef } from '../parts/types';

export type SenseKind = 'grind' | 'rattle' | 'tick' | 'whine' | 'click' | 'fizz' | 'smoke' | 'coffee';

export interface Sense {
  kind: SenseKind;
  /** Where it comes from (slot id). */
  slot: string;
  text: string;
}

/** Everything odd about this PC, whether it is running right now or not. A healthy PC gives an empty list. */
export function senses(m: MachineState, parts: Parts): Sense[] {
  const out: Sense[] = [];
  for (const [slot, uid] of Object.entries(m.mounts)) {
    const inst = parts[uid];
    if (!inst) continue;
    const add = (kind: SenseKind, text: string): void => void out.push({ kind, slot, text });
    switch (inst.fault) {
      case 'fan-dead': if (m.cables['cooler:fan']) add('grind', 'Grrrk... The fan on the processor cooler grinds and only twitches.'); break;
      case 'fan-rattle': if (m.cables[`fan:${slot}`]) add('rattle', 'Klackklackklack... One of the case fans rattles.'); break;
      case 'psu-weak': add('whine', 'Eeeeee... The power supply whines.'); break;
      case 'bulging-caps': add('fizz', 'Pssss... Something fizzes faintly on the motherboard.'); break;
      case 'vrm-burnt': add('smoke', 'A thin wisp of smoke rises from the motherboard. It smells burnt.'); break;
      case 'gpu-short': add('smoke', 'A click and a puff of smoke from the graphics card. It smells burnt.'); break;
      case 'coffee': add('coffee', 'Hmm, it smells like coffee in here.'); break;
      case 'ssd-dead':
      case 'drive-worn': if ((getPart(inst.defId) as StorageDef).kind === 'hdd35') add('click', 'Tack... tack... The hard drive clicks.'); break;
      default: break;
    }
  }
  if (snagged(m)) out.push({ kind: 'tick', slot: 'fan-rear-0', text: 'Trrrrrr... A fan at the back hits something with every turn.' });
  return out;
}

export type FanMode = 'spin' | 'still' | 'twitch' | 'wobble';

/** How the fans of the part in `slot` move while the PC runs. */
export function fanMode(m: MachineState, parts: Parts, slot: string, res: BootResult | null): FanMode {
  if (!res?.powered) return 'still';
  const fault = parts[m.mounts[slot] ?? '']?.fault;
  if (slot === 'cooler') return !m.cables['cooler:fan'] ? 'still' : fault === 'fan-dead' ? 'twitch' : 'spin';
  if (slot === 'pcie-0') return res.leds.vga ? 'still' : 'spin';
  if (slot.startsWith('fan-')) return !m.cables[`fan:${slot}`] ? 'still' : fault === 'fan-rattle' ? 'wobble' : 'spin';
  return 'spin';
}

/** Plain words for the lit fault light on the motherboard. */
export function boardLight(res: BootResult | null): { led: 'cpu' | 'dram' | 'vga' | 'boot'; label: string; text: string } | null {
  if (!res) return null;
  const l = res.leds;
  if (l.cpu) return { led: 'cpu', label: 'CPU', text: 'The CPU light is on: something is wrong with the processor or its power cable.' };
  if (l.dram) return { led: 'dram', label: 'RAM', text: 'The RAM light is on: something is wrong with the memory.' };
  if (l.vga) return { led: 'vga', label: 'GRAPHICS', text: 'The GRAPHICS light is on: something is wrong with the graphics card.' };
  if (l.boot) return { led: 'boot', label: 'DRIVE', text: 'The DRIVE light is on: the PC finds nothing to start from.' };
  return null;
}
