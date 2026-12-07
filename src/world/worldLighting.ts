import { AmbientLight, DirectionalLight, Group, HemisphereLight, PointLight } from 'three';
import { duskLight } from './dusk.ts';
import { northLookout } from './collision.ts';

export type LightingMode = 'town' | 'lookout' | 'observatory' | 'house';
// The visible scene and preparation stage use the same rigs, including their
// owned shadow maps. No environment, material, or light rebuild on revisits.
export function createWorldLighting(mode: LightingMode) {
  if (mode === 'house') {
    const rig = new Group(); rig.name = 'WorldLighting-house';
    rig.add(new AmbientLight('#D9C9C8', 0.68), new HemisphereLight('#C9BDDD', '#896C50', 0.65));
    const key = new DirectionalLight('#F5D2A0', 1.2);
    key.position.set(-3, 8, 4); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = 0.025; key.shadow.radius = 2;
    Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 25 });
    key.shadow.camera.updateProjectionMatrix(); rig.add(key, key.target);
    for (const [x, y, z] of [[-1.5, 2, -3], [-0.7, 1.8, -2.85]]) {
      const lamp = new PointLight('#EDBC70', 1.7, 6); lamp.position.set(x, y, z); rig.add(lamp);
    }
    return rig;
  }
  const interior = mode === 'observatory';
  const rig = new Group();
  rig.name = `WorldLighting-${mode}`;
  rig.add(new AmbientLight(interior ? '#8791BB' : '#C2B9CA', interior ? 0.22 : 0.5));
  rig.add(new HemisphereLight('#A4AAD2', '#546A73', interior ? 0.38 : 0.8));
  const fill = new DirectionalLight('#8399C9', interior ? 0.38 : 0.42);
  fill.position.set(-6, 9, -5); rig.add(fill);
  const key = new DirectionalLight(interior ? '#F7D9A2' : '#F4D1A5', interior ? 0.72 : 2);
  key.name = 'WorldKeyLight';
  key.position.fromArray(interior ? [8, 14, 6] : duskLight);
  key.castShadow = true;
  key.shadow.normalBias = 0.025; key.shadow.radius = interior ? 1.6 : 2.4;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: interior ? 45 : 85 });
  key.shadow.camera.updateProjectionMatrix();
  rig.add(key, key.target);
  const points: Array<[number, number, number, number, number, string]> = interior ? [
    [1.1, 2, -2, 1.4, 4.5, '#6FCAEC'], [-2.75, 1.8, -2.9, 0.55, 3.2, '#EDBC70'], [2.75, 1.8, -2.9, 0.55, 3.2, '#EDBC70'],
  ] : mode === 'lookout' ? [[northLookout.x, 3, northLookout.z + 1, 2.4, 5, '#EDBC70']] : [
    [0, 2.5, -1.5, 3.2, 5, '#EDBC70'], [4.6, 2.5, 2.1, 3.2, 5, '#EDBC70'], [-5.95, 2.4, -3.9, 3.5, 4.5, '#EDBC70'],
  ];
  for (const [x, y, z, intensity, distance, color] of points) {
    const point = new PointLight(color, intensity, distance); point.position.set(x, y, z); rig.add(point);
  }
  return rig;
}
