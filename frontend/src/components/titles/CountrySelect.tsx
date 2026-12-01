import { ChevronDown, Globe } from "lucide-react";
import type { Country } from "@/lib/types";
import { IconCircle } from "@/components/ui/IconCircle";

// Asked for most often: they go first, then every country by name
const POPULAR = ["KR", "JP", "US", "GB", "IN", "CN", "FR", "ES", "NG", "TR", "TH", "MX", "DE", "IT", "BR"];

/** 🇰🇷 from "KR". */
export function flag(code: string) {
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}

/** "Country": where a title comes from (TMDB's origin country, AniList's for anime). Empty: any. */
export function CountrySelect({ countries, value, onChange }: { countries: Country[]; value: string; onChange: (code: string) => void }) {
  const popular = POPULAR.map((id) => countries.find((c) => c.id === id)).filter(Boolean) as Country[];
  const rest = countries.length > popular.length + 4 ? countries.filter((c) => !POPULAR.includes(c.id)) : [];
  const shown = rest.length ? popular : countries;
  return (
    <label className="relative inline-flex h-9 items-center gap-1.5 rounded-full bg-surface pr-8 pl-1.5 text-sm font-medium text-ink-2 shadow-card">
      <IconCircle icon={Globe} size="sm" tone={value ? "brand" : "subtle"} />
      <span className="sr-only">Country</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="max-w-44 appearance-none truncate bg-transparent outline-none">
        <option value="">Any country</option>
        <optgroup label={rest.length ? "Most watched" : "Countries"}>
          {shown.map((c) => (
            <option key={c.id} value={c.id}>
              {flag(c.id)} {c.name}
            </option>
          ))}
        </optgroup>
        {rest.length > 0 && (
          <optgroup label="All countries">
            {rest.map((c) => (
              <option key={c.id} value={c.id}>
                {flag(c.id)} {c.name}
              </option>
            ))}
          </optgroup>
        )}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 size-3.5 text-muted" aria-hidden />
    </label>
  );
}

/** The countries offered on the New page (no list from TMDB there): the popular ones. */
export const NEW_PAGE_COUNTRIES: Country[] = [
  { id: "KR", name: "South Korea" },
  { id: "JP", name: "Japan" },
  { id: "US", name: "United States" },
  { id: "GB", name: "United Kingdom" },
  { id: "IN", name: "India" },
  { id: "CN", name: "China" },
  { id: "FR", name: "France" },
  { id: "ES", name: "Spain" },
  { id: "NG", name: "Nigeria" },
  { id: "TR", name: "Turkey" },
  { id: "TH", name: "Thailand" },
];
