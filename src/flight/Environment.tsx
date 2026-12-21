import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, Data3DTexture, GLSL3, Group,
  IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, LinearFilter, MathUtils, Mesh, Object3D, RepeatWrapping, RGFormat,
  Scene, ShaderMaterial, Vector3, WebGLRenderTarget, type WebGLProgramParametersWithUniforms,
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomGenerator, sampleFlight, type Coord } from './route';
import { nebulaFragment, noise, reliefNormal, surfaceVertex } from './shaders';

const starsVertex = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uPixels;
  uniform float uSpeed;
  varying float vLight;
  varying vec3 vTint;
  varying vec2 vDirection;
  varying float vSpeed;
  void main() {
    vec3 p = position;
    p.xy += vec2(sin(uTime*.14+aSeed*19.0),cos(uTime*.12+aSeed*34.0)) * (.12+aSeed*.44);
    p.z += sin(aSeed*54.0+uTime*(.04+aSeed*.06))*.7;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    float size = clamp((122.0+pow(aSeed,6.0)*300.0)/max(9.0,-view.z), .9, 6.2) * uPixels;
    vSpeed = uSpeed * clamp(32.0/max(8.0,-view.z),.1,1.0);
    gl_PointSize = size * (1.0+vSpeed*3.6);
    vDirection = normalize(gl_Position.xy / max(gl_Position.w, 0.001) + vec2(.0001));
    vLight = .4 + sin(uTime*(.3+aSeed*.93)+aSeed*272.0)*.22 + pow(aSeed,5.0)*.27;
    vTint = mix(vec3(.35,.43,.92),vec3(.91,.79,1.0),fract(aSeed*12.41));
  }
`;
const starsFragment = /* glsl */ `
  varying float vLight;
  varying vec3 vTint;
  varying vec2 vDirection;
  varying float vSpeed;
  void main() {
    vec2 xy = gl_PointCoord-.5;
    vec2 streak = vec2(dot(xy,vDirection),dot(xy,vec2(-vDirection.y,vDirection.x)));
    streak.y *= 1.0+vSpeed*4.4;
    float r = length(streak);
    float light = exp(-r*r*27.0)*(1.0-smoothstep(.32,.5,r));
    gl_FragColor = vec4(vTint, light*vLight);
    #include <colorspace_fragment>
  }
`;

export function StarVolume({ compact }: { compact: boolean }) {
  const geometry = useMemo(() => {
    const count = compact ? 4700 : 12800;
    const positions = new Float32Array(count*3);
    const seeds = new Float32Array(count);
    const random = randomGenerator(78);
    for (let index = 0; index < count; index++) {
      const galaxy = index < count*.27;
      const angle = random()*Math.PI*2;
      const radius = Math.sqrt(random()) * (galaxy ? 60 : 157);
      const twist = galaxy ? angle + radius*.14 : angle;
      positions[index*3] = Math.cos(twist)*radius + (galaxy ? 25 : 0);
      positions[index*3+1] = galaxy ? (random()-.5)*10 + Math.sin(twist)*radius*.31 + 5 : Math.sin(twist)*radius*.75;
      positions[index*3+2] = galaxy ? -304 + (random()-.5)*88 + Math.sin(twist)*radius*.65 : 45-random()*650;
      seeds[index] = random();
    }
    const object = new BufferGeometry();
    object.setAttribute('position', new BufferAttribute(positions, 3));
    object.setAttribute('aSeed', new BufferAttribute(seeds, 1));
    return object;
  }, [compact]);
  const material = useMemo(() => new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPixels: { value: 1 }, uSpeed: { value: 0 } },
    vertexShader: starsVertex, fragmentShader: starsFragment, transparent: true,
    depthWrite: false, blending: AdditiveBlending,
  }), []);
  const previous = useMemo(() => new Vector3(1,4.5,30), []);

  useFrame(({ camera, gl }, delta) => {
    const d = Math.min(.08, delta);
    const speed = previous.distanceTo(camera.position)/Math.max(.001, delta);
    material.uniforms.uTime.value += d;
    material.uniforms.uPixels.value = gl.getPixelRatio();
    material.uniforms.uSpeed.value += (Math.min(1.25, speed/78) - material.uniforms.uSpeed.value)*(1-Math.exp(-5*d));
    previous.copy(camera.position);
  });
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

function rockGeometry(detail: number, seed: number) {
  const geometry = new IcosahedronGeometry(1, detail);
  const random = randomGenerator(seed);
  const variation = new Map<string, number>();
  const craters = Array.from({ length: detail > 2 ? 7 : 3 }, () => {
    const y = random()*2-1;
    const angle = random()*Math.PI*2;
    const width = Math.sqrt(1-y*y);
    const radius = .19+random()*.27;
    return { x: Math.cos(angle)*width, y, z: Math.sin(angle)*width, radius };
  });
  const positions = geometry.attributes.position;
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index), y = positions.getY(index), z = positions.getZ(index);
    const key = [x, y, z].map((part) => part.toFixed(4)).join(',');
    if (!variation.has(key)) {
      let shape = .98 + .12*Math.sin(x*4.7+y*3.1+z*4.6) + .093*Math.sin(x*8.1-y*7.5+z*5.1);
      shape += .055*Math.sin(y*15.3+z*9.6+x*8.8) + (random()-.5)*.065;
      for (const crater of craters) {
        const distance = Math.sqrt(Math.max(0,2-2*(x*crater.x+y*crater.y+z*crater.z)))/crater.radius;
        const cavity = 1-MathUtils.smoothstep(.16,.92,distance);
        const rim = 1-MathUtils.smoothstep(.03,.23,Math.abs(distance-1));
        shape += crater.radius * (rim*.15 - cavity*.39);
      }
      variation.set(key,shape);
    }
    const r = variation.get(key)!;
    positions.setXYZ(index, x*r, y*r, z*r);
  }
  geometry.deleteAttribute('normal');
  geometry.deleteAttribute('uv');
  const joined = mergeVertices(geometry);
  geometry.dispose();
  joined.computeVertexNormals();
  return joined;
}

function rockSurface(shader: WebGLProgramParametersWithUniforms, time: { value: number }, foreground: boolean, icy = false) {
  shader.uniforms.uRockTime = time;
  shader.vertexShader = /* glsl */ `
    varying vec3 vRock;
    #ifdef USE_INSTANCING
      attribute vec2 aRockMotion;
      uniform float uRockTime;
      vec3 tumble(vec3 p) {
        float angle = uRockTime*aRockMotion.y + aRockMotion.x;
        float s = sin(angle), c = cos(angle);
        float tilt = angle*.77;
        float a = sin(tilt), b = cos(tilt);
        vec3 aroundY = vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);
        return vec3(aroundY.x,aroundY.y*b-aroundY.z*a,aroundY.y*a+aroundY.z*b);
      }
    #endif
  ` + shader.vertexShader.replace(
    '#include <beginnormal_vertex>', /* glsl */ `
      #include <beginnormal_vertex>
      #ifdef USE_INSTANCING
        objectNormal = tumble(objectNormal);
      #endif
    `,
  ).replace('#include <begin_vertex>', /* glsl */ `
    #include <begin_vertex>
    vRock = position;
    #ifdef USE_INSTANCING
      float drift = uRockTime*.29 + aRockMotion.x;
      transformed = tumble(transformed) + vec3(sin(drift)*.4,cos(drift*.79)*.3,sin(drift*.72)*.5);
    #endif
  `);
  shader.fragmentShader = `${noise}\n${foreground ? reliefNormal : ''}\nvarying vec3 vRock;\n` + shader.fragmentShader.replace(
    '#include <color_fragment>',
    `#include <color_fragment>
    float domains = field(vRock*6.3 + 18.0);
    float pores = field(vRock*54.0 + domains*2.4);
    float fractured = pow(1.0-abs(pores*2.0-1.0),7.0);
    float deposits = smoothstep(.33,.77,domains*.70+pores*.30);
    vec3 silicate = mix(vec3(.27,.24,.22), vec3(.96,.83,.71), deposits);
    diffuseColor.rgb *= silicate*(.81+.25*pores-fractured*.20);
    ${foreground ? `
      float grit = field(vRock*148.0+pores);
      float layers = sin((vRock.y+vRock.x*.33+domains*.062+pores*.015)*131.0)*.5+.5;
      float rockHeight = domains*.22+pores*.072-fractured*.042+grit*.015+layers*.008;
      diffuseColor.rgb *= .76+grit*.18+layers*.14;
      ${icy ? `
        float frost = smoothstep(.63,.88, domains*.60 + pores*.40);
        float ledge = smoothstep(.14,.65, vRock.y+domains*.38);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.21,.37,.49),frost*ledge*.74);
      ` : ''}
    ` : ''}`,
  ).replace(
    '#include <roughnessmap_fragment>',
    '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor-.13*deposits+.10*fractured,.70,1.0);',
  );
  if (foreground) {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\nnormal = applyRelief(-vViewPosition,normal,rockHeight);',
    );
  }
}

const foregroundRocks = [
  { position: [13.1,4.3,-49] as Coord, scale: [3.55,2.2,2.4] as Coord },
  { position: [-7.4,-3.1,-79] as Coord, scale: [4.5,3.2,3] as Coord },
];

export function AsteroidBelt({ compact }: { compact: boolean }) {
  const rocks = useRef<InstancedMesh>(null);
  const field = useRef<Group>(null);
  const time = useRef({ value: 0 });
  const weatherRock = useMemo(() => (shader: WebGLProgramParametersWithUniforms) => rockSurface(shader, time.current, false), []);
  const weatherCloseRock = useMemo(() => (shader: WebGLProgramParametersWithUniforms) => rockSurface(shader, time.current, true), []);
  const weatherIce = useMemo(() => (shader: WebGLProgramParametersWithUniforms) => rockSurface(shader, time.current, true, true), []);
  const geometry = useMemo(() => rockGeometry(compact ? 1 : 2, 84), [compact]);
  const large = useMemo(() => rockGeometry(compact ? 7 : 9, 279), [compact]);
  const icy = useMemo(() => rockGeometry(compact ? 6 : 8, 641), [compact]);
  const { shards, matrix, tone } = useMemo(() => {
    const random = randomGenerator(918);
    const aim = new Vector3();
    const corridor = Array.from({ length: 68 }, (_, index) => {
      const position = new Vector3();
      sampleFlight(.17 + index * .0022, position, aim);
      return position;
    });
    const field = Array.from({ length: compact ? 130 : 296 }, () => {
      const angle = random()*Math.PI*2;
      const distance = 7.8 + random()**1.67*33;
      return {
        x: 4+Math.cos(angle)*distance, y: Math.sin(angle)*distance*.65, z: -27-random()*83,
        size: .095+random()**4.05*2.05, phase: random()*6.28, speed: .08+random()*.37,
      };
    });
    const chips = foregroundRocks.flatMap(({ position: [x,y,z], scale }) => (
      Array.from({ length: compact ? 17 : 35 }, () => {
        const angle = random()*Math.PI*2;
        const spread = (1.18 + random()*.9)*scale[0];
        return {
          x: x + Math.cos(angle)*spread,
          y: y + Math.sin(angle)*spread*.52 + (random()-.5)*2.4,
          z: z + Math.sin(angle)*spread*.9,
          size: .07+random()**2.7*.38, phase: random()*6.28, speed: .14 + random()*.53,
        };
      })
    ));
    const shards = [...field,...chips].filter(({ x, y, z, size }) =>
      corridor.every((point) => (x-point.x)**2 + (y-point.y)**2 + (z-point.z)**2 > (size*1.46 + 2.35)**2));
    return { shards, matrix: new Object3D(), tone: new Color() };
  }, [compact]);

  useLayoutEffect(() => {
    const cluster = rocks.current;
    if (!cluster) return;
    const motion = new Float32Array(shards.length*2);
    for (let index = 0; index < shards.length; index++) {
      const { x, y, z, phase, size, speed } = shards[index];
      matrix.position.set(x,y,z);
      matrix.rotation.set(phase*.4,phase*.7,phase);
      matrix.scale.set(size*1.4, size*(.63+speed*.4), size);
      matrix.updateMatrix();
      cluster.setMatrixAt(index, matrix.matrix);
      tone.setHSL(.075 + speed*.18, .08 + speed*.20, .28 + speed*.67);
      cluster.setColorAt(index, tone);
      motion.set([phase, speed], index*2);
    }
    geometry.setAttribute('aRockMotion', new InstancedBufferAttribute(motion, 2));
    cluster.instanceMatrix.needsUpdate = true;
    if (cluster.instanceColor) cluster.instanceColor.needsUpdate = true;
    cluster.computeBoundingSphere();
    if (cluster.boundingSphere) cluster.boundingSphere.radius += 2.5;
  }, [geometry, matrix, shards, tone]);

  useFrame(({ camera }, delta) => {
    const group = field.current;
    if (!group) return;
    const t = time.current.value += Math.min(delta, .08);
    group.visible = camera.position.z > -126 && camera.position.z < 10;
    if (!group.visible) return;
    for (let index = 1; index < group.children.length; index++) {
      const rock = group.children[index];
      rock.rotation.x = t*(.14+index*.044)+index;
      rock.rotation.z = t*(.12+index*.018);
      rock.position.y = foregroundRocks[index-1].position[1]+Math.sin(t*.25+index)*.82;
    }
  });

  return (
    <group ref={field}>
      <instancedMesh ref={rocks} args={[geometry, undefined, shards.length]}>
        <meshStandardMaterial roughness={.96} metalness={.035} onBeforeCompile={weatherRock} />
      </instancedMesh>
      <mesh geometry={large} position={foregroundRocks[0].position} scale={foregroundRocks[0].scale}>
        <meshStandardMaterial color="#777269" roughness={.94} onBeforeCompile={weatherCloseRock} />
      </mesh>
      <mesh geometry={icy} position={foregroundRocks[1].position} scale={foregroundRocks[1].scale}>
        <meshStandardMaterial color="#586174" roughness={.91} onBeforeCompile={weatherIce} />
      </mesh>
    </group>
  );
}

function nebulaDensity(side: number) {
  const data = new Uint8Array(side**3 * 2);
  const random = randomGenerator(516);
  const grid = (cells: number) => {
    const values = Float32Array.from({ length: cells**3 }, random);
    return (x: number, y: number, z: number) => {
      const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
      const fx = x - ix, fy = y - iy, fz = z - iz;
      const u = fx*fx*(3-2*fx), v = fy*fy*(3-2*fy), w = fz*fz*(3-2*fz);
      const stride = cells**2;
      const x0 = ix%cells, x1 = (ix+1)%cells;
      const y0 = iy%cells*cells, y1 = (iy+1)%cells*cells;
      const z0 = iz%cells*stride, z1 = (iz+1)%cells*stride;
      const first = MathUtils.lerp(
        MathUtils.lerp(values[z0+y0+x0], values[z0+y0+x1], u),
        MathUtils.lerp(values[z0+y1+x0], values[z0+y1+x1], u), v,
      );
      const second = MathUtils.lerp(
        MathUtils.lerp(values[z1+y0+x0], values[z1+y0+x1], u),
        MathUtils.lerp(values[z1+y1+x0], values[z1+y1+x1], u), v,
      );
      return MathUtils.lerp(first, second, w);
    };
  };
  const low = grid(5), medium = grid(11), high = grid(22);
  for (let z=0; z<side; z++) {
    for (let y=0; y<side; y++) {
      for (let x=0; x<side; x++) {
        const px=x/side, py=y/side, pz=z/side;
        const density = .55*low(px*5,py*5,pz*5) + .29*medium(px*11,py*11,pz*11) + .16*high(px*22,py*22,pz*22);
        const index=((z*side+y)*side+x)*2;
        data[index] = Math.round(density*255);
        data[index+1] = Math.round(low(px*5+2.3,py*5+1.6,pz*5+3.1)*255);
      }
    }
  }
  const texture = new Data3DTexture(data,side,side,side);
  texture.format = RGFormat;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

export function VolumePass({ compact, children, galaxy }: {
  compact: boolean;
  children: ReactNode;
  galaxy: RefObject<Group | null>;
}) {
  const layers = useRef<Group>(null);
  const composite = useRef<Mesh>(null);
  const { gl, camera } = useThree();
  const { volume, buffer, blit, clear } = useMemo(() => {
    const volume = new Scene();
    const buffer = new WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
    const blit = new ShaderMaterial({
      uniforms: { uVolume: { value: buffer.texture } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, .999999, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uVolume;
        varying vec2 vUv;
        void main() {
          vec4 cloud = texture2D(uVolume,vUv);
          gl_FragColor = vec4(cloud.rgb/max(.001,cloud.a),cloud.a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true, depthWrite: false,
    });
    return { volume, buffer, blit, clear: new Color() };
  }, []);
  useEffect(() => {
    if (!window.requestIdleCallback || !gl.extensions.has('KHR_parallel_shader_compile')) return;
    const idle = window.requestIdleCallback(() => gl.compile(volume, camera));
    return () => window.cancelIdleCallback(idle);
  }, [camera, gl, volume]);
  useEffect(() => () => buffer.dispose(), [buffer]);

  useFrame(({ camera, gl, size }) => {
    const active = layers.current?.children.some((layer) => layer.visible) ?? false;
    if (composite.current) composite.current.visible = active;
    if (!active) return;

    // Composite the ray-marched clouds behind the geometry at a lower resolution.
    const scale = galaxy.current?.visible ? (compact ? .38 : .47) : (compact ? .45 : .55);
    const ratio = gl.getPixelRatio() * scale;
    const width = Math.max(1, Math.round(size.width * ratio));
    const height = Math.max(1, Math.round(size.height * ratio));
    if (buffer.width !== width || buffer.height !== height) buffer.setSize(width, height);
    const previous = gl.getRenderTarget();
    const alpha = gl.getClearAlpha();
    gl.getClearColor(clear);
    try {
      gl.setRenderTarget(buffer);
      gl.setClearColor(0x000000, 0);
      gl.render(volume, camera);
    } finally {
      gl.setRenderTarget(previous);
      gl.setClearColor(clear, alpha);
    }
  }, -15);

  return (
    <>
      {createPortal(<group ref={layers}>{children}</group>, volume)}
      <mesh ref={composite} material={blit} renderOrder={-4} frustumCulled={false}>
        <planeGeometry args={[2,2]} />
      </mesh>
    </>
  );
}

const nebulaRegions: { center: Coord; extent: Coord }[] = [
  { center: [-12, 1, -132], extent: [51, 32, 37] },
  { center: [34, 7, -314], extent: [58, 43, 55] },
];

export function Nebula({ compact, alternate }: { compact: boolean; alternate: boolean }) {
  const group = useRef<Group>(null);
  const density = useMemo(() => nebulaDensity(compact ? 32 : 40), [compact]);
  const layers = useMemo(() => nebulaRegions.map(({ center, extent }) => new ShaderMaterial({
    uniforms: {
      uCenter: { value: new Vector3(...center) }, uExtent: { value: new Vector3(...extent) },
      uTime: { value: 0 }, uHue: { value: 0 }, uVisibility: { value: 0 }, uDensity: { value: density },
    }, defines: { NEBULA_STEPS: compact ? 7 : 10 },
    vertexShader: surfaceVertex, fragmentShader: nebulaFragment, glslVersion: GLSL3,
    transparent: true, side: BackSide, depthWrite: false,
  })), [compact, density]);
  useEffect(() => () => density.dispose(), [density]);

  useFrame(({ camera }, delta) => {
    const region = group.current;
    if (!region) return;
    region.visible = false;
    for (let index = 0; index < layers.length; index++) {
      const material = layers[index];
      material.uniforms.uTime.value += Math.min(.08, delta);
      material.uniforms.uHue.value = (alternate ? .66 : .10) + Math.sin(material.uniforms.uTime.value*.19)*.09;
      const distance = Math.abs(camera.position.z - nebulaRegions[index].center[2]);
      const visibility = 1 - MathUtils.smoothstep(distance, index === 0 ? 44 : 52, index === 0 ? 63 : 75);
      material.uniforms.uVisibility.value = visibility;
      region.children[index].visible = visibility > .001;
      region.visible ||= region.children[index].visible;
    }
  }, -21);

  return (
    <group ref={group} visible={false}>
      {nebulaRegions.map(({ center, extent }, index) => (
        <mesh key={index} position={center} material={layers[index]}>
          <boxGeometry args={[extent[0]*2,extent[1]*2,extent[2]*2]} />
        </mesh>
      ))}
    </group>
  );
}
