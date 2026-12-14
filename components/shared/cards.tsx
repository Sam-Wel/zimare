import { cn } from "@/lib/utils";

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 className="font-heading text-[1.375rem] leading-tight font-bold">{children}</h2>
      {action}
    </div>
  );
}

/** Rows that belong together, ruled like the pages of a hymnal. */
export function Ruled({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("border-y border-border", className)} {...props} />;
}

const button =
  "inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default disabled:opacity-40";
export const primaryButton = `${button} bg-primary px-5 text-primary-foreground hover:brightness-115`;
export const plainButton = `${button} border border-input px-4 text-foreground hover:border-foreground/50`;
export const textLink = "cursor-pointer rounded font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";
