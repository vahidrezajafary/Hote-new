CREATE TABLE public.hotel_ai_settings (
 id text PRIMARY KEY,
 encrypted_key jsonb,
 languages jsonb NOT NULL DEFAULT '{}'::jsonb,
 models jsonb NOT NULL DEFAULT '[]'::jsonb,
 text_model text,
 live_model text,
 blocked_reason text,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.hotel_ai_settings TO service_role;
REVOKE ALL ON public.hotel_ai_settings FROM anon, authenticated;
ALTER TABLE public.hotel_ai_settings ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.hotel_chat_messages (
 id uuid PRIMARY KEY,
 ticket_id text NOT NULL,
 sender_id text NOT NULL,
 data jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.hotel_chat_messages TO service_role;
REVOKE ALL ON public.hotel_chat_messages FROM anon, authenticated;
ALTER TABLE public.hotel_chat_messages ENABLE ROW LEVEL SECURITY;
CREATE INDEX hotel_chat_ticket_idx ON public.hotel_chat_messages(ticket_id, created_at);
COMMENT ON TABLE public.hotel_ai_settings IS 'Server-only encrypted Gemini credential and department translation settings.';
COMMENT ON TABLE public.hotel_chat_messages IS 'Immutable message identities and durable translation state, accessed only after signed-session ticket authorization.';