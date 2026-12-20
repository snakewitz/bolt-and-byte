import { registerDevice } from '../../sim/devices/device';
import { CONSOLE } from './console';

/** Add a new device type here (one import + one register call). */
export const DEVICE_TYPES = [CONSOLE];
for (const t of DEVICE_TYPES) registerDevice(t);
