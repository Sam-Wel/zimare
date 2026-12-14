"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, CircleHelp, Maximize2, Rotate3d, Settings2, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import {
  KEY_NAMES,
  KRAR_STRINGS,
  STRING_COUNT,
  formatNote,
  getQenet,
  qenetLabel,
  spellString,
  type QenetId,
  type Voice,
} from "@/lib/qenet";
import { KrarStage } from "./krar-stage";
import type { Orientation } from "./krar-canvas";
import type { CoachStep } from "./coach-marks";
import type { TuningOverlayHandle } from "./tuning-overlay";
import { QenetPicker } from "./qenet-picker";
import { KeyPicker } from "./key-picker";
import { StringStrip } from "./string-strip";
import { TunePanel } from "./tune-panel";
import { KrarSettingsPanel } from "./krar-settings";
import { FIT, animateView, closeUpView, createRuntime, useLazyRef, zoomAbout, type View } from "./runtime";
import { spawnNote } from "./pluck-feedback";
import { useKrarEngine } from "./use-krar-engine";
import { FIT_VIEWS, useKrarState, viewKey, type KrarSettings } from "./use-krar-state";

function useMedia(query: string, fallback = false): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => fallback
  );
}

const SHORT_LANDSCAPE = "(orientation: landscape) and (max-height: 500px)";

// Pressed toggles glow gold, like a ringing string.
const ACTIVE_TOGGLE = "bg-primary/15 text-primary hover:bg-primary/25 hover:text-primary";

export default function KrarSection() {
  const { settings, update, setQenet, setTonic, setVoice, setOffset, resetOffsets, setView } = useKrarState();
  const rtRef = useLazyRef(createRuntime);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<TuningOverlayHandle>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const stageBoxRef = useRef<HTMLDivElement>(null);
  const focusButtonRef = useRef<HTMLButtonElement>(null);

  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
  const shortLandscape = useMedia(SHORT_LANDSCAPE);

  const [tuneMode, setTuneMode] = useState(false);
  const [selected, setSelected] = useState(-1);
  const [rotateMode, setRotateMode] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheet, setSheet] = useState<"qenet" | "key" | null>(null);
  const [coachStep, setCoachStep] = useState<CoachStep | null>(settings.coachDone ? null : 0);
  const [stageSize, setStageSize] = useState({ w: 0, h: 0 });
  const [announce, setAnnounce] = useState("");
  const focus = settings.focus;

  const qenet = getQenet(settings.qenet);
  const notes = useMemo(
    () =>
      KRAR_STRINGS.map((_, i) => formatNote(spellString(settings.qenet, settings.tonic, settings.voice, i))),
    [settings.qenet, settings.tonic, settings.voice]
  );
  const notesRef = useRef(notes);
  const labelsRef = useRef(settings.labels);
  useEffect(() => {
    notesRef.current = notes;
    labelsRef.current = settings.labels;
  });

  const noteLabel = useCallback((i: number) => {
    const text = labelsRef.current === "note" ? notesRef.current[i] : String(KRAR_STRINGS[i].number);
    return { text, tonic: KRAR_STRINGS[i].degree === 0 };
  }, []);

  // Keyboard, strip and arpeggio plucks: the note name floats up from the
  // top of the string (touch plucks show it at the finger instead).
  const onPlucked = useCallback(
    (i: number, delay: number) => {
      const show = () => {
        const box = feedbackRef.current;
        const r = rtRef.current;
        if (!box || !r.projected) return;
        const s = r.spans[i];
        const label = noteLabel(i);
        spawnNote(box, s.bx + (s.ax - s.bx) * 0.12, s.by + (s.ay - s.by) * 0.12, label.text, label.tonic);
      };
      if (delay > 0) window.setTimeout(show, delay * 1000);
      else show();
    },
    [rtRef, noteLabel]
  );

  const engine = useKrarEngine(settings, rtRef, onPlucked);

  // Development only: lets automated checks find the strings on screen.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    (window as unknown as { __krar?: unknown }).__krar = rtRef.current;
  }, [rtRef]);

  // Hear a new qenet: the arpeggio waits for the strings to be retuned
  // (the engine's effect above), then plays.
  const pendingArpeggio = useRef(false);
  useEffect(() => {
    if (!pendingArpeggio.current) return;
    pendingArpeggio.current = false;
    engine.arpeggio();
  }, [settings.qenet, settings.tonic, settings.voice, engine]);

  const describe = (q: QenetId, tonic: number, voice: Voice) => {
    const label = qenetLabel(getQenet(q));
    const tonicNote = formatNote(spellString(q, tonic, voice, 4));
    return `Tuned to ${label} in ${KEY_NAMES[tonic]}. String 5 is ${tonicNote}.`;
  };

  const retune = (fn: () => void, next: { q: QenetId; tonic: number; voice: Voice }) => {
    engine.unlock();
    if (settings.preview) pendingArpeggio.current = true;
    fn();
    setAnnounce(describe(next.q, next.tonic, next.voice));
  };

  const chooseQenet = (q: QenetId) => {
    if (q === settings.qenet) return;
    retune(() => setQenet(q), { q, tonic: settings.tonic, voice: settings.voice });
  };
  const chooseTonic = (tonic: number) => {
    if (tonic === settings.tonic) return;
    retune(() => setTonic(tonic), { q: settings.qenet, tonic, voice: settings.voice });
  };
  const chooseVoice = (voice: Voice) => {
    if (voice === settings.voice) return;
    retune(() => setVoice(voice), { q: settings.qenet, tonic: settings.tonic, voice });
  };

  // Root height fills the screen below the header, so the stage never
  // fights page scrolling.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const apply = () => {
      let top = 0;
      let n: HTMLElement | null = el;
      while (n) {
        top += n.offsetTop;
        n = n.offsetParent as HTMLElement | null;
      }
      el.style.setProperty("--krar-top", `${top}px`);
    };
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, [focus]);

  useEffect(() => {
    const el = stageBoxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setStageSize({ w: Math.round(width), h: Math.round(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const orientation: Orientation =
    stageSize.w > stageSize.h * 1.25 && stageSize.h < 520 ? "sideways" : "upright";
  const viewSlot = viewKey(focus, orientation);
  const view = settings.views[viewSlot];

  // ── Zoom ────────────────────────────────────────────────────────────────
  // Pinch and wheel zoom live in the stage; these are the Close up and Fit
  // buttons and the C, +, − and 0 keys. Each orientation, in and out of
  // focus mode, remembers its own zoom.
  const onViewCommit = useCallback((v: View) => setView(viewSlot, v), [setView, viewSlot]);
  const glideTo = (to: View) => {
    animateView(rtRef.current, to, reducedMotion ? 0 : 260);
    setView(viewSlot, to);
  };
  const fit = () => glideTo(FIT);
  const zoomBy = (scale: number) => {
    const { w, h } = stageSize;
    if (!w || !h) return;
    glideTo(zoomAbout(rtRef.current.view, scale, w / 2, h / 2, w, h));
  };
  // Close in on the strings where they're widest apart, pegs included.
  const closeUp = () => {
    const { w, h } = stageSize;
    if (!w || !h || !rtRef.current.projected) return;
    glideTo(closeUpView(rtRef.current, w, h));
    setAnnounce("Close-up of the strings. Fit shows the whole krar again.");
  };

  // A mirror flip starts from the whole krar again.
  const updateFromPanel = (patch: Partial<KrarSettings>) =>
    update(patch.mirror !== undefined && patch.mirror !== settings.mirror ? { ...patch, views: FIT_VIEWS } : patch);

  // ── Focus mode ──────────────────────────────────────────────────────────
  // Only the krar on screen: no site header, no top bar, no string strip, no
  // side panel. It is remembered, so a krar that's already tuned opens
  // ready to play. Where the browser allows it (Android, iPad, computers) it
  // also goes properly full screen.
  const fullscreenByFocus = useRef(false);

  const enterFocus = () => {
    setRotateMode(false);
    setTuneMode(false);
    setSelected(-1);
    overlayRef.current?.hide();
    setMenuOpen(false);
    setSheet(null);
    update({ focus: true });
    setAnnounce("Focus mode: only the krar is on screen. Press Escape or the button in the corner to show the controls.");
    const el = rootRef.current;
    if (el && document.fullscreenEnabled && !document.fullscreenElement) {
      el.requestFullscreen({ navigationUI: "hide" })
        .then(() => {
          fullscreenByFocus.current = true;
        })
        .catch(() => {});
    }
  };

  const exitFocus = () => {
    update({ focus: false });
    setAnnounce("Controls shown.");
    if (fullscreenByFocus.current && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    fullscreenByFocus.current = false;
    requestAnimationFrame(() => focusButtonRef.current?.focus({ preventScroll: true }));
  };

  // Leaving full screen from the browser (Esc, Android back) leaves focus
  // mode too.
  useEffect(() => {
    const onChange = () => {
      if (document.fullscreenElement || !fullscreenByFocus.current) return;
      fullscreenByFocus.current = false;
      update({ focus: false });
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [update]);

  // While focused, the page behind can't scroll and its header and links
  // are out of reach of the keyboard and screen readers.
  useEffect(() => {
    const root = rootRef.current;
    if (!focus || !root) return;
    const html = document.documentElement;
    const overflow = html.style.overflow;
    html.style.overflow = "hidden";
    const hidden: Element[] = [];
    for (let n: Element = root; n.parentElement && n !== document.body; n = n.parentElement) {
      for (const sib of Array.from(n.parentElement.children)) {
        if (sib === n || sib.hasAttribute("inert") || sib.tagName === "SCRIPT") continue;
        sib.setAttribute("inert", "");
        hidden.push(sib);
      }
    }
    return () => {
      html.style.overflow = overflow;
      hidden.forEach((el) => el.removeAttribute("inert"));
    };
  }, [focus]);

  // Selection lives in React state for the panels, and in the runtime for
  // the 3D highlight.
  useEffect(() => {
    rtRef.current.selected = tuneMode ? selected : -1;
    rtRef.current.invalidate();
  }, [rtRef, tuneMode, selected]);

  const showOverlay = useCallback(
    (i: number) => {
      overlayRef.current?.show({
        string: i + 1,
        note: notesRef.current[i],
        cents: rtRef.current.liveOffsets[i],
        blind: false,
      });
    },
    [rtRef]
  );

  const toggleTune = () => {
    if (tuneMode) {
      setTuneMode(false);
      setSelected(-1);
      overlayRef.current?.hide();
      return;
    }
    // Players tune the departure pitch (string 5) first.
    const first = selected >= 0 ? selected : 4;
    setTuneMode(true);
    setSelected(first);
    showOverlay(first);
  };

  const nudge = (delta: number) => {
    const i = selected;
    if (i < 0) return;
    engine.unlock();
    const before = rtRef.current.liveOffsets[i];
    const cents = Math.max(-1200, Math.min(1200, before + delta));
    engine.setLive(i, cents);
    setOffset(i, cents);
    if (!engine.isRinging(i)) engine.pluck(i, 0.6, { silentFeedback: true });
    overlayRef.current?.update(cents);
    if (Math.abs(cents) <= 3 && Math.abs(before) > 3) engine.tick();
  };

  const resetString = () => {
    if (selected < 0) return;
    engine.unlock();
    engine.setLive(selected, 0);
    setOffset(selected, 0);
    overlayRef.current?.update(0);
    engine.pluck(selected, 0.6, { silentFeedback: true });
  };

  const resetAll = () => {
    engine.unlock();
    resetOffsets();
    for (let i = 0; i < STRING_COUNT; i++) engine.setLive(i, 0);
    overlayRef.current?.update(0);
    engine.tick();
    setAnnounce("All strings tuned to the qenet.");
  };

  const onSelect = useCallback((i: number) => setSelected(i), []);

  const onCommitOffset = useCallback(
    (i: number, cents: number) => {
      setOffset(i, cents);
      const r = Math.round(cents);
      setAnnounce(`String ${i + 1}: ${r === 0 ? "in tune" : `${r > 0 ? "plus" : "minus"} ${Math.abs(r)} cents`}.`);
    },
    [setOffset]
  );

  const finishCoach = useCallback(() => {
    setCoachStep(null);
    update({ coachDone: true });
  }, [update]);

  const coachStepRef = useRef(coachStep);
  useEffect(() => {
    coachStepRef.current = coachStep;
  });
  const onCoach = useCallback(
    (event: "tap" | "strum" | "peg") => {
      const step = coachStepRef.current;
      if (step === null) return;
      if (step === 0 && event === "tap") window.setTimeout(() => setCoachStep((s) => (s === 0 ? 1 : s)), 700);
      if (step === 1 && event === "strum") window.setTimeout(() => setCoachStep((s) => (s === 1 ? 2 : s)), 500);
      // Done as soon as a peg turns, so the tuning gauge has the stage.
      if (step === 2 && event === "peg") finishCoach();
    },
    [finishCoach]
  );
  const coachNext = () => {
    if (coachStep === null) return;
    if (coachStep === 2) finishCoach();
    else setCoachStep((coachStep + 1) as CoachStep);
  };

  const pressString = (i: number, velocity: number) => {
    engine.unlock();
    if (tuneMode) {
      setSelected(i);
      showOverlay(i);
    }
    engine.pluck(i, velocity);
    onCoach("tap");
  };

  // Keyboard: 1–6 pluck, Space strums, arrows choose and fine-tune.
  const zoomedIn = view.zoom > 1.01;
  const keyState = useRef({ engine, tuneMode, selected, nudge, pressString, focus, rotateMode, enterFocus, exitFocus, fit, zoomBy, closeUp, zoomedIn });
  useEffect(() => {
    keyState.current = { engine, tuneMode, selected, nudge, pressString, focus, rotateMode, enterFocus, exitFocus, fit, zoomBy, closeUp, zoomedIn };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable='true'], [role='dialog']")) return;
      const k = keyState.current;
      if (/^[1-6]$/.test(e.key)) {
        e.preventDefault();
        if (!e.repeat) k.pressString(Number(e.key) - 1, 0.75);
        return;
      }
      if (e.key === " " && !el?.closest("button, [role='radio'], [role='switch']")) {
        e.preventDefault();
        if (!e.repeat) {
          k.engine.unlock();
          k.engine.strum(0.8);
        }
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const order = k.engine.displayOrder;
        const pos = order.indexOf(k.selected);
        const step = e.key === "ArrowRight" ? 1 : -1;
        const next = order[pos < 0 ? (step > 0 ? 0 : order.length - 1) : (pos + step + order.length) % order.length];
        setTuneMode(true);
        setSelected(next);
        showOverlay(next);
        k.engine.unlock();
        k.engine.pluck(next, 0.6);
        return;
      }
      if ((e.key === "ArrowUp" || e.key === "ArrowDown") && k.selected >= 0) {
        e.preventDefault();
        k.nudge((e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1));
        return;
      }
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        if (k.focus) k.exitFocus();
        else k.enterFocus();
        return;
      }
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        k.zoomBy(1.25);
        return;
      }
      if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        k.zoomBy(0.8);
        return;
      }
      if (e.key === "0") {
        e.preventDefault();
        k.fit();
        return;
      }
      if ((e.key === "c" || e.key === "C") && !k.rotateMode) {
        e.preventDefault();
        if (k.zoomedIn) k.fit();
        else k.closeUp();
        return;
      }
      if (e.key === "Escape") {
        if (k.tuneMode) {
          setTuneMode(false);
          setSelected(-1);
          overlayRef.current?.hide();
        } else if (k.rotateMode) {
          setRotateMode(false);
        } else if (k.focus) {
          k.exitFocus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showOverlay]);

  const stripStrings = useMemo(() => {
    const order = shortLandscape && orientation === "sideways" ? [...engine.displayOrder].reverse() : engine.displayOrder;
    return order.map((i) => ({ index: i, note: notes[i], offset: settings.offsets[i] }));
  }, [engine.displayOrder, notes, settings.offsets, shortLandscape, orientation]);

  const selNote = selected >= 0 ? notes[selected] : "";
  const selOffset = selected >= 0 ? settings.offsets[selected] : 0;
  const layoutKey = `${orientation}-${stageSize.w}x${stageSize.h}-${settings.mirror}-${view.zoom}-${view.cx}-${view.cy}`;
  const tonicNote = notes[4];

  const tunePanel = (compact: boolean) => (
    <TunePanel
      selected={selected}
      note={selNote}
      offset={selOffset}
      assist={settings.assist}
      compact={compact}
      onNudge={nudge}
      onResetString={resetString}
      onResetAll={resetAll}
      onAssist={(assist) => update({ assist })}
    />
  );

  return (
    <div
      ref={rootRef}
      className={cn("flex w-full gap-4 bg-background", focus && "krar-focus fixed inset-0 z-[70] gap-0")}
      style={focus ? undefined : { height: "max(220px, calc(100dvh - var(--krar-top, 76px) - max(12px, env(safe-area-inset-bottom))))" }}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {/* Top bar */}
        {!focus && (
          <div className="flex items-center gap-2">
            <div className="flex min-w-0 items-center gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => setSheet("qenet")}
                className="flex min-w-0 items-center gap-2 rounded-full border border-border bg-card py-1.5 pl-3 pr-2 text-left transition-colors hover:border-primary/50"
                aria-label={`Qenet: ${qenetLabel(qenet)}. Change`}
              >
                <span className="font-heading text-base leading-none text-primary">{qenet.geez}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {qenet.name}
                  {qenet.mode ? ` ${qenet.mode}` : ""}
                </span>
                <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
              </button>
              <button
                type="button"
                onClick={() => setSheet("key")}
                className="flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card py-1.5 pl-3 pr-2 text-xs transition-colors hover:border-primary/50"
                aria-label={`Key: ${KEY_NAMES[settings.tonic]}. Change`}
              >
                <span className="text-muted-foreground">Key</span>
                <span className="font-semibold text-foreground">{KEY_NAMES[settings.tonic]}</span>
                <ChevronDown className="size-3.5 text-muted-foreground" />
              </button>
            </div>

            <div className="hidden min-w-0 lg:block">
              <div className="flex items-baseline gap-2">
                <span className="font-heading text-2xl leading-none text-primary">ክራር</span>
                <span className="text-xs font-semibold tracking-widest text-muted-foreground">KRAR</span>
              </div>
              <div className="mt-0.5 text-sm text-muted-foreground">
                {qenet.geez} · {qenetLabel(qenet)} in {KEY_NAMES[settings.tonic]} · string 5 = {tonicNote}
              </div>
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon-lg"
                aria-pressed={tuneMode}
                aria-label="Tune strings"
                title="Tune strings"
                onClick={toggleTune}
                className={cn(tuneMode && ACTIVE_TOGGLE)}
              >
                <SlidersHorizontal />
              </Button>
              <Button
                variant="ghost"
                size="icon-lg"
                aria-pressed={rotateMode}
                aria-label={rotateMode ? "Back to playing" : "Turn the krar around"}
                title={rotateMode ? "Back to playing" : "Turn the krar around"}
                onClick={() => setRotateMode((v) => !v)}
                className={cn("hidden lg:inline-flex", rotateMode && ACTIVE_TOGGLE)}
              >
                <Rotate3d />
              </Button>
              <Button
                ref={focusButtonRef}
                variant="ghost"
                size="icon-lg"
                aria-label="Focus mode: hide everything but the krar"
                title="Focus mode: just the krar (F)"
                onClick={enterFocus}
              >
                <Maximize2 />
              </Button>
              <Popover open={menuOpen} onOpenChange={setMenuOpen}>
                <PopoverTrigger render={<Button variant="ghost" size="icon-lg" aria-label="Sound and display settings" title="Settings" />}>
                  <Settings2 />
                </PopoverTrigger>
                <PopoverContent align="end" className="dark w-80">
                  <KrarSettingsPanel settings={settings} update={updateFromPanel} />
                  <div className="mt-1 flex gap-1.5 border-t border-border pt-2.5 lg:hidden">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        setMenuOpen(false);
                        setRotateMode(true);
                      }}
                    >
                      <Rotate3d /> Turn the krar
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        setMenuOpen(false);
                        setCoachStep(0);
                      }}
                    >
                      <CircleHelp /> Playing tips
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label="Show playing tips"
                title="Tips"
                onClick={() => setCoachStep(0)}
                className="hidden lg:inline-flex"
              >
                <CircleHelp />
              </Button>
            </div>
          </div>
        )}

        {/* Stage + strip */}
        <div className={cn("flex min-h-0 flex-1 gap-2", shortLandscape ? "flex-row" : "flex-col")}>
          <div
            ref={stageBoxRef}
            className={cn("relative min-h-0 flex-1 overflow-hidden", !focus && "rounded-2xl border border-border")}
          >
            <KrarStage
              rtRef={rtRef}
              engine={engine}
              settings={settings}
              orientation={orientation}
              rotateMode={rotateMode}
              reducedMotion={reducedMotion}
              feedbackRef={feedbackRef}
              overlayRef={overlayRef}
              noteLabel={noteLabel}
              onCommitOffset={onCommitOffset}
              coachStep={coachStep}
              layoutKey={layoutKey}
              onCoach={onCoach}
              onCoachNext={coachNext}
              onCoachSkip={finishCoach}
              tuneMode={tuneMode}
              onSelect={onSelect}
              view={view}
              onViewCommit={onViewCommit}
              onFit={fit}
              onCloseUp={closeUp}
              onExitRotate={() => setRotateMode(false)}
              focus={focus}
              focusHint={{ geez: qenet.geez, label: `${qenetLabel(qenet)} · ${KEY_NAMES[settings.tonic]}` }}
              onExitFocus={exitFocus}
            />
          </div>

          {!focus && (
            <div className={cn("flex shrink-0 flex-col gap-2", shortLandscape && "h-full min-h-0 w-[4.25rem]")}>
              {tuneMode && !shortLandscape && <div className="lg:hidden">{tunePanel(true)}</div>}
              <StringStrip
                strings={stripStrings}
                rtRef={rtRef}
                labels={settings.labels}
                tuneMode={tuneMode}
                selected={selected}
                vertical={shortLandscape}
                onPress={pressString}
              />
            </div>
          )}
        </div>
      </div>

      {/* Desktop side panel */}
      {!focus && (
        <aside className="hidden w-[22rem] shrink-0 flex-col gap-5 overflow-y-auto pb-2 lg:flex">
          <section>
            <h3 className="mb-2 flex items-baseline gap-2 text-sm font-semibold text-foreground">
              <span className="font-heading text-base text-primary">ቅኝት</span> Qenet
            </h3>
            <QenetPicker value={settings.qenet} onChange={chooseQenet} />
          </section>
          <section>
            <h3 className="mb-2 text-sm font-semibold text-foreground">Key</h3>
            <KeyPicker tonic={settings.tonic} voice={settings.voice} onTonic={chooseTonic} onVoice={chooseVoice} />
          </section>
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">Tune</h3>
              <Button
                variant="outline"
                size="sm"
                aria-pressed={tuneMode}
                onClick={toggleTune}
                className={cn(tuneMode && "border-primary/60 bg-primary/15 text-primary hover:bg-primary/25 hover:text-primary")}
              >
                <SlidersHorizontal /> {tuneMode ? "Tuning" : "Tune strings"}
              </Button>
            </div>
            {tuneMode ? (
              tunePanel(false)
            ) : (
              <p className="text-sm text-muted-foreground">
                Drag any peg up or down to tune that string, or turn on <span className="text-foreground">Tune strings</span>{" "}
                and pick a string below. Keys: <kbd className="rounded border border-border px-1 text-xs">1</kbd>–
                <kbd className="rounded border border-border px-1 text-xs">6</kbd> pluck,{" "}
                <kbd className="rounded border border-border px-1 text-xs">Space</kbd> strums,{" "}
                <kbd className="rounded border border-border px-1 text-xs">F</kbd> shows just the krar,{" "}
                <kbd className="rounded border border-border px-1 text-xs">C</kbd> zooms in close. Scroll over the krar to
                zoom.
              </p>
            )}
          </section>
        </aside>
      )}

      {/* Phone pickers */}
      <Sheet open={sheet !== null} onOpenChange={(open) => !open && setSheet(null)}>
        <SheetContent side="bottom" className="dark max-h-[85dvh] overflow-y-auto rounded-t-2xl pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
          <SheetHeader className="px-0">
            <SheetTitle className="flex items-baseline gap-2">
              {sheet === "qenet" ? (
                <>
                  <span className="font-heading text-xl text-primary">ቅኝት</span> Qenet
                </>
              ) : (
                "Key and voice"
              )}
            </SheetTitle>
            <SheetDescription>
              {sheet === "qenet"
                ? "Each qenet retunes all six strings. Strings 5 and 6 are the tonic."
                : "The key sets the tonic (string 5); the voice moves it up or down an octave."}
            </SheetDescription>
          </SheetHeader>
          {sheet === "qenet" ? (
            <QenetPicker
              value={settings.qenet}
              onChange={(q) => {
                chooseQenet(q);
                setSheet(null);
              }}
            />
          ) : (
            <KeyPicker tonic={settings.tonic} voice={settings.voice} onTonic={chooseTonic} onVoice={chooseVoice} />
          )}
        </SheetContent>
      </Sheet>

      <div className="sr-only" aria-live="polite">
        {announce}
      </div>
    </div>
  );
}
