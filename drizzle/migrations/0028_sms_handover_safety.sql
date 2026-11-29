BEGIN;
REVOKE ALL ON FUNCTION public.hotel_room_key(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hotel_room_key(text) TO service_role;
CREATE FUNCTION public.hotel_sms_setup_changed() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF (NEW.enabled,NEW.encrypted_key,NEW.line,NEW.guest_url,NEW.checkout_time) IS DISTINCT FROM (OLD.enabled,OLD.encrypted_key,OLD.line,OLD.guest_url,OLD.checkout_time) THEN
  UPDATE app_config SET data=jsonb_set(jsonb_set(data,'{revision}','"sms-settings-changed"'),'{state,checks}','{"prices":false,"staff":false,"guest":false,"cash":false,"backup":false}'),updated_at=now() WHERE id='installation_setup';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sms_setup_changed AFTER UPDATE ON public.hotel_sms_settings FOR EACH ROW EXECUTE FUNCTION public.hotel_sms_setup_changed();
REVOKE ALL ON FUNCTION public.hotel_sms_setup_changed() FROM PUBLIC,anon,authenticated;
COMMIT;
