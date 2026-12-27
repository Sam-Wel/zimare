"use client";

// Admin only: pick the YouTube recording of each song from videos found by searching its title.
// "This is it" saves the video as the song's media_url at once; the song page then plays it.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OrnamentDivider } from "@/components/layout/ornament-divider";
import { YouTubePlayer } from "@/components/mezmur/youtube-player";
import { apiCall, getStoredPassword } from "@/components/admin/admin-api";
import { restFetch } from "@/lib/supabase";
import { watchUrl, youTubeId } from "@/lib/youtube";
import candidates from "@/components/admin/youtube-candidates.json";

type Candidate = { id: number; title: string; lines: string[]; singer: string | null; videos: { id: string; title: string; channel: string; duration: number | null }[] };
const SONGS = candidates as Candidate[];
const NONE_KEY = "zimare_yt_none"; // songs marked "none of these", kept on this device

const time = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "");

function loadNone(): Set<number> {
  try {
    return new Set(JSON.parse(localStorage.getItem(NONE_KEY) || "[]"));
  } catch {
    return new Set();
  }
}

function SongCard({ song, saved, none, busy, onSave, onNone }: {
  song: Candidate;
  saved: string | null; // video id now in media_url
  none: boolean;
  busy: boolean;
  onSave: (videoId: string | null) => void;
  onNone: () => void;
}) {
  const [link, setLink] = useState("");
  const pasted = youTubeId(link);
  const others = saved && !song.videos.some((v) => v.id === saved);
  return (
    <article className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-heading text-[1.375rem] leading-tight font-bold">{song.title}</h2>
        <span className={`text-sm font-semibold ${saved ? "text-green-700 dark:text-green-400" : none ? "text-muted-foreground" : "text-transparent"}`}>
          {saved ? "Saved" : none ? "None of these" : "·"}
        </span>
      </div>
      <p className="mt-2 font-heading text-[0.9375rem] whitespace-pre-line text-muted-foreground">{song.lines.join("\n")}</p>
      {song.singer && <p className="mt-1 text-sm text-muted-foreground">{song.singer}</p>}

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {song.videos.map((v) => {
          const on = saved === v.id;
          return (
            <div key={v.id} className={`flex flex-col overflow-hidden rounded-lg border-2 ${on ? "border-green-600" : "border-border"}`}>
              <YouTubePlayer id={v.id} title={v.title} />
              <p className="flex-1 px-3 pt-2 font-heading text-sm leading-snug">{v.title}</p>
              <p className="px-3 text-xs text-muted-foreground">{[v.channel, time(v.duration)].filter(Boolean).join(" · ")}</p>
              <div className="p-3">
                <Button className="min-h-11 w-full" variant={on ? "default" : "outline"} disabled={busy} onClick={() => onSave(on ? null : v.id)}>
                  {on ? <><Check className="size-4" /> This is it</> : "This is it"}
                </Button>
              </div>
            </div>
          );
        })}
        {song.videos.length === 0 && <p className="text-sm text-muted-foreground italic">YouTube found nothing for this title.</p>}
      </div>

      {others && (
        <div className="mt-4 max-w-md">
          <p className="mb-2 text-sm text-muted-foreground">Saved from a pasted link:</p>
          <YouTubePlayer id={saved} title={song.title} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant={none && !saved ? "default" : "outline"} className="min-h-11" disabled={busy} onClick={onNone}>
          <X className="size-4" /> None of these
        </Button>
        <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Or paste the right YouTube link" inputMode="url" className="min-h-11 flex-1 basis-56 text-base" />
        <Button className="min-h-11" disabled={busy || !pasted} onClick={() => { onSave(pasted); setLink(""); }}>
          Save link
        </Button>
      </div>
    </article>
  );
}

export default function YouTubeReview() {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [saved, setSaved] = useState<Map<number, string | null>>(new Map());
  const [none, setNone] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [show, setShow] = useState<"all" | "todo">("all");

  useEffect(() => {
    // localStorage is only there after mount
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSignedIn(Boolean(getStoredPassword()));
    setNone(loadNone());
    const params = new URLSearchParams({ select: "id,media_url", id: `in.(${SONGS.map((s) => s.id).join(",")})` });
    restFetch("mezmur", params)
      .then((r) => r.json())
      .then((rows: { id: number; media_url: string | null }[]) => setSaved(new Map(rows.map((r) => [r.id, youTubeId(r.media_url)]))))
      .catch(() => setError("Could not read the songs."))
      .finally(() => setReady(true));
  }, []);

  const keepNone = (next: Set<number>) => {
    setNone(next);
    try {
      localStorage.setItem(NONE_KEY, JSON.stringify([...next]));
    } catch {}
  };

  async function save(songId: number, videoId: string | null) {
    setBusy(songId);
    setError("");
    try {
      await apiCall("PUT", { id: songId, media_url: videoId ? watchUrl(videoId) : null });
      setSaved((m) => new Map(m).set(songId, videoId));
      if (videoId && none.has(songId)) {
        const next = new Set(none);
        next.delete(songId);
        keepNone(next);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function markNone(songId: number) {
    const next = new Set(none);
    if (next.has(songId) && !saved.get(songId)) next.delete(songId);
    else {
      next.add(songId);
      if (saved.get(songId)) await save(songId, null);
    }
    keepNone(next);
  }

  const done = SONGS.filter((s) => saved.get(s.id) || none.has(s.id)).length;
  const list = useMemo(() => (show === "all" ? SONGS : SONGS.filter((s) => !saved.get(s.id) && !none.has(s.id))), [show, saved, none]);

  return (
    <div className="min-h-dvh">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Link href="/admin" className="flex items-baseline gap-2">
            <span className="font-heading text-xl text-primary">ዝማሬ</span>
            <span className="text-xs font-semibold tracking-widest text-muted-foreground">ADMIN</span>
          </Link>
          <span className="text-sm text-muted-foreground">YouTube</span>
        </div>
        <OrnamentDivider />
      </header>
      {ready && !signedIn ? (
        <main className="mx-auto max-w-sm px-4 py-16 text-center">
          <p className="mb-4">Sign in on the admin page first.</p>
          <Link href="/admin" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-5 font-medium text-primary-foreground">Go to admin</Link>
        </main>
      ) : (
        <main className="mx-auto max-w-5xl px-4 pb-16">
          <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur">
            <p className="mr-auto font-semibold">{ready ? `${done} of ${SONGS.length} decided` : "Loading…"}</p>
            <Button variant={show === "todo" ? "default" : "outline"} className="min-h-11" onClick={() => setShow(show === "all" ? "todo" : "all")}>
              {show === "todo" ? "Showing not decided" : "Show not decided only"}
            </Button>
          </div>
          <p className="my-4 max-w-2xl text-[0.9375rem] text-muted-foreground">
            Long songs, the ones printed in the most books first. Play a video, then tap <b>This is it</b>: it is saved to the song straight away and plays on its song page. Tap it again to take it off.
          </p>
          {error && <p role="alert" className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-destructive">{error}</p>}
          <div className="flex flex-col gap-5">
            {list.map((s) => (
              <SongCard key={s.id} song={s} saved={saved.get(s.id) ?? null} none={none.has(s.id)} busy={busy === s.id} onSave={(v) => save(s.id, v)} onNone={() => markNone(s.id)} />
            ))}
          </div>
        </main>
      )}
    </div>
  );
}
