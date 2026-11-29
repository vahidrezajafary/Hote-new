BEGIN;
DO $$
DECLARE actor uuid; r uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); cmd uuid:=gen_random_uuid(); d date:=hotel_stay_today(); p jsonb; n integer; result jsonb;
BEGIN
 SELECT (data->'userIds'->>0)::uuid INTO actor FROM app_config WHERE id='installation_acl';
 IF actor IS NULL THEN RAISE EXCEPTION 'missing_test_actor'; END IF;
 PERFORM hotel_accommodation_action(actor,gen_random_uuid(),'save_room',jsonb_build_object('id',r,'number','QA-BILLING','capacity',6,'condition','ready','active',true));
 p=jsonb_build_object('id',s,'room_id',r,'guest_name','Billing test','party_size',4,'arrival',d,'departure',d+3,'nightly_rate',15000,'paid_amount',20000);
 PERFORM hotel_accommodation_action(actor,cmd,'save_stay',p);
 PERFORM hotel_accommodation_action(actor,cmd,'save_stay',p);
 IF NOT EXISTS(SELECT 1 FROM hotel_stays WHERE id=s AND nightly_rate*(departure-arrival)-paid_amount=25000) THEN RAISE EXCEPTION 'incorrect_balance'; END IF;
 SELECT count(*) INTO n FROM hotel_stay_payment_adjustments WHERE stay_id=s;
 IF n<>1 THEN RAISE EXCEPTION 'duplicate_payment_on_retry'; END IF;
 PERFORM hotel_accommodation_action(actor,gen_random_uuid(),'check_in',jsonb_build_object('id',s,'version',1));
 p=jsonb_build_object('id',s,'version',2,'nightly_rate',16000,'paid_amount',50000);
 PERFORM hotel_accommodation_action(actor,gen_random_uuid(),'save_billing',p);
 IF NOT EXISTS(SELECT 1 FROM hotel_stays WHERE id=s AND version=3 AND nightly_rate*(departure-arrival)-paid_amount=-2000) THEN RAISE EXCEPTION 'credit_or_version_failed'; END IF;
 BEGIN
  PERFORM hotel_accommodation_action(actor,gen_random_uuid(),'save_billing',p);
  RAISE EXCEPTION 'accepted_stale_update';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'version_conflict' THEN RAISE; END IF; END;
 BEGIN
  PERFORM hotel_accommodation_action(actor,gen_random_uuid(),'save_billing',jsonb_build_object('id',s,'version',3,'paid_amount',-1));
  RAISE EXCEPTION 'accepted_negative_amount';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'invalid_amount' THEN RAISE; END IF; END;
 BEGIN
  PERFORM hotel_accommodation_action(gen_random_uuid(),gen_random_uuid(),'save_billing',jsonb_build_object('id',s,'version',3,'paid_amount',0));
  RAISE EXCEPTION 'accepted_unauthorized_actor';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Forbidden' THEN RAISE; END IF; END;
 PERFORM hotel_accommodation_action(actor,gen_random_uuid(),'check_out',jsonb_build_object('id',s,'version',3));
 IF EXISTS(SELECT 1 FROM hotel_stays WHERE id=s AND status='checked_in') THEN RAISE EXCEPTION 'early_checkout_still_active'; END IF;
 IF NOT EXISTS(SELECT 1 FROM hotel_stays WHERE id=s AND status='checked_out' AND paid_amount=50000) THEN RAISE EXCEPTION 'lost_checkout_history'; END IF;
 result=hotel_accommodation_snapshot(actor,d,d+7);
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(result->'stays') x WHERE x->>'id'=s::text AND (x->>'nightly_rate')::bigint=16000) THEN RAISE EXCEPTION 'billing_not_in_snapshot'; END IF;
 RAISE NOTICE 'PASS rates, totals, credit, retry, concurrency, permissions, early checkout and snapshot';
END $$;
ROLLBACK;
