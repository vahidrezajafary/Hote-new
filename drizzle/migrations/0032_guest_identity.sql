BEGIN;
ALTER TABLE public.hotel_stays
 ADD COLUMN nationality text CHECK(nationality ~ '^[A-Z]{2}$'),
 ADD COLUMN document_type text CHECK(document_type IN ('passport','id_card')),
 ADD COLUMN document_number text CHECK(length(document_number) BETWEEN 1 AND 80),
 ADD COLUMN guest_language text CHECK(guest_language ~ '^[a-z]{2,3}$');

ALTER FUNCTION public.hotel_accommodation_action(uuid,uuid,text,jsonb) RENAME TO hotel_accommodation_action_before_identity;
REVOKE ALL ON FUNCTION public.hotel_accommodation_action_before_identity(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.hotel_accommodation_action(p_actor uuid,p_request uuid,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE result jsonb; previous hotel_accommodation_commands;
BEGIN
 IF p_action<>'save_stay' THEN RETURN hotel_accommodation_action_before_identity(p_actor,p_request,p_action,p_data); END IF;
 PERFORM pg_advisory_xact_lock(17370421); PERFORM pg_advisory_xact_lock(17370424);
 IF NOT hotel_accommodation_permission(p_actor,true) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT * INTO previous FROM hotel_accommodation_commands WHERE id=p_request;
 IF FOUND THEN
  IF previous.actor_id<>p_actor OR previous.action<>p_action OR previous.input<>p_data THEN RAISE EXCEPTION 'idempotency_conflict'; END IF;
  RETURN previous.result;
 END IF;
 -- Older clients and quick-check-in may omit identity; existing rows remain intact.
 IF p_data ? 'nationality' THEN
  IF coalesce(p_data->>'nationality','') !~ '^[A-Z]{2}$' OR
     coalesce(p_data->>'document_type','') NOT IN ('passport','id_card') OR
     length(trim(coalesce(p_data->>'document_number',''))) NOT BETWEEN 1 AND 80 OR
     coalesce(p_data->>'guest_language','') !~ '^[a-z]{2,3}$'
  THEN RAISE EXCEPTION 'invalid_guest_identity'; END IF;
 END IF;
 result=hotel_accommodation_action_before_identity(p_actor,p_request,p_action,p_data);
 IF p_data ? 'nationality' THEN
  UPDATE hotel_stays SET nationality=p_data->>'nationality', document_type=p_data->>'document_type',
   document_number=trim(p_data->>'document_number'),guest_language=p_data->>'guest_language'
   WHERE id=(p_data->>'id')::uuid;
 END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.hotel_accommodation_action(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hotel_accommodation_action(uuid,uuid,text,jsonb) TO service_role;

CREATE FUNCTION public.hotel_guest_identity_language_sync() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_TABLE_NAME='hotel_guest_access' THEN
  UPDATE profiles SET language=s.guest_language FROM hotel_stays s
   WHERE profiles.id=NEW.user_id AND s.id=NEW.stay_id AND s.guest_language IS NOT NULL;
 ELSE
  IF NEW.guest_language IS DISTINCT FROM OLD.guest_language AND NEW.guest_language IS NOT NULL THEN
   UPDATE profiles SET language=NEW.guest_language WHERE id IN (SELECT user_id FROM hotel_guest_access WHERE stay_id=NEW.id);
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.hotel_guest_identity_language_sync() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER hotel_guest_identity_access AFTER INSERT OR UPDATE OF user_id ON public.hotel_guest_access
 FOR EACH ROW EXECUTE FUNCTION public.hotel_guest_identity_language_sync();
CREATE TRIGGER hotel_guest_identity_stay AFTER UPDATE OF guest_language ON public.hotel_stays
 FOR EACH ROW EXECUTE FUNCTION public.hotel_guest_identity_language_sync();
NOTIFY pgrst,'reload schema';
COMMIT;
