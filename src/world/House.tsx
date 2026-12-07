import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, MeshStandardMaterial, Shape, SphereGeometry } from 'three';
import { BatchedStaticKit } from './BatchedStaticKit';
import { paint } from './palette';

type Position = [number, number, number];
const box = new BoxGeometry(1, 1, 1);
const cylinder = new CylinderGeometry(1, 1, 1, 12);
const sphere = new SphereGeometry(1, 12, 8);
const finish = (color: string, roughness = 0.88) => new MeshStandardMaterial({ color, roughness });
const m = {
  plaster: finish('#E7DECC'), wood: finish('#8A6547'), woodLight: finish('#B08A60'), woodDark: finish('#594232'),
  floor: finish('#967450'), floorLight: finish('#A5835C'), purple: finish(paint.roof), gold: finish(paint.gold),
  cream: finish(paint.cream), ink: finish('#343344'), metal: finish('#666675', 0.7), cello: finish('#AF6A36', 0.68),
  screen: new MeshStandardMaterial({ color: '#33274D', emissive: '#665087', emissiveIntensity: 0.3, roughness: 0.75 }),
  lamp: new MeshStandardMaterial({ color: '#F4D6A0', emissive: '#EDBC70', emissiveIntensity: 0.65 }),
  peach: new MeshStandardMaterial({ color: '#C99589', emissive: '#C99589', emissiveIntensity: 0.18 }),
  lavender: finish('#93839D'), dusk: finish('#645878'), ridge: finish('#4C4A65'),
};
function Block({ p, s, mat = m.wood, r = [0, 0, 0] }: { p: Position; s: Position; mat?: MeshStandardMaterial; r?: Position }) {
  return <mesh geometry={box} material={mat} position={p} scale={s} rotation={r} castShadow receiveShadow />;
}
function Round({ p, s, mat = m.wood, r = [0, 0, 0] }: { p: Position; s: Position; mat?: MeshStandardMaterial; r?: Position }) {
  return <mesh geometry={cylinder} material={mat} position={p} scale={s} rotation={r} castShadow />;
}
function Chair({ position, angle = 0 }: { position: Position; angle?: number }) {
  return <group position={position} rotation={[0, angle, 0]}>
    <Block p={[0, 0.52, 0]} s={[0.65, 0.14, 0.64]} mat={m.purple} />
    <Block p={[0, 0.98, 0.26]} s={[0.65, 0.8, 0.1]} mat={m.woodDark} />
    <Block p={[0, 1.05, 0.19]} s={[0.51, 0.45, 0.06]} mat={m.purple} />
    {[-0.25, 0.25].flatMap((x) => [-0.25, 0.25].map((z) => <Block key={`${x}-${z}`} p={[x, 0.25, z]} s={[0.08, 0.5, 0.08]} mat={m.woodDark} />))}
  </group>;
}
function Lamp({ position }: { position: Position }) {
  return <group position={position}>
    <Round p={[0, 0.06, 0]} s={[0.15, 0.1, 0.15]} mat={m.ink} />
    <Round p={[0, 0.28, 0]} s={[0.025, 0.45, 0.025]} mat={m.gold} />
    <Round p={[0, 0.55, 0]} s={[0.2, 0.28, 0.2]} mat={m.lamp} />
  </group>;
}
function Window({ x }: { x: number }) {
  return <group name="DuskWindow" position={[x, 1.95, -3.48]}>
    <Block p={[0, 0, 0]} s={[1.72, 1.4, 0.1]} mat={m.woodDark} />
    {[m.peach, m.lavender, m.dusk].map((mat, index) => <Block key={mat.uuid} p={[0, -0.42 + index * 0.42, 0.065]} s={[1.5, 0.42, 0.035]} mat={mat} />)}
    {x < 0 && <mesh geometry={sphere} material={m.lamp} position={[-0.37, -0.3, 0.1]} scale={[0.14, 0.14, 0.025]} />}
    <Block p={[0, -0.55, 0.11]} s={[1.5, 0.17, 0.04]} mat={m.ridge} />
    <Block p={[0, 0, 0.16]} s={[0.065, 1.4, 0.065]} mat={m.cream} />
    <Block p={[0, 0, 0.16]} s={[1.7, 0.06, 0.065]} mat={m.cream} />
    <Block p={[0, -0.76, 0.1]} s={[1.9, 0.12, 0.35]} mat={m.woodLight} />
  </group>;
}
const outline = new Shape();
outline.moveTo(0, 0.2);
outline.bezierCurveTo(-0.5, 0.18, -0.49, 0.62, -0.22, 0.72);
outline.bezierCurveTo(-0.1, 0.78, -0.13, 0.88, -0.28, 0.93);
outline.bezierCurveTo(-0.39, 1.12, -0.22, 1.31, 0, 1.28);
outline.bezierCurveTo(0.22, 1.31, 0.39, 1.12, 0.28, 0.93);
outline.bezierCurveTo(0.13, 0.88, 0.1, 0.78, 0.22, 0.72);
outline.bezierCurveTo(0.49, 0.62, 0.5, 0.18, 0, 0.2);
outline.closePath();
const celloBody = new ExtrudeGeometry(outline, { depth: 0.19, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 1, curveSegments: 5 });

function MusicCorner() {
  return <group name="MusicCorner">
    <group name="Cello" position={[-3.18, 0.13, -2.5]} rotation={[-0.07, 0.08, 0]}>
      <mesh geometry={celloBody} material={m.cello} castShadow receiveShadow />
      <Block p={[0, 1.41, 0.17]} s={[0.095, 0.8, 0.08]} mat={m.woodDark} />
      <Round p={[0, 1.88, 0.15]} s={[0.09, 0.14, 0.075]} mat={m.woodDark} />
      <Block p={[0, 0.53, 0.25]} s={[0.15, 0.25, 0.045]} mat={m.ink} />
      <Block p={[0, 0.77, 0.27]} s={[0.19, 0.075, 0.045]} mat={m.woodLight} />
      {[-0.033, -0.011, 0.011, 0.033].map((x) => <Block key={x} p={[x, 1.13, 0.3]} s={[0.006, 1.13, 0.006]} mat={m.metal} />)}
      {[-1, 1].map((side) => <group key={side}>
        <Block p={[side * 0.2, 0.75, 0.22]} s={[0.025, 0.21, 0.015]} mat={m.ink} r={[0, 0, side * 0.15]} />
        <Round p={[side * 0.19, 0.87, 0.225]} s={[0.04, 0.015, 0.04]} mat={m.ink} r={[Math.PI / 2, 0, 0]} />
        <Block p={[side * 0.1, 1.76, 0.14]} s={[0.14, 0.04, 0.045]} mat={m.ink} />
      </group>)}
      <Round p={[0, 0.08, 0.09]} s={[0.015, 0.3, 0.015]} mat={m.metal} />
      <Block p={[0, -0.04, 0]} s={[0.55, 0.07, 0.55]} mat={m.ink} />
      <Block p={[0, 0.4, -0.1]} s={[0.06, 0.84, 0.08]} mat={m.ink} />
    </group>
    <Chair position={[-1.85, 0.04, -2.48]} angle={0.25} />
    <group name="MusicStand" position={[-3.63, 0.04, -1.24]}>
      <Round p={[0, 0.55, 0]} s={[0.025, 1.1, 0.025]} mat={m.ink} />
      <Block p={[0, 0.05, 0]} s={[0.56, 0.07, 0.5]} mat={m.ink} />
      <Block p={[0, 1.2, 0]} s={[0.64, 0.48, 0.055]} mat={m.ink} r={[-0.32, 0, 0]} />
      <Block p={[0, 1.2, 0.05]} s={[0.52, 0.36, 0.018]} mat={m.cream} r={[-0.32, 0, 0]} />
      {[-0.1, 0, 0.1].map((y) => <Block key={y} p={[0, 1.2 + y, 0.075]} s={[0.4, 0.012, 0.012]} mat={m.ink} />)}
    </group>
    <Block p={[-2.7, 0.72, -3.18]} s={[2.7, 0.12, 0.38]} mat={m.woodDark} />
    {[-3.8, -2.9, -1.7].map((x, i) => <Block key={x} p={[x, 1.02, -3.15]} s={[0.22, 0.48, 0.24]} mat={i % 2 ? m.purple : m.ink} r={[0, 0, i === 1 ? -0.12 : 0]} />)}
  </group>;
}
function GamingCorner() {
  return <group name="GamingCorner">
    <Block p={[2.85, 1.01, -2.69]} s={[2.45, 0.14, 1.1]} mat={m.woodLight} />
    {[1.75, 3.95].flatMap((x) => [-3.12, -2.25].map((z) => <Block key={`${x}-${z}`} p={[x, 0.5, z]} s={[0.1, 1, 0.1]} mat={m.woodDark} />))}
    <group name="GamingMonitor" position={[2.55, 1.55, -2.91]}>
      <Block p={[0, 0.14, 0]} s={[1.33, 0.79, 0.12]} mat={m.ink} />
      <Block p={[0, 0.14, 0.071]} s={[1.16, 0.63, 0.035]} mat={m.screen} />
      <Block p={[-0.22, 0.14, 0.094]} s={[0.5, 0.35, 0.012]} mat={m.purple} />
      <Block p={[0.27, 0.22, 0.094]} s={[0.23, 0.07, 0.012]} mat={m.gold} />
      <Block p={[0.22, 0.05, 0.094]} s={[0.35, 0.035, 0.012]} mat={m.cream} />
      <Block p={[0, -0.35, 0]} s={[0.09, 0.24, 0.12]} mat={m.ink} />
      <Block p={[0, -0.43, 0.06]} s={[0.5, 0.05, 0.27]} mat={m.ink} />
    </group>
    <Block p={[3.65, 1.45, -2.73]} s={[0.42, 0.75, 0.65]} mat={m.ink} />
    <Block p={[3.65, 1.48, -2.39]} s={[0.28, 0.49, 0.025]} mat={m.purple} />
    {[1.34, 1.58].map((y) => <Round key={y} p={[3.65, y, -2.36]} s={[0.085, 0.015, 0.085]} mat={m.gold} r={[Math.PI / 2, 0, 0]} />)}
    <Block p={[2.5, 1.11, -2.34]} s={[0.85, 0.05, 0.3]} mat={m.ink} />
    {[0, 1, 2].map((row) => <Block key={row} p={[2.5, 1.143, -2.44 + row * 0.08]} s={[0.73, 0.012, 0.025]} mat={m.metal} />)}
    <mesh geometry={sphere} material={m.ink} position={[3.12, 1.14, -2.33]} scale={[0.095, 0.055, 0.14]} />
    <Chair position={[2.75, 0.04, -1.7]} />
  </group>;
}
function ExperienceCorner() {
  return <group name="ExperienceCorner" position={[0, 0, -2.85]}>
    <Block p={[0, 0.95, 0]} s={[1.95, 0.12, 0.68]} mat={m.woodLight} />
    {[-0.82, 0.82].flatMap((x) => [-0.23, 0.23].map((z) => <Block key={`${x}-${z}`} p={[x, 0.47, z]} s={[0.09, 0.94, 0.09]} mat={m.woodDark} />))}
    <group name="OpenJournal" position={[0, 1.04, 0.05]}>
      <Block p={[0, 0, 0]} s={[0.9, 0.055, 0.52]} mat={m.purple} />
      {[-1, 1].map((side) => <group key={side}>
        <Block p={[side * 0.21, 0.055, 0]} s={[0.4, 0.045, 0.46]} mat={m.cream} r={[0, 0, side * -0.08]} />
        {[-0.12, 0, 0.12].map((z) => <Block key={z} p={[side * 0.2, 0.086, z]} s={[0.26, 0.008, 0.012]} mat={m.woodDark} />)}
      </group>)}
    </group>
    <Lamp position={[-0.7, 1.02, -0.03]} />
    <group name="ExperienceTimeline" position={[0, 2, -0.63]}>
      <Block p={[0, 0, 0]} s={[2.5, 0.07, 0.08]} mat={m.gold} />
      {[-0.8, 0, 0.8].map((x, i) => <group key={x} position={[x, i % 2 ? 0.17 : -0.08, 0]}>
        <Block p={[0, 0, 0]} s={[0.66, 0.75, 0.1]} mat={m.woodDark} />
        <Block p={[0, 0, 0.065]} s={[0.52, 0.61, 0.035]} mat={m.cream} />
        <Block p={[0, 0.12, 0.089]} s={[0.3, 0.09, 0.01]} mat={m.purple} />
        <Block p={[0, -0.1, 0.089]} s={[0.35, 0.03, 0.01]} mat={m.wood} />
      </group>)}
    </group>
  </group>;
}
export function House() {
  return <BatchedStaticKit kit="House"><group name="HouseInterior">
    <Block p={[0, -0.15, 0]} s={[9.4, 0.3, 7.6]} mat={m.woodDark} />
    {Array.from({ length: 15 }, (_, i) => ({ x: -4.34 + i * 0.62, light: i % 3 === 0 })).map(({ x, light }) => <Block key={x} p={[x, 0.012, 0]} s={[0.6, 0.02, 7.3]} mat={light ? m.floorLight : m.floor} />)}
    <group name="RoomShell">
      <Block p={[0, 1.6, -3.7]} s={[9.4, 3.2, 0.2]} mat={m.plaster} />
      {[-1, 1].map((side) => <group key={side}>
        <Block p={[side * 4.6, 1.6, 0]} s={[0.2, 3.2, 7.4]} mat={m.plaster} />
        <Block p={[side * 4.47, 0.16, 0]} s={[0.08, 0.25, 7.3]} mat={m.purple} />
        <Block p={[side * 2.78, 0.23, 3.25]} s={[3.65, 0.46, 0.2]} mat={m.plaster} />
      </group>)}
      <Block p={[0, 0.16, -3.56]} s={[9, 0.25, 0.08]} mat={m.purple} />
      <Window x={-2.8} /><Window x={2.8} />
    </group>
    <group name="CentralRug">
      <Block p={[0, 0.033, 0.1]} s={[3.5, 0.012, 2.4]} mat={m.purple} />
      {[-1, 1].map((side) => <Block key={side} p={[side * 1.58, 0.043, 0.1]} s={[0.035, 0.008, 2.05]} mat={m.gold} />)}
    </group>
    <MusicCorner /><GamingCorner /><ExperienceCorner />
    <Lamp position={[-1.5, 0.81, -3.15]} />
    <group name="HouseExit">
      <Block p={[0, 0.04, 3.12]} s={[1.65, 0.04, 0.65]} mat={m.purple} />
      <Block p={[0, 0.067, 3.1]} s={[0.55, 0.014, 0.08]} mat={m.gold} />
      <Block p={[0, 0.067, 3.22]} s={[0.22, 0.014, 0.23]} mat={m.gold} r={[0, Math.PI / 4, 0]} />
    </group>
  </group></BatchedStaticKit>;
}
