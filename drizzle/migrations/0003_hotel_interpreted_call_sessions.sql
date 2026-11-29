ALTER TABLE public.hotel_ai_settings ADD COLUMN interpreter_model text;
CREATE TABLE public.hotel_voice_calls (
 id uuid PRIMARY KEY,
 ticket_id text NOT NULL,
 guest_id text NOT NULL,
 staff_id text,
 dept_id text NOT NULL,
 guest_lang text NOT NULL,
 staff_lang text NOT NULL,
 status text NOT NULL DEFAULT 'ringing',
 guest_signal jsonb NOT NULL DEFAULT '{}'::jsonb,
 staff_signal jsonb NOT NULL DEFAULT '{}'::jsonb,
 guest_seen timestamptz NOT NULL DEFAULT now(),
 staff_seen timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 ended_at timestamptz
);
GRANT ALL ON public.hotel_voice_calls TO service_role;
REVOKE ALL ON public.hotel_voice_calls FROM anon, authenticated;
ALTER TABLE public.hotel_voice_calls ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX hotel_voice_one_active_ticket ON public.hotel_voice_calls(ticket_id) WHERE status IN ('ringing','active');
COMMENT ON TABLE public.hotel_voice_calls IS 'Server-authorized guest and department call signaling; no API keys or raw audio stored.';