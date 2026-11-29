BEGIN;
CREATE TABLE public.hotel_installation_state (
 id integer PRIMARY KEY CHECK(id=1), revision bigint NOT NULL DEFAULT 1,
 activated_at timestamptz, activated_by uuid
);
INSERT INTO public.hotel_installation_state(id) VALUES(1);
ALTER TABLE public.hotel_installation_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hotel_installation_state FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.hotel_installation_state TO service_role;

CREATE FUNCTION public.hotel_setup_revision_changed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_TABLE_NAME='app_config' THEN
  IF COALESCE(NEW.id,OLD.id) NOT IN ('main','installation','installation_business','installation_acl') THEN RETURN NULL; END IF;
 ELSIF TG_TABLE_NAME='profiles' THEN
  IF NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=COALESCE(NEW.id,OLD.id) AND role<>'guest') THEN RETURN NULL; END IF;
 ELSIF TG_TABLE_NAME='user_roles' THEN
  IF COALESCE(NEW.role,OLD.role)='guest' THEN RETURN NULL; END IF;
 ELSIF TG_TABLE_NAME='hotel_rooms' AND TG_OP='UPDATE' THEN
  IF
   (NEW.number,NEW.floor,NEW.room_type,NEW.capacity,NEW.active) IS NOT DISTINCT FROM
   (OLD.number,OLD.floor,OLD.room_type,OLD.capacity,OLD.active) THEN RETURN NULL; END IF;
 END IF;
 UPDATE hotel_installation_state SET revision=revision+1 WHERE id=1;
 RETURN NULL;
END $$;
CREATE TRIGGER hotel_setup_config_revision AFTER INSERT OR UPDATE OR DELETE ON public.app_config
 FOR EACH ROW EXECUTE FUNCTION public.hotel_setup_revision_changed();
CREATE TRIGGER hotel_setup_profiles_revision AFTER INSERT OR UPDATE OR DELETE ON public.profiles
 FOR EACH ROW EXECUTE FUNCTION public.hotel_setup_revision_changed();
CREATE TRIGGER hotel_setup_roles_revision AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
 FOR EACH ROW EXECUTE FUNCTION public.hotel_setup_revision_changed();
CREATE TRIGGER hotel_setup_rooms_revision AFTER INSERT OR UPDATE OR DELETE ON public.hotel_rooms
 FOR EACH ROW EXECUTE FUNCTION public.hotel_setup_revision_changed();
CREATE TRIGGER hotel_setup_sms_revision AFTER INSERT OR UPDATE OR DELETE ON public.hotel_sms_settings
 FOR EACH ROW EXECUTE FUNCTION public.hotel_setup_revision_changed();

CREATE FUNCTION public.hotel_setup_save(p_actor uuid,p_version bigint,p_document jsonb,p_finish boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_revision bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(17370421);
 IF NOT EXISTS(SELECT 1 FROM profiles p JOIN user_roles r ON r.user_id=p.id
  WHERE p.id=p_actor AND p.active AND r.role='admin') OR NOT EXISTS(
  SELECT 1 FROM app_config WHERE id='installation_acl' AND data->'userIds' ? p_actor::text
 ) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT revision INTO v_revision FROM hotel_installation_state WHERE id=1 FOR UPDATE;
 IF v_revision IS NULL OR v_revision IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'setup_review_required'; END IF;
 IF p_finish AND (NOT COALESCE(p_document->'state'->'checks' @> '{"prices":true,"staff":true,"guest":true,"cash":true,"backup":true}'::jsonb,false)
  OR p_document->>'completedAt' IS NULL OR NOT COALESCE(p_document->>'revision' ~ '^[a-f0-9]{64}$',false)) THEN
  RAISE EXCEPTION 'setup_review_required'; END IF;
 INSERT INTO app_config(id,data,updated_at) VALUES('installation_setup',p_document,now())
 ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data,updated_at=EXCLUDED.updated_at;
 IF p_finish THEN
  UPDATE hotel_installation_state SET activated_at=COALESCE(activated_at,now()),activated_by=COALESCE(activated_by,p_actor) WHERE id=1;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.hotel_setup_revision_changed() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.hotel_setup_save(uuid,bigint,jsonb,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hotel_setup_save(uuid,bigint,jsonb,boolean) TO service_role;
COMMIT;
NOTIFY pgrst, 'reload schema';
