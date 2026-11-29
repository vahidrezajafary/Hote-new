CREATE TABLE public.app_config (id text PRIMARY KEY, data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE ON public.app_config TO anon, authenticated;
GRANT ALL ON public.app_config TO service_role;
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "demo read config" ON public.app_config FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "demo insert config" ON public.app_config FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "demo update config" ON public.app_config FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.tickets (id text PRIMARY KEY, data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tickets TO anon, authenticated;
GRANT ALL ON public.tickets TO service_role;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "demo read tickets" ON public.tickets FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "demo insert tickets" ON public.tickets FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "demo update tickets" ON public.tickets FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo delete tickets" ON public.tickets FOR DELETE TO anon, authenticated USING (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.app_config;
ALTER PUBLICATION supabase_realtime ADD TABLE public.tickets;