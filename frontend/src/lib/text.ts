/** For searching: accents and case ignored ("Pokémon" finds "pokemon"). */
export function fold(text: string): string {
  return text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
