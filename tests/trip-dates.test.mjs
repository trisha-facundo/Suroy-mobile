import assert from 'node:assert/strict';
import test from 'node:test';
import { formatTripDate, localCalendarDate, parseTravelDate } from '../src/data/trips.ts';

test('invalid travel dates never display as a different calendar day', () => {
  for (const input of ['2025-02-29', '2024-02-30', '2026-04-31', '2026-13-01', 'bad']) {
    assert.equal(parseTravelDate(input), null);
    assert.equal(formatTripDate(input), input);
  }
});

test('local dates and trip labels survive leap days and daylight saving changes', () => {
  const label = new Intl.DateTimeFormat('en-PH', { dateStyle: 'long' });
  for (const input of ['2024-02-29', '2026-03-08', '2026-11-01', '2027-01-01']) {
    const date = parseTravelDate(input);
    assert.ok(date);
    assert.equal(localCalendarDate(date), input);
    assert.equal(formatTripDate(input, 'long'), label.format(date));
  }
});
