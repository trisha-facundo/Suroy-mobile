type Page<T> = { data: T[] | null; error: unknown };

const pageSize = 200;

export async function readSupabasePages<T extends { id: string }>(
  signal: AbortSignal,
  readPage: (limit: number, after?: string) => PromiseLike<Page<T>>,
): Promise<T[]> {
  const rows: T[] = [];
  const cursors = new Set<string>();
  let after: string | undefined;

  while (!signal.aborted) {
    const { data, error } = await readPage(pageSize, after);
    if (error) throw error;
    if (!data) throw new Error('Supabase data was unavailable.');
    if (signal.aborted) break;
    // The project can cap responses below the requested limit, even when more rows exist.
    if (data.length === 0) return rows;

    const lastId = data[data.length - 1].id;
    if (!lastId || cursors.has(lastId)) throw new Error('Supabase pagination did not advance.');
    cursors.add(lastId);
    rows.push(...data);
    after = lastId;
  }

  throw new Error('Supabase read was cancelled.');
}
