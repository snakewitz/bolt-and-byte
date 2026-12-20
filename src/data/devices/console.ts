import type { DeviceType } from '../../sim/devices/types';

/** Proof of concept for a second device type: a fictional handheld console. Three parts, three faults. */
export const CONSOLE: DeviceType = {
  id: 'console',
  name: 'Pocket Console P1',
  flag: 'console',
  slots: [
    { id: 'board', label: 'Mainboard bay', role: 'board' },
    { id: 'battery', label: 'Battery bay', role: 'battery' },
    { id: 'screen', label: 'Screen frame', role: 'screen' },
  ],
  parts: [
    { id: 'con-board-p1', role: 'board', brand: 'Byteboy', name: 'Byteboy P1 mainboard', price: 45 },
    { id: 'con-batt-3000', role: 'battery', brand: 'Byteboy', name: 'Byteboy 3000 mAh battery', price: 18 },
    { id: 'con-screen-lcd', role: 'screen', brand: 'Byteboy', name: 'Byteboy 4.3" LCD screen', price: 28 },
  ],
  faults: [
    { id: 'battery-swollen', name: 'Swollen battery', role: 'battery', symptom: 'The back cover bulges and it will not turn on any more.', fix: 'Replace the battery.', effect: { screen: 'no-power', message: 'No power: the battery is swollen and delivers nothing.', works: false } },
    { id: 'screen-cracked', name: 'Cracked screen', role: 'screen', symptom: 'I dropped it. It still plays, but there are black lines across the picture.', fix: 'Replace the screen.', effect: { screen: 'glitch', message: 'Starts, but the screen shows black bars.', works: true } },
    { id: 'board-short', name: 'Shorted mainboard', role: 'board', symptom: 'It gets hot and the screen stays black.', fix: 'Replace the mainboard.', effect: { screen: 'black', message: 'Powers on, but nothing is shown and the board is hot.', works: false } },
  ],
};
