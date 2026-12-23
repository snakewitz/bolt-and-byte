import type { PartDef } from '../sim/parts/types';

const QUALITY = ['', 'Basic', 'Solid', 'Good', 'High-end', 'Premium'] as const;
const size = (gb: number): string => (gb >= 1000 ? `${gb / 1000} TB` : `${gb} GB`);

function detail(p: PartDef): string {
  switch (p.category) {
    case 'case': return p.formFactors.includes('atx') ? 'Full-size case' : p.formFactors.includes('matx') ? 'Compact case' : 'Mini case';
    case 'cooler': return p.kind === 'aio' ? 'Water cooler' : 'Air cooler';
    case 'cpu': return `${p.cores} cores`;
    case 'ram': return `${p.gb} GB`;
    case 'gpu': return `${p.vramGb} GB`;
    case 'storage': return `${size(p.gb)} ${p.kind === 'hdd35' ? 'hard drive (slow)' : 'SSD (fast)'}`;
    case 'fan': return p.rgb ? 'With lights' : '';
    case 'paste': return `${p.uses} uses`;
    default: return '';
  }
}

/** One short line about a part that needs no technical knowledge. */
export function plainInfo(p: PartDef): string {
  return [QUALITY[p.tier], detail(p)].filter(Boolean).join(' \u00b7 ');
}
