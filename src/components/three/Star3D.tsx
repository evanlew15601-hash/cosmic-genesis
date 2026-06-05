// Star3D — small inline 3D preview of a star. Used in dock headers / panels.
// Sphere + soft corona shell + slow rotation. Color driven by star class.

import { Canvas, useFrame } from '@react-three/fiber';
import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import type { StarClass } from '../../game/galaxy';
import { getStarColor } from '../../game/galaxy';

function StarBody({ color, classKind }: { color: string; classKind: StarClass }) {
  const core = useRef<THREE.Mesh>(null);
  const corona = useRef<THREE.Mesh>(null);
  const t = useRef(0);
  const radius = classKind === 'giant' ? 1.3 : classKind === 'dwarf' ? 0.7 : 1.0;

  useFrame((_, dt) => {
    t.current += dt;
    if (core.current) core.current.rotation.y += dt * 0.25;
    const p = 1 + Math.sin(t.current * 1.6) * 0.04;
    if (corona.current) corona.current.scale.setScalar(p);
  });

  const coronaColor = useMemo(() => new THREE.Color(color).multiplyScalar(1.2), [color]);

  if (classKind === 'void') {
    return (
      <group>
        <mesh ref={core}>
          <sphereGeometry args={[radius, 48, 48]} />
          <meshStandardMaterial color="#0a0a14" emissive="#1a0a2a" emissiveIntensity={0.4} roughness={1} />
        </mesh>
        <mesh>
          <ringGeometry args={[radius * 1.4, radius * 2.2, 64]} />
          <meshBasicMaterial color="#5a2a8a" transparent opacity={0.35} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
        </mesh>
      </group>
    );
  }

  return (
    <group>
      {/* Core */}
      <mesh ref={core}>
        <sphereGeometry args={[radius, 64, 64]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {/* Inner glow */}
      <mesh ref={corona} scale={1.25}>
        <sphereGeometry args={[radius, 32, 32]} />
        <meshBasicMaterial color={coronaColor} transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      {/* Outer halo */}
      <mesh scale={1.9}>
        <sphereGeometry args={[radius, 24, 24]} />
        <meshBasicMaterial color={color} transparent opacity={0.12} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      {/* Companion for binary */}
      {classKind === 'binary' && (
        <mesh position={[radius * 1.8, 0, 0]}>
          <sphereGeometry args={[radius * 0.55, 32, 32]} />
          <meshBasicMaterial color="#ffe2a0" />
        </mesh>
      )}
      <pointLight color={color} intensity={2} distance={10} />
    </group>
  );
}

export default function Star3D({ starClass, size = 96 }: { starClass: StarClass; size?: number }) {
  const color = getStarColor(starClass);
  return (
    <div style={{ width: size, height: size }} className="pointer-events-none">
      <Canvas
        camera={{ position: [0, 0, 4.2], fov: 40 }}
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true }}
      >
        <ambientLight intensity={0.1} />
        <StarBody color={color} classKind={starClass} />
      </Canvas>
    </div>
  );
}
