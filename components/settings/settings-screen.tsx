"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { setThemeMode, useLyricSize, useThemeMode, type ThemeMode } from "@/lib/preferences";
import { useSaved } from "@/lib/my-lists";
import { PICTURES, licenseUrl } from "@/lib/pictures";
import { Ruled, plainButton, primaryButton } from "@/components/shared/cards";
import { HashLink } from "@/components/shared/hash-link";

const creditLink = "rounded py-0.5 text-primary underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

const MODES: { id: ThemeMode; label: string }[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "auto", label: "Automatic" },
];

function Title({ title, note }: { title: string; note: string }) {
  return (
    <span className="min-w-0 flex-1 text-left">
      <span className="block font-heading text-lg font-bold">{title}</span>
      <span className="block text-[0.9375rem] text-muted-foreground">{note}</span>
    </span>
  );
}

export function SettingsScreen() {
  const mode = useThemeMode();
  const { size, smaller, larger } = useLyricSize();
  const saved = useSaved();
  const [credits, setCredits] = useState(false);
  const step = "grid size-11 cursor-pointer place-items-center rounded-lg border border-input font-heading outline-none hover:border-foreground/40 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default disabled:opacity-35";

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-10">
      <h1 className="sr-only">Settings</h1>
      <Ruled className="divide-y divide-border">
        <div className="py-5">
          <Title title="Light or dark" note={mode === "auto" ? "Follows your phone or computer" : "Stays the same day and night"} />
          <div role="group" aria-label="Theme" className="mt-3 flex flex-wrap gap-2.5">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={mode === m.id}
                onClick={() => setThemeMode(m.id)}
                className={mode === m.id ? primaryButton : plainButton}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="py-5">
          <div className="flex items-center gap-2">
            <Title title="Text size" note="For the words on a song page" />
            <button type="button" aria-label="Smaller words" disabled={!smaller} onClick={() => smaller?.()} className={`${step} text-sm`}>
              ሀ−
            </button>
            <button type="button" aria-label="Larger words" disabled={!larger} onClick={() => larger?.()} className={`${step} text-xl`}>
              ሀ+
            </button>
          </div>
          <p className="mt-2 font-heading leading-[1.7]" style={{ fontSize: size }}>
            ሃሌ ሉያ
          </p>
        </div>

        <HashLink to="lists" className="flex py-5 outline-none hover:text-primary focus-visible:bg-foreground/8">
          <Title
            title="My lists"
            note={`${saved.lists.length} ${saved.lists.length === 1 ? "list" : "lists"} and ${saved.favorites.length} ${saved.favorites.length === 1 ? "favorite" : "favorites"}, kept in this browser`}
          />
        </HashLink>

        <div>
          <button type="button" aria-expanded={credits} onClick={() => setCredits((c) => !c)} className="flex w-full cursor-pointer items-center gap-3 py-5 outline-none hover:text-primary focus-visible:bg-foreground/8">
            <Title title="Pictures" note="Where they are from, and who took them" />
            <ChevronDown className={cn("size-5 text-muted-foreground transition-transform", credits && "rotate-180")} />
          </button>
          {credits && (
            <div className="pb-5">
              <p className="mb-2 text-sm text-muted-foreground">From Wikimedia Commons. Each picture was cropped.</p>
              <ul>
                {Object.entries(PICTURES).map(([theme, p]) => (
                  <li key={theme} className="py-2 text-sm">
                    <span className="font-heading font-semibold">{theme}</span> · {p.place}
                    <span className="flex flex-wrap gap-x-4 text-muted-foreground">
                      {p.by}
                      <a href={p.source} target="_blank" rel="noopener noreferrer" className={creditLink}>
                        Original
                      </a>
                      {licenseUrl(p) ? (
                        <a href={licenseUrl(p)} target="_blank" rel="license noopener noreferrer" className={creditLink}>
                          {p.license}
                        </a>
                      ) : (
                        p.license
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Ruled>
    </div>
  );
}
