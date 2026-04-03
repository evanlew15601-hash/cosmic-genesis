// Travel physics system — inspired by UQM's velocity/hyper.c patterns
// Transformed: floating-point, functional, no global state, original naming

import { SeededRandom } from '../engine/random';

export interface Velocity {
  vx: number;
  vy: number;
}

export interface ShipPhysics {
  // Position in galaxy space (0-1000)
  x: number;
  y: number;
  // Velocity components (units per second)
  vx: number;
  vy: number;
  // Heading in radians
  heading: number;
  // Accumulated distance for fuel drain
  distanceAccum: number;
  // Whether currently thrusting
  thrusting: boolean;
  // Course target (null = manual flight)
  courseTarget: { x: number; y: number } | null;
  // Autopilot engaged
  autopilot: boolean;
}

// Physics constants — all original values, no UQM numbers
const THRUST_POWER = 120;       // acceleration units/s²
const MAX_SPEED = 200;          // max velocity magnitude
const DRIFT_DECAY = 0.985;      // per-frame velocity decay when not thrusting
const FUEL_PER_DISTANCE = 0.08; // fuel units per distance unit traveled
const ARRIVAL_THRESHOLD = 8;    // distance to snap to star
const COURSE_CORRECTION_RATE = 3.5; // radians/s for autopilot turning

export function createShipPhysics(startX: number, startY: number): ShipPhysics {
  return {
    x: startX,
    y: startY,
    vx: 0,
    vy: 0,
    heading: 0,
    distanceAccum: 0,
    thrusting: false,
    courseTarget: null,
    autopilot: false,
  };
}

/**
 * Core physics tick — adapted from UQM's MoveSIS + velocity system.
 * Key differences from UQM:
 * - Float math instead of fixed-point
 * - Functional (returns new state) instead of mutating globals
 * - Drift decay instead of pure inertial (adds game feel)
 * - Fuel consumed from accumulated distance, not per-frame constant
 */
export function tickShipPhysics(
  ship: ShipPhysics,
  dt: number,
  fuel: number,
  thrustInput: boolean,
  turnInput: number, // -1 left, 0 none, 1 right
): { ship: ShipPhysics; fuelUsed: number; arrived: boolean } {
  let { x, y, vx, vy, heading, distanceAccum, courseTarget, autopilot } = ship;

  // Autopilot: compute heading toward target
  if (autopilot && courseTarget) {
    const dx = courseTarget.x - x;
    const dy = courseTarget.y - y;
    const targetAngle = Math.atan2(dy, dx);
    
    // Smooth turn toward target — like UQM's autopilot but with turn rate
    let angleDiff = targetAngle - heading;
    // Normalize to [-PI, PI]
    while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
    while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
    
    const maxTurn = COURSE_CORRECTION_RATE * dt;
    if (Math.abs(angleDiff) < maxTurn) {
      heading = targetAngle;
    } else {
      heading += Math.sign(angleDiff) * maxTurn;
    }
    thrustInput = true; // autopilot always thrusts
  } else {
    // Manual steering
    heading += turnInput * 3.0 * dt;
  }

  // Normalize heading
  while (heading > Math.PI) heading -= 2 * Math.PI;
  while (heading < -Math.PI) heading += 2 * Math.PI;

  // Apply thrust — adapted from UQM's velocity acceleration
  if (thrustInput && fuel > 0) {
    vx += Math.cos(heading) * THRUST_POWER * dt;
    vy += Math.sin(heading) * THRUST_POWER * dt;
  }

  // Speed cap
  const speed = Math.hypot(vx, vy);
  if (speed > MAX_SPEED) {
    const scale = MAX_SPEED / speed;
    vx *= scale;
    vy *= scale;
  }

  // Drift decay when not thrusting (UQM is pure inertial; we add slight decay for game feel)
  if (!thrustInput) {
    vx *= DRIFT_DECAY;
    vy *= DRIFT_DECAY;
    // Kill tiny velocities
    if (Math.abs(vx) < 0.1 && Math.abs(vy) < 0.1) {
      vx = 0;
      vy = 0;
    }
  }

  // Move position
  const prevX = x;
  const prevY = y;
  x += vx * dt;
  y += vy * dt;

  // Boundary clamping — adapted from UQM's MoveSIS boundary checks
  x = Math.max(10, Math.min(990, x));
  y = Math.max(10, Math.min(990, y));
  if (x <= 10 || x >= 990) vx = 0;
  if (y <= 10 || y >= 990) vy = 0;

  // Accumulate distance for fuel drain — from UQM's hyper_dx/hyper_dy pattern
  const frameDist = Math.hypot(x - prevX, y - prevY);
  distanceAccum += frameDist;

  // Drain fuel based on accumulated distance (UQM drains per distance thresholds)
  let fuelUsed = 0;
  if (distanceAccum >= 1 / FUEL_PER_DISTANCE) {
    fuelUsed = Math.floor(distanceAccum * FUEL_PER_DISTANCE);
    distanceAccum -= fuelUsed / FUEL_PER_DISTANCE;
  }

  // Check arrival at course target
  let arrived = false;
  if (courseTarget) {
    const distToTarget = Math.hypot(courseTarget.x - x, courseTarget.y - y);
    if (distToTarget < ARRIVAL_THRESHOLD) {
      x = courseTarget.x;
      y = courseTarget.y;
      vx = 0;
      vy = 0;
      arrived = true;
      courseTarget = null;
      autopilot = false;
    }
  }

  return {
    ship: {
      x, y, vx, vy, heading, distanceAccum,
      thrusting: thrustInput,
      courseTarget,
      autopilot,
    },
    fuelUsed,
    arrived,
  };
}

/**
 * Set a course for autopilot — player clicks a star, ship flies there
 */
export function setCourse(ship: ShipPhysics, targetX: number, targetY: number): ShipPhysics {
  return {
    ...ship,
    courseTarget: { x: targetX, y: targetY },
    autopilot: true,
  };
}

/**
 * Cancel autopilot — player takes manual control
 */
export function cancelCourse(ship: ShipPhysics): ShipPhysics {
  return {
    ...ship,
    courseTarget: null,
    autopilot: false,
  };
}

/**
 * Get current speed as fraction of max
 */
export function getSpeedFraction(ship: ShipPhysics): number {
  return Math.hypot(ship.vx, ship.vy) / MAX_SPEED;
}
