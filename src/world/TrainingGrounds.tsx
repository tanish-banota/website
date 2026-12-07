import { BoxGeometry, CylinderGeometry, MeshStandardMaterial, Shape, ShapeGeometry, SphereGeometry, Vector2 } from 'three';
import { trainingGrounds } from './trainingGroundsLayout';
import { paint } from './palette';

const box = new BoxGeometry(1, 1, 1);
const cylinder = new CylinderGeometry(1, 1, 1, 10);
const sphere = new SphereGeometry(1, 10, 8);
const earth = new ShapeGeometry(new Shape(trainingGrounds.outline.map(([x, z]) => new Vector2(x, -z))));
const finish = (color: string, roughness = 0.9, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
const material = {
  earth: finish('#8B7B65'), wood: finish('#927452'), end: finish('#B69A70'),
  darkWood: finish('#66533F'), wrap: finish(paint.roof), metal: finish('#69717B', 0.76, 0.16), gold: finish(paint.gold),
};

function Weight({ x, z, angle }: { x: number; z: number; angle: number }) {
  return <group position={[x, 0.16, z]} rotation={[0, angle, 0]}>
    <mesh geometry={cylinder} material={material.end} rotation={[0, 0, Math.PI / 2]} scale={[0.045, 0.5, 0.045]} castShadow />
    {[-0.23, 0.23].map((side) => <mesh key={side} geometry={cylinder} material={material.metal}
      position={[side, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.15, 0.12, 0.15]} castShadow />)}
  </group>;
}

export function TrainingGrounds() {
  return <group name="TrainingGrounds" position={trainingGrounds.position}>
    <mesh geometry={earth} material={material.earth} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 0]} receiveShadow />
    <group name="PracticeDummy" position={[trainingGrounds.dummy.x, 0, trainingGrounds.dummy.z]}>
      <mesh geometry={cylinder} material={material.darkWood} position={[0, 0.12, 0]} scale={[0.23, 0.22, 0.23]} castShadow />
      <mesh geometry={cylinder} material={material.wood} position={[0, 0.76, 0]} scale={[0.095, 1.4, 0.095]} castShadow />
      <mesh geometry={cylinder} material={material.end} position={[0, 1.18, 0]} scale={[0.22, 0.58, 0.18]} castShadow />
      <mesh geometry={sphere} material={material.end} position={[0, 1.67, 0]} scale={[0.19, 0.22, 0.18]} castShadow />
      <mesh geometry={cylinder} material={material.wood} position={[0, 1.27, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.075, 0.98, 0.075]} castShadow />
      <mesh geometry={cylinder} material={material.wrap} position={[0, 1.04, 0]} scale={[0.225, 0.13, 0.185]} />
      <mesh geometry={sphere} material={material.gold} position={[0, 1.25, 0.182]} scale={[0.06, 0.06, 0.018]} />
    </group>
    <group name="TrainingRack" position={[trainingGrounds.rack.x, 0, trainingGrounds.rack.z]}>
      {[-0.43, 0.43].map((x) => <group key={x}>
        <mesh geometry={box} material={material.darkWood} position={[x, 0.58, 0]} scale={[0.1, 1.16, 0.12]} castShadow />
        <mesh geometry={box} material={material.wood} position={[x, 0.07, 0]} scale={[0.16, 0.13, 0.44]} castShadow />
      </group>)}
      {/* Set rails against the backs of the posts. Matching their depth made
          both broad faces coplanar at each joint, causing camera-dependent flicker. */}
      {[0.28, 0.91].map((y) => <mesh key={y} geometry={box} material={material.wood} position={[0, y, -0.09]} scale={[1, 0.09, 0.1]} castShadow />)}
      {[-0.2, 0.08, 0.31].map((x, index) => <group key={x} position={[x, 0.65, 0.12]} rotation={[0, 0, index === 1 ? -0.12 : 0.1]}>
        <mesh geometry={cylinder} material={material.end} scale={[0.035, 1.03, 0.035]} castShadow />
        <mesh geometry={cylinder} material={material.wrap} position={[0, -0.24, 0]} scale={[0.043, 0.23, 0.043]} />
      </group>)}
    </group>
    <group name="TrainingWeights"><Weight x={0.7} z={0.15} angle={0.22} /><Weight x={0.68} z={0.57} angle={-0.16} /></group>
  </group>;
}
