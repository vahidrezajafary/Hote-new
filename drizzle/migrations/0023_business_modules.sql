BEGIN;
CREATE FUNCTION public.hotel_business() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce((SELECT data FROM app_config WHERE id='installation_business'), '{"kind":"hotel","location":"room","modules":["restaurant","cafe","lounge","reception","housekeeping","laundry","spa","halls","custom","accommodation","assistant","liveTranslation","printing"]}'::jsonb)
$$;
CREATE FUNCTION public.hotel_module_enabled(p_key text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT coalesce(public.hotel_business()->'modules' ? p_key,false) $$;
CREATE FUNCTION public.hotel_business_order_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE k text; g record;
BEGIN
 PERFORM pg_advisory_xact_lock(17370421);
 SELECT d->>'kind' INTO k FROM app_config c CROSS JOIN LATERAL jsonb_array_elements(c.data->'depts') d WHERE c.id='main' AND d->>'id'=NEW.data->>'deptId' AND coalesce((d->>'active')::boolean,true);
 IF k IS NULL OR NOT hotel_module_enabled(k) THEN RAISE EXCEPTION 'module_disabled'; END IF;
 NEW.data=jsonb_set(NEW.data,'{businessSnapshot}',hotel_business());
 SELECT room,display_name INTO g FROM profiles WHERE id::text=NEW.data->>'guestId';
 NEW.data=NEW.data||jsonb_build_object('serviceLocation',coalesce(g.room,''),'guestNameSnapshot',coalesce(g.display_name,''));
 RETURN NEW;
END $$;
CREATE TRIGGER ab_business_order_guard BEFORE INSERT ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.hotel_business_order_guard();
CREATE FUNCTION public.hotel_business_snapshot_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NEW.data->'businessSnapshot' IS DISTINCT FROM OLD.data->'businessSnapshot' OR NEW.data->'serviceLocation' IS DISTINCT FROM OLD.data->'serviceLocation' OR NEW.data->'guestNameSnapshot' IS DISTINCT FROM OLD.data->'guestNameSnapshot' THEN RAISE EXCEPTION 'immutable_business_snapshot'; END IF; RETURN NEW;
END $$;
CREATE TRIGGER ab_business_snapshot_immutable BEFORE UPDATE ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.hotel_business_snapshot_immutable();
CREATE FUNCTION public.hotel_business_print_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 PERFORM pg_advisory_xact_lock(17370421);
 IF NOT hotel_module_enabled('printing') THEN RETURN NULL; END IF; RETURN NEW;
END $$;
CREATE TRIGGER aa_business_print_guard BEFORE INSERT ON public.hotel_print_jobs FOR EACH ROW EXECUTE FUNCTION public.hotel_business_print_guard();
CREATE FUNCTION public.hotel_configure_business(p_actor uuid,p_settings jsonb,p_expected jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE previous jsonb; m text;
BEGIN
 PERFORM pg_advisory_xact_lock(17370421);
 IF NOT EXISTS(SELECT 1 FROM profiles p JOIN user_roles r ON r.user_id=p.id WHERE p.id=p_actor AND p.active AND r.role='admin') OR NOT EXISTS(SELECT 1 FROM app_config WHERE id='installation_acl' AND data->'userIds' ? p_actor::text) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 previous=hotel_business();
 IF previous IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'business_changed_reload'; END IF;
 IF p_settings->>'kind' IS NULL OR p_settings->>'kind' NOT IN ('hotel','restaurant','cafe','mixed') OR p_settings->>'location' IS NULL OR p_settings->>'location' NOT IN ('room','table','counter') OR jsonb_typeof(p_settings->'modules') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'invalid_business'; END IF;
 IF jsonb_array_length(p_settings->'modules') NOT BETWEEN 1 AND 13 OR (SELECT count(DISTINCT value) FROM jsonb_array_elements(p_settings->'modules'))<>jsonb_array_length(p_settings->'modules') THEN RAISE EXCEPTION 'invalid_modules'; END IF;
 FOR m IN SELECT jsonb_array_elements_text(p_settings->'modules') LOOP IF m NOT IN ('restaurant','cafe','lounge','reception','housekeeping','laundry','spa','halls','custom','accommodation','assistant','liveTranslation','printing') THEN RAISE EXCEPTION 'invalid_modules'; END IF; END LOOP;
 IF NOT (p_settings->'modules' ?| ARRAY['restaurant','cafe','lounge','reception','housekeeping','laundry','spa','halls','custom']) THEN RAISE EXCEPTION 'service_module_required'; END IF;
 IF NOT (p_settings->'modules' ? 'printing') AND EXISTS(SELECT 1 FROM hotel_print_jobs WHERE status='sent') THEN RAISE EXCEPTION 'printing_in_progress'; END IF;
 IF NOT (p_settings->'modules' ? 'liveTranslation') AND EXISTS(SELECT 1 FROM hotel_voice_calls WHERE status IN ('active','ringing') AND guest_seen>now()-interval '30 seconds') THEN RAISE EXCEPTION 'call_in_progress'; END IF;
 INSERT INTO app_config(id,data,updated_at) VALUES('installation_business',p_settings,now()) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated_at=excluded.updated_at;
 IF NOT (p_settings->'modules' ? 'printing') THEN UPDATE hotel_print_jobs SET status='failed',error='module_disabled',updated_at=now() WHERE status='pending'; END IF;
 INSERT INTO hotel_audit(actor_id,action,entity_id,details) VALUES(p_actor,'business_configured','installation_business',jsonb_build_object('before',previous,'after',p_settings));
END $$;
CREATE OR REPLACE FUNCTION hotel_print_claim(p_agent uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE j hotel_print_jobs;
BEGIN
 PERFORM pg_advisory_xact_lock(17370421);
 IF NOT public.hotel_module_enabled('printing') THEN RETURN NULL; END IF;
 IF NOT EXISTS(SELECT 1 FROM hotel_print_agents WHERE id=p_agent AND NOT revoked) THEN RAISE EXCEPTION 'unauthorized'; END IF;
 SELECT q.* INTO j FROM hotel_print_jobs q JOIN hotel_printers p ON p.id=q.printer_id WHERE p.agent_id=p_agent AND p.active AND NOT p.archived AND q.status='pending' ORDER BY q.created_at FOR UPDATE OF q SKIP LOCKED LIMIT 1;
 IF NOT FOUND THEN RETURN NULL; END IF;
 UPDATE hotel_print_jobs SET status='sent',lease_id=gen_random_uuid(),attempts=attempts+1,updated_at=now() WHERE id=j.id RETURNING * INTO j;
 RETURN to_jsonb(j);
END $$;
REVOKE ALL ON FUNCTION public.hotel_business(),public.hotel_module_enabled(text),public.hotel_configure_business(uuid,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hotel_business(),public.hotel_module_enabled(text),public.hotel_configure_business(uuid,jsonb,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
