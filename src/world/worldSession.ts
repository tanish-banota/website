import { blocked, PLAYER_RADIUS, townSpawn, observatorySpawn, sceneMovement } from './collision.ts';
import { houseSpawn } from './houseLayout.ts';
import type { Point } from './collision.ts';
import type { SceneId } from './interactions.ts';

export type WorldSession = { scene: SceneId; position: Point; facing: number };
export function validSession(saved: WorldSession): WorldSession {
  const scene = saved.scene === 'observatory' || saved.scene === 'house' ? saved.scene : 'town';
  const { x, z } = saved.position;
  const { bounds, obstacles } = sceneMovement(scene);
  const valid = Number.isFinite(x) && Number.isFinite(z) && !blocked(x, z, PLAYER_RADIUS, obstacles, bounds);
  const fallback = scene === 'house' ? houseSpawn : scene === 'town' ? townSpawn : observatorySpawn;
  return { scene, position: { ...(valid ? saved.position : fallback) }, facing: valid && Number.isFinite(saved.facing) ? saved.facing : scene === 'house' ? Math.PI : 0 };
}
