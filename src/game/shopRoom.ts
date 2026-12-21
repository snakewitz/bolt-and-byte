/**
 * The whole building in one box. Entrance on the +z side, sales floor behind it (decoration for now),
 * the counter across the room at `counterZ`, everything behind the counter (smaller z) is the workshop.
 */
export const ROOM = { minX: -4, maxX: 4, minZ: -3.5, maxZ: 6, height: 3, counterZ: 1.0 };

/** Where the player stands when a new game starts: behind the counter, looking at the entrance (yaw PI = looking +z). */
export const SPAWN = { x: -0.3, z: 0.05, yaw: Math.PI };
