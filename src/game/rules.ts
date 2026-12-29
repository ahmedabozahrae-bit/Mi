import type { PickupType, RadarBlip } from './types';

export interface PlayerVitalState {
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  primaryReserve: number;
  primaryMaxReserve: number;
  secondaryReserve: number;
  secondaryMaxReserve: number;
  grenades: number;
}

export interface PickupOutcome {
  consumed: boolean;
  nextHealth: number;
  nextArmor: number;
  nextPrimaryReserve: number;
  nextSecondaryReserve: number;
  nextGrenades: number;
}

/**
 * Evaluates whether walking over a battlefield supply pickup benefits the player
 * and returns the updated vitals/reserves cleanly without wasting pickups at full stats.
 */
export function evaluatePickup(
  type: PickupType,
  state: PlayerVitalState,
  primaryMagSize: number,
  secondaryMagSize: number,
): PickupOutcome {
  const base: PickupOutcome = {
    consumed: false,
    nextHealth: state.health,
    nextArmor: state.armor,
    nextPrimaryReserve: state.primaryReserve,
    nextSecondaryReserve: state.secondaryReserve,
    nextGrenades: state.grenades,
  };

  if (type === 'medkit') {
    if (state.health >= state.maxHealth) return base;
    return {
      ...base,
      consumed: true,
      nextHealth: Math.min(state.maxHealth, state.health + 42),
    };
  }

  if (type === 'armor') {
    if (state.armor >= state.maxArmor) return base;
    return {
      ...base,
      consumed: true,
      nextArmor: Math.min(state.maxArmor, state.armor + 35),
    };
  }

  // Ammo crate refills primary, secondary, and +1 frag grenade up to cap
  const needsPrimary = state.primaryReserve < state.primaryMaxReserve;
  const needsSecondary = state.secondaryReserve < state.secondaryMaxReserve;
  const needsGrenade = state.grenades < 4;
  if (!needsPrimary && !needsSecondary && !needsGrenade) return base;

  return {
    ...base,
    consumed: true,
    nextPrimaryReserve: Math.min(state.primaryMaxReserve, state.primaryReserve + primaryMagSize * 2),
    nextSecondaryReserve: Math.min(state.secondaryMaxReserve, state.secondaryReserve + secondaryMagSize * 2),
    nextGrenades: Math.min(4, state.grenades + 1),
  };
}

/**
 * Projects a world target (wx, wz) into normalized radar coordinates [-1..1]
 * relative to player position and yaw (0 = facing -Z in Three.js).
 * Returned x > 0 is player's right; returned z < 0 is ahead (top of radar).
 */
export function projectToRadar(
  playerX: number,
  playerZ: number,
  playerYaw: number,
  targetX: number,
  targetZ: number,
  kind: RadarBlip['kind'],
  radarRadiusMeters = 28,
): RadarBlip {
  const dx = targetX - playerX;
  const dz = targetZ - playerZ;

  // Player forward = (-sin(yaw), -cos(yaw)); Player right = (cos(yaw), -sin(yaw))
  const fwdX = -Math.sin(playerYaw);
  const fwdZ = -Math.cos(playerYaw);
  const rightX = Math.cos(playerYaw);
  const rightZ = -Math.sin(playerYaw);

  const localRight = dx * rightX + dz * rightZ;
  const localFwd = dx * fwdX + dz * fwdZ;

  let nx = localRight / radarRadiusMeters;
  let nz = -localFwd / radarRadiusMeters; // -1 = top/ahead on SVG/CSS radar
  const mag = Math.hypot(nx, nz);
  if (mag > 0.94) {
    const scale = 0.94 / mag;
    nx *= scale;
    nz *= scale;
  }

  return { x: nx, z: nz, kind };
}

/**
 * Computes screen-space clockwise angle (radians) from top (0 = straight ahead,
 * +PI/2 = right, PI = behind, -PI/2 = left) toward an attacker in world space.
 */
export function computeDamageIndicatorAngle(
  playerX: number,
  playerZ: number,
  playerYaw: number,
  attackerX: number,
  attackerZ: number,
): number {
  const dx = attackerX - playerX;
  const dz = attackerZ - playerZ;
  const fwdX = -Math.sin(playerYaw);
  const fwdZ = -Math.cos(playerYaw);
  const rightX = Math.cos(playerYaw);
  const rightZ = -Math.sin(playerYaw);

  const localRight = dx * rightX + dz * rightZ;
  const localFwd = dx * fwdX + dz * fwdZ;
  return Math.atan2(localRight, localFwd);
}
