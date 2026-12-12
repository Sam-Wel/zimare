import type { Mezmur } from "./constants";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string;

function pgQuoteInValue(v: string): string {
  return `"${String(v).replace(/"/g, '\\"')}"`;
}

export function pgInParam(values: Iterable<string>): string {
  return `in.(${[...values].map(pgQuoteInValue).join(",")})`;
}

export function pgArrayLiteral(values: Iterable<string>): string {
  const quoted = [...values].map((v) => `"${String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`);
  return `{${quoted.join(",")}}`;
}

async function restFetch(path: string, params: URLSearchParams, headers: Record<string, string> = {}) {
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

// Supabase returns at most 1,000 rows per request, so lists are read in pages.
export const PAGE_SIZE = 50;

export interface MezmurPage {
  rows: Mezmur[];
  total: number;
}

async function fetchPage(params: URLSearchParams, offset: number): Promise<MezmurPage> {
  params.set("limit", String(PAGE_SIZE));
  params.set("offset", String(offset));
  const resp = await restFetch("mezmur", params, { Prefer: "count=exact" });
  const rows = (await resp.json()) as Mezmur[];
  const total = Number(resp.headers.get("content-range")?.split("/")[1]);
  return { rows, total: Number.isFinite(total) ? total : offset + rows.length };
}

export interface MezmurFilters {
  topics?: Set<string>;
  books?: Set<string>;
  languages?: Set<string>;
  speeds?: Set<string>;
  lengths?: Set<string>;
  search?: string;
  sort?: string;
  offset?: number;
}

export async function fetchMezmur({
  topics,
  books,
  languages,
  speeds,
  lengths,
  search,
  sort,
  offset = 0,
}: MezmurFilters): Promise<MezmurPage> {
  const params = new URLSearchParams();
  params.set("select", "*");
  // id breaks ties, so a song never repeats or goes missing between pages
  params.set("order", `${sort || "title.asc"},id.asc`);
  if (topics && topics.size > 0) params.set("topics", `ov.${pgArrayLiteral(topics)}`);
  if (books && books.size > 0) params.set("book", pgInParam(books));
  if (languages && languages.size > 0) params.set("language", pgInParam(languages));
  if (speeds && speeds.size > 0) params.set("speed", pgInParam(speeds));
  if (lengths && lengths.size > 0) params.set("length", pgInParam(lengths));
  if (search) params.set("title", `ilike.*${search}*`);
  return fetchPage(params, offset);
}

export async function fetchDistinctTopics(): Promise<string[]> {
  const resp = await restFetch("mezmur_topics", new URLSearchParams({ select: "topic", order: "topic" }));
  return ((await resp.json()) as { topic: string }[]).map((r) => r.topic);
}
