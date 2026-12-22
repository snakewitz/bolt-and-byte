import * as THREE from 'three';
import { canvasTexture, glow, type ShopKit } from './shopKit';
import { ROOM } from './shopRoom';
import { Builder } from './models/atlas';
import { buildWorkbench } from './models/benchModel';
import { organizer } from './shopBins';
import { PrintSheet, type ShopPens } from './shopShapes';
import { buildDesk, buildLeftWall } from './shopLeft';
import { buildShelving, buildWallShelf } from './shopShelves';
import { buildTestStation } from './shopTestStation';
import { buildTools } from './shopTools';

/** Everything behind the counter: workbench, test station, tool wall, drawers, shelves, desk. */
export function buildWorkshop(kit: ShopKit): void {
  const pens: ShopPens = { b: new Builder(), prints: new PrintSheet() };
  const { minZ } = ROOM;
  const { group, interactables } = kit;

  const bench = buildWorkbench(kit);
  interactables.push({ id: 'workbench', name: 'Workbench', object: bench });
  buildWallShelf(kit, pens);
  kit.box(2.8, 0.006, 0.012, 2.0, 2.2805, -3.152, glow(0xc04dff, 2), { cast: false, occlude: false });

  const clear = new THREE.MeshStandardMaterial({ color: 0xdff1f7, roughness: 0.08, transparent: true, opacity: 0.15, depthWrite: false });
  interactables.push({ id: 'test-station', name: 'Test station', object: buildTestStation(kit, pens, clear) });

  // Tool wall: perforated steel board with real tools on hooks, cans on the ledge below
  const holes = (bump: boolean): THREE.CanvasTexture => canvasTexture(256, 256, (g) => {
    g.fillStyle = bump ? '#808080' : '#ffffff'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const [cx, cy] = [x * 64 + 32, y * 64 + 32];
      g.fillStyle = bump ? '#000' : '#17191c'; g.beginPath(); g.arc(cx, cy, 7.5, 0, 7); g.fill();
      if (!bump) { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.stroke(); }
    }
  }, [1, 1]);
  const peg = new THREE.MeshStandardMaterial({ color: 0x65717d, map: holes(false), bumpMap: holes(true), bumpScale: 1.5, roughness: 0.5, metalness: 0.15 });
  kit.box(1.6, 1.0, 0.03, -0.55, 1.75, minZ + 0.02, peg, { cast: false, tile: 0.1, r: 0.004 });
  kit.ghost(0.5, 0.03, 0.12, -0.55, 1.22, minZ + 0.08);
  buildTools(pens, -0.55, 1.75, minZ + 0.035, -0.55, 1.22, minZ + 0.08);

  // Parts organizer over the test station
  kit.ghost(1.5, 0.75, 0.2, -2.6, 1.95, minZ + 0.1);
  for (const g of organizer(pens.b, pens.prints, -2.6, 1.95, minZ)) kit.add(g, clear, false);

  buildLeftWall(kit, pens, clear);
  interactables.push({ id: 'shop-computer', name: 'Shop computer', object: buildDesk(kit, pens) });
  buildShelving(kit, pens);
  pens.prints.flush((g, m, cast) => kit.add(g, m, cast));
  group.add(pens.b.build());
}
