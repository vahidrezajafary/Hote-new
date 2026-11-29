BEGIN;
ALTER TABLE public.hotel_stays
 ADD COLUMN nightly_rate bigint CHECK(nightly_rate BETWEEN 0 AND 1000000000000),
 ADD COLUMN paid_amount bigint NOT NULL DEFAULT 0 CHECK(paid_amount BETWEEN 0 AND 1000000000000),
 ADD COLUMN billing_currency text CHECK(billing_currency IN ('TRY','IRT'));
CREATE TABLE public.hotel_stay_payment_adjustments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 stay_id uuid NOT NULL REFERENCES public.hotel_stays(id),
 request_id uuid NOT NULL UNIQUE,
 actor_id uuid NOT NULL,
 previous_amount bigint NOT NULL,
 new_amount bigint NOT NULL,
 currency text NOT NULL CHECK(currency IN ('TRY','IRT')),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.hotel_stay_payment_adjustments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hotel_stay_payment_adjustments FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.hotel_stay_payment_adjustments TO service_role;
ALTER FUNCTION public.hotel_accommodation_action(uuid,uuid,text,jsonb) RENAME TO hotel_accommodation_action_before_billing;
REVOKE ALL ON FUNCTION public.hotel_accommodation_action_before_billing(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.hotel_accommodation_action(p_actor uuid,p_request uuid,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE s hotel_stays; previous hotel_accommodation_commands; result jsonb; ident uuid;
 rate bigint; paid bigint; old_paid bigint; currency text; before_data jsonb;
BEGIN
 IF p_action NOT IN ('save_stay','save_billing') THEN
  RETURN hotel_accommodation_action_before_billing(p_actor,p_request,p_action,p_data);
 END IF;
 PERFORM pg_advisory_xact_lock(17370421); PERFORM pg_advisory_xact_lock(17370424);
 IF NOT hotel_accommodation_permission(p_actor,true) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF p_request IS NULL OR p_data IS NULL OR jsonb_typeof(p_data)<>'object' OR length(p_data::text)>12000 THEN RAISE EXCEPTION 'invalid_input'; END IF;
 SELECT * INTO previous FROM hotel_accommodation_commands WHERE id=p_request;
 IF FOUND THEN
  IF previous.actor_id<>p_actor OR previous.action<>p_action OR previous.input<>p_data THEN RAISE EXCEPTION 'idempotency_conflict'; END IF;
  RETURN previous.result;
 END IF;
 ident=(p_data->>'id')::uuid;
 SELECT * INTO s FROM hotel_stays WHERE id=ident FOR UPDATE;
 before_data=to_jsonb(s); old_paid=coalesce(s.paid_amount,0);
 IF p_action='save_billing' AND (s.id IS NULL OR s.version IS DISTINCT FROM (p_data->>'version')::integer) THEN RAISE EXCEPTION 'version_conflict'; END IF;
 IF p_data ? 'nightly_rate' AND (p_data->>'nightly_rate' IS NULL OR p_data->>'nightly_rate' !~ '^[0-9]{1,13}$') THEN RAISE EXCEPTION 'invalid_amount'; END IF;
 IF p_data ? 'paid_amount' AND (p_data->>'paid_amount' IS NULL OR p_data->>'paid_amount' !~ '^[0-9]{1,13}$') THEN RAISE EXCEPTION 'invalid_amount'; END IF;
 rate=CASE WHEN p_data ? 'nightly_rate' THEN (p_data->>'nightly_rate')::bigint ELSE s.nightly_rate END;
 paid=CASE WHEN p_data ? 'paid_amount' THEN (p_data->>'paid_amount')::bigint ELSE old_paid END;
 IF rate>1000000000000 OR paid>1000000000000 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
 currency=coalesce(s.billing_currency,CASE WHEN hotel_market()->>'country'='TR' THEN 'TRY' ELSE 'IRT' END);
 IF p_action='save_stay' THEN
  result=hotel_accommodation_action_before_billing(p_actor,p_request,p_action,p_data);
  UPDATE hotel_stays SET nightly_rate=rate,paid_amount=paid,billing_currency=currency WHERE id=ident;
 ELSE
  UPDATE hotel_stays SET nightly_rate=rate,paid_amount=paid,billing_currency=currency,version=version+1,updated_at=now() WHERE id=ident;
  result=jsonb_build_object('id',ident,'ok',true);
  INSERT INTO hotel_accommodation_events(actor_id,action,entity_id,details) VALUES(p_actor,p_action,ident::text,jsonb_build_object('before',before_data,'input',p_data));
  INSERT INTO hotel_accommodation_commands(id,actor_id,action,input,result) VALUES(p_request,p_actor,p_action,p_data,result);
 END IF;
 IF paid<>old_paid THEN
  INSERT INTO hotel_stay_payment_adjustments(stay_id,request_id,actor_id,previous_amount,new_amount,currency) VALUES(ident,p_request,p_actor,old_paid,paid,currency);
 END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.hotel_accommodation_action(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hotel_accommodation_action(uuid,uuid,text,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
