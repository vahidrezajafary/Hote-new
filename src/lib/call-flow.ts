import type { VoiceCall } from "./voice";

export const CALL_POLL_IDLE_MS = 1500;
export const CALL_POLL_ACTIVE_MS = 500;
export const CALL_HEARTBEAT_MS = 10000;

export function canStartCallAudio(call: VoiceCall, userId: string | undefined) {
  return call.status === "active" && !!userId && (call.guestId === userId || call.staffId === userId);
}