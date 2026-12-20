import assert from 'node:assert/strict';
import test from 'node:test';

import { nearestDestinationFirst } from '../src/data/trips.ts';

test('promotes the closest stop and preserves the relative order of other stops', () => {
  const ids = ['far', 'unknown', 'near', 'middle'];
  const destinations = new Map([
    ['far', { coordinates: [125.70, 7.60] }],
    ['near', { drivingAccess: { coordinates: [125.61, 7.53] } }],
    ['middle', { coordinates: [125.63, 7.55] }],
  ]);
  assert.deepEqual(nearestDestinationFirst(ids, destinations, [125.60, 7.52]), ['near', 'far', 'unknown', 'middle']);
  assert.deepEqual(ids, ['far', 'unknown', 'near', 'middle']);
});

test('keeps the saved order without a fix, without coordinates, or when stops tie', () => {
  const ids = ['second', 'first'];
  const destinations = new Map(ids.map((id) => [id, { coordinates: [125.60, 7.52] }]));
  assert.equal(nearestDestinationFirst(ids, destinations), ids);
  assert.equal(nearestDestinationFirst(ids, new Map(), [125.60, 7.52]), ids);
  assert.equal(nearestDestinationFirst(ids, destinations, [125.60, 7.52]), ids);
});

test('uses the shorter distance across the antimeridian', () => {
  const destinations = new Map([
    ['far', { coordinates: [170, 0] }],
    ['near', { coordinates: [-179, 0] }],
  ]);
  assert.deepEqual(nearestDestinationFirst(['far', 'near'], destinations, [179, 0]), ['near', 'far']);
});
