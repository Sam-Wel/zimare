import type { Mezmur } from "./constants";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string;

export async function restFetch(path: string, params: URLSearchParams, headers: Record<string, string> = {}) {
  const resp = await fetch(`${SUPABASE_URL}/rest/v1/${path}?${params.toString()}`, {
    headers: {
      ...headers,
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
  });
  if (!resp.ok) throw new Error(`Supabase fetch failed: ${resp.status}`);
  return resp;
}

// Whole songs, 50 at a time, for the admin list. The public pages use lib/song-index.ts.
export async function fetchMezmur({ search = "" }): Promise<{ rows: Mezmur[]; total: number }> {
  const params = new URLSearchParams({ select: "*", order: "title.asc,id.asc", limit: "50" });
  if (search) params.set("title", `ilike.*${search}*`);
  const resp = await restFetch("mezmur", params, { Prefer: "count=exact" });
  const rows = (await resp.json()) as Mezmur[];
  const total = Number(resp.headers.get("content-range")?.split("/")[1]);
  return { rows, total: Number.isFinite(total) ? total : rows.length };
}
