// GalaxyBackground — full-viewport 3D scene rendered behind the 2D StarMap.
// Slow parallax starfield + nebula clouds + distant galactic disc.
// Original geometry; nothing derivative.

import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

function ParallaxStars({ count, radius, size, color, speed }: {
  count: number; radius: number; size: number; color: string; speed: number;
}) {
  const ref = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // Spherical distribution, biased to a thick disc
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = radius * (0.6 + Math.random() * 0.4);
      const flatten = 0.35; // disc squish on Y
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * flatten;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, [count, radius]);

  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * speed;
  });

  return (
    <points ref={ref} geometry={geometry}>
      <pointsMaterial
        size={size}
        color={color}
        sizeAttenuation
        transparent
        opacity={0.85}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function GalaxyDisc() {
  const ref = useRef<THREE.Points>(null);
  const ARMS = 4;
  const COUNT = 8000;

  const { geometry, colors } = useMemo(() => {
    const positions = new Float32Array(COUNT * 3);
    const colors = new Float32Array(COUNT * 3);
    const inner = new THREE.Color('#ffd9a8');
    const mid = new THREE.Color('#7fb8ff');
    const outer = new THREE.Color('#3a2a6a');

    for (let i = 0; i < COUNT; i++) {
      const t = Math.pow(Math.random(), 0.6);
      const r = 6 + t * 38;
      const arm = i % ARMS;
      const armOffset = (arm / ARMS) * Math.PI * 2;
      const spin = r * 0.18;
      const scatter = (Math.random() - 0.5) * 1.6 * (1 + t * 4);
      const angle = armOffset + spin + scatter * 0.08;
      const yJitter = (Math.random() - 0.5) * (1.4 - t * 0.9);

      positions[i * 3] = Math.cos(angle) * r + scatter;
      positions[i * 3 + 1] = yJitter;
      positions[i * 3 + 2] = Math.sin(angle) * r + scatter;

      const mix = new THREE.Color();
      if (t < 0.35) mix.lerpColors(inner, mid, t / 0.35);
      else mix.lerpColors(mid, outer, (t - 0.35) / 0.65);
      colors[i * 3] = mix.r;
      colors[i * 3 + 1] = mix.g;
      colors[i * 3 + 2] = mix.b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return { geometry: g, colors };
  }, []);

  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.012;
  });

  return (
    <group position={[60, -18, -120]} rotation={[Math.PI * 0.18, 0.4, 0.15]}>
      <points ref={ref} geometry={geometry}>
        <pointsMaterial
          vertexColors
          size={0.45}
          sizeAttenuation
          transparent
          opacity={0.85}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      {/* Core glow */}
      <mesh>
        <sphereGeometry args={[3.5, 32, 32]} />
        <meshBasicMaterial color="#ffe4b0" transparent opacity={0.18} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Nebula({ position, color, scale }: { position: [number, number, number]; color: string; scale: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z += dt * 0.01;
  });
  return (
    <mesh ref={ref} position={position} scale={scale}>
      <sphereGeometry args={[1, 24, 24]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={0.12}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </mesh>
  );
}

function Scene() {
  return (
    <>
      <color attach="background" args={['#040611']} />
      <fog attach="fog" args={['#040611', 60, 220]} />

      <Nebula position={[-40, 10, -50]} color="#5a2a8a" scale={32} />
      <Nebula position={[55, -8, -70]} color="#1f4a8a" scale={42} />
      <Nebula position={[-20, -25, -90]} color="#2a6a7a" scale={28} />

      <GalaxyDisc />

      {/* Three star layers for parallax depth */}
      <ParallaxStars count={2200} radius={180} size={0.35} color="#cfe2ff" speed={0.004} />
      <ParallaxStars count={1400} radius={110} size={0.55} color="#ffffff" speed={0.008} />
      <ParallaxStars count={500} radius={60} size={0.9} color="#ffe7c2" speed={0.014} />
    </>
  );
}

export default function GalaxyBackground() {
  return (
    <div className="absolute inset-0 z-0 pointer-events-none">
      <Canvas
        camera={{ position: [0, 0, 1], fov: 60, near: 0.1, far: 500 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      >
        <Scene />
      </Canvas>
    </div>
  );
}
