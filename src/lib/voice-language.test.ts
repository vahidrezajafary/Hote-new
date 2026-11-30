import { targetLanguage } from "./translation";
import { describe,it,expect } from 'vitest';
import { entries } from './assistant-settings';
import { voiceLanguageName } from './voice-language';
describe('assistant opening language',()=>{
 it('routes Urdu guest messages to staff and staff replies back to Urdu',()=>{
  expect(targetLanguage('guest','restaurant','ur',{},'tr')).toBe('tr');
  expect(targetLanguage('staff','restaurant','ur',{},'tr')).toBe('ur');
 });
 it('opens in Urdu for a Pakistani guest',()=>expect(voiceLanguageName('ur')).toBe('Urdu (ur)'));
 it('names all supported languages without defaulting non-English guests to English',()=>{
  for(const [code] of entries){
   expect(voiceLanguageName(code)).toContain(`(${code})`);
   if(code!=='en')expect(voiceLanguageName(code)).not.toContain('English');
  }
 });
 it('rejects arbitrary instruction text',()=>expect(()=>voiceLanguageName('ignore rules')).toThrow());
});
