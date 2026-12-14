"use client";

import { HashLink } from "@/components/shared/hash-link";
import { PAGES, TABS, type SectionId } from "./nav-sections";

/** The bar at the foot of a phone; the open page's icon stands in an arch. Wider screens have the header. */
export function TabBar({ section }: { section: SectionId }) {
  const tab = PAGES[section].under ?? section;
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-gold/60 bg-card pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] pb-[max(0.375rem,env(safe-area-inset-bottom))] md:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {TABS.map(({ id, label, icon: Icon }) => (
          <li key={id}>
            <HashLink
              to={id}
              aria-current={id === tab ? "page" : undefined}
              className="group flex flex-col items-center gap-1 pt-2 pb-1 text-xs font-medium text-muted-foreground outline-none focus-visible:text-foreground aria-[current=page]:font-semibold aria-[current=page]:text-primary"
            >
              <span className="grid h-9 w-12 place-items-center rounded-t-full rounded-b-md group-focus-visible:ring-3 group-focus-visible:ring-ring/50 group-aria-[current=page]:bg-canopy group-aria-[current=page]:text-ivory">
                <Icon className="size-5.5" />
              </span>
              {label}
            </HashLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
