import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry,
  DoubleSide, Group, LatheGeometry, MeshBasicMaterial, MeshStandardMaterial, Quaternion,
  ShaderMaterial, TorusGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise, reliefNormal } from './shaders';

const auroraVertex = /* glsl */ `
  uniform float uTime;
  uniform float uRadius;
  varying vec2 vCurtain;
  varying float vDay;
  void main() {
    float angle = position.x, height = position.y, hemisphere = position.z;
    float ripple = sin(angle*5.0-uTime*.63)*.049 + sin(angle*11.0+uTime*.32)*.021;
    float latitude = hemisphere*(1.025 + ripple + height*.060);
    float altitude = uRadius*(1.018 + height*(.077+.023*sin(angle*7.0+uTime*.5)));
    vec3 radial = vec3(cos(angle)*cos(latitude),sin(latitude),sin(angle)*cos(latitude));
    vCurtain = vec2(angle,height);
    vDay = dot(mat3(modelMatrix)*radial, normalize(vec3(.53,.79,.34)));
    gl_Position = projectionMatrix*modelViewMatrix*vec4(radial*altitude,1.0);
  }
`;

const auroraFragment = /* glsl */ `
  uniform float uTime;
  uniform float uTeal;
  varying vec2 vCurtain;
  varying float vDay;
  void main() {
    float angle = vCurtain.x, height = vCurtain.y;
    float waves = .50 + .22*sin(angle*8.0-uTime*.82) + .18*sin(angle*17.0+uTime*.44);
    float strands = .76+.24*sin(angle*94.0+sin(angle*19.0+uTime)*1.4-uTime*2.0);
    strands = mix(strands,.76,smoothstep(.015,.047,fwidth(angle)));
    float light = smoothstep(0.0,.17,height)*(1.0-smoothstep(.24,1.0,height));
    float dark = 1.0-smoothstep(-.16,.80,vDay);
    vec3 green = mix(vec3(.052,.95,.41),vec3(.06,.95,.75),uTeal);
    vec3 color = mix(green,vec3(.36,.23,1.0),smoothstep(.30,.96,height));
    gl_FragColor = vec4(color, light*strands*smoothstep(.24,.74,waves)*(.18+.42*dark));
    #include <colorspace_fragment>
  }
`;

export function PolarAurora({ compact, alternate, radius }: { compact: boolean; alternate: boolean; radius: number }) {
  const curtains = useRef<Group>(null);
  const geometry = useMemo(() => {
    const segments = compact ? 96 : 176;
    const positions = [];
    const indices = [];
    const heights = 5;
    for (const hemisphere of [1,-1]) {
      const start = positions.length / 3;
      for (let column = 0; column <= segments; column++) {
        for (let level = 0; level <= heights; level++) {
          positions.push(column/segments*Math.PI*2, level/heights, hemisphere);
          if (column === segments || level === heights) continue;
          const current = start + column*(heights+1) + level;
          const next = current + heights + 1;
          indices.push(current, next, current+1, next, next+1, current+1);
        }
      }
    }
    const mesh = new BufferGeometry();
    mesh.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    mesh.setIndex(indices);
    return mesh;
  }, [compact]);
  const material = useMemo(() => new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uRadius: { value: radius }, uTeal: { value: Number(alternate) } },
    vertexShader: auroraVertex, fragmentShader: auroraFragment, side: DoubleSide,
    transparent: true, forceSinglePass: true, blending: AdditiveBlending, depthWrite: false,
  }), [alternate, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ camera }, delta) => {
    if (!curtains.current) return;
    curtains.current.visible = camera.position.z > -22;
    if (curtains.current.visible) material.uniforms.uTime.value += Math.min(delta,.08);
  });

  return (
    <group ref={curtains} position={[0,-1.4,0]} rotation-z={.15}>
      <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />
    </group>
  );
}

type ProbePart = 'hull' | 'frame' | 'foil' | 'cell' | 'lens' | 'beacon';
type PartGeometry = Partial<Record<ProbePart, BufferGeometry[]>>;

function addPart(parts: PartGeometry, material: ProbePart, geometry: BufferGeometry) {
  (parts[material] ??= []).push(geometry);
}

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  return new BoxGeometry(w,h,d).translate(x,y,z);
}

function rod(from: Vector3, to: Vector3, radius: number) {
  const axis = new Vector3().subVectors(to,from);
  const orientation = new Quaternion().setFromUnitVectors(new Vector3(0,1,0), axis.clone().normalize());
  const center = from.clone().lerp(to,.5);
  return new CylinderGeometry(radius,radius,axis.length(),7).applyQuaternion(orientation).translate(center.x,center.y,center.z);
}

function probeHull() {
  const parts: PartGeometry = {};
  addPart(parts,'foil',new CylinderGeometry(.455,.53,.88,10).rotateX(Math.PI/2));
  addPart(parts,'frame',new CylinderGeometry(.465,.495,.085,10).rotateX(Math.PI/2).translate(0,0,.414));
  addPart(parts,'hull',new CylinderGeometry(.505,.464,.075,10).rotateX(Math.PI/2).translate(0,0,-.438));
  addPart(parts,'hull',new CylinderGeometry(.45,.48,.042,10).rotateX(Math.PI/2).translate(0,0,-.20));
  addPart(parts,'hull',box(.47,.18,.075,.12,-.21,.482));
  addPart(parts,'frame',box(.219,.29,.09,.234,.13,.474));
  addPart(parts,'hull',box(.327,.112,.19,.14,.43,.07));
  for (const sign of [-1,1]) {
    addPart(parts,'frame',box(.075,.42,.37,sign*.49,0,.03));
    addPart(parts,'hull',box(.063,.055,.59,sign*.30,.29,-.061));
  }
  addPart(parts,'hull',new CylinderGeometry(.148,.169,.137,14).rotateX(Math.PI/2).translate(-.162,.028,.502));
  addPart(parts,'frame',new CylinderGeometry(.136,.150,.13,14).rotateX(Math.PI/2).translate(-.162,.028,.629));
  addPart(parts,'lens',new CylinderGeometry(.106,.106,.012,14).rotateX(Math.PI/2).translate(-.162,.028,.699));
  addPart(parts,'beacon',new CylinderGeometry(.025,.025,.021,8).rotateX(Math.PI/2).translate(.24,-.215,.528));
  for (let i = 0; i < 5; i++) {
    addPart(parts,'hull',box(.017,.244,.027,.153+i*.040,.13,.532));
  }
  addPart(parts,'frame',rod(new Vector3(-.26,.37,-.27),new Vector3(-.52,.83,-.31),.013));
  addPart(parts,'frame',rod(new Vector3(.27,-.41,-.24),new Vector3(.53,-.75,-.40),.012));
  return parts;
}

function solarWing() {
  const parts: PartGeometry = {};
  addPart(parts,'frame',box(.27,.10,.11,.08,0,0));
  addPart(parts,'hull',box(1.54,.59,.044,.93,0,0));
  addPart(parts,'frame',box(1.58,.028,.065,.93,.294,.004));
  addPart(parts,'frame',box(1.58,.028,.065,.93,-.294,.004));
  addPart(parts,'frame',box(.026,.59,.065,.16,0,.004));
  addPart(parts,'frame',box(.027,.59,.065,1.70,0,.004));
  for (let column = 0; column < 8; column++) {
    for (let row = 0; row < 3; row++) {
      addPart(parts,'cell',box(.177,.163,.019,.27+column*.188,(row-1)*.18,.031));
    }
  }
  addPart(parts,'foil',box(1.49,.535,.006,.93,0,-.024));
  return parts;
}

function antenna(detailed: boolean) {
  const parts: PartGeometry = {};
  const dish = Array.from({ length: 7 }, (_, index) => {
    const r = index/6;
    return new Vector2(r*.46, -.11 + .27*r*r);
  });
  addPart(parts,'hull',new LatheGeometry(dish,detailed ? 32 : 20).rotateX(Math.PI/2));
  addPart(parts,'frame',new TorusGeometry(.46,.017,6,detailed ? 32 : 20).translate(0,0,.16));
  addPart(parts,'frame',new TorusGeometry(.34,.004,4,detailed ? 32 : 20).translate(0,0,.041));
  addPart(parts,'frame',new CylinderGeometry(.065,.075,.30,10).rotateX(Math.PI/2).translate(0,0,-.14));
  for (let arm = 0; arm < 3; arm++) {
    const a = arm*Math.PI*2/3+.35;
    addPart(parts,'frame',rod(new Vector3(Math.cos(a)*.43,Math.sin(a)*.43,.14),new Vector3(0,0,.32),.011));
  }
  addPart(parts,'foil',new CylinderGeometry(.049,.058,.091,10).rotateX(Math.PI/2).translate(0,0,.34));
  return parts;
}

function mergeParts(parts: PartGeometry) {
  return Object.entries(parts).map(([part, pieces]) => {
    const geometry = mergeGeometries(pieces);
    for (const piece of pieces) piece.dispose();
    if (!geometry) throw new Error('Incompatible survey probe geometry for ' + part);
    return { part: part as ProbePart, geometry };
  });
}

function probeMaterials() {
  const foil = new MeshStandardMaterial({ color: '#bc8835', roughness: .51, metalness: .60 });
  foil.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 vProbeLocal;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vProbeLocal = position;
    `);
    shader.fragmentShader = `varying vec3 vProbeLocal;\n${noise}\n${reliefNormal}\n` + shader.fragmentShader
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float folds = field(vProbeLocal*vec3(57.0,38.0,76.0));
        float quilt = sin(vProbeLocal.y*77.0 + folds*2.6)*.5+.5;
        float creases = folds*.69+quilt*.31;
        diffuseColor.rgb *= .66+creases*.56;
      `)
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        normal = applyRelief(-vViewPosition,normal,creases*.007);
      `);
  };
  return {
    foil,
    hull: new MeshStandardMaterial({ color: '#afb9c1', roughness: .56, metalness: .29, side: DoubleSide, forceSinglePass: true }),
    frame: new MeshStandardMaterial({ color: '#252d3a', roughness: .38, metalness: .43 }),
    cell: new MeshStandardMaterial({ color: '#143e89', roughness: .29, metalness: .28, emissive: '#0b2553', emissiveIntensity: .29 }),
    lens: new MeshStandardMaterial({ color: '#60b4ca', roughness: .17, metalness: .37, emissive: '#0f4354', emissiveIntensity: .37 }),
    beacon: new MeshBasicMaterial({ color: new Color('#8aefff').multiplyScalar(1.4) }),
  };
}

export function SurveyProbe({ compact }: { compact: boolean }) {
  const spacecraft = useRef<Group>(null);
  const starboard = useRef<Group>(null);
  const port = useRef<Group>(null);
  const reflector = useRef<Group>(null);
  const time = useRef(0);
  const materials = useMemo(probeMaterials, []);
  const hull = useMemo(() => mergeParts(probeHull()), []);
  const wing = useMemo(() => mergeParts(solarWing()), []);
  const dish = useMemo(() => mergeParts(antenna(!compact)), [compact]);
  useEffect(() => () => {
    for (const { geometry } of [...hull,...wing]) geometry.dispose();
    for (const material of Object.values(materials)) material.dispose();
  }, [hull, materials, wing]);
  useEffect(() => () => {
    for (const { geometry } of dish) geometry.dispose();
  }, [dish]);

  useFrame(({ camera }, delta) => {
    const craft = spacecraft.current;
    if (!craft) return;
    craft.visible = camera.position.z < 18 && camera.position.z > -21;
    if (!craft.visible) return;
    const t = time.current += Math.min(.075,delta);
    const orbit = -.83 + Math.sin(t*.13)*.06;
    craft.position.set(Math.cos(orbit)*16.25-.38, 1.61+Math.sin(t*.28)*.32, Math.sin(orbit)*16.25);
    craft.rotation.set(-.17+Math.sin(t*.32)*.12,-.61+Math.sin(t*.37)*.24,-.29+Math.sin(t*.23)*.15);
    if (starboard.current) starboard.current.rotation.x = .22 + Math.sin(t*.49)*.19;
    if (port.current) port.current.rotation.x = -.10 - Math.sin(t*.49)*.19;
    if (reflector.current) {
      reflector.current.rotation.x = -.26 + Math.sin(t*.44)*.13;
      reflector.current.rotation.y = -.34 + Math.sin(t*.54)*.17;
    }
    const beacon = .77 + Math.pow(.5+.5*Math.sin(t*3.5),8)*.75;
    materials.beacon.color.setRGB(.31*beacon, .86*beacon, beacon);
  });

  return (
    <group ref={spacecraft} visible={false} scale={.91}>
      {hull.map(({ part, geometry }) => <mesh key={part} geometry={geometry} material={materials[part]} />)}
      <group ref={starboard} position={[.49,0,0]}>
        {wing.map(({ part, geometry }) => <mesh key={part} geometry={geometry} material={materials[part]} />)}
      </group>
      <group ref={port} position={[-.49,0,0]} rotation-z={Math.PI}>
        {wing.map(({ part, geometry }) => <mesh key={part} geometry={geometry} material={materials[part]} />)}
      </group>
      <group ref={reflector} position={[.23,.59,.09]}>
        {dish.map(({ part, geometry }) => <mesh key={part} geometry={geometry} material={materials[part]} />)}
      </group>
    </group>
  );
}
