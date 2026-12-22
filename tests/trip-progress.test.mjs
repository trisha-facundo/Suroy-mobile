import assert from 'node:assert/strict';
import test from 'node:test';
import { applyTripProgress } from '../src/data/trips.ts';

const trip = Object.freeze({
  id: 'trip', destinationIds: Object.freeze(['hill', 'park', 'lake']),
  visitedDestinationIds: Object.freeze(['park']), completedAt: null,
});

test('visits follow itinerary order and ignore duplicate and unrelated stops', () => {
  let updated = trip;
  for (const destinationId of ['hill', 'hill', 'elsewhere']) {
    updated = applyTripProgress(updated, { type: 'visit', destinationId }, null);
  }
  assert.deepEqual(updated.visitedDestinationIds, ['hill', 'park']);
  assert.deepEqual(trip.visitedDestinationIds, ['park']);
});

test('undo clears only the selected visit and keeps the itinerary', () => {
  const updated = applyTripProgress(trip, { type: 'undo', destinationId: 'park' }, null);
  assert.deepEqual(updated.visitedDestinationIds, []);
  assert.deepEqual(updated.destinationIds, trip.destinationIds);
});

test('finishing and reopening a trip preserves its visit history', () => {
  const timestamp = '2026-01-01T00:00:00Z';
  const finished = applyTripProgress(trip, { type: 'finish' }, timestamp);
  assert.deepEqual(finished, { ...trip, completedAt: timestamp });
  assert.deepEqual(applyTripProgress(finished, { type: 'reopen' }, null), trip);
});
