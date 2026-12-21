import assert from 'node:assert/strict';
import test from 'node:test';

import { estimateTripBudget } from '../src/data/trips.ts';

test('multiplies a per-person entrance fee by the traveler count', () => {
  assert.equal(estimateTripBudget([{ tripEntranceFee: 50 }], 5).total, 250);
});

test('counts one fare per person per destination and handles fare ranges', () => {
  const estimate = estimateTripBudget([
    { tripEntranceFee: 50, transportation: [{ fareMin: 30, fareMax: 50 }, { fareMin: 12.25 }] },
    { entranceFee: 0, transportation: [{ fareMax: 8.50 }] },
  ], 5);
  assert.deepEqual(estimate, { total: 353.75, entrance: 250, fares: 103.75, hasMissingCosts: false });
});

test('preserves free prices and identifies incomplete estimates', () => {
  assert.equal(estimateTripBudget([{ tripEntranceFee: 0 }], 5).total, 0);
  assert.equal(estimateTripBudget([{}], 5).total, null);
  assert.deepEqual(estimateTripBudget([
    { transportation: [{ fareMin: 10 }] },
    { tripEntranceFee: 20, transportation: [{}] },
  ], 5), { total: 150, entrance: 100, fares: 50, hasMissingCosts: true });
});
