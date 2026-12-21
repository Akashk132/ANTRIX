import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Box3, Group, MathUtils, Mesh, MeshStandardMaterial, Scene, Vector3, type Texture } from 'three';
import { noise, reliefNormal, surfaceVertex } from './shaders';

const location = new Vector3(-2.1, 1.35, -173);

const reflectedEarth = /* glsl */ `
  uniform sampler2D uEarth;
  uniform sampler2D uClouds;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vUv;
  void main() {
    vec3 normal = normalize(vNormal);
    vec3 view = normalize(cameraPosition-vWorld);
    vec3 sunlight = normalize(vec3(-.62,.71,-.34));
    float day = max(0.0,dot(normal,sunlight));
    float rim = pow(1.0-max(0.0,dot(normal,view)),3.0);
    vec3 surface = texture2D(uEarth,vUv).rgb;
    float cloud = smoothstep(.24,.84,texture2D(uClouds,vUv).r);
    surface = mix(surface,vec3(.74,.84,1.0),cloud*.86);
    vec3 light = surface*(.018+day*2.5) + vec3(.05,.22,.60)*rim*day;
    gl_FragColor = vec4(light,1.0);
  }
`;

const suitMotion = /* glsl */ `
  vec3 driftSuit(vec3 point) {
    float side = sign(point.x);
    float arm = smoothstep(.28,.48,abs(point.x)) *
      (1.0-smoothstep(.64,.88,point.z)) * (1.0-smoothstep(.20,.42,point.y));
    float knee = smoothstep(.89,1.52,point.z) * smoothstep(.06,.16,abs(point.x));
    float flex = sin(uSuitTime*.72 + side*1.2);
    point.y -= arm*(.022+flex*.013) + knee*(.032+side*.014+flex*.014);
    point.z += arm*.012*sin(uSuitTime*.91+side);
    return point;
  }
`;

const fabric = /* glsl */ `
  float suitWeave(vec3 point) {
    vec3 phase = point*960.0;
    vec3 threads = sin(phase);
    vec3 detail = 1.0-smoothstep(vec3(.45),vec3(2.0),fwidth(phase));
    return dot(vec3(threads.x*threads.y,threads.y*threads.z,threads.x*threads.z),
      vec3(detail.x*detail.y,detail.y*detail.z,detail.x*detail.z))*.333;
  }
`;

function finishMaterial(material: MeshStandardMaterial, time: { value: number }) {
  const textile = /garment|Joint seals|straps|bands/.test(material.name);
  const visor = material.name === 'Gold visor';
  material.envMapIntensity = visor ? 2.2 : .38;
  if (visor) material.roughness = .13;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSuitTime = time;
    shader.vertexShader = 'uniform float uSuitTime; varying vec3 vSuitLocal;\n' + suitMotion + shader.vertexShader
      .replace('#include <begin_vertex>', `
        vSuitLocal = position;
        vec3 transformed = driftSuit(position);
      `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', `
      #include <aomap_fragment>
      reflectedLight.indirectDiffuse *= .57;
    `);
    if (textile) {
      shader.fragmentShader = 'varying vec3 vSuitLocal;\n' + noise + reliefNormal + fabric + shader.fragmentShader
        .replace('#include <color_fragment>', `
          #include <color_fragment>
          float weave = suitWeave(vSuitLocal);
          vec3 wearPoint = vSuitLocal*vec3(64.0,35.0,42.0);
          float wear = field(wearPoint);
          float knee = 1.0-smoothstep(.045,.15,abs(vSuitLocal.z-1.09));
          float cuff = smoothstep(.31,.54,abs(vSuitLocal.x));
          float scuff = smoothstep(.53,.84,wear)*max(knee,cuff);
          diffuseColor.rgb *= mix(vec3(.95+weave*.07),vec3(.77,.74,.68),scuff*.42);
        `)
        .replace('#include <normal_fragment_maps>', `
          #include <normal_fragment_maps>
          normal = applyRelief(-vViewPosition,normal,weave*.00012);
        `);
    }
  };
  material.customProgramCacheKey = () => textile ? 'eva-woven-fabric' : 'eva-hardware';
}

export default function AstronautModel({ earth, clouds }: { earth: Texture; clouds: Texture }) {
  const { scene } = useGLTF('/space/astronaut.glb', '/space/draco/', false);
  const subject = useRef<Group>(null);
  const time = useMemo(() => ({ value: 0 }), []);
  const reflections = useMemo(() => new Scene(), []);
  const earthUniforms = useMemo(() => ({ uEarth: { value: earth }, uClouds: { value: clouds } }), [clouds, earth]);
  const { model, offset, scale, materials } = useMemo(() => {
    const model = scene.clone(true);
    const box = new Box3().setFromObject(model);
    const offset = box.getCenter(new Vector3()).negate();
    const scale = 5.7 / Math.max(.01, box.getSize(new Vector3()).y);
    const copies = new Map<MeshStandardMaterial, MeshStandardMaterial>();
    model.traverse((node) => {
      if (!(node instanceof Mesh) || !(node.material instanceof MeshStandardMaterial)) return;
      let material = copies.get(node.material);
      if (!material) {
        material = node.material.clone();
        finishMaterial(material,time);
        copies.set(node.material,material);
      }
      node.material = material;
    });
    return { model, offset, scale, materials: [...copies.values()] };
  }, [scene, time]);

  useEffect(() => () => {
    for (const material of materials) material.dispose();
  }, [materials]);

  useFrame(({ camera }, delta) => {
    const node = subject.current;
    if (!node) return;
    if (reflections.environment && materials[0]?.envMap !== reflections.environment) {
      for (const material of materials) {
        material.envMap = reflections.environment;
        material.needsUpdate = true;
      }
    }
    const t = time.value += Math.min(delta,.08);
    node.visible = camera.position.z < -143 && camera.position.z > -195;
    if (!node.visible) return;
    const proximity = 1 - MathUtils.smoothstep(camera.position.distanceTo(location), 5, 26);
    const turn = Math.atan2(camera.position.x-location.x, Math.max(8,camera.position.z-location.z));
    node.position.set(location.x+Math.sin(t*.38)*.35, location.y+Math.sin(t*.58)*.34, location.z+Math.cos(t*.27)*.48);
    node.rotation.set(
      .10+Math.sin(t*.42)*.085,
      .16+MathUtils.clamp(turn,-.6,.6)*proximity*.70+Math.sin(t*.42)*.19,
      -.18+Math.sin(t*.36)*.13,
    );
  });

  return (
    <group ref={subject} position={location} visible={false}>
      <Environment scene={reflections} resolution={128} frames={1}>
        <mesh position={[1.15,-1.55,5.1]} rotation={[.21,-1.8,.23]}>
          <sphereGeometry args={[2.15,36,24]} />
          <shaderMaterial uniforms={earthUniforms} vertexShader={surfaceVertex} fragmentShader={reflectedEarth} />
        </mesh>
        <Lightformer form="circle" intensity={4.2} color="#fff1d7" position={[-3,4,4]} scale={.72} />
        <Lightformer form="rect" intensity={1.7} color="#a2c4ff" position={[4,-1.5,-3]} scale={[3,6,1]} />
        <Lightformer form="circle" intensity={.22} color="#c7d9ff" position={[3,2,5]} scale={2.5} />
      </Environment>
      <group scale={scale} rotation-y={Math.PI}>
        <primitive object={model} position={offset} />
      </group>
    </group>
  );
}
