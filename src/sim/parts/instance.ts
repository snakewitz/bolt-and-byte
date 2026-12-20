import { getPart } from '../../data/parts';
import type { PartInstance } from './types';

/** A fresh, boxed part. The uid doubles as the carriable item id. */
export function newPartInstance(uid: string, defId: string): PartInstance {
  const def = getPart(defId);
  const inst: PartInstance = { uid, defId, condition: 1, dust: 0, serial: `SN${uid.replace(/\D/g, '').padStart(6, '0')}`, origin: 'new' };
  if (def.category === 'paste') inst.uses = def.uses;
  if (def.category === 'storage') inst.sw = { os: 'none', drivers: { chipset: false, gpu: false, lan: false }, malware: false };
  return inst;
}
