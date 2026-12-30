import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAN_DURATION_DAYS,
  PLAN_DURATION_MS,
  PRO_PRICE_LABEL,
  ULTRA_PRICE_LABEL,
  formatRemainingDays,
  getDaysRemaining,
  getMemoryLimit,
  getPlanDisplayName,
  hasTierAccess,
  MODEL_PRESETS,
} from './chat';

test('hasTierAccess strictly separates free, pro, and ultra', () => {
  assert.equal(hasTierAccess('free', 'free'), true);
  assert.equal(hasTierAccess('free', 'pro'), false);
  assert.equal(hasTierAccess('free', 'ultra'), false);

  assert.equal(hasTierAccess('pro', 'free'), true);
  assert.equal(hasTierAccess('pro', 'pro'), true);
  assert.equal(hasTierAccess('pro', 'ultra'), false);

  assert.equal(hasTierAccess('ultra', 'free'), true);
  assert.equal(hasTierAccess('ultra', 'pro'), true);
  assert.equal(hasTierAccess('ultra', 'ultra'), true);
});

test('3-month pricing and 90-day duration constants match contract', () => {
  assert.equal(PLAN_DURATION_DAYS, 90);
  assert.equal(PLAN_DURATION_MS, 90 * 24 * 60 * 60 * 1000);
  assert.equal(PRO_PRICE_LABEL, '4,99 € / 3 mois');
  assert.equal(ULTRA_PRICE_LABEL, '7,99 € / 3 mois');
});

test('getMemoryLimit doubles memory capacity for Ultra', () => {
  assert.equal(getMemoryLimit('free'), 50);
  assert.equal(getMemoryLimit('pro'), 50);
  assert.equal(getMemoryLimit('ultra'), 100);
});

test('remaining days helpers handle active, single day, and expired states', () => {
  const now = 1_700_000_000_000;
  assert.equal(getDaysRemaining(null, now), 0);
  assert.equal(getDaysRemaining(now - 1000, now), 0);
  assert.equal(getDaysRemaining(now + 12 * 3600_000, now), 1);
  assert.equal(getDaysRemaining(now + PLAN_DURATION_MS, now), 90);

  assert.equal(formatRemainingDays(0), 'Expiré');
  assert.equal(formatRemainingDays(1), '1 jour restant');
  assert.equal(formatRemainingDays(90), '90 jours restants');
});

test('MODEL_PRESETS maps Pro to pro and Ultra to ultra separately', () => {
  const byVal = new Map(MODEL_PRESETS.map((m) => [m.value, m]));
  assert.equal(byVal.get('standard')?.requiresTier, 'free');
  assert.equal(byVal.get('pro')?.requiresTier, 'pro');
  assert.equal(byVal.get('ultra')?.requiresTier, 'ultra');
  assert.equal(byVal.get('pro')?.badge, 'Pro');
  assert.equal(byVal.get('ultra')?.badge, 'Ultra');
  assert.equal(getPlanDisplayName('free'), 'Gratuit');
  assert.equal(getPlanDisplayName('pro'), 'EMS Pro');
  assert.equal(getPlanDisplayName('ultra'), 'EMS Ultra');
});
