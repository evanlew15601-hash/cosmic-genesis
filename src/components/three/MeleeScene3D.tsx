import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import type { MeleeState } from '../../game/melee';
import { ShipModel } from './Ship3D';

function toScene(x: number, y: number, width: number, height: number): [number, number, number] {
  return [x - width / 2, height / 2 - y, 0];
}

function ProjectileGlow({
  x,
  y,
  color,
  width,
  height,
}: {
  x: number;
  y: number;
  color: string;
  width: number;
  height: number;
}) {
  return (
    <mesh position={toScene(x, y, width, height)}>
      <sphereGeometry args={[3.6, 14, 14]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={0.72}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

export default function MeleeScene3D({ melee }: { melee: MeleeState }) {
  return (
    <div className="pointer-events-none absolute inset-0">
      <Canvas
        orthographic
        camera={{ position: [0, 0, 120], zoom: 1, near: 0.1, far: 400 }}
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.95} />
        <directionalLight position={[0, 0, 50]} intensity={0.45} color="#dfe8ff" />

        <mesh position={[0, 0, -10]}>
          <planeGeometry args={[melee.arenaW, melee.arenaH]} />
          <meshBasicMaterial color="#02050a" transparent opacity={0.92} />
        </mesh>

        <group position={toScene(melee.player.x, melee.player.y, melee.arenaW, melee.arenaH)}>
          <ShipModel
            kind="player"
            heading={melee.player.heading}
            presentation="overhead"
            scale={22}
            thrustStrength={melee.player.thrustVisual}
          />
        </group>

        <group position={toScene(melee.enemy.x, melee.enemy.y, melee.arenaW, melee.arenaH)}>
          <ShipModel
            kind="enemy"
            heading={melee.enemy.heading}
            presentation="overhead"
            scale={22}
            thrustStrength={melee.enemy.thrustVisual}
          />
        </group>

        {melee.projectiles.map((p, index) => (
          <ProjectileGlow
            key={`${p.owner}-${index}-${p.x.toFixed(1)}-${p.y.toFixed(1)}`}
            x={p.x}
            y={p.y}
            color={p.owner === 'player' ? '#66e6ff' : '#ff8666'}
            width={melee.arenaW}
            height={melee.arenaH}
          />
        ))}
      </Canvas>
    </div>
  );
}