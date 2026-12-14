"use client";

import { goTo } from "@/lib/route";

/** A link to another page of the app ("lists/recent"); it can also be opened in a new tab. */
export function HashLink({ to, replace, ...props }: { to: string; replace?: boolean } & Omit<React.ComponentProps<"a">, "href" | "onClick">) {
  return (
    <a
      {...props}
      href={`#${to}`}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        goTo(to, { replace });
      }}
    />
  );
}
