// Star3D — high-fidelity star rendering for portraits and restrained overhead
// gameplay markers.

import { Canvas, useFrame } from '@react-three/fiber';
import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import type { StarClass } from '../../game/galaxy';
import { getStarColor } from '../../game/galaxy';

interface StarModelProps {
  starClass: StarClass;
  color?: string;
  compact?: boolean;
  pulse?: number;
}

function makeSurfaceMaterial(color: string) {
  // ShaderMaterial: animated fbm-style noise displaces brightness, no displacement
  // on geometry (keeps silhouette perfectly round).
  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(color) },
    uHot: { value: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.55) },
    uDark: { value: new THREE.Color(color).multiplyScalar(0.35) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vNormal;
      void main() {
        vPos = position;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vNormal;
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uHot;
      uniform vec3 uDark;

      // Hash + value noise
      float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float noise(vec3 x){
        vec3 p=floor(x), f=fract(x); f=f*f*(3.-2.*f);
        return mix(mix(mix(hash(p+vec3(0,0,0)),hash(p+vec3(1,0,0)),f.x),
                       mix(hash(p+vec3(0,1,0)),hash(p+vec3(1,1,0)),f.x),f.y),
                   mix(mix(hash(p+vec3(0,0,1)),hash(p+vec3(1,0,1)),f.x),
                       mix(hash(p+vec3(0,1,1)),hash(p+vec3(1,1,1)),f.x),f.y),f.z);
      }
      float fbm(vec3 p){
        float v=0., a=.5;
        for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.05; a*=.5; }
        return v;
      }

      void main(){
        vec3 p = normalize(vPos) * 2.2;
        float n = fbm(p + vec3(0.0, uTime*0.18, 0.0));
        float granule = fbm(p*3.8 + vec3(uTime*0.4));
        float t = clamp(n*0.7 + granule*0.5, 0.0, 1.0);

        vec3 col = mix(uDark, uColor, smoothstep(0.15, 0.6, t));
        col = mix(col, uHot, smoothstep(0.62, 0.95, t));

        // Limb darkening via normal facing camera
        float facing = clamp(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
        col *= 0.55 + 0.45 * pow(facing, 0.55);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return { mat, uniforms };
}

function CoronaSprite({ color, scale, opacity }: { color: string; scale: number; opacity: number }) {
  // Soft additive halo using radial gradient texture
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
  return (
    <sprite scale={[scale, scale, scale]}>
      <spriteMaterial
        map={texture}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </sprite>
  );
}

export function StarModel({ starClass, color, compact = false, pulse = 1 }: StarModelProps) {
  const core = useRef<THREE.Mesh>(null);
  const t = useRef(0);
  const classKind = starClass;
  const resolvedColor = color ?? getStarColor(starClass);

  const radiusBase = classKind === 'giant' ? 1.25 : classKind === 'dwarf' ? 0.7 : 1.0;
  const radius = compact ? radiusBase * 0.72 : radiusBase;

  const { mat, uniforms } = useMemo(() => makeSurfaceMaterial(resolvedColor), [resolvedColor]);

  useFrame((_, dt) => {
    t.current += dt;
    uniforms.uTime.value = t.current;
    if (core.current) {
      core.current.rotation.y += dt * 0.08;
      const glowScale = compact ? 1 + Math.sin(t.current * 1.6) * 0.02 * pulse : 1;
      core.current.scale.setScalar(glowScale);
    }
  });

  if (classKind === 'void') {
    return (
      <group>
        <mesh>
          <sphereGeometry args={[radius * 0.6, 64, 64]} />
          <meshBasicMaterial color="#000000" />
        </mesh>
        {/* Accretion disc */}
        <mesh rotation={[Math.PI / 2.3, 0.2, 0]}>
          <ringGeometry args={[radius * 0.95, radius * 2.0, 96, 1]} />
          <meshBasicMaterial
            color="#a560ff"
            transparent
            opacity={0.55}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <CoronaSprite color="#7a3aff" scale={compact ? 2.4 : 3.4} opacity={compact ? 0.2 : 0.4} />
      </group>
    );
  }

  return (
    <group>
      <mesh ref={core} material={mat}>
        <sphereGeometry args={[radius, compact ? 72 : 128, compact ? 72 : 128]} />
      </mesh>
      <CoronaSprite color={resolvedColor} scale={radius * (compact ? 2.2 : 3.4)} opacity={compact ? 0.28 : 0.55} />
      {!compact && <CoronaSprite color={resolvedColor} scale={radius * 5.5} opacity={0.18} />}
      {classKind === 'binary' && (
        <group position={[radius * 2.0, 0.15, 0]}>
          <mesh material={mat} scale={0.55}>
            <sphereGeometry args={[radius, 96, 96]} />
          </mesh>
          <CoronaSprite color={resolvedColor} scale={radius * (compact ? 1.4 : 2.0)} opacity={compact ? 0.22 : 0.5} />
        </group>
      )}
      {!compact && <pointLight color={resolvedColor} intensity={2.4} distance={12} />}
    </group>
  );
}

export default function Star3D({ starClass, size = 96 }: { starClass: StarClass; size?: number }) {
  return (
    <div style={{ width: size, height: size }} className="pointer-events-none">
      <Canvas
        camera={{ position: [0, 0, 4.6], fov: 36 }}
        dpr={[1.5, 2]}
        gl={{ alpha: true, antialias: true }}
      >
        <ambientLight intensity={0.05} />
        <StarModel starClass={starClass} />
      </Canvas>
    </div>
  );
}
