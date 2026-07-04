// Travel physics system — adapted from UQM's velocity/hyper.c patterns
// UQM: 1 fuel per 10 HyperSpace distance units. Autopilot from starmap.
// Transformed: floating-point, functional, no global state

import { SeededRandom } from '../engine/random';

export interface Velocity {
  vx: number;
  vy: number;
}

export interface ShipPhysics {
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  distanceAccum: number;
  thrusting: boolean;
  courseTarget: { x: number; y: number } | null;
  autopilot: boolean;
  // Docked at a star (stops movement, enables services)
  dockedAtStarId: string | null;
}

// Physics constants — adapted from UQM ratios
const THRUST_POWER = 150;
const MAX_SPEED = 175;
const DRIFT_DECAY = 0.975;
const FUEL_PER_DISTANCE = 0.1;    // 1 fuel per 10 distance (UQM ratio)
const ARRIVAL_THRESHOLD = 12;
const COURSE_CORRECTION_RATE = 4.6;
const DOCK_THRESHOLD = 12;        // distance to auto-dock at star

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
    dockedAtStarId: null,
  };
}

/**
 * Calculate fuel cost for a trip — shown on starmap like UQM
 * UQM: fuel = distance / 10 (one-way)
 */
export function calcFuelCost(fromX: number, fromY: number, toX: number, toY: number): number {
  return Math.ceil(Math.hypot(toX - fromX, toY - fromY) * FUEL_PER_DISTANCE);
}

/**
 * Core physics tick — adapted from UQM's MoveSIS + velocity system.
 * - Float math instead of fixed-point
 * - Functional (returns new state)
 * - Drift decay for game feel
 * - Fuel consumed from accumulated distance (UQM's hyper_dx/hyper_dy)
 */
export function tickShipPhysics(
  ship: ShipPhysics,
  dt: number,
  fuel: number,
  thrustInput: boolean,
  turnInput: number,
): { ship: ShipPhysics; fuelUsed: number; arrived: boolean } {
  // If docked, no movement
  if (ship.dockedAtStarId) {
    return { ship, fuelUsed: 0, arrived: false };
  }

  let { x, y, vx, vy, heading, distanceAccum, courseTarget, autopilot } = ship;
  let autopilotBraking = false;

  // Autopilot: compute heading toward target, with proper alignment + braking.
  // Avoids "slingshot" overshoot by cutting thrust (or counter-thrusting) when
  // approaching the target or when not aligned with the desired heading.
  if (autopilot && courseTarget) {
    const dx = courseTarget.x - x;
    const dy = courseTarget.y - y;
    const distToTarget = Math.hypot(dx, dy);
    const targetAngle = Math.atan2(dy, dx);

    // Steer toward target
    let angleDiff = targetAngle - heading;
    while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
    while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;

    const maxTurn = COURSE_CORRECTION_RATE * dt;
    if (Math.abs(angleDiff) < maxTurn) {
      heading = targetAngle;
      angleDiff = 0;
    } else {
      heading += Math.sign(angleDiff) * maxTurn;
    }

    // Current velocity along the target vector (positive = closing distance)
    const speed = Math.hypot(vx, vy);
    const vTowardTarget = distToTarget > 0 ? (vx * dx + vy * dy) / distToTarget : 0;

    // Braking distance for the closing component
    const brakeDist = (vTowardTarget * vTowardTarget) / (2 * THRUST_POWER);
    // Add a small margin so we settle short of the target instead of overshooting
    const needsBrake = vTowardTarget > 0 && distToTarget <= brakeDist + ARRIVAL_THRESHOLD * 2;

    if (Math.abs(angleDiff) > Math.PI / 3) {
      // Too far off heading — turn in place, don't thrust
      thrustInput = false;
    } else if (needsBrake) {
      // Close enough that we need to bleed off speed. Keep the bow pointed at
      // the destination so the ship front/back never visually reverses.
      thrustInput = false;
      autopilotBraking = true;
    } else {
      thrustInput = Math.abs(angleDiff) < Math.PI / 4;
    }
  } else {
    heading += turnInput * 3.8 * dt;
  }

  while (heading > Math.PI) heading -= 2 * Math.PI;
  while (heading < -Math.PI) heading += 2 * Math.PI;

  // No fuel = no thrust (UQM: ship drifts when out of fuel)
  if (fuel <= 0) thrustInput = false;

  if (thrustInput && fuel > 0) {
    vx += Math.cos(heading) * THRUST_POWER * dt;
    vy += Math.sin(heading) * THRUST_POWER * dt;
  }

  const speed = Math.hypot(vx, vy);
  if (speed > MAX_SPEED) {
    const scale = MAX_SPEED / speed;
    vx *= scale;
    vy *= scale;
  }

  if (!thrustInput) {
    const decay = autopilotBraking ? 0.88 : DRIFT_DECAY;
    vx *= decay;
    vy *= decay;
    if (Math.abs(vx) < 0.1 && Math.abs(vy) < 0.1) {
      vx = 0;
      vy = 0;
    }
  }

  const prevX = x;
  const prevY = y;
  x += vx * dt;
  y += vy * dt;

  // Boundary clamping (UQM's MoveSIS boundary checks)
  x = Math.max(10, Math.min(990, x));
  y = Math.max(10, Math.min(990, y));
  if (x <= 10 || x >= 990) vx = 0;
  if (y <= 10 || y >= 990) vy = 0;

  // Accumulate distance for fuel drain (UQM: hyper_dx/hyper_dy pattern)
  const frameDist = Math.hypot(x - prevX, y - prevY);
  distanceAccum += frameDist;

  // Drain fuel: 1 fuel per 10 distance units (UQM ratio)
  let fuelUsed = 0;
  const fuelThreshold = 1 / FUEL_PER_DISTANCE; // 10 distance = 1 fuel
  while (distanceAccum >= fuelThreshold) {
    fuelUsed += 1;
    distanceAccum -= fuelThreshold;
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
      dockedAtStarId: null,
    },
    fuelUsed,
    arrived,
  };
}

export function setCourse(ship: ShipPhysics, targetX: number, targetY: number): ShipPhysics {
  return { ...ship, courseTarget: { x: targetX, y: targetY }, autopilot: true, dockedAtStarId: null };
}

export function cancelCourse(ship: ShipPhysics): ShipPhysics {
  return { ...ship, courseTarget: null, autopilot: false };
}

export function dockAtStar(ship: ShipPhysics, starId: string): ShipPhysics {
  return { ...ship, vx: 0, vy: 0, thrusting: false, courseTarget: null, autopilot: false, dockedAtStarId: starId };
}

export function undock(ship: ShipPhysics): ShipPhysics {
  return { ...ship, dockedAtStarId: null };
}

export function getSpeedFraction(ship: ShipPhysics): number {
  return Math.hypot(ship.vx, ship.vy) / MAX_SPEED;
}

export const DOCK_THRESHOLD_EXPORT = DOCK_THRESHOLD;
