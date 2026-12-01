"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Check, ChevronDown, Search } from "lucide-react";
import { IconCircle } from "./IconCircle";
import { cn } from "@/lib/cn";
import { fold } from "@/lib/text";

export type SelectOption = {
  value: string;
  label: string;
  /** A second line, e.g. who an artwork is by */
  detail?: string;
  /** Shown at the start of the row instead of the field's icon (a flag, an avatar) */
  mark?: ReactNode;
  /** More words the search should find it by */
  keywords?: string;
  disabled?: boolean;
};

// above this many choices, a search box opens with the list
const SEARCH_FROM = 7;

/**
 * The app's one dropdown: a button showing the choice, opening a list of the
 * options below it, with a search box when the list is long. Typing filters by
 * label, second line and keywords (accents and case ignored). Arrow keys,
 * Enter and Escape work as in any list. `pill` is the compact toolbar look;
 * otherwise a full form field.
 */
export function SearchSelect({
  options,
  value,
  onChange,
  label,
  icon,
  pill = false,
  placeholder = "Choose…",
  disabled = false,
  invalid = false,
  id: givenId,
  describedBy,
  className,
}: {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  /** What it chooses, for screen readers */
  label: string;
  icon?: LucideIcon;
  pill?: boolean;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  id?: string;
  describedBy?: string;
  className?: string;
}) {
  const ownId = useId();
  const id = givenId ?? ownId;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const current = options.find((o) => o.value === value) ?? null;
  const searchable = options.length >= SEARCH_FROM;

  const shown = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return options;
    return options.filter((o) => fold(`${o.label} ${o.detail ?? ""} ${o.keywords ?? ""}`).includes(q));
  }, [options, query]);

  // opening starts on the current choice
  useEffect(() => {
    if (!open) return;
    setActive(Math.max(0, shown.findIndex((o) => o.value === value)));
    (searchable ? search.current : list.current)?.focus();
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => setActive(0), [query]);
  // the highlighted row stays in view
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (o: SelectOption) => {
    if (o.disabled) return;
    onChange(o.value);
    setOpen(false);
    setQuery("");
    trigger.current?.focus();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(shown.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (shown[active]) choose(shown[active]);
    } else if (e.key === "Escape" || e.key === "Tab") {
      setOpen(false);
      if (e.key === "Escape") trigger.current?.focus();
    }
  };

  const Icon = icon;
  return (
    <div ref={box} className={cn("relative", className)}>
      <button
        ref={trigger}
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current ? current.label : "none chosen"}`}
        // an error or hint under the field is read with it (the red border shows it is wrong)
        aria-describedby={describedBy}
        className={cn(
          "flex w-full items-center gap-2 border bg-surface text-left text-sm text-ink transition-[border-color,box-shadow] duration-200 hover:border-faint focus:border-brand focus:ring-4 focus:ring-brand/15 focus:outline-none disabled:cursor-not-allowed disabled:bg-subtle disabled:text-muted disabled:hover:border-line",
          // the pill matches the filter chips beside it (h-9)
          pill ? "h-9 rounded-full pr-2 pl-1.5 font-medium" : "h-11 rounded-full pr-3 pl-2",
          invalid ? "border-danger" : "border-line",
        )}
      >
        {current?.mark ? (
          <span className="shrink-0">{current.mark}</span>
        ) : (
          Icon && <IconCircle icon={Icon} size={pill ? "sm" : "md"} />
        )}
        <span className={cn("min-w-0 flex-1 truncate", !current && "text-faint")}>{current ? current.label : placeholder}</span>
        <IconCircle icon={ChevronDown} size="xs" className={cn("transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-2 w-full min-w-[15rem] animate-drop overflow-hidden rounded-[22px] border border-line bg-surface shadow-pop">
          {searchable && (
            <div className="relative border-b border-line p-2">
              <IconCircle icon={Search} size="sm" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2" />
              <input
                ref={search}
                role="combobox"
                aria-expanded
                aria-controls={`${id}-list`}
                aria-activedescendant={shown[active] ? `${id}-o${active}` : undefined}
                aria-label={`Search ${label.toLowerCase()}`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKey}
                placeholder="Search…"
                className="h-10 w-full rounded-full bg-subtle pr-3 pl-10 text-sm text-ink placeholder:text-faint focus:outline-none"
              />
            </div>
          )}
          <ul
            ref={list}
            id={`${id}-list`}
            role="listbox"
            aria-label={label}
            tabIndex={searchable ? -1 : 0}
            onKeyDown={searchable ? undefined : onKey}
            aria-activedescendant={!searchable && shown[active] ? `${id}-o${active}` : undefined}
            className="max-h-72 overflow-y-auto p-1.5 focus:outline-none"
          >
            {shown.length === 0 ? (
              <li className="px-3 py-6 text-center text-sm text-muted">Nothing matches “{query}”.</li>
            ) : (
              shown.map((o, i) => {
                const selected = o.value === value;
                return (
                  <li
                    key={`${o.value}-${i}`}
                    id={`${id}-o${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={selected}
                    aria-disabled={o.disabled || undefined}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(o)}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-[16px] px-2.5 py-2",
                      i === active && "bg-subtle",
                      o.disabled && "cursor-not-allowed opacity-50",
                    )}
                  >
                    {o.mark && <span className="shrink-0">{o.mark}</span>}
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-sm text-ink", selected ? "font-semibold" : "font-medium")}>{o.label}</span>
                      {o.detail && <span className="block truncate text-xs text-muted">{o.detail}</span>}
                    </span>
                    {selected && <IconCircle icon={Check} size="xs" tone="ink" />}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
