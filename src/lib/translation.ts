import type { Lang } from "./i18n";

export type AIModel = { name: string; displayName: string; methods: string[] };
export type AISettings = {
  configured: boolean;
  languages: Record<string, Lang>;
  models: AIModel[];
  textModel: string | null;
  liveModel: string | null;
  interpreterModel: string | null;
  blocked: boolean;
};
export type TranslatedMessage = {
  id: string; from: string; text: string; lang: Lang; at: number;
  target: Lang; translated?: string; preset?: string; corrected?: string;
  state: "pending" | "done" | "failed";
  error?: "missing_key" | "model_unavailable" | "provider_denied" | "quota" | "translation_failed";
};
export function targetLanguage(role: "guest" | "staff" | "department_manager" | "admin", dept: string, guest: Lang, languages: Record<string, Lang>, staffLanguage?: Lang): Lang {
  return role === "guest" ? staffLanguage ?? languages[dept] ?? "fa" : guest;
}
export function displayedMessage(message: TranslatedMessage, mine: boolean) {
  return !mine && message.state === "done" && message.translated ? message.translated : message.text;
}
