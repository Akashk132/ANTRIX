import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import { lazy, memo, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  ACESFilmicToneMapping, BufferGeometry, Color, Group, MathUtils, Matrix4, PointLight, SRGBColorSpace,
  RepeatWrapping, TextureLoader, Vector3,
} from 'three';
import { projects, skills } from '../content';
import { AsteroidBelt, Nebula, StarVolume } from './Environment';
import MilkyWay from './Galaxy';
import { PolarAurora, SurveyProbe } from './OrbitDetails';
import { type FlightState, type Coord, projectCenters, sampleFlight, skillCenters } from './route';
import { progressAt } from './timing';
import { WorldPlanet, type PlanetSurface } from './WorldPlanet';

const AstronautModel = lazy(() => import('./AstronautModel'));

export interface ViewportProps {
  flight: RefObject<FlightState>;
  markers: RefObject<(HTMLButtonElement | null)[]>;
  telemetry: RefObject<HTMLSpanElement | null>;
  compact: boolean;
  alternate: boolean;
  onReady: () => void;
  onFailure: () => void;
  onProgress: (value: number) => void;
}

function LoadStatus({ onProgress }: Pick<ViewportProps,'onProgress'>) {
  const progress = useProgress((state) => state.progress);
  useEffect(() => { onProgress(progress); }, [onProgress, progress]);
  return null;
}

function RenderBudget({ compact, flight, onDpr }: Pick<ViewportProps, 'compact' | 'flight'> & { onDpr: (ratio: number) => void }) {
  const { width, height } = useThree((state) => state.size);
  const sample = useRef({
    duration: 0, frames: 0, slowFrames: 0, lastScroll: 0, movingFor: 0,
    scale: 1, ceiling: 1, steady: 0,
  });

  useLayoutEffect(() => {
    const budget = compact ? 430_000 : 1_380_000;
    const ideal = Math.sqrt(budget / Math.max(1, width * height));
    const frameWindow = sample.current;
    frameWindow.ceiling = Math.min(window.devicePixelRatio || 1, compact ? 1.1 : 1.22, ideal);
    onDpr(Math.min(frameWindow.ceiling, Math.max(compact ? .62 : .59, frameWindow.ceiling * frameWindow.scale)));
    frameWindow.duration = frameWindow.frames = frameWindow.slowFrames = frameWindow.steady = 0;
  }, [compact, height, onDpr, width]);

  useFrame(({ gl }, delta) => {
    if (document.hidden || delta > .4) return;
    const frameWindow = sample.current;
    const frameTime = Math.min(.26, delta);
    frameWindow.duration += frameTime;
    frameWindow.frames++;
    if (delta > .035) frameWindow.slowFrames++;
    if (Math.abs(flight.current.scroll - frameWindow.lastScroll) > .5) frameWindow.movingFor = .23;
    frameWindow.lastScroll = flight.current.scroll;
    frameWindow.movingFor = Math.max(0, frameWindow.movingFor - frameTime);
    if (frameWindow.duration < 1.7 || frameWindow.frames < 8) return;
    const dpr = gl.getPixelRatio();
    const minimum = compact ? .62 : .59;
    const rate = frameWindow.frames / frameWindow.duration;
    const sustainedDrop = frameWindow.slowFrames / frameWindow.frames >= .42;
    if (sustainedDrop && dpr > minimum + .02 && (rate < 25 || (rate < 36 && frameWindow.movingFor === 0))) {
      const reduced = Math.max(minimum, dpr * (rate < 25 ? .81 : .91));
      frameWindow.scale = reduced / frameWindow.ceiling;
      frameWindow.steady = 0;
      onDpr(reduced);
    } else if (compact && rate >= 53 && frameWindow.movingFor === 0 && !sustainedDrop) {
      frameWindow.steady++;
      if (frameWindow.steady >= 3 && dpr < frameWindow.ceiling - .07) {
        const restored = Math.min(frameWindow.ceiling, dpr + .095);
        frameWindow.scale = restored / frameWindow.ceiling;
        frameWindow.steady = 0;
        onDpr(restored);
      }
    } else {
      frameWindow.steady = 0;
    }
    frameWindow.duration = 0;
    frameWindow.frames = 0;
    frameWindow.slowFrames = 0;
  });
  return null;
}

function WarmShaders() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    if (!window.requestIdleCallback || !gl.extensions.has('KHR_parallel_shader_compile')) return;
    const idle = window.requestIdleCallback(() => gl.compile(scene, camera));
    return () => window.cancelIdleCallback(idle);
  }, [camera, gl, scene]);
  return null;
}

function FlightCamera({ flight, compact, telemetry, markers, onReady, onFailure }: ViewportProps) {
  const first = useRef(true);
  const time = useRef(0);
  const nextReading = useRef(0);
  const current = useRef(0);
  const aim = useMemo(() => new Vector3(), []);
  const position = useMemo(() => new Vector3(), []);
  const focus = useMemo(() => new Vector3(4.7,.4,-216), []);
  const target = useMemo(() => new Vector3(), []);
  const projection = useMemo(() => new Vector3(), []);
  const up = useMemo(() => new Vector3(0,1,0), []);
  const orientation = useMemo(() => new Matrix4(), []);
  const pointer = useRef({ x: 0, y: 0 });
  const pointerAim = useRef({ x: 0, y: 0 });
  const focusMove = useRef(0);
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      pointer.current.x = event.clientX / window.innerWidth * 2 - 1;
      pointer.current.y = event.clientY / window.innerHeight * 2 - 1;
    };
    window.addEventListener('pointermove', move, { passive: true });
    gl.domElement.addEventListener('webglcontextlost', onFailure);
    return () => {
      window.removeEventListener('pointermove', move);
      gl.domElement.removeEventListener('webglcontextlost', onFailure);
      for (const marker of markers.current) if (marker) marker.hidden = true;
      if (telemetry.current) telemetry.current.textContent = '';
    };
  }, [gl, markers, onFailure, telemetry]);

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(.11, delta);
    time.current += dt;
    const state = flight.current;
    const next = progressAt(state.scroll, state.stops);
    current.current = first.current ? next : MathUtils.damp(current.current, next, 8.6, dt);
    const progress = current.current;
    const roll = sampleFlight(progress, position, aim);
    const arrival = (1-MathUtils.smoothstep(time.current, 0, 1.9)) * (1-MathUtils.smoothstep(progress, 0, .03));
    position.x -= arrival*1.8;
    position.y += arrival*1.35;
    position.z += arrival*7.4;
    const inspecting = MathUtils.smoothstep(progress,.498,.521) * (1-MathUtils.smoothstep(progress,.541,.565));
    const selected = state.skill === null ? null : skillCenters[state.skill];
    if (selected) target.set(...selected);
    else target.set(4.7,.4,-216);
    focus.lerp(target, 1-Math.exp(-3.9*dt));
    focusMove.current = MathUtils.damp(focusMove.current, selected ? inspecting : 0, 4.6, dt);
    const steer = focusMove.current;
    aim.x += (focus.x-4.7)*steer*.51;
    aim.y += (focus.y-.4)*steer*.58;
    position.x += (focus.x-4.7)*steer*.25;
    position.y += (focus.y-.4)*steer*.15;
    position.z -= steer*1.7;
    if (compact) {
      const opening = 1-MathUtils.smoothstep(progress, .04,.14);
      const portrait = MathUtils.smoothstep(progress,.384,.423)*(1-MathUtils.smoothstep(progress,.443,.483));
      const gallery = MathUtils.smoothstep(progress,.58,.60)*(1-MathUtils.smoothstep(progress,.78,.802));
      aim.x += opening*4.5 - portrait*3.7 + gallery*4.55 + inspecting*2.5;
      aim.y -= opening*4.7 + portrait*2.75 + gallery*3.25 + inspecting*2.6;
      position.z += opening*6.6 + portrait*1.6 + gallery*3.6;
    }
    pointerAim.current.x = MathUtils.damp(pointerAim.current.x, pointer.current.x, 4.2, dt);
    pointerAim.current.y = MathUtils.damp(pointerAim.current.y, pointer.current.y, 4.2, dt);
    aim.x += pointerAim.current.x*.45;
    aim.y -= pointerAim.current.y*.24;
    camera.position.copy(position);
    orientation.lookAt(position, aim, up);
    camera.quaternion.setFromRotationMatrix(orientation);
    camera.rotateZ(roll);
    camera.updateMatrixWorld();
    const labelVisible = progress >= .497 && progress <= .554;
    for (let index=0; index<markers.current.length; index++) {
      const marker = markers.current[index];
      if (!marker) continue;
      if (labelVisible) projection.set(...skillCenters[index]).project(camera);
      const visible = labelVisible && Math.abs(projection.x)<.91 && Math.abs(projection.y)<.82 && projection.z<1;
      if (marker.hidden === visible) marker.hidden = !visible;
      if (visible) {
        marker.style.transform = `translate3d(${((projection.x*.5 + .5)*size.width).toFixed(1)}px,${((.5-projection.y*.5)*size.height).toFixed(1)}px,0)`;
      }
    }
    if (time.current >= nextReading.current && telemetry.current) {
      const output = telemetry.current;
      output.textContent = [position.x, position.y, position.z].map((value) => (value >= 0 ? '+' : '')+value.toFixed(1)).join(' / ');
      output.dataset.progress = progress.toFixed(4);
      nextReading.current = time.current + .14;
    }
    if (first.current) {
      first.current = false;
      onReady();
    }
  }, -90);

  return null;
}

const constellation: Coord[] = [
  [-10,3,-372],[-6,-1,-373],[-1,5.6,-375],[4,1.8,-371],[11,5,-378],[8,-2,-375],[1,-4.1,-372],
];

function WaypointStars({ flight }: { flight: RefObject<FlightState> }) {
  const geometry = useMemo(() => new BufferGeometry().setFromPoints(
    [0,1,1,2,2,3,3,4,4,5,5,6,6,1].map((index) => new Vector3(...constellation[index])),
  ), []);
  const group = useRef<Group>(null);
  useFrame(({ camera, clock }) => {
    const cluster = group.current;
    if (!cluster) return;
    cluster.visible = camera.position.z < -323 && camera.position.z > -395;
    if (!cluster.visible) return;
    const amount = MathUtils.smoothstep(progressAt(flight.current.scroll, flight.current.stops), .808, .856);
    geometry.setDrawRange(0, Math.ceil(amount * 7) * 2);
    for (let index=1; index<cluster.children.length; index++) {
      cluster.children[index].scale.setScalar(1 + Math.sin(clock.elapsedTime*1.65+index*2.5)*.25);
    }
  });
  return (
    <group ref={group}>
      <lineSegments geometry={geometry}>
        <lineBasicMaterial color="#8278f4" transparent opacity={.5} />
      </lineSegments>
      {constellation.map((point, index) => (
        <mesh key={index} position={point}>
          <sphereGeometry args={[index % 2 ? .22 : .14, 12, 8]} />
          <meshBasicMaterial color={index % 2 ? '#f0dcff' : '#aab5ff'} />
        </mesh>
      ))}
    </group>
  );
}

const earthTextures = ['/space/earth-surface.webp', '/space/earth-clouds.webp'];
const mobileEarthTextures = ['/space/earth-surface-mobile.webp', '/space/earth-clouds-mobile.webp'];
const skillSurfaces: readonly PlanetSurface[] = ['rock','gas','ice','ocean','desert'];
const projectSurfaces: readonly PlanetSurface[] = ['ocean','desert','ice','gas','rock'];

function Moon({ compact }: { compact: boolean }) {
  const surface = useLoader(TextureLoader, compact ? '/space/lunar-surface-mobile.webp' : '/space/lunar-surface.webp');
  useLayoutEffect(() => {
    surface.colorSpace = SRGBColorSpace;
    surface.wrapS = RepeatWrapping;
    surface.anisotropy = compact ? 2 : 8;
    surface.needsUpdate = true;
  }, [compact, surface]);
  return <WorldPlanet center={[14,4.7,-20]} radius={1.76} tint="#bcc8fd" seed={7.3}
    compact={compact} geology="moon" surface={surface} />;
}

function FlightWorld(props: ViewportProps & { onDpr: (ratio: number) => void }) {
  const { compact, alternate, flight } = props;
  const [earth, clouds] = useLoader(TextureLoader, compact ? mobileEarthTextures : earthTextures);
  useLayoutEffect(() => {
    earth.colorSpace = SRGBColorSpace;
    for (const texture of [earth, clouds]) {
      texture.wrapS = RepeatWrapping;
      texture.anisotropy = compact ? 2 : 8;
      texture.needsUpdate = true;
    }
  }, [compact, clouds, earth]);
  const [moonRequested, setMoonRequested] = useState(false);
  const moonQueued = useRef(false);
  const [astronautRequested, setAstronautRequested] = useState(() => scrollY > innerHeight * 1.6);
  const requested = useRef(astronautRequested);
  const skillGroup = useRef<Group>(null);
  const projectGroup = useRef<Group>(null);
  const suitLight = useRef<PointLight>(null);
  useFrame(({ camera, clock }) => {
    if (compact && !moonQueued.current && camera.position.z < 28) {
      moonQueued.current = true;
      setMoonRequested(true);
    }
    if (!requested.current && camera.position.z < -43) {
      requested.current = true;
      setAstronautRequested(true);
    }
    if (skillGroup.current) skillGroup.current.visible = camera.position.z < -173 && camera.position.z > -226;
    if (projectGroup.current) projectGroup.current.visible = camera.position.z < -196 && camera.position.z > -352;
    if (suitLight.current) {
      const nearby = 1 - MathUtils.smoothstep(Math.abs(camera.position.z + 166), 10, 42);
      const time = clock.elapsedTime;
      suitLight.current.intensity = (51 + Math.sin(time*.95)*6) * nearby;
      suitLight.current.position.x = 3.2 + Math.sin(time*.62)*1.35;
      suitLight.current.position.y = 3.5 + Math.cos(time*.54)*.91;
    }
  });
  const light = alternate ? '#d0f7eb' : '#ffe3c8';

  return (
    <>
      <color attach="background" args={['#03040b']} />
      <hemisphereLight args={['#a0b6ff','#150b26',1.05]} />
      <directionalLight color="#e0eaff" position={[-25,25,39]} intensity={2.6} />
      <pointLight color={light} position={[-7,6.4,-167.8]} intensity={104} distance={29} decay={2} />
      <pointLight ref={suitLight} color="#78beff" position={[3.2,3.5,-176]} intensity={0} distance={24} decay={2} />
      <FlightCamera {...props} />
      <RenderBudget compact={compact} flight={flight} onDpr={props.onDpr} />
      {!compact && <WarmShaders />}
      <StarVolume compact={compact} />
      <WorldPlanet center={[0,-1.4,0]} radius={10.85} tint={alternate ? '#62e5e3' : '#6a85ff'} geology="earth"
        seed={3.91} compact={compact} surface={earth} cloudMap={clouds} />
      <PolarAurora radius={10.85} compact={compact} alternate={alternate} />
      <SurveyProbe compact={compact} />
      {(!compact || moonRequested) && <Suspense fallback={null}><Moon compact={compact} /></Suspense>}
      <AsteroidBelt compact={compact} />
      {astronautRequested && <Suspense fallback={null}><AstronautModel earth={earth} clouds={clouds} /></Suspense>}
      <group ref={skillGroup}>
        {skills.map((skill, index) => (
          <WorldPlanet key={skill.name} center={skillCenters[index]} radius={index === 3 ? 1.62 : .66+index%3*.24}
            tint={skill.color} seed={4.51+index*13.8} compact={compact} ring={index === 3 || index === 1}
            geology={skillSurfaces[index % skillSurfaces.length]} />
        ))}
      </group>
      <group ref={projectGroup}>
        {projects.map((project, index) => (
          <WorldPlanet key={project.id} center={projectCenters[index]} radius={4.25+Math.sin(index*1.6)*.62}
            tint={project.color} seed={9.19+index*14.1} compact={compact} ring={index === 0 || index === 3}
            companion={index === 0 || index === 2 || index === 3}
            geology={projectSurfaces[index]} />
        ))}
      </group>
      <WaypointStars flight={flight} />
      <MilkyWay flight={flight} compact={compact} alternate={alternate}>
        <Nebula compact={compact} alternate={alternate} />
      </MilkyWay>
    </>
  );
}

export default memo(function FlightViewport(props: ViewportProps) {
  const [dpr, setDpr] = useState(1);
  return (
    <>
      {!props.compact && <LoadStatus onProgress={props.onProgress} />}
      <Canvas className="flight-canvas" dpr={dpr}
        camera={{ position: [1,4.5,30], fov: props.compact ? 67 : 49, near: .075, far: 485 }}
        gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.toneMapping = ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.13;
          gl.setClearColor(new Color('#03040b'));
        }}
        fallback={null}>
        <Suspense fallback={null}><FlightWorld {...props} onDpr={setDpr} /></Suspense>
      </Canvas>
    </>
  );
});
