"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ExternalLink, Heart, Link2, ListPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { faceOf } from "@/lib/geez";
import { BOOKS } from "@/lib/constants";
import { useIsAdmin } from "@/lib/admin";
import { youTubeId } from "@/lib/youtube";
import { YouTubePlayer } from "./youtube-player";
import { parseLyrics, type LyricLine } from "@/lib/lyrics";
import { pigmentOf, themeLabel } from "@/lib/themes";
import { loadText, type Song, type SongText } from "@/lib/song-index";
import { hasSong, recordOpened, toggleFavorite, useSaved } from "@/lib/my-lists";
import { pictureOf } from "@/lib/pictures";
import { useLyricSize } from "@/lib/preferences";
import { barButton } from "@/components/layout/header";
import { Arch, HaragBand, Medallion } from "@/components/ornament/ornaments";
import { primaryButton, textLink } from "@/components/shared/cards";
import { HashLink } from "@/components/shared/hash-link";
import { songGroup } from "./song-list";

function Line({ line }: { line: LyricLine }) {
  if (line.kind === "refrain-return") {
    return <p className="mt-1 text-[0.8em] text-primary">{line.parts.map((p) => p.text).join("")}</p>;
  }
  return (
    <p>
      {line.parts.map((p, i) => {
        if (p.kind === "ditto") return <span key={i} className="text-muted-foreground">{p.text}</span>;
        // A repeat mark stays on the line of the word before it.
        const last = /\S+\s*$/;
        if (p.kind === "words") return line.parts[i + 1]?.kind === "repeat" ? p.text.replace(last, "") : p.text;
        const word = line.parts[i - 1]?.kind === "words" ? (last.exec(line.parts[i - 1].text)?.[0] ?? "") : "";
        return (
          <span key={i} className="whitespace-nowrap">
            {word}
            <span className="text-[0.8em] font-semibold text-rubric-text">{p.text}</span>
          </span>
        );
      })}
    </p>
  );
}

function Words({ text }: { text: SongText }) {
  const blocks = parseLyrics(text.lyrics);
  const [first, ...rest] = blocks;
  const refrain = first.refrain ? first : null;
  const stanzas = refrain ? rest : blocks;
  const lines = stanzas.reduce((n, b) => n + b.lines.length, 0);
  return (
    <div className="font-heading leading-[1.85]">
      {refrain && (
        <section className="mb-7 border-l-4 border-double border-gold pl-4 sm:pl-5">
          <h2 className="text-[0.72em] font-semibold text-rubric-text">ኣዝማች</h2>
          <div className="text-[1.04em] font-semibold dark:text-accent">
            {refrain.lines.map((l, i) => (
              <Line key={i} line={l} />
            ))}
          </div>
        </section>
      )}
      <div className={cn(lines > 14 && "gap-x-12 lg:columns-2")}>
        {stanzas.map((b, i) => (
          <div key={i} className="mb-7 break-inside-avoid last:mb-0">
            {b.lines.map((l, j) => (
              <Line key={j} line={l} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function ToolButton({ label, onClick, disabled, pressed, children }: { label: string; onClick: () => void; disabled?: boolean; pressed?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      className={barButton}
    >
      {children}
    </button>
  );
}

export function SongPage({
  song,
  prev,
  next,
  printings,
  backTo,
  remember,
  onClose,
  onOpen,
  onAdd,
}: {
  song: Song;
  prev: Song | null;
  next: Song | null;
  printings: Song[]; // the same song in another book, or again in this one
  backTo: string; // where the back button leads: "Songs", or the name of a list
  remember: boolean; // whether it goes under "Recently opened"
  onClose: () => void;
  onOpen: (song: Song) => void;
  onAdd: (song: Song) => void;
}) {
  const admin = useIsAdmin();
  const [text, setText] = useState<SongText | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { size, smaller, larger } = useLyricSize();
  const favorite = hasSong(useSaved().favorites, song.id);
  const picture = pictureOf(song);
  const [copied, setCopied] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);
  const group = songGroup(song);

  useEffect(() => {
    let cancelled = false;
    loadText(song.id).then(
      (t) => !cancelled && setText(t),
      (err) => {
        console.error(err);
        if (!cancelled) setFailed(true);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [song.id, attempt]);

  useEffect(() => {
    if (remember) recordOpened(song);
  }, [song, remember]);

  useEffect(() => {
    window.scrollTo(0, 0);
    top.current?.focus({ preventScroll: true });
  }, [song.id]);

  useEffect(() => {
    if (next) loadText(next.id).catch(() => {});
  }, [next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("input, textarea, [role=dialog]")) return;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && prev) onOpen(prev);
      else if (e.key === "ArrowRight" && next) onOpen(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prev, next, onClose, onOpen]);

  async function copyLink() {
    const url = `${window.location.origin}${window.location.pathname}#mezmur/${song.key}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      console.error(err);
    }
  }

  const book = admin && song.book && (BOOKS[song.book] ?? song.book);
  const turn = (to: Song | null, side: "left" | "right") =>
    to ? (
      <button
        type="button"
        onClick={() => onOpen(to)}
        className={cn("flex min-h-16 min-w-0 cursor-pointer items-center gap-3 rounded-lg outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50", side === "right" ? "justify-end text-right" : "text-left")}
      >
        {side === "left" && <ArrowLeft className="size-5 shrink-0 text-primary" />}
        <span className="min-w-0">
          <span className="block text-[0.8125rem] text-muted-foreground">{side === "left" ? "Previous" : "Next"}</span>
          <span className="block truncate font-heading text-[1rem] font-semibold">{to.title}</span>
        </span>
        {side === "right" && <ArrowRight className="size-5 shrink-0 text-primary" />}
      </button>
    ) : (
      <span />
    );

  return (
    <article className="pigment" data-group={group ?? "none"}>
      <div className="sticky top-0 z-20 border-b-2 border-gold bg-canopy text-ivory md:top-(--header-h) md:border-b md:border-border md:bg-background md:text-foreground">
        <div className="mx-auto flex h-(--header-h) max-w-4xl items-center gap-0.5 px-2 md:h-14 md:px-4">
          <button
            type="button"
            aria-label={`Back to ${backTo}`}
            onClick={onClose}
            className="mr-auto flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2.5 font-medium outline-none focus-visible:ring-3 focus-visible:ring-gold/70 md:-ml-2.5"
          >
            <ArrowLeft className="size-5.5 shrink-0" /> <span className={cn("truncate", faceOf(backTo))}>{backTo}</span>
          </button>
          <ToolButton label="Smaller words" onClick={() => smaller?.()} disabled={!smaller}>
            <span className="font-heading text-sm">ሀ−</span>
          </ToolButton>
          <ToolButton label="Larger words" onClick={() => larger?.()} disabled={!larger}>
            <span className="font-heading text-lg">ሀ+</span>
          </ToolButton>
          <ToolButton label="Add to a list" onClick={() => onAdd(song)}>
            <ListPlus className="size-5.5" />
          </ToolButton>
          <ToolButton label="Favorite" pressed={favorite} onClick={() => toggleFavorite(song)}>
            <Heart className={cn("size-5.5", favorite && "text-gold md:text-rubric-text")} fill={favorite ? "currentColor" : "none"} />
          </ToolButton>
        </div>
      </div>

      <header className="mx-auto flex max-w-4xl items-center gap-4 px-4 pt-5 pb-5 sm:gap-6 sm:pt-8">
        {picture ? (
          <Arch picture={picture} eager className="w-20 sm:w-32" />
        ) : (
          <Medallion group={group} className="size-18 text-lg sm:size-24 sm:text-2xl">
            {song.number ?? "–"}
          </Medallion>
        )}
        <div className="min-w-0">
          <h1 ref={top} tabIndex={-1} className="font-heading text-[1.625rem] leading-tight font-bold outline-none sm:text-[2.25rem]">
            {song.title}
          </h1>
          <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">
            {[admin && [book, song.number].filter(Boolean).join(" "), song.singer, song.language].filter(Boolean).join(" · ")}
          </p>
        </div>
      </header>

      {/* the painted band at the head of a page */}
      <div className="mx-auto max-w-4xl px-4 pb-8">
        <HaragBand />
        <div className="pt-7" style={{ fontSize: size }}>
        {failed ? (
          <div className="text-base">
            <p>The words of this song could not be loaded.</p>
            <button
              type="button"
              onClick={() => {
                setFailed(false);
                setAttempt((n) => n + 1);
              }}
              className={`${primaryButton} mt-3`}
            >
              Try again
            </button>
          </div>
        ) : text ? (
          <>
            {youTubeId(text.media_url) && (
              <div className="mb-6">
                <YouTubePlayer id={youTubeId(text.media_url)!} title={song.title} />
              </div>
            )}
            <Words text={text} />
            {text.translation && (
              <section className="mt-5 border-t border-border pt-5 font-heading">
                <h2 className="text-[0.8em] font-semibold text-pigment-text">ትርጉም</h2>
                <p className="mt-1 text-[0.9em] leading-[1.8] whitespace-pre-wrap text-foreground/90">{text.translation}</p>
              </section>
            )}
            <dl className="mt-7 flex flex-col gap-2 border-t border-border pt-5 text-[0.9375rem]">
              {text.refs.length > 0 && (
                <div className="flex gap-3">
                  <dt className="w-20 shrink-0 text-muted-foreground">Scripture</dt>
                  <dd className="font-heading">{text.refs.join(" · ")}</dd>
                </div>
              )}
              {song.topics.length > 0 && (
                <div className="flex gap-3">
                  <dt className="w-20 shrink-0 text-muted-foreground">Theme</dt>
                  <dd className="flex flex-wrap gap-x-3 font-heading">
                    {song.topics.map((t) => (
                      <HashLink key={t} to={`mezmur?theme=${encodeURIComponent(t)}`} data-group={pigmentOf(t)} className="pigment text-pigment-text underline-offset-4 hover:underline">
                        {themeLabel(t)}
                      </HashLink>
                    ))}
                  </dd>
                </div>
              )}
              {admin && printings.length > 0 && (
                <div className="flex gap-3">
                  <dt className="w-20 shrink-0 text-muted-foreground">Also in</dt>
                  <dd className="flex flex-wrap gap-x-4 gap-y-1">
                    {printings.map((p) => (
                      <button key={p.id} type="button" onClick={() => onOpen(p)} className={`${textLink} text-left`}>
                        {p.book ? (BOOKS[p.book] ?? p.book) : "Zimare"} {p.number ?? <span className="font-heading">“{p.title}”</span>}
                      </button>
                    ))}
                  </dd>
                </div>
              )}
              {admin && text.section && (
                <div className="flex gap-3">
                  <dt className="w-20 shrink-0 text-muted-foreground">In the book</dt>
                  <dd className="font-heading">{text.section}</dd>
                </div>
              )}
            </dl>
            <button type="button" onClick={copyLink} className="mt-4 flex min-h-11 cursor-pointer items-center gap-2 rounded-lg text-[0.9375rem] font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
              {copied ? <Check className="size-4.5" /> : <Link2 className="size-4.5" />}
              <span aria-live="polite">{copied ? "Link copied" : "Copy link to this song"}</span>
            </button>
            {!youTubeId(text.media_url) && text.media_url && (
              <a href={text.media_url} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-medium text-primary hover:underline">
                <ExternalLink className="size-4" /> Watch or listen
              </a>
            )}
          </>
        ) : (
          <div aria-label="Loading" className="flex flex-col gap-4">
            {[70, 85, 60, 78, 66].map((w, i) => (
              <div key={i} className="h-5 animate-pulse rounded bg-muted" style={{ width: `${w}%` }} />
            ))}
          </div>
        )}
        </div>
      </div>

      <nav aria-label="Songs before and after" className="mx-auto grid max-w-4xl grid-cols-2 gap-6 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {turn(prev, "left")}
        {turn(next, "right")}
      </nav>
    </article>
  );
}
