BEGIN;
CREATE FUNCTION public.hotel_save_rates(p_actor uuid,p_rates jsonb,p_country text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cfg jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(17370421);
 IF NOT EXISTS(SELECT 1 FROM profiles p JOIN user_roles r ON r.user_id=p.id WHERE p.id=p_actor AND p.active AND r.role='admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF public.hotel_market()->>'country'<>p_country THEN RAISE EXCEPTION 'installation_changed_reload'; END IF;
 IF (p_rates->>'usd')::numeric<=0 OR (p_rates->>'sar')::numeric<=0 THEN RAISE EXCEPTION 'invalid_rates'; END IF;
 SELECT data INTO cfg FROM app_config WHERE id='main' FOR UPDATE;
 UPDATE app_config SET data=jsonb_set(cfg,'{rates}',coalesce(cfg->'rates','{}'::jsonb)||p_rates||jsonb_build_object('updatedAt',now())),updated_at=now() WHERE id='main';
 INSERT INTO hotel_audit(actor_id,action,entity_id,details) VALUES(p_actor,'exchange_rates_updated','main',jsonb_build_object('country',p_country));
END $$;
REVOKE ALL ON FUNCTION public.hotel_save_rates(uuid,jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hotel_save_rates(uuid,jsonb,text) TO service_role;
COMMIT;
