import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  AdditiveBlending, BackSide, Color, DoubleSide, Group, ShaderMaterial,
  Texture, Vector3,
} from 'three';
import { type Coord } from './route';
import {
  atmosphereFragment, cloudFragment, planetFragment, ringFragment, surfaceVertex,
} from './shaders';

const sunDirection = new Vector3(.53, .79, .34).normalize();

interface Props {
  center: Coord;
  radius: number;
  tint: string;
  seed?: number;
  compact?: boolean;
  surface?: Texture;
  ring?: boolean;
  gas?: boolean;
  earth?: boolean;
}

export function WorldPlanet({ center, radius, tint, seed = 3.7, compact, surface, ring, gas, earth }: Props) {
  const body = useRef<Group>(null);
  const clouds = useRef<Group>(null);
  const rings = useRef<Group>(null);
  const time = useRef(0);
  const segments = earth ? (compact ? 56 : 96) : (compact ? 26 : 48);
  const skyRadius = radius * (earth ? 1.052 : 1.035);
  const materials = useMemo(() => {
    const common = { uColor: { value: new Color(tint) }, uLight: { value: sunDirection }, uTime: { value: 0 } };
    const shadow = { uPlanetRadius: { value: radius }, uRingPlane: { value: new Vector3(0, 1, 0) } };
    return {
      body: new ShaderMaterial({
        uniforms: {
          ...common, uSeed: { value: seed }, uGas: { value: Number(Boolean(gas)) },
          uEarth: { value: Number(Boolean(earth)) }, uSurface: { value: surface ?? null },
          ...shadow, uHasRing: { value: Number(Boolean(ring)) },
        }, vertexShader: surfaceVertex, fragmentShader: planetFragment,
      }),
      atmosphere: new ShaderMaterial({
        uniforms: { ...common, uRadius: { value: skyRadius } },
        vertexShader: surfaceVertex, fragmentShader: atmosphereFragment, side: BackSide,
        transparent: true, depthWrite: false, blending: AdditiveBlending,
      }),
      cloud: earth ? new ShaderMaterial({
        uniforms: common, vertexShader: surfaceVertex, fragmentShader: cloudFragment,
        transparent: true, depthWrite: false,
      }) : null,
      ring: ring ? new ShaderMaterial({
        uniforms: { ...common, ...shadow }, vertexShader: surfaceVertex, fragmentShader: ringFragment,
        transparent: true, depthWrite: false, side: DoubleSide,
      }) : null,
    };
  }, [earth, gas, radius, ring, seed, skyRadius, surface, tint]);

  useFrame((_, delta) => {
    time.current += Math.min(.08, delta);
    const t = time.current;
    materials.body.uniforms.uTime.value = t;
    if (body.current) body.current.rotation.y = seed * .78 + t * (earth ? .071 : .15);
    if (clouds.current) clouds.current.rotation.y = .4 + t * .114;
    if (rings.current) {
      rings.current.rotation.z = -.25 + Math.sin(t*.23+seed)*.13;
      rings.current.rotation.x = .94 + Math.sin(t*.2)*.065;
      materials.body.uniforms.uRingPlane.value.set(0,0,1).applyQuaternion(rings.current.quaternion);
      if (materials.ring) materials.ring.uniforms.uTime.value = t;
    }
  });

  return (
    <group position={center}>
      <group ref={body} rotation-z={.15}>
        <mesh material={materials.body}>
          <sphereGeometry args={[radius, segments, Math.ceil(segments * .62)]} />
        </mesh>
      </group>
      {materials.cloud && (
        <group ref={clouds}>
          <mesh material={materials.cloud} renderOrder={1}>
            <sphereGeometry args={[radius * 1.017, segments, Math.ceil(segments * .55)]} />
          </mesh>
        </group>
      )}
      <mesh material={materials.atmosphere} renderOrder={2}>
        <sphereGeometry args={[skyRadius, segments, Math.ceil(segments * .52)]} />
      </mesh>
      {materials.ring && (
        <group ref={rings} rotation={ [.94, -.17, -.25] }>
          <mesh material={materials.ring}>
            <ringGeometry args={[radius * 1.37, radius * 2.35, compact ? 64 : 100, 4]} />
          </mesh>
        </group>
      )}
    </group>
  );
}
