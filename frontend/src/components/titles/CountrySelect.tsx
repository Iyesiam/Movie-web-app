import { Globe } from "lucide-react";
import type { Country } from "@/lib/types";
import { IconCircle } from "@/components/ui/IconCircle";
import { SearchSelect } from "@/components/ui/SearchSelect";
import type { SelectOption } from "@/components/ui/SearchSelect";

// Asked for most often: they go first, then every country by name
const POPULAR = ["KR", "JP", "US", "GB", "IN", "CN", "FR", "ES", "NG", "TR", "TH", "MX", "DE", "IT", "BR"];

/** 🇰🇷 from "KR". */
export function flag(code: string) {
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}

/**
 * "Country": where a title comes from (TMDB's origin country, AniList's for
 * anime). The app's dropdown, with flags, most-watched countries first, and a
 * search once the list is long (type "kor" or "KR").
 */
export function CountrySelect({ countries, value, onChange }: { countries: Country[]; value: string; onChange: (code: string) => void }) {
  const popular = POPULAR.map((id) => countries.find((c) => c.id === id)).filter(Boolean) as Country[];
  const rest = countries.filter((c) => !POPULAR.includes(c.id));
  const toOption = (c: Country): SelectOption => ({
    value: c.id,
    label: c.name,
    mark: <span className="flex size-6 items-center justify-center text-base leading-none">{flag(c.id)}</span>,
    keywords: c.id,
  });
  const options: SelectOption[] = [
    { value: "", label: "Any country", mark: <IconCircle icon={Globe} size="sm" /> },
    ...popular.map(toOption),
    ...rest.map(toOption),
  ];
  return <SearchSelect options={options} value={value} onChange={onChange} label="Country" icon={Globe} pill className="w-52" />;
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
