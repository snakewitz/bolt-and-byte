import type { Category } from '../parts/types';

export type SlotKind = 'case' | 'psu' | 'mobo' | 'cpu' | 'cooler' | 'dimm' | 'pcie' | 'm2' | 'bay35' | 'bay25' | 'fan';
/** How a part is rotated when installed (see game/partPose.ts). */
export type Orient = 'native' | 'board' | 'ram' | 'gpu' | 'fanTop';
export type Vec3t = readonly [number, number, number];

export interface SlotDef {
  id: string;
  kind: SlotKind;
  parent: 'bench' | 'case' | 'mobo' | 'cpu';
  accepts: Category[];
  label: string;
  /** Center in case-local meters (the bench for the 'case' slot). */
  pos: Vec3t;
  /** Pick/ghost box in case-local axes. */
  size: Vec3t;
  orient: Orient;
}

export type ToolId = 'hand' | 'ph1' | 'ph2' | 'hex';
/** Everything on the hotbar (screwdrivers plus diagnostic tools). */
export type HotbarTool = ToolId | 'air' | 'psutester' | 'esd' | 'loupe' | 'multimeter';
export type FastenerType = 'standoff' | 'mobo' | 'psu' | 'bracket' | 'm2' | 'drive' | 'fan' | 'thumb';

export interface FastenerDef {
  id: string;
  type: FastenerType;
  tool: ToolId;
  /** Slot that must hold a part for this fastener to exist (null = always). */
  requires: string | null;
  pos: Vec3t;
  /** Direction the screw head points (unit axis). */
  axis: readonly [number, number, number];
  label: string;
}

export interface MachineState {
  caseUid: string | null;
  /** slotId -> part uid */
  mounts: Record<string, string>;
  /** Fasteners that are installed/tight (absent = missing). */
  tight: Record<string, true>;
  /** 0..1 quality of the thermal paste on the CPU (null = none). */
  paste: number | null;
  /** 0..1 how well a part was seated (minigame result). */
  quality: Record<string, number>;
  /** Damage flags set by rough handling, e.g. { cpu: 'bent-pins' }. */
  damage: Record<string, string>;
  /** Plugged cables: source stub port id -> socket port id. */
  cables: Record<string, string>;
  /** Cables fastened down with a cable tie (source port id). */
  tied?: Record<string, true>;
  /** Cable (source port id) that hangs into the rear fan until it is tied down or unplugged. */
  snag?: string;
  /** Slots that hold a borrowed test part: slot id -> uid of the PC's own part, which waits in the test kit. */
  testing?: Record<string, string>;
  /** BIOS settings. */
  bios?: { xmp: boolean };
}

export type Level = 'ok' | 'issue' | 'blocked';
export interface CompatMessage {
  level: Level;
  text: string;
}
export interface CompatResult {
  level: Level;
  messages: CompatMessage[];
}
