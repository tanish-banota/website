import { useEffect, useLayoutEffect, useState } from 'react';
import { useGLTF } from '@react-three/drei';
import { Box3, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import type { Group } from 'three';
import { measureWork } from './preparationDiagnostics';

const moonFile = `${import.meta.env.BASE_URL}models/majoras-moon.glb`;

export function SketchfabMoon({ position, onReady }: { position: [number, number, number]; onReady: () => void }) {
  const { scene } = useGLTF(moonFile);
  const [model, setModel] = useState<Group | null>(null);
  useLayoutEffect(() => {
    const copy = measureWork('instance.moon.clone', () => scene.clone(true));
    const ownedMaterials = new Map<MeshStandardMaterial, MeshStandardMaterial>();
    try {
      const bounds = measureWork('instance.moon.bounds', () => new Box3().setFromObject(copy));
      const center = bounds.getCenter(new Vector3());
      const size = bounds.getSize(new Vector3());
      const scale = 8.5 / Math.max(size.x, size.y, size.z);
      copy.scale.setScalar(scale);
      copy.position.copy(center).multiplyScalar(-scale);
      copy.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        object.castShadow = false;
        object.receiveShadow = false;
        if (object.material instanceof MeshStandardMaterial) {
          let material = ownedMaterials.get(object.material);
          if (!material) {
            material = object.material.clone();
            ownedMaterials.set(object.material, material);
            material.emissiveMap = null;
            material.emissive.set('#000000');
            material.color.set('#A0A0A4');
            material.roughness = 0.92;
            material.metalness = 0;
          }
          object.material = material;
        }
      });
      setModel(copy);
    } catch (error) {
      for (const material of ownedMaterials.values()) material.dispose();
      throw error;
    }
    // GLTFLoader owns the cached geometry, textures, and source materials. This
    // instance owns only its cloned materials; R3F leaves primitive roots alone.
    return () => {
      for (const material of ownedMaterials.values()) material.dispose();
    };
  }, [scene]);

  useEffect(() => { if (model) onReady(); }, [model, onReady]);

  return model && <group name="LookoutMoon" position={position} rotation={[0.18, -0.08, -0.05]}>
    <pointLight position={[-4, 6, 10]} intensity={20} distance={24} color="#D9D6D0" />
    <primitive object={model} />
  </group>;
}
