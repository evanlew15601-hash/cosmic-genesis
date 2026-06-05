// Ship3D — refined player/enemy hull. Lathe-turned fuselage, beveled extruded
// wings, glowing canopy and thruster. No boxy primitives — every silhouette is
// curved or chamfered.

import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

export type ShipKind = 'player' | 'enemy';

function buildFuselageGeometry(): THREE.LatheGeometry {
  // Profile points (x = radius, y = length). Tapered nose, full belly, thin tail.
  const pts: THREE.Vector2[] = [];
  const samples = 24;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const y = THREE.MathUtils.lerp(1.1, -1.15, t); // length
    // Smooth pinched profile: nose tip, swell at center, narrow tail
    const r =
      0.04 +
      0.34 * Math.sin(Math.PI * THREE.MathUtils.clamp(t * 1.1, 0, 1)) *
      (1 - Math.pow(Math.abs(t - 0.45) * 1.6, 2.4) * 0.55);
    pts.push(new THREE.Vector2(Math.max(0.02, r), y));
  }
  const g = new THREE.LatheGeometry(pts, 48);
  g.computeVertexNormals();
  return g;
}

function buildWingGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Swept delta wing planform
  shape.moveTo(0, 0.18);
  shape.quadraticCurveTo(0.55, 0.05, 0.95, -0.22);
  shape.quadraticCurveTo(0.6, -0.28, 0.18, -0.16);
  shape.quadraticCurveTo(0.05, -0.05, 0, 0.18);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSegments: 4,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    curveSegments: 18,
  });
  g.translate(0, 0, -0.025);
  g.computeVertexNormals();
  return g;
}

function Hull({ kind }: { kind: ShipKind }) {
  const group = useRef<THREE.Group>(null);
  const flame = useRef<THREE.Mesh>(null);
  const t = useRef(0);

  const fuselage = useMemo(buildFuselageGeometry, []);
  const wing = useMemo(buildWingGeometry, []);

  const palette = useMemo(() => {
    if (kind === 'enemy') {
      return {
        hull: '#3a2630',
        hullDark: '#1c1018',
        trim: '#ff3a4a',
        accent: '#ff6a52',
        canopy: '#ff8a3a',
        thrust: '#ff5a3a',
      };
    }
    return {
      hull: '#b8c8d8',
      hullDark: '#5e7185',
      trim: '#5be7ff',
      accent: '#5be7ff',
      canopy: '#7df0ff',
      thrust: '#5be7ff',
    };
  }, [kind]);

  useFrame((_, dt) => {
    t.current += dt;
    if (group.current) group.current.rotation.y += dt * 0.35;
    if (flame.current) {
      const s = 1 + Math.sin(t.current * 22) * 0.18;
      flame.current.scale.set(s, 1, s);
    }
  });

  // Enemy hull leans aggressive: pitched forward, wings angled higher
  const wingDihedral = kind === 'enemy' ? 0.55 : 0.18;
  const wingSweep = kind === 'enemy' ? -0.1 : -0.02;

  return (
    <group ref={group} rotation={[0.18, 0, 0]} scale={0.9}>
      {/* Main hull */}
      <mesh geometry={fuselage} castShadow>
        <meshStandardMaterial
          color={palette.hull}
          metalness={0.85}
          roughness={0.28}
        />
      </mesh>

      {/* Belly accent stripe (dark) */}
      <mesh geometry={fuselage} scale={[1.005, 0.42, 1.005]} position={[0, -0.05, 0]}>
        <meshStandardMaterial color={palette.hullDark} metalness={0.7} roughness={0.5} />
      </mesh>

      {/* Cockpit canopy — half ellipsoid blended into hull */}
      <mesh position={[0, 0.42, 0.22]} scale={[0.22, 0.13, 0.28]}>
        <sphereGeometry args={[1, 32, 32, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial
          color={palette.canopy}
          emissive={palette.canopy}
          emissiveIntensity={0.45}
          metalness={0.1}
          roughness={0.05}
          transmission={0.4}
          thickness={0.4}
          clearcoat={1}
        />
      </mesh>

      {/* Wings */}
      {[-1, 1].map((s) => (
        <group key={s} position={[0, -0.05, 0]} rotation={[0, 0, 0]}>
          <mesh
            geometry={wing}
            scale={[s, 1, 1]}
            position={[0, wingSweep, 0]}
            rotation={[0, 0, -wingDihedral * s]}
          >
            <meshStandardMaterial color={palette.hull} metalness={0.8} roughness={0.32} />
          </mesh>
          {/* Glowing leading-edge trim */}
          <mesh
            position={[0.92 * s, wingSweep - 0.22, 0]}
            rotation={[0, 0, -wingDihedral * s - 0.55 * s]}
          >
            <capsuleGeometry args={[0.018, 0.55, 6, 12]} />
            <meshBasicMaterial color={palette.trim} toneMapped={false} />
          </mesh>
          {/* Nacelle — capsule */}
          <mesh
            position={[0.62 * s, -0.5, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <capsuleGeometry args={[0.085, 0.55, 8, 24]} />
            <meshStandardMaterial color={palette.hullDark} metalness={0.9} roughness={0.22} />
          </mesh>
          {/* Nacelle glow ring */}
          <mesh position={[0.62 * s, -0.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.085, 0.018, 12, 28]} />
            <meshBasicMaterial color={palette.accent} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Main thruster plume */}
      <group position={[0, -1.18, 0]}>
        <mesh ref={flame} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.16, 0.55, 24]} />
          <meshBasicMaterial
            color={palette.thrust}
            transparent
            opacity={0.78}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <mesh rotation={[Math.PI, 0, 0]} scale={[1.6, 0.55, 1.6]}>
          <coneGeometry args={[0.16, 0.55, 24]} />
          <meshBasicMaterial
            color={palette.thrust}
            transparent
            opacity={0.22}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>

      <pointLight position={[0, -1.2, 0]} color={palette.thrust} intensity={1.4} distance={3.2} />
    </group>
  );
}

export default function Ship3D({
  size = 128,
  kind = 'player',
}: {
  size?: number;
  kind?: ShipKind;
}) {
  return (
    <div style={{ width: size, height: size }} className="pointer-events-none">
      <Canvas
        camera={{ position: [2.4, 1.5, 2.6], fov: 32 }}
        dpr={[1.5, 2]}
        gl={{ alpha: true, antialias: true }}
      >
        <ambientLight intensity={0.35} />
        <directionalLight position={[4, 5, 3]} intensity={1.4} color="#dfeaff" />
        <directionalLight position={[-3, -1, -2]} intensity={0.55} color="#7a5aff" />
        <Hull kind={kind} />
      </Canvas>
    </div>
  );
}
