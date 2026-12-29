import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDamageIndicatorAngle,
  evaluatePickup,
  projectToRadar,
  type PlayerVitalState,
} from './rules';

const baseVitals: PlayerVitalState = {
  health: 100,
  maxHealth: 100,
  armor: 50,
  maxArmor: 50,
  primaryReserve: 150,
  primaryMaxReserve: 150,
  secondaryReserve: 75,
  secondaryMaxReserve: 75,
  grenades: 3,
};

test('medkit does not consume at full health and heals up to maxHealth when injured', () => {
  const full = evaluatePickup('medkit', baseVitals, 30, 15);
  assert.equal(full.consumed, false);

  const hurt = evaluatePickup('medkit', { ...baseVitals, health: 45 }, 30, 15);
  assert.equal(hurt.consumed, true);
  assert.equal(hurt.nextHealth, 87);

  const capped = evaluatePickup('medkit', { ...baseVitals, health: 90 }, 30, 15);
  assert.equal(capped.consumed, true);
  assert.equal(capped.nextHealth, 100);
});

test('armor pack restores armor up to maxArmor and ignores when full', () => {
  const full = evaluatePickup('armor', baseVitals, 30, 15);
  assert.equal(full.consumed, false);

  const low = evaluatePickup('armor', { ...baseVitals, armor: 10 }, 30, 15);
  assert.equal(low.consumed, true);
  assert.equal(low.nextArmor, 45);
});

test('ammo crate refills primary/secondary reserves and caps grenades at 4', () => {
  const maxed = evaluatePickup('ammo', { ...baseVitals, grenades: 4 }, 30, 15);
  assert.equal(maxed.consumed, false);

  const used = evaluatePickup(
    'ammo',
    { ...baseVitals, primaryReserve: 40, secondaryReserve: 15, grenades: 2 },
    30,
    15,
  );
  assert.equal(used.consumed, true);
  assert.equal(used.nextPrimaryReserve, 100);
  assert.equal(used.nextSecondaryReserve, 45);
  assert.equal(used.nextGrenades, 3);
});

test('projectToRadar maps ahead target to negative Z and right target to positive X', () => {
  // Facing -Z (yaw = 0)
  const ahead = projectToRadar(0, 0, 0, 0, -14, 'enemy', 28);
  assert.ok(Math.abs(ahead.x) < 1e-6);
  assert.ok(ahead.z < -0.45 && ahead.z > -0.55);

  const right = projectToRadar(0, 0, 0, 14, 0, 'medkit', 28);
  assert.ok(right.x > 0.45 && right.x < 0.55);
  assert.ok(Math.abs(right.z) < 1e-6);

  // Far enemy clamps within radar rim <= 0.94
  const far = projectToRadar(0, 0, 0, 100, -100, 'enemy', 28);
  assert.ok(Math.hypot(far.x, far.z) <= 0.9401);
});

test('computeDamageIndicatorAngle points to 0 ahead, PI/2 right, -PI/2 left, PI behind', () => {
  const ahead = computeDamageIndicatorAngle(0, 0, 0, 0, -10);
  assert.ok(Math.abs(ahead) < 1e-6);

  const right = computeDamageIndicatorAngle(0, 0, 0, 10, 0);
  assert.ok(Math.abs(right - Math.PI / 2) < 1e-6);

  const left = computeDamageIndicatorAngle(0, 0, 0, -10, 0);
  assert.ok(Math.abs(left + Math.PI / 2) < 1e-6);

  const behind = computeDamageIndicatorAngle(0, 0, 0, 0, 10);
  assert.ok(Math.abs(Math.abs(behind) - Math.PI) < 1e-6);
});
