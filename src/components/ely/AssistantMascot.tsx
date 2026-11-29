import mascot from "@/assets/concierge-animation-base.png";
import arm from "@/assets/concierge-rest-arm.png";
import { ThumbsUp } from "lucide-react";
import { AssistantLanguages } from "./AssistantLanguages";

/** Shared visual only: the voice hook remains the sole owner of audio. */
export function AssistantMascot({ active = false, compact = false, speaking = false, approved = false, activeLanguage }: { active?: boolean; compact?: boolean; speaking?: boolean; approved?: boolean; activeLanguage?: string | undefined }) {
  return <div aria-hidden="true" className={`assistant-mascot ${compact ? "assistant-mascot-compact" : ""} ${active ? "assistant-mascot-active" : ""} ${speaking ? "assistant-mascot-speaking" : ""}`}>
    <div className="assistant-character">
      <img className="assistant-body" src={mascot} alt="" width={1024} height={1024} loading="lazy" draggable={false} />
      <span className="assistant-arm assistant-arm-left"><img src={arm} alt="" width={816} height={816} loading="lazy" draggable={false} /></span>
      <span className="assistant-arm assistant-arm-right"><img src={arm} alt="" width={816} height={816} loading="lazy" draggable={false} /></span>
      <span className="assistant-eye assistant-eye-left"><span /></span>
      <span className="assistant-eye assistant-eye-right"><span /></span>
      <span className="assistant-mouth" />
      <AssistantLanguages compact activeLanguage={activeLanguage} />
      {approved && <span className="assistant-approval"><ThumbsUp /></span>}
    </div>
  </div>;
}