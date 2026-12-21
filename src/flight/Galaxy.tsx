import { useFrame, useLoader } from '@react-three/fiber';
import { Suspense, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Euler, Group, MathUtils,
  Quaternion, ShaderMaterial, TextureLoader, Vector3,
} from 'three';
import { VolumePass } from './Environment';
import { randomGenerator, type FlightState } from './route';

const radius = 32;
const halfHeight = .66;
const center = new Vector3(-.8,.05,-441);
const tilt = new Euler(.55,-.27,-.21);
const localFrame = new Quaternion().setFromEuler(tilt).invert();
const armOffsets = [0, Math.PI, 1.34, 4.48];

const diskMotion = /* glsl */ `
  float rotationAt(float radius, float time) {
    return -.27 + time*.037 + sin(time*.42 + radius*3.8)*.09*(1.0-.48*radius);
  }
  vec2 rotateDisk(vec2 xy, float angle) {
    float s = sin(angle), c = cos(angle);
    return mat2(c,s,-s,c)*xy;
  }
`;

const volumeVertex = /* glsl */ `
  varying vec3 vHull;
  void main() {
    vHull = position / ${radius.toFixed(1)};
    gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);
  }
`;

const volumeFragment = /* glsl */ `
  ${diskMotion}
  uniform sampler2D uAtlas;
  uniform vec3 uEye;
  uniform float uTime;
  uniform float uVisibility;
  uniform float uInterior;
  uniform float uSignal;
  uniform float uPalette;
  varying vec3 vHull;

  void main() {
    vec3 direction = normalize(vHull-uEye);
    vec3 inv = 1.0/(direction + vec3(.00001));
    vec3 bounds = vec3(1.0,1.0,${halfHeight});
    vec3 enter = (-bounds-uEye) * inv;
    vec3 exit = (bounds-uEye) * inv;
    vec3 starts = min(enter,exit);
    vec3 ends = max(enter,exit);
    float nearHit = max(0.0,max(starts.x,max(starts.y,starts.z)));
    float farHit = min(ends.x,min(ends.y,ends.z));
    if (nearHit >= farHit) discard;
    float stride = (farHit-nearHit)/float(GALAXY_STEPS);
    vec3 light = vec3(0.0);
    vec3 blue = mix(vec3(.073,.34,1.0),vec3(.026,.65,.83),uPalette);
    vec3 lavender = mix(vec3(.53,.18,.91),vec3(.28,.45,.93),uPalette);
    vec3 warm = vec3(1.0,.55,.20);
    vec3 pink = mix(vec3(1.0,.16,.38),vec3(.52,.19,.89),uPalette);
    float signal = uSignal >= 0.0 ? max(0.0,1.0-uSignal) : 0.0;
    float rotation = -rotationAt(.42,uTime);

    for (int sampleIndex=0; sampleIndex<GALAXY_STEPS; sampleIndex++) {
      vec3 p = uEye+direction*(nearHit+stride*(float(sampleIndex)+.5));
      float r = length(p.xy);
      if (r >= 1.0) continue;
      vec2 orbit = rotateDisk(p.xy,rotation);
      vec2 texturePoint = orbit*.5+.5;
      bool inWake = p.z < -.27 && uInterior > .01;
      if (inWake) texturePoint = orbit*.97 + vec2(.61,.52) + vec2(p.z*.19,-p.z*.26);
      vec3 density = texture2D(uAtlas,texturePoint).rgb;
      float border = 1.0-smoothstep(.78,1.0,r);
      float veil = exp2(-10.0*abs(p.z))*border;
      vec3 core = vec3(orbit.x*4.4,orbit.y*10.4,p.z*10.8);
      float centralBar = exp2(-dot(core,core));
      float disk = exp2(-p.z*p.z*108.0);
      vec3 emission = mix(blue,lavender,density.g)*veil*(.025+density.r*.82);
      emission += (blue*density.r*(1.0-.66*density.g) + pink*density.b*1.62)*disk*1.65;
      emission += warm*centralBar*(1.9+centralBar*1.6);
      if (inWake) {
        vec2 knot = (p.xy-vec2(.08,-.32))*vec2(2.85,4.8);
        float height = (p.z+.54)*7.8;
        float glow = exp2(-dot(knot,knot)-height*height)*(.14+.86*smoothstep(.03,.57,density.r));
        emission += mix(blue,lavender,smoothstep(.19,.52,density.r)) * glow * uInterior * 2.5;
      }
      if (signal > .0) {
        float wave = exp(-abs(r-uSignal)*66.0)*signal;
        emission += vec3(.30,.66,1.0)*wave*veil*1.58;
      }
      light += emission*stride;
    }

    // Resolve the denser, thinner star lanes without depending on a ray step hitting the midplane.
    float midplane = -uEye.z/(direction.z + .00001);
    if (midplane > nearHit && midplane < farHit) {
      vec2 xy = (uEye+direction*midplane).xy;
      float r = length(xy);
      vec2 orbit = rotateDisk(xy,-rotationAt(r,uTime));
      vec3 density = texture2D(uAtlas,orbit*.5+.5).rgb;
      float throughDust = 1.0 -.78*smoothstep(.035,.52,density.g);
      float sheetVisibility = smoothstep(.04,.21,abs(uEye.z))*smoothstep(.09,.35,abs(direction.z));
      vec3 arms = mix(blue,lavender,smoothstep(.06,.45,density.g));
      float skin = pow(density.r,1.27)*2.65*throughDust;
      vec2 core = orbit*vec2(3.9,10.7);
      float bar = exp2(-dot(core,core));
      light += (arms*skin + pink*pow(density.b,.73)*.87 + warm*bar*.52)*sheetVisibility;
    }

    light = 1.0-exp(-light*uVisibility);
    float alpha = clamp(max(max(light.r,light.g),light.b)*1.12,0.0,1.0);
    gl_FragColor = vec4(light/max(.001,alpha),alpha);
  }
`;

const starVertex = /* glsl */ `
  ${diskMotion}
  attribute vec3 aTint;
  attribute vec3 aStar;
  attribute float aDepthCloud;
  uniform float uPixels;
  uniform float uVisibility;
  uniform float uInterior;
  uniform float uSignal;
  uniform float uTime;
  varying vec3 vTint;
  varying float vOpacity;
  varying float vCloud;
  varying float vFlare;

  void main() {
    vec3 star = position;
    float r = length(star.xy)/${radius.toFixed(1)};
    float phase = aStar.z*6.2831853;
    if (aDepthCloud < 1.5) {
      star.xy = rotateDisk(star.xy,rotationAt(r,uTime)+sin(uTime*.73+phase)*.012);
      star.z += sin(uTime*.42+phase)*.16;
    } else {
      star.x += sin(uTime*.29+phase)*.48;
      star.y += cos(uTime*.23+phase)*.44;
      star.z += cos(uTime*.28+phase)*.64;
    }
    vec4 view = modelViewMatrix*vec4(star,1.0);
    float depth = -view.z;
    float wave = 0.0;
    if (uSignal >= 0.0 && uSignal < 1.15) {
      wave = exp(-abs(r-uSignal)*64.0)*max(0.0,1.0-uSignal);
    }
    float shimmer = .82+.18*sin(uTime*(.78+aStar.z*1.39)+phase*12.8);
    float cloud = mod(aDepthCloud,2.0);
    float rare = step(.993,aStar.z)*(1.0-cloud);
    gl_Position = projectionMatrix*view;
    gl_PointSize = clamp(aStar.x*(1.0+rare*2.1)/max(1.0,depth),.68,cloud>.5 ? 38.0 : 9.3+rare*11.0)*uPixels;
    vTint = aTint + vec3(.27,.65,1.0)*wave;
    vOpacity = uVisibility*smoothstep(.32,2.4,depth)*(aStar.y*shimmer + wave*.23);
    if (aDepthCloud >= 1.5) vOpacity *= uInterior;
    vCloud = cloud;
    vFlare = rare*shimmer;
  }
`;

const starFragment = /* glsl */ `
  varying vec3 vTint;
  varying float vOpacity;
  varying float vCloud;
  varying float vFlare;
  void main() {
    vec2 p = gl_PointCoord*2.0-1.0;
    float d = dot(p,p);
    if (d > 1.0) discard;
    float point = .70*exp(-11.6*d)+.30*exp(-3.2*d);
    float cloud = exp(-3.6*d);
    float spike = exp(-abs(p.x)*36.0-abs(p.y)*4.3) + exp(-abs(p.y)*36.0-abs(p.x)*4.3);
    float glow = (mix(point,cloud,vCloud) + spike*vFlare*.28)*(1.0-smoothstep(.54,1.0,d));
    gl_FragColor = vec4(vTint,vOpacity*glow);
    #include <colorspace_fragment>
  }
`;

function galaxyStars(compact: boolean) {
  const count = compact ? 4600 : 12600;
  const positions = new Float32Array(count*3);
  const colors = new Float32Array(count*3);
  const stars = new Float32Array(count*3);
  const clouds = new Float32Array(count);
  const random = randomGenerator(78051);
  const position = new Vector3();
  const gaussian = () => random()+random()+random()-1.5;

  for (let index = 0; index < count; index++) {
    const population = random();
    const seed = random();
    const offset = index*3;
    if (population < .19) {
      // Depth stars follow the route beyond the disk so the contact view still feels inside the galaxy.
      const angle = random()*Math.PI*2;
      const distance = 20*random()**.68;
      position.set(
        3.5+Math.cos(angle)*distance, 1.1+Math.sin(angle)*distance*.57, -4-random()*47,
      ).applyQuaternion(localFrame);
      const fog = random() < .13;
      const warm = random();
      positions.set([position.x,position.y,position.z], offset);
      colors.set(fog ? [.25+warm*.37,.27+warm*.16,.82] : [.51+warm*.39,.67+warm*.24,.98], offset);
      stars.set([fog ? 470+random()*450 : 30+random()*72, fog ? .045+random()*.064 : .19+random()*.43, seed], offset);
      clouds[index] = fog ? 3 : 2;
      continue;
    }

    if (population < .34) {
      // The central population forms a long, thick stellar bar.
      const side = gaussian();
      const x = side*radius*.24;
      const slim = 1-MathUtils.smoothstep(Math.abs(side),.2,1.5)*.56;
      positions.set([x,gaussian()*radius*.15*slim,gaussian()*4.6*slim], offset);
      colors.set([1,.70+random()*.22,.35+random()*.36], offset);
      stars.set([30+random()**2.9*103,.13+random()**2*.32,seed], offset);
      continue;
    }

    const arm = Math.floor(random()**1.26*4);
    const phase = armOffsets[arm];
    const r = .14+random()*.84;
    const lane = 2.24*Math.log((r+.092)/.282)+phase+.15*Math.sin(r*10+phase);
    const angle = lane + gaussian()*(.19+r*.21)*(random()<.81 ? 1 : 3.4);
    const height = gaussian()*(1.35+r*.93);
    const nursery = random() < .044;
    positions.set([Math.cos(angle)*r*radius,Math.sin(angle)*r*radius,height], offset);
    if (nursery) {
      colors.set([.72+random()*.28,.23+random()*.27,.45+random()*.39], offset);
      stars.set([240+random()*430,.055+random()*.105,seed], offset);
      clouds[index] = 1;
    } else {
      const warm = random();
      colors.set([.41+warm*.50,.56+warm*.32,.95+warm*.05], offset);
      stars.set([28+random()**3.6*157,.13+random()**1.52*.63,seed], offset);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions,3));
  geometry.setAttribute('aTint', new BufferAttribute(colors,3));
  geometry.setAttribute('aStar', new BufferAttribute(stars,3));
  geometry.setAttribute('aDepthCloud', new BufferAttribute(clouds,1));
  return geometry;
}

function galaxyUniforms() {
  return {
    uEye: { value: new Vector3() },
    uTime: { value: 0 },
    uVisibility: { value: 0 },
    uInterior: { value: 0 },
    uPixels: { value: 1 },
    uSignal: { value: -1 },
    uPalette: { value: 0 },
  };
}

function GalacticDust({ region, clock, compact }: {
  region: RefObject<Group | null>;
  clock: ReturnType<typeof galaxyUniforms>;
  compact: boolean;
}) {
  const atlas = useLoader(TextureLoader, '/space/milky-way-density.webp');
  const material = useMemo(() => new ShaderMaterial({
    uniforms: { ...clock, uAtlas: { value: atlas } },
    defines: { GALAXY_STEPS: compact ? 5 : 7 },
    vertexShader: volumeVertex, fragmentShader: volumeFragment,
    transparent: true, side: BackSide, depthWrite: false,
  }), [atlas, clock, compact]);

  return (
    <group ref={region} position={center} rotation={tilt} visible={false}>
      <mesh material={material}>
        <boxGeometry args={[radius*2,radius*2,radius*halfHeight*2]} />
      </mesh>
    </group>
  );
}

function GalacticStars({ region, clock, compact }: {
  region: RefObject<Group | null>;
  clock: ReturnType<typeof galaxyUniforms>;
  compact: boolean;
}) {
  const geometry = useMemo(() => galaxyStars(compact), [compact]);
  const material = useMemo(() => new ShaderMaterial({
    uniforms: clock,
    vertexShader: starVertex, fragmentShader: starFragment,
    transparent: true, blending: AdditiveBlending, depthWrite: false,
  }), [clock]);
  return (
    <group ref={region} position={center} rotation={tilt} visible={false}>
      <points geometry={geometry} material={material} />
    </group>
  );
}

export default function MilkyWay({ flight, compact, alternate, children }: {
  flight: RefObject<FlightState>;
  compact: boolean;
  alternate: boolean;
  children: ReactNode;
}) {
  const stars = useRef<Group>(null);
  const dust = useRef<Group>(null);
  const lastSignal = useRef(0);
  const clock = useMemo(galaxyUniforms, []);
  const [requested, setRequested] = useState(false);
  const queued = useRef(false);

  useFrame(({ camera, gl }, delta) => {
    const dt = Math.min(delta, .075);
    clock.uTime.value += dt;
    const z = camera.position.z;
    if (!queued.current && z < -265) {
      queued.current = true;
      setRequested(true);
    }
    const visibility = 1-MathUtils.smoothstep(z,-365,-336);
    clock.uVisibility.value = visibility;
    if (stars.current) stars.current.visible = visibility > .001;
    if (dust.current) dust.current.visible = visibility > .001;
    if (visibility <= .001) return;
    clock.uEye.value.copy(camera.position).sub(center).applyQuaternion(localFrame).divideScalar(radius);
    clock.uInterior.value = 1-MathUtils.smoothstep(z,-426,-402);
    clock.uPalette.value = alternate ? .78 : .12;
    clock.uPixels.value = gl.getPixelRatio();
    if (flight.current.signal !== lastSignal.current) {
      lastSignal.current = flight.current.signal;
      clock.uSignal.value = 0;
    }
    if (clock.uSignal.value >= 0) clock.uSignal.value = Math.min(1.2, clock.uSignal.value + dt*.69);
  }, -24);

  return (
    <>
      <VolumePass compact={compact} galaxy={dust}>
        {children}
        {requested && <Suspense fallback={null}>
          <GalacticDust region={dust} clock={clock} compact={compact} />
        </Suspense>}
      </VolumePass>
      {requested && <GalacticStars region={stars} clock={clock} compact={compact} />}
    </>
  );
}
