import { Canvas } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { StarClass } from '../../game/galaxy';
import { ShipModel, worldHeadingToShipHeading, type ShipKind } from './Ship3D';
import { StarModel } from './Star3D';

export interface ScreenStar3D {
  id: string;
  x: number;
  y: number;
  scale: number;
  starClass: StarClass;
  explored: boolean;
  selected: boolean;
  objective: boolean;
}

export interface ScreenShip3D {
  x: number;
  y: number;
  heading: number;
  thrusting: boolean;
  kind?: ShipKind;
}

function toScene(x: number, y: number, width: number, height: number): [number, number, number] {
  return [x - width / 2, height / 2 - y, 0];
}

function TrailBeads({
  points,
  width,
  height,
  heading,
}: {
  points: Array<{ x: number; y: number }>;
  width: number;
  height: number;
  heading: number;
}) {
  return (
    <group>
      {points.map((point, index) => {
        const fade = (index + 1) / points.length;
        const offset = 13 + (points.length - index) * 2.4;
        const backX = point.x - Math.cos(heading) * offset;
        const backY = point.y - Math.sin(heading) * offset;
        return (
          <mesh key={`${point.x}-${point.y}-${index}`} position={toScene(backX, backY, width, height)}>
            <sphereGeometry args={[1.5 + fade * 1.7, 14, 14]} />
            <meshBasicMaterial
              color="#66e6ff"
              transparent
              opacity={fade * 0.18}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        );
      })}
    </group>
  );
}

export default function StarMapScene3D({
  width,
  height,
  stars,
  ship,
}: {
  width: number;
  height: number;
  stars: ScreenStar3D[];
  ship: ScreenShip3D | null;
}) {
  const trailRef = useRef<Array<{ x: number; y: number }>>([]);

  useEffect(() => {
    if (!ship || !width || !height) return;
    const next = [...trailRef.current, { x: ship.x, y: ship.y }];
    const deduped = next.filter((point, index, arr) => index === 0 || Math.hypot(point.x - arr[index - 1].x, point.y - arr[index - 1].y) > 6);
    trailRef.current = deduped.slice(-14);
  }, [ship, width, height]);

  const trailPoints = useMemo(() => {
    if (!ship?.thrusting) return trailRef.current.slice(-6);
    return trailRef.current;
  }, [ship]);

  if (!width || !height) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-[2]">
      <Canvas
        orthographic
        camera={{ position: [0, 0, 100], zoom: 1, near: 0.1, far: 300 }}
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.8} />
        <directionalLight position={[0, 0, 40]} intensity={0.55} color="#dfe8ff" />

        {stars.map((star) => {
          const scale = star.scale * (star.selected ? 1.08 : star.objective ? 1.04 : 1);
          return (
            <group key={star.id} position={toScene(star.x, star.y, width, height)}>
              <group scale={scale}>
                <StarModel
                  starClass={star.starClass}
                  compact
                  pulse={star.selected ? 1.2 : 0.7}
                  color={star.explored ? undefined : '#7d8a95'}
                />
              </group>
              {(star.selected || star.objective) && (
                <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -2]}>
                  <ringGeometry args={[scale * 1.5, scale * 1.85, 48]} />
                  <meshBasicMaterial
                    color={star.objective ? '#ffd36a' : '#5be7ff'}
                    transparent
                    opacity={star.selected ? 0.45 : 0.28}
                    side={THREE.DoubleSide}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                    toneMapped={false}
                  />
                </mesh>
              )}
            </group>
          );
        })}

        {ship && (
          <>
            {trailPoints.length > 1 && <TrailBeads points={trailPoints} width={width} height={height} heading={ship.heading} />}
            <group position={toScene(ship.x, ship.y, width, height)}>
              <mesh rotation={[0, 0, worldHeadingToShipHeading(ship.heading) - Math.PI / 2]} position={[0, 0, -1]}>
                <coneGeometry args={[6, 16, 3]} />
                <meshBasicMaterial
                  color="#5be7ff"
                  transparent
                  opacity={0.18}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
              <ShipModel
                kind={ship.kind ?? 'player'}
                heading={ship.heading}
                presentation="overhead"
                scale={14}
                thrustStrength={ship.thrusting ? 0.95 : 0.2}
              />
            </group>
          </>
        )}
      </Canvas>
    </div>
  );
}