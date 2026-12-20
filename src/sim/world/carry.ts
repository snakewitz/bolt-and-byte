import type { ItemKindDef } from './placement';

/** Walk speed multiplier while carrying (1 = unencumbered). */
export function carrySpeedFactor(kind: ItemKindDef | undefined): number {
  if (!kind) return 1;
  if (kind.twoHanded) return 0.6;
  return 1 - Math.min(kind.weight, 5) * 0.02;
}

/** Only one main item can be held at a time. */
export function canPickUp(heldId: string | null): boolean {
  return heldId === null;
}

/** Pick-up needs the item to be within arm's reach (distance from the eye, meters). */
export function inReach(distance: number, reach = 2.6): boolean {
  return distance <= reach;
}
