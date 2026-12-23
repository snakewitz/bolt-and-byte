import * as THREE from 'three';

/** How dark the rest of the picture gets while a cable is in the hand. */
const DIM = 0.42;

const top = new Map<THREE.Material, THREE.Material>();
/** Copy of a material that is drawn over everything else, so nothing can hide it. */
export function onTop(m: THREE.Material): THREE.Material {
  let t = top.get(m);
  if (!t) {
    t = m.clone();
    t.transparent = true; // sorted after all solid things
    t.depthTest = false;
    t.depthWrite = false;
    top.set(m, t);
  }
  return t;
}

/** Everything but the matching cable ends fades back while a cable is in the hand. */
export class Dimmer {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  active = false;

  constructor() {
    const mat = new THREE.ShaderMaterial({
      uniforms: { a: { value: 0 } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform float a; void main() { gl_FragColor = vec4(0.015, 0.02, 0.03, a); }',
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.mesh.visible = false;
  }

  tick(dt: number): void {
    const a = this.mesh.material.uniforms['a']!;
    a.value += ((this.active ? DIM : 0) - a.value) * (1 - Math.exp(-7 * dt));
    this.mesh.visible = a.value > 0.01;
  }
}

export interface Target {
  id: string;
  pos: THREE.Vector3;
  axis: THREE.Vector3;
}

const v = new THREE.Vector3();
/** The matching cable end nearest to the aim line. Generous on purpose: aiming roughly at it is enough, whatever is in the way. */
export function magnet(targets: readonly Target[], toWorld: THREE.Matrix4, ray: THREE.Ray): Target | null {
  const cone = targets.length > 1 ? 0.11 : 0.16;
  let best: Target | null = null;
  let bd = Infinity;
  for (const t of targets) {
    v.copy(t.pos).applyMatrix4(toWorld);
    const along = v.sub(ray.origin).dot(ray.direction);
    if (along <= 0) continue;
    const d = ray.distanceToPoint(v.add(ray.origin)) / along;
    if (d < cone && d < bd) {
      bd = d;
      best = t;
    }
  }
  return best;
}
