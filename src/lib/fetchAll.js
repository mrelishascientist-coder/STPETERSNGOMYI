// Supabase returns at most 1000 rows per request by default; this reads them all.
export async function fetchAll(makeQuery, size = 1000) {
  const rows = [];
  for (let from = 0; ; ) {
    const { data, error } = await makeQuery().order("id").range(from, from + size - 1);
    if (error) return { data: null, error };
    if (!data.length) return { data: rows, error: null };
    rows.push(...data);
    from += data.length;
  }
}
