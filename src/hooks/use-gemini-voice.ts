import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import type { Session, LiveServerMessage } from "@google/genai";
import { apiLiveToken, apiHotelKnowledge, apiVoiceOrder } from "@/lib/api.functions";
import { useStore } from "@/lib/store";
import type { Lang, TKey } from "@/lib/i18n";
import { orderWasSaved } from "@/lib/assistant-settings";
import { detectConversationLanguage } from "@/lib/conversation-language";

type Options = { lang: Lang; deptId?: string; callId?: string; inputStream?: MediaStream; onOutputStream?: (stream: MediaStream) => void; onTranscript?: (original: string, translated: string) => void };
export function useGeminiVoice(options: Options) {
  const { token } = useStore();
  const issue = useServerFn(apiLiveToken); const knowledge = useServerFn(apiHotelKnowledge); const order = useServerFn(apiVoiceOrder);
  const optionsRef = useRef(options); optionsRef.current = options;
  const [state, setState] = useState<"idle" | "connecting" | "listening">("idle");
  const [loginRequired, setLoginRequired] = useState(false);
  const [error, setError] = useState<TKey | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [conversationLanguage, setConversationLanguage] = useState<string>(options.lang);
  const [confirmedOrder, setConfirmedOrder] = useState<number | null>(null);
  const approvalTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [original, setOriginal] = useState(""); const [translated, setTranslated] = useState("");
  const session = useRef<Session | null>(null);
  const input = useRef<MediaStream | null>(null);
  const context = useRef<AudioContext | null>(null);
  const processor = useRef<AudioWorkletNode | null>(null);
  const source = useRef<MediaStreamAudioSourceNode | null>(null);
  const nodes = useRef<Set<AudioBufferSourceNode>>(new Set());
  const generation = useRef(0); const nextTime = useRef(0);
  const transcript = useRef({ original: "", translated: "" });
  const silence = useCallback(() => {
    for (const node of nodes.current) { try { node.stop(); } catch {} }
    nodes.current.clear(); nextTime.current = 0; setSpeaking(false);
  }, []);
  const stop = useCallback(() => {
    generation.current++;
    if (approvalTimer.current) clearTimeout(approvalTimer.current);
    approvalTimer.current = null; setConfirmedOrder(null);
    session.current?.close(); session.current = null;
    input.current?.getTracks().forEach((t) => t.stop()); input.current = null;
    processor.current?.disconnect(); processor.current = null;
    source.current?.disconnect(); source.current = null;
    silence();
    void context.current?.close(); context.current = null;
    setState("idle");
  }, [silence]);
  useEffect(() => stop, [stop, token]);
  const start = useCallback(async () => {
    if ((!token && optionsRef.current.callId) || session.current || input.current) return;
    const run = ++generation.current;
    setState("connecting"); setLoginRequired(false); setError(null); setOriginal(""); setTranslated("");
    transcript.current = { original: "", translated: "" };
    const opts = optionsRef.current;
    setConversationLanguage(opts.lang);
    try {
      const stream = opts.inputStream?.getAudioTracks().some((track) => track.readyState === "live") ? opts.inputStream : await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (run !== generation.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      input.current = stream;
      const ctx = new AudioContext(); context.current = ctx; await ctx.resume();
      const destination = opts.callId ? ctx.createMediaStreamDestination() : null;
      if (destination) opts.onOutputStream?.(destination.stream);
      const [tokenResult, { GoogleGenAI }] = await Promise.all([issue({ data: { ...(token ? {token} : {}), lang: opts.lang, ...(opts.deptId ? { deptId: opts.deptId } : {}), ...(opts.callId ? { callId: opts.callId } : {}) } }), import("@google/genai"), ctx.audioWorklet.addModule("/audio/pcm-worklet.js")]);
      if (run !== generation.current) return;
      if (!tokenResult.ok) { stop(); setError(`ai_${tokenResult.error}` as TKey); return; }
      const client = new GoogleGenAI({ apiKey: tokenResult.token, httpOptions: { ...(import.meta.env['VITE_STANDALONE'] === "true" ? {baseUrl:window.location.origin+"/secure-ai"} : {}), apiVersion: "v1beta", retryOptions: { attempts: 1 } } });
      const onMessage = async (m: LiveServerMessage) => {
        if (run !== generation.current) return;
        const content = m.serverContent;
        if (content?.interrupted) silence();
        if (content?.inputTranscription?.text) {
          transcript.current.original = (transcript.current.original + content.inputTranscription.text).slice(-4000);
          setOriginal(transcript.current.original);
          const spokenText = transcript.current.original;
          setConversationLanguage((previous) => detectConversationLanguage(spokenText, previous));
        }
        if (content?.outputTranscription?.text) {
          transcript.current.translated = (transcript.current.translated + content.outputTranscription.text).slice(-4000);
          setTranslated(transcript.current.translated);
        }
        if (content?.turnComplete) {
          optionsRef.current.onTranscript?.(transcript.current.original, transcript.current.translated);
          transcript.current = { original: "", translated: "" };
        }
        for (const part of content?.modelTurn?.parts ?? []) {
          const inline = part.inlineData;
          if (!inline?.data || !inline.mimeType?.startsWith("audio/pcm")) continue;
          const raw = atob(inline.data);
          const bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
          const view = new DataView(bytes.buffer);
          const rate = Number(inline.mimeType.match(/rate=(\d+)/)?.[1] ?? 24000);
          const buffer = ctx.createBuffer(1, Math.floor(bytes.length / 2), rate);
          const channel = buffer.getChannelData(0);
          for (let i = 0; i < channel.length; i++) channel[i] = view.getInt16(i * 2, true) / 32768;
          const audio = ctx.createBufferSource(); audio.buffer = buffer;
          audio.connect(destination ?? ctx.destination);
          const time = Math.max(ctx.currentTime, nextTime.current);
          audio.start(time); nextTime.current = time + buffer.duration; nodes.current.add(audio); setSpeaking(true);
          audio.onended = () => { nodes.current.delete(audio); if (nodes.current.size === 0) setSpeaking(false); };
        }
        const calls = m.toolCall?.functionCalls ?? [];
        for (const call of calls) {
          if (!call.name) continue;
          if (call.name === "place_order") {
            const args = (call.args ?? {}) as { deptId?: string; items?: { itemId: string; qty: number }[]; note?: string };
            let response: Record<string, unknown>;
            try { if (!token) { setLoginRequired(true); response = { ok: false, error: "login_required", instruction: "Ask the visitor to sign in using the on-screen button before placing an order. Do not ask for passwords, claim an order was saved, or accept another room or table number." }; } else response = await order({ data: { token, lang: opts.lang, deptId: String(args.deptId ?? ""), items: (args.items ?? []).map((i) => ({ itemId: String(i.itemId), qty: Math.round(Number(i.qty)) })), ...(args.note ? { note: String(args.note) } : {}) } }); }
            catch { response = { ok: false, error: "Order failed validation; re-check ids and quantities with get_hotel_information." }; }
            if (run === generation.current && orderWasSaved(response)) {
              setConfirmedOrder(Number(response["orderNumber"]));
              if (approvalTimer.current) clearTimeout(approvalTimer.current);
              approvalTimer.current = setTimeout(() => { setConfirmedOrder(null); approvalTimer.current = null; }, 4500);
            }
            if (run === generation.current) session.current?.sendToolResponse({ functionResponses: [{ ...(call.id ? {id: call.id} : {}), name: call.name, response }] });
            continue;
          }
          if (call.name !== "get_hotel_information") continue;
          try {
            const facts = await knowledge({ data: { ...(token ? {token} : {}), lang: opts.lang, ...(typeof call.args?.["deptId"] === "string" ? {deptId: call.args["deptId"]} : {}), ...(typeof call.args?.["query"] === "string" ? {query: call.args["query"]} : {}) } });
            if (run === generation.current) session.current?.sendToolResponse({ functionResponses: [{ ...(call.id ? {id: call.id} : {}), name: call.name, response: { data: facts } }] });
          } catch {
            if (run === generation.current) session.current?.sendToolResponse({ functionResponses: [{ ...(call.id ? {id: call.id} : {}), name: call.name, response: { error: "Hotel information unavailable; do not invent an answer." } }] });
          }
        }
      };
      const live = await client.live.connect({ model: tokenResult.model, config: JSON.parse(tokenResult.configJson), callbacks: { onmessage: (m) => { void onMessage(m).catch(() => { if (run === generation.current) { stop(); setError("ai_translation_failed"); } }); }, onerror: () => { if (run === generation.current) { stop(); setError("ai_translation_failed"); } }, onclose: () => { if (run === generation.current) stop(); } } });
      if (run !== generation.current) { live.close(); return; }
      session.current = live;
      if (run !== generation.current) return;
      const worklet = new AudioWorkletNode(ctx, "hotel-pcm"); processor.current = worklet;
      source.current = ctx.createMediaStreamSource(stream); source.current.connect(worklet);
      // Processor outputs silence; it cannot feed translated playback into the microphone source.
      worklet.connect(ctx.destination);
      worklet.port.onmessage = (event: MessageEvent<ArrayBuffer>) => {
        if (run !== generation.current || !session.current) return;
        const bytes = new Uint8Array(event.data); let raw = "";
        for (const b of bytes) raw += String.fromCharCode(b);
        session.current.sendRealtimeInput({ audio: { data: btoa(raw), mimeType: "audio/pcm;rate=16000" } });
      };
      setState("listening");
      if (!opts.callId) live.sendClientContent({ turns: [{ role: "user", parts: [{ text: `Begin with a short greeting and an opening question in ${({ en: "English", ar: "Arabic", fa: "Persian (Farsi)" } as Record<string, string>)[opts.lang] ?? "English"}. From then on, always answer in whatever language I speak in my latest message.` }] }], turnComplete: true });
    } catch (err) {
      if (run !== generation.current) return;
      const microphoneError = err instanceof DOMException && ["NotAllowedError", "NotFoundError"].includes(err.name);
      stop(); setError(microphoneError ? "ai_microphone" : "ai_translation_failed");
    }
  }, [token, issue, knowledge, order, stop, silence]);
  return { loginRequired, state, error, original, translated, speaking, confirmedOrder, conversationLanguage, start, stop };
}