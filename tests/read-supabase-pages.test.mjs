import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readSupabasePages } from '../src/services/read-supabase-pages.ts';

test('reads through short pages with exact bigint cursors', async () => {
  const ids = ['9007199254740992', '9007199254740993', '9007199254740994'];
  const cursors = [];
  const signal = new AbortController().signal;

  const rows = await readSupabasePages(signal, async (limit, after) => {
    assert.equal(limit, 200);
    cursors.push(after);
    const next = after === undefined ? 0 : ids.indexOf(after) + 1;
    return { data: ids.slice(next, next + 1).map((id) => ({ id })), error: null };
  });

  assert.deepEqual(rows.map(({ id }) => id), ids);
  assert.deepEqual(cursors, [undefined, ...ids]);
});

test('reports page failures instead of returning a partial collection', async () => {
  const signal = new AbortController().signal;
  const error = new Error('Network failure');

  await assert.rejects(readSupabasePages(signal, async (_limit, after) => after === undefined
    ? { data: [{ id: '42' }], error: null }
    : { data: null, error }), error);
});

test('discards a completed page after the read is cancelled', async () => {
  const request = new AbortController();

  await assert.rejects(readSupabasePages(request.signal, async (_limit, after) => {
    assert.equal(after, undefined);
    request.abort();
    return { data: [{ id: '42' }], error: null };
  }), /cancelled/);
});

test('rejects a repeated cursor to prevent a stalled read', async () => {
  const signal = new AbortController().signal;

  await assert.rejects(readSupabasePages(signal, async () => ({
    data: [{ id: '42' }], error: null,
  })), /did not advance/);
});
