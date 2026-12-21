import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Box3, Group, MathUtils, Mesh, MeshStandardMaterial, Vector3, type Material } from 'three';

const location = new Vector3(-2.1, 1.35, -173);

export default function AstronautModel() {
  const { scene } = useGLTF('/space/astronaut.glb', '/space/draco/', false);
  const subject = useRef<Group>(null);
  const uniform = useMemo(() => ({ value: 0 }), []);
  const { model, center, scale } = useMemo(() => {
    const model = scene.clone(true);
    const box = new Box3().setFromObject(model);
    const center = box.getCenter(new Vector3());
    const scale = 5.5 / Math.max(.01, box.getSize(new Vector3()).y);
    model.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const original: Material[] = Array.isArray(node.material) ? node.material : [node.material];
      const materials = original.map((material) => {
        const copy = material.clone();
        const visor = material.name === 'astnt1_2';
        if (visor && copy instanceof MeshStandardMaterial) {
          copy.color.set('#856756');
          copy.metalness = .89;
          copy.roughness = .22;
          copy.envMapIntensity = 1.65;
        }
        copy.onBeforeCompile = (shader) => {
          shader.uniforms.uSuitTime = uniform;
          shader.vertexShader = 'uniform float uSuitTime; varying vec3 vSuitLocal;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
            #include <begin_vertex>
            vSuitLocal = position;
            float arm = smoothstep(8.0, 28.0, abs(position.x)) * smoothstep(6.0, 15.0, position.z);
            float side = position.x < 0.0 ? -1.0 : 1.0;
            float lift = -.54 + side*.13 + .085*sin(uSuitTime*.85+side);
            vec2 shoulder = vec2(abs(position.x)-9.0, position.z-20.0);
            mat2 hinge = mat2(cos(lift),sin(lift),-sin(lift),cos(lift));
            vec2 cuff = hinge*shoulder;
            transformed.x += (cuff.x-shoulder.x)*side*arm;
            transformed.z += (cuff.y-shoulder.y)*arm;
            transformed.y += arm*(2.2 + sin(uSuitTime*.96 + side)*1.15);
            float knees = 1.0-smoothstep(-31.0,-9.0,position.z);
            transformed.y += knees*(2.4 + sin(uSuitTime*.66+side)*1.5);
          `);
          if (!visor) {
            shader.fragmentShader = 'varying vec3 vSuitLocal;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
              #include <color_fragment>
              vec3 threads = floor(vSuitLocal*18.0);
              float thread = fract(sin(dot(threads,vec3(12.989,78.233,23.799)))*43758.54);
              float sleeve = smoothstep(13.0,23.0,abs(vSuitLocal.x))*smoothstep(7.0,16.0,vSuitLocal.z);
              float folds = pow(.5+.5*sin(abs(vSuitLocal.x)*2.45+vSuitLocal.z*.61),7.0)*sleeve;
              diffuseColor.rgb *= .83+thread*.17-folds*.18;
            `);
          }
        };
        copy.customProgramCacheKey = () => visor ? 'eva-visor' : 'eva-suit';
        return copy;
      });
      node.material = Array.isArray(node.material) ? materials : materials[0];
    });
    return { model, center, scale };
  }, [scene, uniform]);

  useFrame(({ camera }, delta) => {
    const node = subject.current;
    if (!node) return;
    const t = uniform.value += Math.min(delta,.08);
    node.visible = camera.position.z < -143 && camera.position.z > -195;
    if (!node.visible) return;
    const proximity = 1 - MathUtils.smoothstep(camera.position.distanceTo(location), 5, 25);
    node.position.set(location.x + Math.sin(t*.36)*.4, location.y+Math.sin(t*.61)*.42, location.z+Math.cos(t*.28)*.56);
    const turn = Math.atan2(camera.position.x-location.x, camera.position.z-location.z);
    node.rotation.set(.10+Math.sin(t*.42)*.09, turn*.62*proximity + .19+Math.sin(t*.47)*.19, -.24+Math.sin(t*.38)*.15);
  });

  return (
    <group ref={subject} position={location}>
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={5.2} color="#b3bdff" position={[-4,3,5]} scale={[4,2,1]} />
        <Lightformer form="ring" intensity={3.6} color="#fdd4a2" position={[4,1,3]} scale={2.8} />
        <Lightformer form="rect" intensity={2.8} color="#6c83fc" position={[2,-2,-4]} scale={[6,3,1]} />
      </Environment>
      <group scale={scale}>
        <primitive object={model} position={center.clone().multiplyScalar(-1)} />
      </group>
    </group>
  );
}
