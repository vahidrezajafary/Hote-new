import {moduleEnabled} from "@/lib/business";
import { createContext, useContext, useEffect, useRef, useState, useCallback, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Phone, PhoneIncoming, PhoneOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useStore } from "@/lib/store";
import { useLang, type TKey } from "@/lib/i18n";
import { apiVoiceCalls, apiStartCall, apiCallAction } from "@/lib/api.functions";
import type { VoiceCall, CallSignal } from "@/lib/voice";
import { useGeminiVoice } from "@/hooks/use-gemini-voice";
import { canStartCallAudio, CALL_POLL_IDLE_MS, CALL_POLL_ACTIVE_MS, CALL_HEARTBEAT_MS } from "@/lib/call-flow";

type CallsContext = { startCall: (ticketId?: string, deptId?: string) => Promise<boolean>; busy: boolean };
const Context = createContext<CallsContext | null>(null);
export function CallButton({ ticketId }: { ticketId: string }) {
  const ctx = useContext(Context); const { t } = useLang(); const { me, db } = useStore();
  if (!ctx || me?.role !== "guest" || !moduleEnabled(db.business,"liveTranslation")) return null;
  return <Button variant="outline" disabled={ctx.busy} onClick={() => void ctx.startCall(ticketId)}><Phone />{t("ai_call")}</Button>;
}

export function DepartmentCallButton({ deptId, label, onRequested }: { deptId: string; label: string; onRequested: () => void }) {
  const ctx = useContext(Context);const {db}=useStore();
  if (!ctx || !moduleEnabled(db.business,"liveTranslation")) return null;
  return <Button variant="outline" disabled={ctx.busy} className="h-auto min-h-12 w-full justify-between gap-3 px-4 py-3 text-start" onClick={() => { void ctx.startCall(undefined, deptId).then((ok) => { if (ok) onRequested(); }); }}><span className="min-w-0 whitespace-normal">{label}</span><Phone className="size-4 shrink-0" /></Button>;
}

function ActiveCall({ call, inputStream, onEnd }: { call: VoiceCall; inputStream?: MediaStream; onEnd: () => void }) {
  const { token, me } = useStore(); const { t } = useLang();
  const action = useServerFn(apiCallAction);
  const peer = useRef<RTCPeerConnection | null>(null);
  const remoteAudio = useRef<HTMLAudioElement | null>(null);
  const candidates = useRef<RTCIceCandidateInit[]>([]);
  const signalQueue = useRef<Promise<unknown>>(Promise.resolve());
  const started = useRef(false);
  const applyingDescription = useRef(false);
  const remoteCandidates = useRef(new Set<string>());
  const [error, setError] = useState<TKey | null>(null);
  const [connected, setConnected] = useState(false);
  const [trackReady, setTrackReady] = useState(false);
  const localSignal = useRef<CallSignal>({});
  const guest = me?.id === call.guestId;
  const callRef = useRef(call); callRef.current = call;
  const sendSignal = useCallback(async (signal: CallSignal) => {
    if (!token) return;
    localSignal.current = { ...localSignal.current, ...signal };
    const snapshot = { ...localSignal.current };
    const pending = signalQueue.current.catch(() => {}).then(() => action({ data: { token, id: call.id, action: "signal", signal: snapshot } }));
    signalQueue.current = pending;
    await pending;
  }, [token, action, call.id]);
  const voice = useGeminiVoice({ lang: guest ? call.guestLang : call.staffLang, callId: call.id, ...(inputStream ? { inputStream } : {}),
    onOutputStream: (stream) => {
      const pc = peer.current;
      if (!pc) return;
      for (const track of stream.getTracks()) pc.addTrack(track, stream);
      setTrackReady(true);
      if (guest) void pc.createOffer().then(async (sdp) => {
        await pc.setLocalDescription(sdp);
        if (sdp.sdp) await sendSignal({ sdp: { type: "offer", sdp: sdp.sdp } });
      }).catch(() => setError("ai_call_network"));
    },
    onTranscript: (original, translated) => { void sendSignal({ original, translated }).catch(() => setError("ai_call_network")); },
  });
  const voiceRef = useRef(voice); voiceRef.current = voice;
  useEffect(() => {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
    peer.current = pc;
    pc.ontrack = (event) => { if (remoteAudio.current && event.streams[0]) { remoteAudio.current.srcObject = event.streams[0]; void remoteAudio.current.play().catch(() => setError("ai_call_network")); } };
    pc.onicecandidate = (event) => { if (event.candidate) { candidates.current.push(event.candidate.toJSON()); void sendSignal({ candidates: [...candidates.current] }).catch(() => setError("ai_call_network")); } };
    pc.onconnectionstatechange = () => { setConnected(pc.connectionState === "connected"); if (pc.connectionState === "failed") setError("ai_call_network"); };
    if (!started.current && canStartCallAudio(callRef.current, me?.id)) { started.current = true; void voiceRef.current.start(); }
    return () => { started.current = false; voiceRef.current.stop(); pc.close(); peer.current = null; if (remoteAudio.current) remoteAudio.current.srcObject = null; };
  }, [sendSignal]);
  useEffect(() => {
    const pc = peer.current; const remote = guest ? call.staffSignal : call.guestSignal;
    if (!pc || !remote.sdp || pc.remoteDescription || applyingDescription.current || (!guest && !trackReady)) return;
    const sdp = remote.sdp;
    applyingDescription.current = true;
    void (async () => {
      await pc.setRemoteDescription(sdp);
      for (const candidate of remote.candidates ?? []) {
        const key = JSON.stringify(candidate);
        if (!remoteCandidates.current.has(key)) { await pc.addIceCandidate(candidate); remoteCandidates.current.add(key); }
      }
      if (!guest && peer.current === pc) {
        // Answer only after microphone activation has added a translated-audio track.
        if (pc.getSenders().some((s) => s.track)) {
          const answer = await pc.createAnswer(); await pc.setLocalDescription(answer);
          if (answer.sdp) await sendSignal({ sdp: { type: "answer", sdp: answer.sdp } });
        }
      }
    })().catch(() => { if (peer.current === pc) setError("ai_call_network"); }).finally(() => { applyingDescription.current = false; });
  }, [call, guest, sendSignal, trackReady]);
  useEffect(() => {
    const pc = peer.current; const remote = guest ? call.staffSignal : call.guestSignal;
    if (!pc?.remoteDescription) return;
    for (const candidate of remote.candidates ?? []) {
      const key = JSON.stringify(candidate);
      if (remoteCandidates.current.has(key)) continue;
      remoteCandidates.current.add(key); void pc.addIceCandidate(candidate).catch(() => setError("ai_call_network"));
    }
  }, [call, guest]);
  const remote = guest ? call.staffSignal : call.guestSignal;
  return <>
    <audio ref={remoteAudio} autoPlay />
    <div className="flex items-center gap-2 text-sm text-muted-foreground"><Phone className="size-4" />{t(connected ? "ai_call_active" : "ai_connecting")}</div>
    {voice.original && <p className="text-sm text-muted-foreground">{voice.original}</p>}
    {remote.translated && <p className="max-h-40 overflow-y-auto text-sm leading-relaxed">{remote.translated}</p>}
    {remote.original && <details className="text-xs text-muted-foreground"><summary>{t("translated_from")}</summary>{remote.original}</details>}
    {(voice.error || error) && <p role="alert" className="text-sm text-destructive">{t(voice.error ?? error ?? "ai_call_network")}</p>}
    <div className="flex flex-wrap gap-2"><Button variant="destructive" onClick={() => { voice.stop(); onEnd(); }}><PhoneOff />{t("ai_stop_voice")}</Button></div>
  </>;
}

export function VoiceCallsProvider({ children }: { children: ReactNode }) {
  const { token, me, db, createOrder } = useStore(); const { lang, t, tl } = useLang();
  const list = useServerFn(apiVoiceCalls); const start = useServerFn(apiStartCall); const action = useServerFn(apiCallAction);
  const [calls, setCalls] = useState<VoiceCall[]>([]); const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<TKey | null>(null); const [busy, setBusy] = useState(false);
  const microphone = useRef<MediaStream | null>(null);
  const pendingRequest = useRef(false);
  const acquireMicrophone = async () => {
    if (microphone.current?.getAudioTracks().some((track) => track.readyState === "live")) return;
    microphone.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  };
  const releaseMicrophone = () => { microphone.current?.getTracks().forEach((track) => track.stop()); microphone.current = null; };
  const active = calls.find((c) => c.id === selected) ?? calls[0];
  const activeRef = useRef(active); activeRef.current = active;
  const end = useCallback(async (id: string, decline = false) => {
    if (!token) return;
    await action({ data: { token, id, action: decline ? "reject" : "end" } });
    releaseMicrophone();
    setCalls((s) => s.filter((c) => c.id !== id)); setSelected(null);
  }, [token, action]);
  useEffect(() => {
    if (!token || !me || me.mustChangePassword) { setCalls([]); setError(null); return; }
    let live = true; let running = false; let lastHeartbeat = 0;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      if (running) return; running = true;
      try {
        const current = activeRef.current;
        const heartbeat = current && (current.guestId === me.id || current.staffId === me.id) && Date.now() - lastHeartbeat >= CALL_HEARTBEAT_MS;
        if (heartbeat) lastHeartbeat = Date.now();
        const [result] = await Promise.all([list({ data: { token } }), heartbeat ? action({ data: { token, id: current.id, action: "heartbeat" } }) : Promise.resolve()]);
        if (live) { setCalls(result); if (current && !result.some((c) => c.id === current.id)) releaseMicrophone(); }
      } catch { if (live) setError("ai_call_network"); }
      finally { running = false; if (live) timer = setTimeout(() => void poll(), activeRef.current ? CALL_POLL_ACTIVE_MS : CALL_POLL_IDLE_MS); }
    };
    void poll();
    return () => { live = false; clearTimeout(timer); releaseMicrophone(); const current = activeRef.current; if (current && (current.guestId === me.id || current.staffId === me.id)) void action({ data: { token, id: current.id, action: "end" } }).catch(() => {}); };
  }, [token, me?.id, me?.mustChangePassword, list, action]);
  const startCall = async (ticketId?: string, deptId?: string) => {
    if (!moduleEnabled(db.business,"liveTranslation") || !token || !me || busy || calls.length || pendingRequest.current) return false;
    pendingRequest.current = true; setBusy(true); setError(null);
    try {
      await acquireMicrophone();
      const existing = ticketId ?? db.tickets.find((tk) => tk.guestId === me.id && tk.deptId === deptId && tk.status !== "done" && tk.status !== "cancelled")?.id;
      const id = existing ?? (deptId ? (await createOrder({ guestId: me.id, deptId, lang, items: [], note: "", presets: [] })).id : undefined);
      if (!id) throw new Error("Missing department");
      const result = await start({ data: { token, ticketId: id, lang } });
      if (result.call) { setCalls((s) => [...s.filter((c) => c.id !== result.call.id), result.call]); setSelected(result.call.id); return true; }
      setError(`ai_${result.error ?? "translation_failed"}` as TKey); releaseMicrophone(); return false;
    } catch (err) { releaseMicrophone(); setError(err instanceof DOMException && ["NotAllowedError", "NotFoundError"].includes(err.name) ? "ai_microphone" : "ai_call_network"); return false; }
    finally { pendingRequest.current = false; setBusy(false); }
  };
  const acceptCall = async (id: string) => {
    if (!token || pendingRequest.current) return;
    pendingRequest.current = true; setBusy(true); setError(null);
    try { await acquireMicrophone(); const result = await action({ data: { token, id, action: "accept" } }); if (result.call) { setCalls((s) => s.map((c) => c.id === id ? result.call : c)); setSelected(id); } }
    catch (err) { releaseMicrophone(); setError(err instanceof DOMException && ["NotAllowedError", "NotFoundError"].includes(err.name) ? "ai_microphone" : "ai_call_network"); }
    finally { pendingRequest.current = false; setBusy(false); }
  };
  return <Context.Provider value={{ startCall, busy: busy || calls.length > 0 }}>
    {children}
    {error && !active && <Dialog open onOpenChange={() => setError(null)}><DialogContent><DialogTitle>{t("ai_call")}</DialogTitle><DialogDescription>{t(error)}</DialogDescription></DialogContent></Dialog>}
    {active && <Dialog open onOpenChange={(open) => { if (!open) void end(active.id, me?.role !== "guest" && active.status === "ringing"); }}>
      <DialogContent className="max-w-xl"><DialogTitle className="flex items-center gap-2"><PhoneIncoming className="size-5 text-primary" />{t(active.status === "ringing" && me?.role !== "guest" ? "ai_incoming_call" : "ai_call")}</DialogTitle><DialogDescription>{tl(db.depts.find((d) => d.id === active.deptId)?.name)} · {t("room")} {db.users.find((u) => u.id === active.guestId)?.room}</DialogDescription>
        {error && <p role="alert" className="text-sm text-destructive">{t(error)}</p>}
        {active.status === "ringing" ? <><p className="text-sm text-muted-foreground">{t("ai_ringing")}</p><div className="flex gap-2">{me?.role !== "guest" && <Button disabled={busy} onClick={() => void acceptCall(active.id)}><Phone />{t(busy ? "ai_connecting" : "ai_accept_call")}</Button>}<Button variant="destructive" onClick={() => void end(active.id, me?.role !== "guest")}><PhoneOff />{t(me?.role === "guest" ? "cancel" : "ai_reject_call")}</Button></div></> : <ActiveCall key={active.id} call={active} {...(microphone.current ? { inputStream: microphone.current } : {})} onEnd={() => void end(active.id)} />}
      </DialogContent>
    </Dialog>}
  </Context.Provider>;
}