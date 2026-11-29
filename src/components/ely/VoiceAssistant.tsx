import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Mic, PhoneOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useLang } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useGeminiVoice } from "@/hooks/use-gemini-voice";
import { AssistantMascot } from "./AssistantMascot";
import { AssistantLanguages } from "./AssistantLanguages";

export function VoiceAssistantPanel({ deptId }: { deptId?: string }) {
  const { t, lang } = useLang();
  const voice = useGeminiVoice({ lang, ...(deptId ? { deptId } : {}) });
  const activeLanguage = voice.state === "idle" ? undefined : voice.conversationLanguage;
  return <div className="flex min-h-0 flex-1 flex-col gap-5">
    <div className="assistant-stage">
      <AssistantMascot active={voice.state === "listening"} speaking={voice.speaking} approved={voice.confirmedOrder !== null} activeLanguage={activeLanguage} />
      <h3 className="mt-2 text-xl font-semibold">{t("assistant_hello")}</h3>
      <div role="status" className="mt-2 flex min-h-6 items-center gap-2 text-sm text-muted-foreground">
        <span className={`size-1.5 rounded-full ${voice.state === "listening" ? "bg-success" : "bg-primary"}`} />
        {t(voice.speaking ? "assistant_speaking" : voice.state === "idle" ? "assistant_ready" : voice.state === "connecting" ? "ai_connecting" : "ai_listening")}
      </div>
      <div aria-hidden="true" className={`assistant-wave ${voice.speaking ? "assistant-wave-active" : ""}`}>
        {Array.from({ length: 15 }, (_, i) => <span key={i} />)}
      </div>
      <AssistantLanguages activeLanguage={activeLanguage} />
      {voice.confirmedOrder !== null && <p role="status" className="mt-3 text-sm text-success">{t("assistant_order_saved")} · #{voice.confirmedOrder}</p>}
    </div>
    {(voice.original || voice.translated) && <div className="space-y-4 border-t border-border pt-4" aria-live="polite">
      {voice.original && <div><p className="mb-1 text-xs text-muted-foreground">{t("assistant_you")}</p><p className="max-h-28 overflow-y-auto break-words text-sm leading-relaxed text-muted-foreground">{voice.original}</p></div>}
      {voice.translated && <div><p className="mb-1 text-xs text-primary">{t("sup_bot")}</p><p className="max-h-40 overflow-y-auto break-words text-sm leading-relaxed">{voice.translated}</p></div>}
    </div>}
    {voice.loginRequired && <div role="status" className="rounded-xl border border-primary/30 p-4"><p className="mb-3 text-sm">{t("voice_order_signin")}</p><Button asChild><Link to="/login" onClick={() => { sessionStorage.setItem("ely_next", window.location.pathname.startsWith("/guest") ? window.location.pathname : "/guest"); voice.stop(); }}>{t("nav_login")}</Link></Button></div>}
    {voice.error && <p role="alert" className="text-sm text-destructive">{t(voice.error)}</p>}
    <Button size="lg" className="mt-auto min-h-12 w-full shrink-0" variant={voice.state === "idle" ? "default" : "destructive"} onClick={() => voice.state === "idle" ? void voice.start() : voice.stop()}>{voice.state === "idle" ? <Mic /> : <PhoneOff />}{t(voice.state === "idle" ? "ai_start_voice" : "ai_stop_voice")}</Button>
  </div>;
}

export function VoiceAssistant({ deptId }: { deptId?: string }) {
  const { t, lang } = useLang(); const { me } = useStore(); const [open, setOpen] = useState(false);
  const voice = useGeminiVoice({ lang, ...(deptId ? { deptId } : {}) });
  if (me && me.role !== "guest") return null;
  return <>
    <Button variant="outline" onClick={() => setOpen(true)}><Mic />{t("ai_voice")}</Button>
    <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (!value) voice.stop(); }}>
      <DialogContent className="max-w-xl">
        <DialogTitle className="flex items-center gap-2"><Mic className="size-5 text-primary" />{t("ai_voice")}</DialogTitle>
        <DialogDescription>{t("language")}: {lang.toUpperCase()}</DialogDescription>
        <div className="grid min-h-24 place-items-center border-y border-border py-6"><Mic className={voice.state === "listening" ? "size-10 animate-pulse text-primary" : "size-10 text-muted-foreground"} /><span className="mt-3 text-sm">{voice.state === "idle" ? "" : t(voice.state === "connecting" ? "ai_connecting" : "ai_listening")}</span></div>
        {voice.original && <p className="max-h-32 overflow-y-auto text-sm text-muted-foreground">{voice.original}</p>}
        {voice.translated && <p className="max-h-48 overflow-y-auto text-sm leading-relaxed">{voice.translated}</p>}
        {voice.error && <p role="alert" className="text-sm text-destructive">{t(voice.error)}</p>}
        <Button variant={voice.state === "idle" ? "default" : "destructive"} onClick={() => voice.state === "idle" ? void voice.start() : voice.stop()}>{voice.state === "idle" ? <Mic /> : <PhoneOff />}{t(voice.state === "idle" ? "ai_start_voice" : "ai_stop_voice")}</Button>
      </DialogContent>
    </Dialog>
  </>;
}