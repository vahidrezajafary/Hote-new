CREATE TABLE public.hotel_print_settings (
  id text PRIMARY KEY DEFAULT 'main',
  auto_print boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.hotel_print_settings TO service_role;
ALTER TABLE public.hotel_print_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.hotel_print_settings(id) VALUES ('main') ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.hotel_queue_print_jobs()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.hotel_print_settings WHERE id='main' AND NOT auto_print) THEN RETURN NEW; END IF;
  INSERT INTO public.hotel_print_jobs(printer_id, ticket_id, kind)
  SELECT p.id, NEW.id, 'order' FROM public.hotel_printers p
  JOIN public.hotel_print_agents a ON a.id = p.agent_id AND NOT a.revoked
  WHERE p.active AND p.dept_ids ? (NEW.data->>'deptId')
  ON CONFLICT DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.hotel_queue_print_jobs() FROM PUBLIC, anon, authenticated;