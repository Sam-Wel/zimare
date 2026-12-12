import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { BOOKS, type Mezmur } from "@/lib/constants";

export function MezmurCard({ mezmur }: { mezmur: Mezmur }) {
  const source = mezmur.book
    ? [BOOKS[mezmur.book] ?? mezmur.book, mezmur.number && `№ ${mezmur.number}`].filter(Boolean).join(" · ")
    : null;
  return (
    <details className="group rounded-xl border border-border bg-card open:border-primary/40">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-heading text-base font-semibold text-foreground">
            {mezmur.title}
          </span>
          {(source || mezmur.singer) && (
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {[source, mezmur.singer].filter(Boolean).join(" · ")}
            </span>
          )}
        </span>
        <span className="flex max-w-[45%] flex-shrink-0 flex-wrap justify-end gap-1">
          {mezmur.topics.map((t) => (
            <Badge key={t} variant="outline">
              {t}
            </Badge>
          ))}
          <Badge variant="secondary">{mezmur.language}</Badge>
          {mezmur.speed && <Badge variant="secondary">{mezmur.speed}</Badge>}
          <Badge variant="secondary">{mezmur.length}</Badge>
        </span>
      </summary>
      <div className="border-t border-border px-4 py-4">
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
          {mezmur.lyrics}
        </p>
        {mezmur.refs.length > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">{mezmur.refs.join(" · ")}</p>
        )}
        {mezmur.translation && (
          <div className="mt-4 border-l-2 border-primary/40 pl-3">
            <p className="text-xs font-semibold text-muted-foreground">ትርጉም</p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground/80">
              {mezmur.translation}
            </p>
          </div>
        )}
        {mezmur.media_url && (
          <a
            href={mezmur.media_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <ExternalLink className="size-3.5" />
            Watch / Listen
          </a>
        )}
      </div>
    </details>
  );
}
