export type VoiceCall = {
  id: string; ticketId: string; guestId: string; staffId: string | null; deptId: string;
  guestLang: import("@/lib/i18n").Lang; staffLang: import("@/lib/i18n").Lang;
  status: "ringing" | "active" | "ended" | "rejected";
  guestSignal: CallSignal; staffSignal: CallSignal;
};
export type CallSignal = { sdp?: { type: "offer" | "answer"; sdp: string }; candidates?: RTCIceCandidateInit[]; original?: string; translated?: string };