BEGIN;
CREATE FUNCTION public.hotel_market_write_lock() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(17370421);
 IF TG_TABLE_NAME='app_config' THEN
  IF TG_OP='DELETE' AND OLD.id IN ('installation','installation_acl') THEN RAISE EXCEPTION 'protected_installation_config'; END IF;
  IF TG_OP<>'DELETE' AND NEW.id='main' AND NEW.data->'market'->>'country' IS NOT NULL AND NEW.data->'market'->>'country' IS DISTINCT FROM public.hotel_market()->>'country' THEN RAISE EXCEPTION 'installation_changed_reload'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER aa_order_market_lock BEFORE INSERT ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.hotel_market_write_lock();
CREATE TRIGGER aa_config_market_lock BEFORE INSERT OR UPDATE OR DELETE ON public.app_config FOR EACH ROW EXECUTE FUNCTION public.hotel_market_write_lock();
COMMIT;
