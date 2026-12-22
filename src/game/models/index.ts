import * as THREE from 'three';
import type { PartDef } from '../../sim/parts/types';
import { buildCaseItem } from './caseModel';
import { cloneModel } from './kit';
import { buildCooler } from './coolers';
import { buildStorage } from './drives';
import { buildFan } from './fans';
import { buildPaste } from './paste';
import { buildPsu } from './psu';
import { buildBoard } from './board';
import { buildGpu } from './gpu';
import { buildCpu } from './cpu';
import { buildRam } from './ram';

function build(d: PartDef): THREE.Object3D {
  switch (d.category) {
    case 'case': return buildCaseItem(d);
    case 'psu': return buildPsu(d);
    case 'motherboard': return buildBoard(d);
    case 'cpu': return buildCpu(d);
    case 'cooler': return buildCooler(d);
    case 'ram': return buildRam(d);
    case 'gpu': return buildGpu(d);
    case 'storage': return buildStorage(d);
    case 'fan': return buildFan(d);
    case 'paste': return buildPaste(d);
  }
}

/**
 * Part model factory. Procedural models are built once per part id and cloned.
 * Optional override: put `public/models/<partId>.glb` next to the game; it replaces the procedural model
 * for parts created after it finished loading.
 */
export class PartModels {
  private templates = new Map<string, THREE.Object3D>();
  private probed = new Set<string>();

  get(def: PartDef): THREE.Object3D {
    let t = this.templates.get(def.id);
    if (!t) {
      t = build(def);
      this.templates.set(def.id, t);
      void this.probeOverride(def.id);
    }
    return cloneModel(t);
  }

  private async probeOverride(id: string): Promise<void> {
    if (this.probed.has(id)) return;
    this.probed.add(id);
    const url = `${import.meta.env.BASE_URL}models/${id}.glb`;
    try {
      const head = await fetch(url, { method: 'HEAD' });
      if (!head.ok || !(head.headers.get('content-type') ?? '').includes('model')) return;
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
      const gltf = await new GLTFLoader().loadAsync(url);
      this.templates.set(id, gltf.scene);
    } catch {
      /* no override available */
    }
  }
}
