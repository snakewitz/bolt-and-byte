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
];
