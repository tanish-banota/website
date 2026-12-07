import { useLayoutEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { Mesh } from 'three';
import type { Group, Object3D } from 'three';
import { measureWork } from './preparationDiagnostics';

export function ModelAsset({ file, lookoutOnly = false, active = true }: { file: 'town.glb' | 'observatory.glb' | 'house.glb'; lookoutOnly?: boolean; active?: boolean }) {
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}models/${file}`);
  const { model, originalVisibility, lookoutVisible } = useMemo(() => measureWork(`instance.${file}`, () => {
    const copy = scene.clone(true);
    const originalVisibility = new Map<Object3D, boolean>();
    copy.traverse((object) => {
      originalVisibility.set(object, object.visible);
      if (object instanceof Mesh) {
        const shadow = object.userData.twilightShadow as { cast?: unknown; receive?: unknown } | undefined;
        // glTF omits Three.js shadow flags. Exported extras preserve the source
        // choices even when GLTFLoader suffixes duplicate mesh names.
        object.castShadow = typeof shadow?.cast === 'boolean' ? shadow.cast
          : file === 'town.glb' ? object.name.startsWith('casts-shadow') : true;
        object.receiveShadow = typeof shadow?.receive === 'boolean' ? shadow.receive
          : file === 'town.glb' ? object.name.startsWith('receives-only') : true;
      }
    });
    const lookoutVisible = new Set<Object3D>();
    if (file === 'town.glb') {
      const lookout = copy.getObjectByName('NorthLookout');
      lookout?.traverse((object) => lookoutVisible.add(object));
      for (let ancestor = lookout?.parent; ancestor; ancestor = ancestor.parent) lookoutVisible.add(ancestor);
    }
    return { model: copy, originalVisibility, lookoutVisible };
  }), [scene, file]);
  useLayoutEffect(() => {
    if (file !== 'town.glb') return;
    model.traverse((object) => {
      // Restore the GLB's original state on return. A node hidden in the source
      // must stay hidden even if it belongs to the lookout branch.
      object.visible = originalVisibility.get(object) === true && (!lookoutOnly || lookoutVisible.has(object));
    });
  }, [model, file, lookoutOnly, originalVisibility, lookoutVisible]);
  useLayoutEffect(() => {
    if (!import.meta.env.DEV || !active) return;
    (window as Window & { __twilightRuntimeAsset?: Group }).__twilightRuntimeAsset = model;
    return () => {
      const diagnostics = window as Window & { __twilightRuntimeAsset?: Group };
      if (diagnostics.__twilightRuntimeAsset === model) delete diagnostics.__twilightRuntimeAsset;
    };
  }, [model, active]);
  return <primitive object={model} />;
}
