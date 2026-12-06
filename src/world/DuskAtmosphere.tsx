import { useMemo } from 'react';
import { Color, Shape } from 'three';
import { duskSun } from './dusk';

const skyVertex = `
  varying float altitude;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    altitude = world.y;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const skyFragment = `
  uniform vec3 peach;
  uniform vec3 lavender;
  uniform vec3 purple;
  varying float altitude;
  void main() {
    vec3 sky = mix(peach, lavender, smoothstep(2.4, 4.3, altitude));
    sky = mix(sky, purple, smoothstep(4.1, 5.4, altitude));
    gl_FragColor = vec4(sky, 1.0);
    #include <colorspace_fragment>
  }
`;
const foothillFragment = `
  uniform vec3 grass;
  uniform vec3 ridge;
  varying float altitude;
  void main() {
    gl_FragColor = vec4(mix(grass, ridge, smoothstep(0.0, 1.5, altitude)), 1.0);
    #include <colorspace_fragment>
  }
`;

// Opaque silhouettes cover the existing 70-unit ground base's northern edge.
// Every vertex is beyond the playable bounds; no new collision or asset load.
function ridge(points: [number, number][]) {
  const shape = new Shape();
  shape.moveTo(-120, -40);
  shape.lineTo(-120, points[0][1]);
  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1];
    const next = points[i];
    const middle = (previous[0] + next[0]) / 2;
    shape.bezierCurveTo(middle, previous[1], middle, next[1], next[0], next[1]);
  }
  shape.lineTo(120, -40);
  shape.closePath();
  return shape;
}

export function DuskAtmosphere({ visible }: { visible: boolean }) {
  const uniforms = useMemo(() => ({
    peach: { value: new Color('#E7B58E') },
    lavender: { value: new Color('#9A829D') },
    purple: { value: new Color('#30253F') },
  }), []);
  const foothillUniforms = useMemo(() => ({ grass: { value: new Color('#626951') }, ridge: { value: new Color('#505D59') } }), []);
  const far = useMemo(() => ridge([[-120, 3], [-30, 3.2], [-17, 4.0], [-8, 3.25], [-2.4, 2.9], [7, 3.65], [19, 3.1], [32, 4.1], [120, 3.4]]), []);
  const near = useMemo(() => ridge([[-120, 0.8], [-28, 1.3], [-16, 1.0], [-8, 1.7], [0, 0.65], [9, 1.4], [19, 0.9], [34, 1.8], [120, 1.1]]), []);
  return <group name="DuskAtmosphere" visible={visible}>
    <mesh name="DuskSky" position={[0, 25, -25]} renderOrder={-20}>
      <planeGeometry args={[240, 100]} />
      <shaderMaterial vertexShader={skyVertex} fragmentShader={skyFragment} uniforms={uniforms} toneMapped={false} />
    </mesh>
    <mesh name="DuskSun" position={duskSun}>
      <circleGeometry args={[0.8, 64]} />
      <meshBasicMaterial color="#F5D79B" toneMapped={false} />
    </mesh>
    <mesh name="DistantLavenderRidge" position={[0, 0, -22]}>
      <shapeGeometry args={[far, 6]} />
      <meshBasicMaterial color="#79697E" toneMapped={false} />
    </mesh>
    <mesh name="DistantFoothills" position={[0, 0, -20]}>
      <shapeGeometry args={[near, 6]} />
      <shaderMaterial vertexShader={skyVertex} fragmentShader={foothillFragment} uniforms={foothillUniforms} toneMapped={false} />
    </mesh>
  </group>;
}
