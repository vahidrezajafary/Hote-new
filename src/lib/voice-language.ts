import { entries } from './assistant-settings';

/** Shared by the server session instruction and client opening turn. */
export function voiceLanguageName(code: string): string {
  if (!entries.some(([language]) => language === code)) throw new Error('unsupported_language');
  return `${new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || code} (${code})`;
}
