import type { GpuDef } from '../../sim/parts/types';

const g = (d: Omit<GpuDef, 'category' | 'name' | 'size' | 'weight'> & { tier?: GpuDef['tier'] }): GpuDef => ({
  category: 'gpu',
  name: `${d.brand} ${d.model}`,
  size: [d.lengthMm / 1000, d.slotWidth * 0.0203, 0.125],
  weight: 0.5 + d.slotWidth * 0.3,
  ...d,
  tier: d.tier ?? 3,
});

export const GPUS: GpuDef[] = [
  g({ id: 'gpu-asus-phoenix-gtx-1650', brand: 'ASUS', model: 'Phoenix GeForce GTX 1650', price: 150, chip: 'GTX 1650', vendor: 'NVIDIA', vramGb: 4, lengthMm: 193, slotWidth: 2, tdp: 75, power: [], fans: 1, color: 0x1f2126, accent: 0xe0e0e0, tier: 1 }),
  g({ id: 'gpu-asus-dual-rtx-3060', brand: 'ASUS', model: 'Dual GeForce RTX 3060 V2', price: 290, chip: 'RTX 3060', vendor: 'NVIDIA', vramGb: 12, lengthMm: 242, slotWidth: 2, tdp: 170, power: ['8pin'], fans: 2, color: 0x23252b, accent: 0x76b900, tier: 2 }),
  g({ id: 'gpu-gigabyte-rtx-4070-eagle', brand: 'Gigabyte', model: 'GeForce RTX 4070 EAGLE OC', price: 560, chip: 'RTX 4070', vendor: 'NVIDIA', vramGb: 12, lengthMm: 261, slotWidth: 3, tdp: 200, power: ['12vhpwr'], fans: 3, color: 0x1d1f24, accent: 0x76b900, tier: 4 }),
  g({ id: 'gpu-xfx-rx-6600-swft210', brand: 'XFX', model: 'Speedster SWFT 210 Radeon RX 6600', price: 210, chip: 'RX 6600', vendor: 'AMD', vramGb: 8, lengthMm: 218, slotWidth: 2, tdp: 132, power: ['8pin'], fans: 2, color: 0x2a2224, accent: 0xe4202c, tier: 2 }),
  g({ id: 'gpu-sapphire-pulse-rx-7800-xt', brand: 'Sapphire', model: 'PULSE Radeon RX 7800 XT', price: 500, chip: 'RX 7800 XT', vendor: 'AMD', vramGb: 16, lengthMm: 280, slotWidth: 3, tdp: 263, power: ['8pin', '8pin'], fans: 2, color: 0x1c1d22, accent: 0xe4202c, tier: 4 }),
  g({ id: 'gpu-msi-gt-1030', brand: 'MSI', model: 'GeForce GT 1030 2GD4 LP OC', price: 90, chip: 'GT 1030', vendor: 'NVIDIA', vramGb: 2, lengthMm: 145, slotWidth: 2, tdp: 30, power: [], fans: 1, color: 0x1f2024, accent: 0xd8232a, tier: 1 }),
  g({ id: 'gpu-gigabyte-gtx-1660-super', brand: 'Gigabyte', model: 'GeForce GTX 1660 SUPER OC', price: 200, chip: 'GTX 1660 Super', vendor: 'NVIDIA', vramGb: 6, lengthMm: 232, slotWidth: 2, tdp: 125, power: ['8pin'], fans: 2, color: 0x202227, accent: 0xff7a00, tier: 2 }),
  g({ id: 'gpu-msi-rtx-3050-ventus', brand: 'MSI', model: 'GeForce RTX 3050 VENTUS 2X', price: 230, chip: 'RTX 3050', vendor: 'NVIDIA', vramGb: 8, lengthMm: 235, slotWidth: 2, tdp: 130, power: ['8pin'], fans: 2, color: 0x1d1e22, accent: 0xd8232a, tier: 2 }),
  g({ id: 'gpu-evga-rtx-3070-xc3', brand: 'EVGA', model: 'GeForce RTX 3070 XC3', price: 450, chip: 'RTX 3070', vendor: 'NVIDIA', vramGb: 8, lengthMm: 285, slotWidth: 2, tdp: 220, power: ['8pin','8pin'], fans: 3, color: 0x1c1d21, accent: 0x76b900, tier: 3 }),
  g({ id: 'gpu-asus-dual-rtx-4060', brand: 'ASUS', model: 'Dual GeForce RTX 4060', price: 300, chip: 'RTX 4060', vendor: 'NVIDIA', vramGb: 8, lengthMm: 227, slotWidth: 2, tdp: 115, power: ['8pin'], fans: 2, color: 0x202226, accent: 0x76b900, tier: 3 }),
  g({ id: 'gpu-msi-rtx-4060-ti-ventus', brand: 'MSI', model: 'GeForce RTX 4060 Ti VENTUS 2X', price: 400, chip: 'RTX 4060 Ti', vendor: 'NVIDIA', vramGb: 8, lengthMm: 247, slotWidth: 2, tdp: 160, power: ['8pin'], fans: 2, color: 0x1d1e22, accent: 0xd8232a, tier: 3 }),
  g({ id: 'gpu-asus-tuf-rtx-4080', brand: 'ASUS', model: 'TUF Gaming GeForce RTX 4080', price: 1100, chip: 'RTX 4080', vendor: 'NVIDIA', vramGb: 16, lengthMm: 348, slotWidth: 3, tdp: 320, power: ['12vhpwr'], fans: 3, color: 0x1b1c20, accent: 0xf0b400, tier: 5 }),
  g({ id: 'gpu-sapphire-nitro-rx-580', brand: 'Sapphire', model: 'NITRO+ Radeon RX 580', price: 110, chip: 'RX 580', vendor: 'AMD', vramGb: 8, lengthMm: 270, slotWidth: 2, tdp: 185, power: ['8pin'], fans: 2, color: 0x1c1d22, accent: 0xe4202c, tier: 1 }),
  g({ id: 'gpu-powercolor-rx-6700-xt-fighter', brand: 'PowerColor', model: 'Fighter Radeon RX 6700 XT', price: 340, chip: 'RX 6700 XT', vendor: 'AMD', vramGb: 12, lengthMm: 265, slotWidth: 2, tdp: 230, power: ['8pin','8pin'], fans: 2, color: 0x24262b, accent: 0xe4202c, tier: 3 }),
  g({ id: 'gpu-xfx-rx-7600-speedster', brand: 'XFX', model: 'Speedster SWFT 210 Radeon RX 7600', price: 260, chip: 'RX 7600', vendor: 'AMD', vramGb: 8, lengthMm: 222, slotWidth: 2, tdp: 165, power: ['8pin'], fans: 2, color: 0x2a2224, accent: 0xe4202c, tier: 2 }),
  g({ id: 'gpu-sapphire-nitro-rx-7900-xtx', brand: 'Sapphire', model: 'NITRO+ Radeon RX 7900 XTX', price: 950, chip: 'RX 7900 XTX', vendor: 'AMD', vramGb: 24, lengthMm: 320, slotWidth: 3, tdp: 355, power: ['8pin','8pin','8pin'], fans: 3, color: 0x16171b, accent: 0xe4202c, tier: 5 }),
];
