import { blocked, PLAYER_RADIUS, townBounds, townObstacles, townSpawn, observatoryBounds, observatoryObstacles, observatorySpawn } from './collision.ts';
import type { Point } from './collision.ts';
import type { SceneId } from './interactions.ts';

export type WorldSession = { scene: SceneId; position: Point; facing: number };
export function validSession(saved: WorldSession): WorldSession {
  const scene = saved.scene === 'observatory' ? 'observatory' : 'town';
  const { x, z } = saved.position;
  const valid = Number.isFinite(x) && Number.isFinite(z) && !blocked(x, z, PLAYER_RADIUS,
    scene === 'town' ? townObstacles : observatoryObstacles, scene === 'town' ? townBounds : observatoryBounds);
  return { scene, position: { ...(valid ? saved.position : scene === 'town' ? townSpawn : observatorySpawn) }, facing: valid && Number.isFinite(saved.facing) ? saved.facing : 0 };
}
