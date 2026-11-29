import { DEFAULT_SLIDES } from "./hero-slides";
import type { L3, Lang } from "./i18n";

const loaders = import.meta.glob<{ default: Record<string, string> }>("../locales/content/*.json");
export async function bundledSlideTranslations(code: Lang) {
  return (await loaders[`../locales/content/${code}.json`]?.())?.default ?? {};
}

export function readySlideTranslation(label: L3, dictionary: Record<string, string>) {
  // A manager's edited Persian reference must not reuse an outdated translation.
  const original = DEFAULT_SLIDES.some(slide => Object.values(slide).some(v => v.fa === label.fa && v.en === label.en));
  return original ? dictionary[label.en]?.trim() : undefined;
}
