BEGIN;
-- Lock the source row to serialize recipients; never rewrite existing ledger history.
CREATE OR REPLACE FUNCTION public.hotel_validate_handover() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
DECLARE prev public.hotel_shifts;
BEGIN
 IF NEW.received_from IS NOT NULL THEN
  SELECT * INTO prev FROM public.hotel_shifts WHERE id=NEW.received_from FOR UPDATE;
  IF prev.id IS NULL OR prev.dept_id<>NEW.dept_id OR prev.status NOT IN ('pending','approved') OR prev.counted_cash IS NULL THEN RAISE EXCEPTION 'handover_invalid'; END IF;
  IF EXISTS(SELECT 1 FROM public.hotel_shifts WHERE received_from=prev.id AND id<>NEW.id) THEN RAISE EXCEPTION 'handover_already_received'; END IF;
  IF prev.counted_cash IS DISTINCT FROM NEW.opening_cash AND length(trim(NEW.handover_note))<3 THEN RAISE EXCEPTION 'handover_note_required'; END IF;
 END IF;
 RETURN NEW;
END;
$$;
NOTIFY pgrst, 'reload schema';
COMMIT;
