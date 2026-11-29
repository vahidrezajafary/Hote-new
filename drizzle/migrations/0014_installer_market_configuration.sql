BEGIN;
CREATE OR REPLACE FUNCTION public.hotel_configure_market(p_actor uuid,p_settings jsonb,p_reprice boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE previous jsonb; cfg jsonb; menu jsonb; archived text;
BEGIN
 PERFORM pg_advisory_xact_lock(17370421);
 IF NOT EXISTS(SELECT 1 FROM profiles p JOIN user_roles r ON r.user_id=p.id WHERE p.id=p_actor AND p.active AND r.role='admin')
 OR NOT EXISTS(SELECT 1 FROM app_config WHERE id='installation_acl' AND data->'userIds' ? p_actor::text) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 previous:=hotel_market();
 IF previous->>'country' IS DISTINCT FROM p_settings->>'country' THEN
  IF EXISTS(SELECT 1 FROM tickets) OR EXISTS(SELECT 1 FROM hotel_shifts) OR EXISTS(SELECT 1 FROM hotel_payments) THEN RAISE EXCEPTION 'market_locked_by_history'; END IF;
  SELECT data INTO cfg FROM app_config WHERE id='main' FOR UPDATE;
  IF cfg IS NOT NULL THEN
   IF NOT p_reprice THEN RAISE EXCEPTION 'market_repricing_confirmation_required'; END IF;
   archived:='installation_archive_'||gen_random_uuid()::text;
   INSERT INTO app_config(id,data) VALUES(archived,jsonb_build_object('market',previous,'menu',cfg->'menu','rates',cfg->'rates','createdAt',now()));
   SELECT coalesce(jsonb_agg(m||jsonb_build_object('price',0,'active',false,'priceReviewRequired',true)),'[]'::jsonb) INTO menu FROM jsonb_array_elements(cfg->'menu') m;
   UPDATE app_config SET data=(cfg-'market')||jsonb_build_object('menu',menu,'rates',coalesce(cfg->'rates','{}'::jsonb)||jsonb_build_object('usd',0,'sar',0,'fx','{}'::jsonb)),updated_at=now() WHERE id='main';
  END IF;
 END IF;
 INSERT INTO app_config(id,data) VALUES('installation',p_settings) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated_at=now();
 INSERT INTO hotel_audit(actor_id,action,entity_id,details) VALUES(p_actor,'installation_configured','installation',jsonb_build_object('before',previous,'after',p_settings,'menuArchive',archived));
 RETURN jsonb_build_object('ok',true,'menuArchive',archived);
END $$;
REVOKE ALL ON FUNCTION public.hotel_configure_market(uuid,jsonb,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hotel_configure_market(uuid,jsonb,boolean) TO service_role;
COMMIT;
