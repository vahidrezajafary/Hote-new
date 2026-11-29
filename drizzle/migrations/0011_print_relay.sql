CREATE TABLE public.hotel_print_agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  printers jsonb NOT NULL DEFAULT '[]'::jsonb,
  last_seen timestamptz,
  revoked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.hotel_print_agents TO service_role;
ALTER TABLE public.hotel_print_agents ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.hotel_printers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid NOT NULL REFERENCES public.hotel_print_agents(id) ON DELETE CASCADE,
  system_name text NOT NULL,
  label text NOT NULL,
  paper text NOT NULL DEFAULT '80',
  copies integer NOT NULL DEFAULT 1 CHECK (copies BETWEEN 1 AND 5),
  dept_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.hotel_printers TO service_role;
ALTER TABLE public.hotel_printers ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.hotel_print_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  printer_id uuid NOT NULL REFERENCES public.hotel_printers(id) ON DELETE CASCADE,
  ticket_id text,
  kind text NOT NULL DEFAULT 'order',
  status text NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  printed_at timestamptz
);
GRANT ALL ON public.hotel_print_jobs TO service_role;
ALTER TABLE public.hotel_print_jobs ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX hotel_print_jobs_order_once ON public.hotel_print_jobs(printer_id, ticket_id) WHERE kind = 'order';
CREATE INDEX hotel_print_jobs_status ON public.hotel_print_jobs(status, created_at);

CREATE OR REPLACE FUNCTION public.hotel_queue_print_jobs()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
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
CREATE TRIGGER hotel_tickets_print AFTER INSERT ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.hotel_queue_print_jobs();