"use client";

import { useState } from "react";
import { NAME_MAX } from "@/lib/my-lists";
import { themeLabel } from "@/lib/themes";
import { primaryButton } from "@/components/shared/cards";

// Names to start from, in the words the books use.
const OCCASIONS = ["ልደት", "ጥምቀት", "ትንሣኤ", "መስቀል", "ማርያም", "መርዓ"];

/** A name for a new list, typed or started from an occasion. */
export function NewList({ onCreate, button = "Create list" }: { onCreate: (name: string) => void; button?: string }) {
  const [name, setName] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        onCreate(name);
        setName("");
      }}
    >
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={NAME_MAX}
        placeholder="Name, such as a feast or a wedding"
        aria-label="Name of the new list"
        enterKeyHint="done"
        className="h-13 w-full rounded-lg border border-input bg-card px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        {OCCASIONS.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => setName(themeLabel(o))}
            className="min-h-10 cursor-pointer rounded-md border border-input bg-card px-3.5 font-heading text-[0.9375rem] outline-none hover:border-foreground/40 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {themeLabel(o)}
          </button>
        ))}
      </div>
      <button type="submit" disabled={!name.trim()} className={`${primaryButton} mt-4 w-full`}>
        {button}
      </button>
    </form>
  );
}
