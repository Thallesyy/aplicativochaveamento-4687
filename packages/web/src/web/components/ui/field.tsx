import * as React from "react";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-10 w-full rounded-lg border border-line-2 bg-surface-2/70 px-3 text-sm text-cream placeholder:text-mute/70 outline-none transition focus:border-neon/70 focus:bg-surface-3/70";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export function Select({ className, ...props }: React.ComponentProps<"select">) {
  return <select className={cn(inputClass, "pr-8", className)} {...props} />;
}

export function Label({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "mb-1.5 block text-[11px] font-semibold tracking-[0.14em] text-mute uppercase",
        className,
      )}
      {...props}
    />
  );
}

export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <Label>{label}</Label>
      {children}
      {hint ? <p className="mt-1.5 text-xs text-mute">{hint}</p> : null}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  title,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  title: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition",
        checked ? "border-neon/50 bg-neon/8" : "border-line bg-surface/60 hover:border-line-2",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition",
          checked ? "bg-neon" : "bg-surface-3",
        )}
      >
        <span
          className={cn(
            "h-4 w-4 rounded-full bg-ink transition",
            checked ? "translate-x-4" : "translate-x-0",
          )}
        />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-cream">{title}</span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-relaxed text-mute">{description}</span>
        ) : null}
      </span>
    </button>
  );
}
