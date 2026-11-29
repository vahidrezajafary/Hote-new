-- Market metadata is additive. Existing amounts remain integer tomans.
-- All changes are tested on an isolated restore before deployment.
BEGIN;
CREATE OR REPLACE FUNCTION public.hotel_market() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce((SELECT data FROM public.app_config WHERE id='installation'),
 '{"country":"IR","staffLanguage":"fa","calendar":"persian","dayCutoffMinutes":0}'::jsonb);
$$;
REVOKE ALL ON FUNCTION public.hotel_market() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hotel_market() TO service_role;

CREATE OR REPLACE FUNCTION public.hotel_guard_market() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
DECLARE previous text; target text;
BEGIN
 IF NEW.id<>'installation' THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(17370421);
 target:=NEW.data->>'country';
 IF target IS NULL OR target NOT IN ('IR','TR') OR coalesce(NEW.data->>'staffLanguage','') NOT IN ('fa','tr','en') OR coalesce(NEW.data->>'calendar','') NOT IN ('persian','gregory') OR coalesce(NEW.data->>'dayCutoffMinutes','') !~ '^\d{1,3}$' OR (NEW.data->>'dayCutoffMinutes')::int>720 THEN RAISE EXCEPTION 'invalid_market'; END IF;
 previous:=CASE WHEN TG_OP='UPDATE' THEN coalesce(OLD.data->>'country','IR') ELSE 'IR' END;
 IF previous<>target THEN
   IF EXISTS(SELECT 1 FROM public.tickets) OR EXISTS(SELECT 1 FROM public.hotel_shifts) OR EXISTS(SELECT 1 FROM public.hotel_payments) THEN RAISE EXCEPTION 'market_locked_by_history'; END IF;
   IF EXISTS(SELECT 1 FROM public.app_config c CROSS JOIN LATERAL jsonb_array_elements(c.data->'menu') m WHERE c.id='main' AND (m->>'price')::numeric<>0) THEN RAISE EXCEPTION 'market_requires_repricing'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER installation_guard BEFORE INSERT OR UPDATE ON public.app_config FOR EACH ROW EXECUTE FUNCTION public.hotel_guard_market();
INSERT INTO public.app_config(id,data) VALUES('installation','{"country":"IR","staffLanguage":"fa","calendar":"persian","dayCutoffMinutes":0}'::jsonb) ON CONFLICT(id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.hotel_stamp_market() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
DECLARE m jsonb; code text; scale int;
BEGIN
 IF TG_OP='INSERT' THEN
   PERFORM pg_advisory_xact_lock(17370421);
   m:=public.hotel_market(); code:=CASE WHEN m->>'country'='TR' THEN 'TRY' ELSE 'IRT' END; scale:=CASE WHEN code='TRY' THEN 2 ELSE 0 END;
   NEW.data:=NEW.data||jsonb_build_object('currency',code,'moneyScale',scale);
 ELSE
   IF NEW.data->'currency' IS DISTINCT FROM OLD.data->'currency' OR NEW.data->'moneyScale' IS DISTINCT FROM OLD.data->'moneyScale' THEN RAISE EXCEPTION 'immutable_order_currency'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER zz_order_market BEFORE INSERT OR UPDATE ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.hotel_stamp_market();

CREATE OR REPLACE FUNCTION public.hotel_shift_work_date() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
DECLARE m jsonb; zone text; local_stamp timestamp; cutoff int;
BEGIN
 PERFORM pg_advisory_xact_lock(17370421);
 m:=public.hotel_market(); zone:=CASE WHEN m->>'country'='TR' THEN 'Europe/Istanbul' ELSE 'Asia/Tehran' END;
 cutoff:=(m->>'dayCutoffMinutes')::int;
 local_stamp:=now() AT TIME ZONE zone;
 NEW.work_date:=local_stamp::date - CASE WHEN extract(hour FROM local_stamp)*60+extract(minute FROM local_stamp)<cutoff THEN 1 ELSE 0 END;
 RETURN NEW;
END $$;
CREATE TRIGGER shift_market_date BEFORE INSERT ON public.hotel_shifts FOR EACH ROW EXECUTE FUNCTION public.hotel_shift_work_date();
COMMIT;

