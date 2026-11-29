BEGIN;
CREATE FUNCTION public.hotel_validate_menu_money() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE item jsonb; amount numeric;
BEGIN
 IF NEW.id<>'main' THEN RETURN NEW; END IF;
 FOR item IN SELECT * FROM jsonb_array_elements(coalesce(NEW.data->'menu','[]'::jsonb)) LOOP
  IF jsonb_typeof(item->'price') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'invalid_menu_amount'; END IF;
  amount:=(item->>'price')::numeric;
  IF amount<0 OR amount>999999999 OR amount<>trunc(amount) THEN RAISE EXCEPTION 'invalid_menu_amount'; END IF;
  IF coalesce((item->>'active')::boolean,true) AND coalesce((item->>'priceReviewRequired')::boolean,false) THEN RAISE EXCEPTION 'price_review_required'; END IF;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER menu_money_validation BEFORE INSERT OR UPDATE ON public.app_config FOR EACH ROW EXECUTE FUNCTION public.hotel_validate_menu_money();
COMMIT;
