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

const planetSurfaces = { earth: 0, moon: 1, ocean: 2, ice: 3, desert: 4, gas: 5, rock: 6 } as const;
export type PlanetSurface = keyof typeof planetSurfaces;

interface Props {
  center: Coord;
  radius: number;
  tint: string;
  seed?: number;
  compact?: boolean;
  surface?: Texture;
  cloudMap?: Texture;
  geology?: PlanetSurface;
  ring?: boolean;
  airless?: boolean;
  companion?: boolean;
}

const moonOrigin: Coord = [0,0,0];

export function WorldPlanet({
  center, radius, tint, seed = 3.7, compact, surface, cloudMap, ring, airless, companion, geology = 'rock',
}: Props) {
  const body = useRef<Group>(null);
  const clouds = useRef<Group>(null);
  const rings = useRef<Group>(null);
  const orbitingMoon = useRef<Group>(null);
  const time = useRef(0);
  const earth = geology === 'earth';
  const moon = geology === 'moon';
  const segments = earth ? (compact ? 56 : 96) : airless ? (compact ? 16 : 24) : (compact ? 26 : 48);
  const skyRadius = radius * (earth ? 1.037 : 1.024);
  const companionRadius = radius * .165;
  const companionDistance = radius * (ring ? 2.64 : 1.73);
  const materials = useMemo(() => {
    const common = { uColor: { value: new Color(tint) }, uLight: { value: sunDirection }, uTime: { value: 0 } };
    const shadow = { uPlanetRadius: { value: radius }, uRingPlane: { value: new Vector3(0, 1, 0) } };
    return {
      body: new ShaderMaterial({
        defines: { PLANET_SURFACE: planetSurfaces[geology], PLANET_COMPANION: Number(Boolean(companion)) },
        uniforms: {
          ...common, uSeed: { value: seed }, uCloudYaw: { value: .4 },
          uSurface: { value: surface ?? null }, uCloudMap: { value: cloudMap ?? null },
          uCompanionOffset: { value: new Vector3() }, uCompanionRadius: { value: companionRadius },
          ...shadow, uHasRing: { value: Number(Boolean(ring)) },
        }, vertexShader: surfaceVertex, fragmentShader: planetFragment,
      }),
      atmosphere: moon || airless ? null : new ShaderMaterial({
        uniforms: { ...common, uRadius: { value: skyRadius } },
        vertexShader: surfaceVertex, fragmentShader: atmosphereFragment, side: BackSide,
        transparent: true, depthWrite: false, blending: AdditiveBlending,
      }),
      cloud: cloudMap ? new ShaderMaterial({
        uniforms: { ...common, uCloudMap: { value: cloudMap }, uRadius: { value: radius } },
        vertexShader: surfaceVertex, fragmentShader: cloudFragment,
        transparent: true, depthWrite: false,
      }) : null,
      ring: ring ? new ShaderMaterial({
        uniforms: { ...common, ...shadow }, vertexShader: surfaceVertex, fragmentShader: ringFragment,
        transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
      }) : null,
    };
  }, [airless, cloudMap, companion, companionRadius, geology, moon, radius, ring, seed, skyRadius, surface, tint]);

  useFrame(({ camera }, delta) => {
    if (Math.abs(camera.position.z - center[2]) > 95 && !airless) return;
    time.current += Math.min(.08, delta);
    const t = time.current;
    materials.body.uniforms.uTime.value = t;
    if (body.current) body.current.rotation.y = seed * .78 + t * (earth ? .071 : moon ? .034 : .102);
    if (clouds.current) {
      const yaw = .4 + t * .092;
      clouds.current.rotation.y = yaw;
      materials.body.uniforms.uCloudYaw.value = yaw;
    }
    if (rings.current) {
      rings.current.rotation.z = -.25 + Math.sin(t*.23+seed)*.13;
      rings.current.rotation.x = .94 + Math.sin(t*.2)*.065;
      materials.body.uniforms.uRingPlane.value.set(0,0,1).applyQuaternion(rings.current.quaternion);
    }
    if (orbitingMoon.current) {
      const angle = 1.23 + (seed % 3)*.23 + t*.26;
      const crossing = Math.sin(angle)*companionDistance;
      const offset = materials.body.uniforms.uCompanionOffset.value;
      offset.set(Math.cos(angle)*companionDistance, crossing*.61, crossing*.79);
      orbitingMoon.current.position.copy(offset);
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
            <sphereGeometry args={[radius * 1.0055, segments, Math.ceil(segments * .62)]} />
          </mesh>
        </group>
      )}
      {materials.atmosphere && (
        <mesh material={materials.atmosphere} renderOrder={2}>
          <sphereGeometry args={[skyRadius, segments, Math.ceil(segments * .52)]} />
        </mesh>
      )}
      {materials.ring && (
        <group ref={rings} rotation={ [.94, -.17, -.25] }>
          <mesh material={materials.ring}>
            <ringGeometry args={[radius * 1.37, radius * 2.35, compact ? 64 : 100, 4]} />
          </mesh>
        </group>
      )}
      {companion && (
        <group ref={orbitingMoon}>
          <WorldPlanet center={moonOrigin} radius={companionRadius} tint="#a6a2ae" seed={seed+2.3} compact={compact} airless />
        </group>
      )}
    </group>
  );
}
