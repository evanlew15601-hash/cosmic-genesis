// Real-time top-down ship duel — original mechanics, legally distinct from UQM Super Melee.
// Players engage hostile ambush encounters via maneuver + shoot. No SC2 derivative content:
// generic skirmisher raider, simple bolt cannon, kinetic deflector shield.

export type MeleeResult = 'ongoing' | 'victory' | 'defeat' | 'fled';

export interface MeleeShip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number; // radians
  hull: number;
  maxHull: number;
  shield: number;
  maxShield: number;
  cooldown: number; // seconds until next primary shot
  thrustVisual: number; // 0..1 for engine flame
  missileCooldown: number; // seconds until missile ready
  lockProgress: number; // 0..1 lock-on charge
}

export interface MeleeProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  owner: 'player' | 'enemy';
  kind: 'bolt' | 'missile';
  turnRate?: number; // for homing
}

export interface MeleeState {
  player: MeleeShip;
  enemy: MeleeShip;
  projectiles: MeleeProjectile[];
  arenaW: number;
  arenaH: number;
  elapsed: number;
  result: MeleeResult;
  factionId: string | null;
  enemyName: string;
  locking: boolean; // player currently holding lock
  lockValid: boolean; // enemy in lock cone this tick
  bossFinale: boolean; // true when this is the main-arc confrontation
}

const ARENA_W = 800;
const ARENA_H = 520;

// Player — snappy, responsive
const PLAYER_THRUST = 340;
const PLAYER_TURN = 5.0;
const PLAYER_MAX_SPEED = 260;
const SHIELD_REGEN = 14; // per second

// Enemy — deliberately outclassed on turn/speed so player can dictate range
const ENEMY_THRUST = 155;
const ENEMY_TURN = 1.7;
const ENEMY_MAX_SPEED = 175;

// Primary bolt cannon
const SHOT_SPEED = 500;
const SHOT_LIFE = 1.5;
const PLAYER_SHOT_COOLDOWN = 0.26;
const ENEMY_SHOT_COOLDOWN = 0.55;
const SHOT_DAMAGE = 14;

// Lock-on missile (player-only secondary)
const LOCK_CONE = 0.32; // radians half-angle for valid lock
const LOCK_RANGE = 460;
const LOCK_TIME = 1.1; // seconds of continuous lock to fire
const MISSILE_COOLDOWN = 5.0; // seconds after firing
const MISSILE_SPEED = 320;
const MISSILE_TURN = 3.6;
const MISSILE_LIFE = 4.0;
const MISSILE_DAMAGE = 36;

const DRAG = 0.975;

export function createMeleeState(
  playerHull: number,
  playerMaxHull: number,
  factionId: string | null,
  enemyName = 'Skirmisher',
  opts: { boss?: boolean } = {},
): MeleeState {
  const boss = !!opts.boss;
  const enemyHull = boss ? 180 : 60;
  const enemyShield = boss ? 70 : 25;
  return {
    player: {
      x: ARENA_W * 0.25,
      y: ARENA_H * 0.5,
      vx: 0, vy: 0, heading: 0,
      hull: playerHull, maxHull: playerMaxHull,
      shield: 40, maxShield: 40,
      cooldown: 0, thrustVisual: 0,
      missileCooldown: 0, lockProgress: 0,
    },
    enemy: {
      x: ARENA_W * 0.78,
      y: ARENA_H * 0.5,
      vx: 0, vy: 0, heading: Math.PI,
      hull: enemyHull, maxHull: enemyHull,
      shield: enemyShield, maxShield: enemyShield,
      cooldown: 0, thrustVisual: 0,
      missileCooldown: 0, lockProgress: 0,
    },
    projectiles: [],
    arenaW: ARENA_W,
    arenaH: ARENA_H,
    elapsed: 0,
    result: 'ongoing',
    factionId,
    enemyName,
    locking: false,
    lockValid: false,
    bossFinale: boss,
  };
}

export interface MeleeInput {
  thrust: boolean;
  turnLeft: boolean;
  turnRight: boolean;
  fire: boolean;
  lock: boolean; // hold to build missile lock, auto-fires on completion
  flee: boolean;
}

function clamp(v: number, min: number, max: number): number { return Math.max(min, Math.min(max, v)); }
function wrap(v: number, size: number): number { if (v < 0) return v + size; if (v > size) return v - size; return v; }

function applyDamage(ship: MeleeShip, dmg: number): number {
  let remaining = dmg;
  if (ship.shield > 0) {
    const absorbed = Math.min(ship.shield, remaining);
    ship.shield -= absorbed;
    remaining -= absorbed;
  }
  ship.hull = Math.max(0, ship.hull - remaining);
  return dmg;
}

function fireShot(state: MeleeState, ship: MeleeShip, owner: 'player' | 'enemy') {
  if (ship.cooldown > 0 || ship.hull <= 0) return;
  ship.cooldown = owner === 'player' ? PLAYER_SHOT_COOLDOWN : ENEMY_SHOT_COOLDOWN;
  const noseOffset = 16;
  const nx = ship.x + Math.cos(ship.heading) * noseOffset;
  const ny = ship.y + Math.sin(ship.heading) * noseOffset;
  state.projectiles.push({
    x: nx,
    y: ny,
    vx: ship.vx + Math.cos(ship.heading) * SHOT_SPEED,
    vy: ship.vy + Math.sin(ship.heading) * SHOT_SPEED,
    life: SHOT_LIFE,
    owner,
    kind: 'bolt',
  });
}

function fireMissile(state: MeleeState, ship: MeleeShip, owner: 'player' | 'enemy') {
  const noseOffset = 18;
  const nx = ship.x + Math.cos(ship.heading) * noseOffset;
  const ny = ship.y + Math.sin(ship.heading) * noseOffset;
  state.projectiles.push({
    x: nx,
    y: ny,
    vx: Math.cos(ship.heading) * MISSILE_SPEED,
    vy: Math.sin(ship.heading) * MISSILE_SPEED,
    life: MISSILE_LIFE,
    owner,
    kind: 'missile',
    turnRate: MISSILE_TURN,
  });
}

function aiInput(state: MeleeState): MeleeInput {
  const e = state.enemy;
  const p = state.player;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const dist = Math.hypot(dx, dy);
  const desired = Math.atan2(dy, dx);
  let delta = desired - e.heading;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  const turnLeft = delta < -0.06;
  const turnRight = delta > 0.06;
  // Keep at engagement range — approach if far, coast if close
  const thrust = dist > 220 || (dist > 130 && Math.abs(delta) < 0.35);
  // Tighter aim cone so misses feel earned; shorter effective range
  const fire = Math.abs(delta) < 0.14 && dist < 300;
  return { thrust, turnLeft, turnRight, fire, lock: false, flee: false };
}

function tickShip(ship: MeleeShip, input: MeleeInput, dt: number, thrustPower: number, turnRate: number, maxSpeed: number) {
  if (input.turnLeft) ship.heading -= turnRate * dt;
  if (input.turnRight) ship.heading += turnRate * dt;
  while (ship.heading > Math.PI) ship.heading -= Math.PI * 2;
  while (ship.heading < -Math.PI) ship.heading += Math.PI * 2;
  if (input.thrust) {
    ship.vx += Math.cos(ship.heading) * thrustPower * dt;
    ship.vy += Math.sin(ship.heading) * thrustPower * dt;
    ship.thrustVisual = Math.min(1, ship.thrustVisual + dt * 6);
  } else {
    ship.thrustVisual = Math.max(0, ship.thrustVisual - dt * 4);
  }
  // Cap speed
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > maxSpeed) {
    ship.vx = (ship.vx / sp) * maxSpeed;
    ship.vy = (ship.vy / sp) * maxSpeed;
  }
  // Mild drag
  ship.vx *= Math.pow(DRAG, dt * 60);
  ship.vy *= Math.pow(DRAG, dt * 60);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.cooldown = Math.max(0, ship.cooldown - dt);
}

const SHIP_RADIUS = 12;
const SHOT_RADIUS = 3;

export function tickMelee(state: MeleeState, playerInput: MeleeInput, dt: number): MeleeState {
  if (state.result !== 'ongoing') return state;
  // Mutating local copy via shallow clone — keep simple; React will see new ref
  const next: MeleeState = {
    ...state,
    player: { ...state.player },
    enemy: { ...state.enemy },
    projectiles: state.projectiles.map(p => ({ ...p })),
    elapsed: state.elapsed + dt,
  };

  // Flee — escape if you can drift off-screen with low pursuit
  if (playerInput.flee) {
    // Player must reach an edge to escape
    if (next.player.x < 10 || next.player.x > ARENA_W - 10 || next.player.y < 10 || next.player.y > ARENA_H - 10) {
      next.result = 'fled';
      return next;
    }
  }

  // Tick ships
  tickShip(next.player, playerInput, dt, PLAYER_THRUST, PLAYER_TURN, PLAYER_MAX_SPEED);
  const ai = aiInput(next);
  tickShip(next.enemy, ai, dt, ENEMY_THRUST, ENEMY_TURN, ENEMY_MAX_SPEED);

  // Wrap arena (toroidal — keeps action tight)
  next.player.x = wrap(next.player.x, ARENA_W);
  next.player.y = wrap(next.player.y, ARENA_H);
  next.enemy.x = wrap(next.enemy.x, ARENA_W);
  next.enemy.y = wrap(next.enemy.y, ARENA_H);

  // Missile lock (player secondary)
  next.player.missileCooldown = Math.max(0, next.player.missileCooldown - dt);
  const mdx = next.enemy.x - next.player.x;
  const mdy = next.enemy.y - next.player.y;
  const mdist = Math.hypot(mdx, mdy);
  let mdelta = Math.atan2(mdy, mdx) - next.player.heading;
  while (mdelta > Math.PI) mdelta -= Math.PI * 2;
  while (mdelta < -Math.PI) mdelta += Math.PI * 2;
  const lockCandidate = Math.abs(mdelta) < LOCK_CONE && mdist < LOCK_RANGE;
  next.lockValid = lockCandidate;
  next.locking = playerInput.lock && next.player.missileCooldown <= 0;
  if (next.locking && lockCandidate) {
    next.player.lockProgress = Math.min(1, next.player.lockProgress + dt / LOCK_TIME);
    if (next.player.lockProgress >= 1) {
      fireMissile(next, next.player, 'player');
      next.player.lockProgress = 0;
      next.player.missileCooldown = MISSILE_COOLDOWN;
      next.locking = false;
    }
  } else {
    // Decay lock when losing target or releasing
    next.player.lockProgress = Math.max(0, next.player.lockProgress - dt * 1.5);
  }

  // Fire primary
  if (playerInput.fire) fireShot(next, next.player, 'player');
  if (ai.fire) fireShot(next, next.enemy, 'enemy');

  // Tick projectiles + collision
  const playerHitGrace = next.elapsed > 0.75;
  let playerHitThisTick = false;
  let enemyHitThisTick = false;
  for (const proj of next.projectiles) {
    // Homing steering for missiles
    if (proj.kind === 'missile' && proj.turnRate) {
      const target = proj.owner === 'player' ? next.enemy : next.player;
      const tdx = target.x - proj.x;
      const tdy = target.y - proj.y;
      const desired = Math.atan2(tdy, tdx);
      const currentHeading = Math.atan2(proj.vy, proj.vx);
      let td = desired - currentHeading;
      while (td > Math.PI) td -= Math.PI * 2;
      while (td < -Math.PI) td += Math.PI * 2;
      const turn = Math.max(-proj.turnRate * dt, Math.min(proj.turnRate * dt, td));
      const newHeading = currentHeading + turn;
      proj.vx = Math.cos(newHeading) * MISSILE_SPEED;
      proj.vy = Math.sin(newHeading) * MISSILE_SPEED;
    }
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;
    proj.life -= dt;
    if (proj.x < 0 || proj.x > ARENA_W || proj.y < 0 || proj.y > ARENA_H) proj.life = 0;
    if (proj.life <= 0) continue;
    const dmg = proj.kind === 'missile' ? MISSILE_DAMAGE : SHOT_DAMAGE;
    const radius = proj.kind === 'missile' ? SHIP_RADIUS + 6 : SHIP_RADIUS + SHOT_RADIUS;
    if (proj.owner === 'player') {
      const d = Math.hypot(proj.x - next.enemy.x, proj.y - next.enemy.y);
      if (d < radius) {
        applyDamage(next.enemy, dmg);
        proj.life = 0;
        enemyHitThisTick = true;
      }
    } else {
      const d = Math.hypot(proj.x - next.player.x, proj.y - next.player.y);
      if (d < radius && playerHitGrace) {
        applyDamage(next.player, dmg);
        proj.life = 0;
        playerHitThisTick = true;
      }
    }
  }
  next.projectiles = next.projectiles.filter(p => p.life > 0);

  // Shield regen (gated by recent damage)
  if (!playerHitThisTick) {
    next.player.shield = Math.min(next.player.maxShield, next.player.shield + SHIELD_REGEN * dt);
  }
  if (!enemyHitThisTick) {
    next.enemy.shield = Math.min(next.enemy.maxShield, next.enemy.shield + SHIELD_REGEN * dt);
  }

  // Resolve
  if (next.enemy.hull <= 0) next.result = 'victory';
  else if (next.player.hull <= 0) next.result = 'defeat';

  return next;
}
