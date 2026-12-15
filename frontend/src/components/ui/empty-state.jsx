import { cn } from "../../lib/utils.js";

export default function EmptyState({ icon: Icone, title, text, action, compact = false, className }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-brand-line bg-white text-center",
        compact ? "px-4 py-5" : "px-6 py-10",
        className
      )}
    >
      {Icone && (
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-primarySoft text-brand-primary">
          <Icone className="h-5 w-5" aria-hidden="true" />
        </span>
      )}
      <h3 className={cn("font-display font-bold text-brand-ink", compact ? "mt-3 text-sm" : "mt-4 text-base")}>
        {title}
      </h3>
      {text && <p className="mt-1 max-w-sm text-sm leading-relaxed text-brand-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
