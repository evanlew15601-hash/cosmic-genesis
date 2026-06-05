// Ship3D — small inline 3D model of the player ship. Slow turntable rotation.
// Original geometry: faceted hull + swept wings + nacelles + glowing thruster.

import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

function Hull({ accent }: { accent: string }) {
  const group = useRef<THREE.Group>(null);
  const flame = useRef<THREE.Mesh>(null);
  const t = useRef(0);

  useFrame((_, dt) => {
    t.current += dt;
    if (group.current) group.current.rotation.y += dt * 0.35;
    if (flame.current) {
      const s = 1 + Math.sin(t.current * 18) * 0.15;
      flame.current.scale.set(s, 1, s);
    }
  });

  return (
    <group ref={group} rotation={[0.15, 0, 0]}>
      {/* Main fuselage — elongated octahedron-ish */}
      <mesh>
        <coneGeometry args={[0.32, 1.6, 8]} />
        <meshStandardMaterial color="#9fb4c7" metalness={0.7} roughness={0.35} />
      </mesh>
      {/* Rear hull cap */}
      <mesh position={[0, -0.8, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.32, 0.5, 8]} />
        <meshStandardMaterial color="#6e8294" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* Cockpit canopy */}
      <mesh position={[0, 0.25, 0.18]}>
        <sphereGeometry args={[0.14, 24, 24]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.6} metalness={0.2} roughness={0.1} />
      </mesh>
      {/* Wings */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[0.55 * s, -0.2, 0]} rotation={[0, 0, -0.25 * s]}>
            <boxGeometry args={[0.9, 0.06, 0.5]} />
            <meshStandardMaterial color="#7a8ea2" metalness={0.65} roughness={0.4} />
          </mesh>
          {/* Wing edge accent */}
          <mesh position={[0.95 * s, -0.2, 0]} rotation={[0, 0, -0.25 * s]}>
            <boxGeometry args={[0.04, 0.08, 0.45]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.2} />
          </mesh>
          {/* Nacelle */}
          <mesh position={[0.7 * s, -0.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 0.7, 16]} />
            <meshStandardMaterial color="#52606e" metalness={0.85} roughness={0.25} />
          </mesh>
          {/* Nacelle glow tip */}
          <mesh position={[0.7 * s, -0.78, 0]}>
            <sphereGeometry args={[0.08, 16, 16]} />
            <meshBasicMaterial color={accent} />
          </mesh>
        </group>
      ))}
      {/* Main thruster flame */}
      <mesh ref={flame} position={[0, -1.15, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.18, 0.55, 12]} />
        <meshBasicMaterial color={accent} transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}

export default function Ship3D({ size = 128, accent = '#5be7ff' }: { size?: number; accent?: string }) {
  return (
    <div style={{ width: size, height: size }} className="pointer-events-none">
      <Canvas
        camera={{ position: [2.2, 1.6, 2.8], fov: 35 }}
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true }}
      >
        <ambientLight intensity={0.4} />
        <directionalLight position={[3, 4, 2]} intensity={1.2} color="#cfe6ff" />
        <directionalLight position={[-2, -1, -3]} intensity={0.5} color="#7a5aff" />
        <pointLight position={[0, -1.5, 0]} color={accent} intensity={1.2} distance={3} />
        <Hull accent={accent} />
      </Canvas>
    </div>
  );
}
