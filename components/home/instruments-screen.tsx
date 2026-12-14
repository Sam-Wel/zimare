import { INSTRUMENTS } from "@/components/layout/nav-sections";
import { Medallion } from "@/components/ornament/ornaments";
import { Ruled } from "@/components/shared/cards";
import { HashLink } from "@/components/shared/hash-link";

export function InstrumentsScreen() {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-12">
      <h1 className="sr-only">Instruments</h1>
      <Ruled>
        <ul>
          {INSTRUMENTS.map(({ id, label, note, icon: Icon, group }) => (
            <li key={id} className="border-b border-border last:border-0">
              <HashLink to={id} className="flex min-h-24 items-center gap-4 py-3 outline-none hover:bg-foreground/4 focus-visible:bg-foreground/8">
                <Medallion group={group} className="size-16">
                  <Icon className="size-6" />
                </Medallion>
                <span>
                  <span className="block font-heading text-xl font-bold">{label}</span>
                  <span className="block text-[0.9375rem] text-muted-foreground">{note}</span>
                </span>
              </HashLink>
            </li>
          ))}
        </ul>
      </Ruled>
    </div>
  );
}
