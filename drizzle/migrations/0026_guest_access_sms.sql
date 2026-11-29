BEGIN;
CREATE FUNCTION public.hotel_room_key(p_text text) RETURNS text LANGUAGE sql IMMUTABLE STRICT AS $$ SELECT translate(lower(trim(p_text)),'۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩','01234567890123456789') $$;
CREATE UNIQUE INDEX hotel_room_login_key ON public.hotel_rooms(public.hotel_room_key(number));
CREATE TABLE public.hotel_sms_settings(id text PRIMARY KEY CHECK(id='main'),enabled boolean NOT NULL DEFAULT false,encrypted_key jsonb,line text NOT NULL DEFAULT '300088282211',guest_url text NOT NULL DEFAULT '',checkout_time time NOT NULL DEFAULT '12:00',updated_at timestamptz NOT NULL DEFAULT now());
INSERT INTO public.hotel_sms_settings(id) VALUES('main');
CREATE TABLE public.hotel_guest_access(stay_id uuid PRIMARY KEY REFERENCES public.hotel_stays(id),user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,username text NOT NULL UNIQUE,phone text NOT NULL,expires_at timestamptz NOT NULL,checkout_time time NOT NULL,revoked_at timestamptz,pending_id uuid UNIQUE,pending_secret jsonb,pin_fingerprint text,lease_id uuid,lease_until timestamptz,last_request uuid UNIQUE,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.hotel_sms_logs(id uuid PRIMARY KEY,actor_id uuid NOT NULL,kind text NOT NULL CHECK(kind IN ('test','credentials')),stay_id uuid REFERENCES public.hotel_stays(id),recipient text NOT NULL,recipient_hash text NOT NULL,state text NOT NULL CHECK(state IN ('sending','submitted','failed','unknown')),provider_id bigint,provider_code integer,delivery_state integer,created_at timestamptz NOT NULL DEFAULT now(),checked_at timestamptz);
CREATE INDEX hotel_sms_recent ON public.hotel_sms_logs(created_at DESC);
ALTER TABLE public.hotel_sms_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_guest_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_sms_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hotel_sms_settings,public.hotel_guest_access,public.hotel_sms_logs FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.hotel_sms_settings,public.hotel_guest_access,public.hotel_sms_logs TO service_role;

CREATE FUNCTION public.hotel_guest_access_valid(p_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT NOT EXISTS(SELECT 1 FROM hotel_guest_access a LEFT JOIN hotel_stays s ON s.id=a.stay_id WHERE a.user_id=p_user AND (a.revoked_at IS NOT NULL OR a.expires_at<=now() OR s.status IS DISTINCT FROM 'checked_in' OR NOT hotel_module_enabled('accommodation')))
$$;
CREATE FUNCTION public.hotel_guest_access_sync() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 UPDATE hotel_guest_access SET pending_secret=CASE WHEN NEW.status<>'checked_in' THEN NULL ELSE pending_secret END,pending_id=CASE WHEN NEW.status<>'checked_in' THEN NULL ELSE pending_id END,lease_id=CASE WHEN NEW.status<>'checked_in' THEN NULL ELSE lease_id END,lease_until=CASE WHEN NEW.status<>'checked_in' THEN NULL ELSE lease_until END,expires_at=(NEW.departure+checkout_time) AT TIME ZONE 'Asia/Tehran',revoked_at=CASE WHEN NEW.status<>'checked_in' THEN coalesce(revoked_at,now()) ELSE revoked_at END WHERE stay_id=NEW.id;
 UPDATE profiles SET room=(SELECT number FROM hotel_rooms WHERE id=NEW.room_id),active=CASE WHEN NEW.status<>'checked_in' THEN false ELSE active END WHERE id IN (SELECT user_id FROM hotel_guest_access WHERE stay_id=NEW.id);
 RETURN NEW;
END $$;
CREATE TRIGGER stay_guest_access_sync AFTER UPDATE OF status,departure,room_id ON public.hotel_stays FOR EACH ROW EXECUTE FUNCTION public.hotel_guest_access_sync();
CREATE FUNCTION public.hotel_room_guest_sync() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF EXISTS(SELECT 1 FROM profiles WHERE hotel_room_key(username)=hotel_room_key(NEW.number)) THEN RAISE EXCEPTION 'room_username_conflict';END IF;
 UPDATE profiles SET room=NEW.number WHERE id IN(SELECT a.user_id FROM hotel_guest_access a JOIN hotel_stays s ON s.id=a.stay_id WHERE s.room_id=NEW.id AND s.status='checked_in');RETURN NEW;
END $$;
CREATE TRIGGER room_guest_sync AFTER UPDATE OF number ON public.hotel_rooms FOR EACH ROW EXECUTE FUNCTION public.hotel_room_guest_sync();
CREATE FUNCTION public.hotel_expiring_order_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 PERFORM pg_advisory_xact_lock(17370421);
 IF EXISTS(SELECT 1 FROM hotel_guest_access WHERE user_id::text=NEW.data->>'guestId') AND NOT hotel_guest_access_valid((NEW.data->>'guestId')::uuid) THEN RAISE EXCEPTION 'guest_access_expired';END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER aa_expiring_order_guard BEFORE INSERT ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.hotel_expiring_order_guard();

CREATE FUNCTION public.hotel_sms_permission(p_actor uuid,p_admin boolean) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT hotel_market()->>'country'='IR' AND EXISTS(SELECT 1 FROM profiles p JOIN user_roles r ON r.user_id=p.id WHERE p.id=p_actor AND p.active AND (r.role='admin' OR (NOT p_admin AND hotel_accommodation_permission(p_actor,true))))
$$;

-- Quick check-in is one transaction: a failed room/overlap check never leaves a partial stay.
CREATE FUNCTION public.hotel_guest_quick_checkin(p_actor uuid,p_request uuid,p_data jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE old hotel_accommodation_commands; today date:=hotel_stay_today();
BEGIN
 PERFORM pg_advisory_xact_lock(17370421);PERFORM pg_advisory_xact_lock(17370424);
 IF NOT hotel_sms_permission(p_actor,false) OR NOT hotel_accommodation_permission(p_actor,true) THEN RAISE EXCEPTION 'Forbidden';END IF;
 SELECT * INTO old FROM hotel_accommodation_commands WHERE id=p_request;
 IF FOUND THEN IF old.actor_id<>p_actor OR old.action<>'quick_guest' OR old.input<>p_data THEN RAISE EXCEPTION 'idempotency_conflict';END IF;RETURN (old.result->>'id')::uuid;END IF;
 IF (p_data->>'nights')::integer NOT BETWEEN 1 AND 366 OR p_data->>'phone' !~ '^09[0-9]{9}$' THEN RAISE EXCEPTION 'invalid_input';END IF;
 PERFORM hotel_accommodation_action(p_actor,gen_random_uuid(),'save_stay',jsonb_build_object('id',p_request,'room_id',p_data->>'roomId','guest_name',p_data->>'name','phone',p_data->>'phone','party_size',(p_data->>'people')::integer,'arrival',today,'departure',today+(p_data->>'nights')::integer));
 PERFORM hotel_accommodation_action(p_actor,gen_random_uuid(),'check_in',jsonb_build_object('id',p_request,'version',1));
 INSERT INTO hotel_accommodation_commands(id,actor_id,action,input,result) VALUES(p_request,p_actor,'quick_guest',p_data,jsonb_build_object('id',p_request));
 RETURN p_request;
EXCEPTION WHEN exclusion_violation THEN RAISE EXCEPTION 'date_conflict';
END $$;

-- One pending credential operation per stay; retries recover the same Auth identity and secret.
CREATE FUNCTION public.hotel_guest_issue_begin(p_actor uuid,p_stay uuid,p_request uuid,p_lease uuid,p_phone text,p_secret jsonb,p_fingerprint text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a hotel_guest_access;s hotel_stays;cut time;auth_id uuid;room_number text;
BEGIN
 PERFORM pg_advisory_xact_lock(17370421);PERFORM pg_advisory_xact_lock(17370424);
 IF NOT hotel_sms_permission(p_actor,false) OR NOT hotel_accommodation_permission(p_actor,true) THEN RAISE EXCEPTION 'Forbidden';END IF;
 IF NOT EXISTS(SELECT 1 FROM hotel_sms_settings WHERE enabled AND encrypted_key IS NOT NULL AND guest_url<>'') THEN RAISE EXCEPTION 'sms_disabled';END IF;
 SELECT * INTO s FROM hotel_stays WHERE id=p_stay FOR UPDATE;
 SELECT checkout_time INTO cut FROM hotel_sms_settings WHERE id='main';
 IF s.id IS NULL OR s.status<>'checked_in' OR ((s.departure+cut) AT TIME ZONE 'Asia/Tehran')<=now() THEN RAISE EXCEPTION 'stay_not_active';END IF;
 IF p_phone !~ '^09[0-9]{9}$' OR p_secret IS NULL OR length(p_secret::text)>5000 THEN RAISE EXCEPTION 'invalid_input';END IF;
 SELECT * INTO a FROM hotel_guest_access WHERE stay_id=p_stay FOR UPDATE;
 SELECT number INTO room_number FROM hotel_rooms WHERE id=s.room_id;
 IF EXISTS(SELECT 1 FROM profiles WHERE hotel_room_key(username)=hotel_room_key(room_number) AND id IS DISTINCT FROM a.user_id) THEN RAISE EXCEPTION 'room_username_conflict';END IF;
 IF a.pending_id IS NULL AND EXISTS(SELECT 1 FROM hotel_guest_access ga JOIN hotel_stays gs ON gs.id=ga.stay_id WHERE gs.room_id=s.room_id AND ga.pin_fingerprint=p_fingerprint AND ga.stay_id IN (SELECT past.id FROM hotel_stays past WHERE past.room_id=s.room_id ORDER BY past.created_at DESC LIMIT 10)) THEN RAISE EXCEPTION 'pin_collision';END IF;
 IF a.last_request=p_request THEN RETURN jsonb_build_object('done',true);END IF;
 IF a.pending_id IS NOT NULL AND a.pending_id<>p_request THEN RAISE EXCEPTION 'resume_pending';END IF;
 IF a.lease_until>now() THEN RAISE EXCEPTION 'operation_busy';END IF;
 IF a.pending_id IS NOT NULL AND a.phone<>p_phone THEN RAISE EXCEPTION 'idempotency_conflict';END IF;
 IF a.pending_id IS NULL AND EXISTS(SELECT 1 FROM hotel_sms_logs WHERE stay_id=p_stay AND created_at>now()-interval '1 minute') THEN RAISE EXCEPTION 'sms_rate_limit';END IF;
 INSERT INTO hotel_guest_access(stay_id,username,phone,expires_at,checkout_time,pending_id,pending_secret,pin_fingerprint,lease_id,lease_until)
 VALUES(p_stay,'g-'||replace(p_stay::text,'-',''),p_phone,(s.departure+cut) AT TIME ZONE 'Asia/Tehran',cut,p_request,p_secret,p_fingerprint,p_lease,now()+interval '90 seconds')
 ON CONFLICT(stay_id) DO UPDATE SET phone=excluded.phone,pending_id=excluded.pending_id,pending_secret=coalesce(hotel_guest_access.pending_secret,excluded.pending_secret),pin_fingerprint=CASE WHEN hotel_guest_access.pending_id IS NULL THEN excluded.pin_fingerprint ELSE hotel_guest_access.pin_fingerprint END,lease_id=p_lease,lease_until=excluded.lease_until RETURNING * INTO a;
 SELECT id INTO auth_id FROM auth.users WHERE email=a.username||'@accounts.hotel.internal' AND raw_user_meta_data->>'ely_stay'=p_stay::text;
 RETURN to_jsonb(a)||jsonb_build_object('auth_id',auth_id,'guest_name',s.guest_name,'room',room_number);
END $$;
CREATE FUNCTION public.hotel_guest_issue_finish(p_actor uuid,p_stay uuid,p_request uuid,p_lease uuid,p_user uuid,p_complete boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a hotel_guest_access;s hotel_stays;
BEGIN
 PERFORM pg_advisory_xact_lock(17370421);PERFORM pg_advisory_xact_lock(17370424);
 IF NOT hotel_sms_permission(p_actor,false) OR NOT hotel_accommodation_permission(p_actor,true) THEN RAISE EXCEPTION 'Forbidden';END IF;
 SELECT * INTO a FROM hotel_guest_access WHERE stay_id=p_stay FOR UPDATE;
 IF a.pending_id IS DISTINCT FROM p_request OR a.lease_id IS DISTINCT FROM p_lease OR a.lease_until<=now() THEN RAISE EXCEPTION 'operation_busy';END IF;
 SELECT * INTO s FROM hotel_stays WHERE id=p_stay;
 IF s.status<>'checked_in' OR a.expires_at<=now() THEN RAISE EXCEPTION 'stay_not_active';END IF;
 IF NOT EXISTS(SELECT 1 FROM auth.users WHERE id=p_user AND email=a.username||'@accounts.hotel.internal' AND raw_user_meta_data->>'ely_stay'=p_stay::text) OR EXISTS(SELECT 1 FROM user_roles WHERE user_id=p_user AND role<>'guest') THEN RAISE EXCEPTION 'Forbidden';END IF;
 IF NOT p_complete THEN
  INSERT INTO profiles(id,username,display_name,language,room,active,must_change_password,valid_after) VALUES(p_user,a.username,s.guest_name,'fa',(SELECT number FROM hotel_rooms WHERE id=s.room_id),true,false,date_trunc('second',now()))
  ON CONFLICT(id) DO UPDATE SET display_name=excluded.display_name,room=excluded.room,active=true,must_change_password=false,valid_after=excluded.valid_after;
  INSERT INTO user_roles(user_id,role) VALUES(p_user,'guest') ON CONFLICT(user_id) DO NOTHING;
  UPDATE hotel_guest_access SET user_id=p_user,revoked_at=NULL WHERE stay_id=p_stay;
 ELSE
  IF NOT EXISTS(SELECT 1 FROM hotel_sms_logs WHERE id=p_request AND state<>'sending') THEN RAISE EXCEPTION 'operation_busy';END IF;
  UPDATE hotel_guest_access SET last_request=p_request,pending_id=NULL,pending_secret=NULL,lease_id=NULL,lease_until=NULL WHERE stay_id=p_stay;
  INSERT INTO hotel_audit(actor_id,action,entity_id,details) VALUES(p_actor,'guest_access_issued',p_user::text,jsonb_build_object('stayId',p_stay,'expiresAt',a.expires_at,'smsId',p_request));
 END IF;
 RETURN jsonb_build_object('username',(SELECT number FROM hotel_rooms WHERE id=s.room_id),'expires_at',a.expires_at);
END $$;
CREATE FUNCTION public.hotel_guest_access_revoke(p_actor uuid,p_stay uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 PERFORM pg_advisory_xact_lock(17370421);PERFORM pg_advisory_xact_lock(17370424);
 IF NOT hotel_sms_permission(p_actor,false) OR NOT hotel_accommodation_permission(p_actor,true) THEN RAISE EXCEPTION 'Forbidden';END IF;
 IF EXISTS(SELECT 1 FROM hotel_guest_access WHERE stay_id=p_stay AND lease_until>now()) THEN RAISE EXCEPTION 'operation_busy';END IF;
 UPDATE hotel_guest_access SET revoked_at=now(),pending_id=NULL,pending_secret=NULL,lease_id=NULL,lease_until=NULL WHERE stay_id=p_stay;
 UPDATE profiles SET active=false,valid_after=now() WHERE id IN(SELECT user_id FROM hotel_guest_access WHERE stay_id=p_stay);
 INSERT INTO hotel_audit(actor_id,action,entity_id) VALUES(p_actor,'guest_access_revoked',p_stay::text);
END $$;
CREATE FUNCTION public.hotel_sms_claim(p_actor uuid,p_id uuid,p_kind text,p_stay uuid,p_phone text,p_hash text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE previous hotel_sms_logs;
BEGIN
 PERFORM pg_advisory_xact_lock(17370426);
 IF NOT hotel_sms_permission(p_actor,p_kind='test') THEN RAISE EXCEPTION 'Forbidden';END IF;
 SELECT * INTO previous FROM hotel_sms_logs WHERE id=p_id;
 IF FOUND THEN
  IF previous.kind<>p_kind OR previous.stay_id IS DISTINCT FROM p_stay OR previous.recipient_hash<>p_hash THEN RAISE EXCEPTION 'idempotency_conflict';END IF;
  UPDATE hotel_sms_logs SET state='unknown' WHERE id=p_id AND state='sending' AND created_at<now()-interval '45 seconds';
  RETURN false;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM hotel_sms_settings WHERE enabled AND encrypted_key IS NOT NULL) THEN RAISE EXCEPTION 'sms_disabled';END IF;
 IF p_kind='credentials' AND NOT EXISTS(SELECT 1 FROM hotel_guest_access a JOIN hotel_stays s ON s.id=a.stay_id WHERE a.stay_id=p_stay AND a.pending_id=p_id AND a.user_id IS NOT NULL AND a.revoked_at IS NULL AND a.expires_at>now() AND s.status='checked_in' AND a.phone=p_phone) THEN RAISE EXCEPTION 'stay_not_active';END IF;
 IF EXISTS(SELECT 1 FROM hotel_sms_logs WHERE recipient_hash=p_hash AND created_at>now()-interval '1 minute') OR (SELECT count(*) FROM hotel_sms_logs WHERE actor_id=p_actor AND created_at>now()-interval '1 hour')>=60 THEN RAISE EXCEPTION 'sms_rate_limit';END IF;
 INSERT INTO hotel_sms_logs(id,actor_id,kind,stay_id,recipient,recipient_hash,state) VALUES(p_id,p_actor,p_kind,p_stay,left(p_phone,4)||'***'||right(p_phone,4),p_hash,'sending');RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.hotel_guest_access_valid(uuid),public.hotel_guest_access_sync(),public.hotel_room_guest_sync(),public.hotel_expiring_order_guard(),public.hotel_sms_permission(uuid,boolean),public.hotel_guest_quick_checkin(uuid,uuid,jsonb),public.hotel_guest_issue_begin(uuid,uuid,uuid,uuid,text,jsonb,text),public.hotel_guest_issue_finish(uuid,uuid,uuid,uuid,uuid,boolean),public.hotel_guest_access_revoke(uuid,uuid),public.hotel_sms_claim(uuid,uuid,text,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hotel_guest_access_valid(uuid),public.hotel_sms_permission(uuid,boolean),public.hotel_guest_quick_checkin(uuid,uuid,jsonb),public.hotel_guest_issue_begin(uuid,uuid,uuid,uuid,text,jsonb,text),public.hotel_guest_issue_finish(uuid,uuid,uuid,uuid,uuid,boolean),public.hotel_guest_access_revoke(uuid,uuid),public.hotel_sms_claim(uuid,uuid,text,uuid,text,text) TO service_role;

CREATE FUNCTION public.hotel_room_login(p_room text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a hotel_guest_access;n integer;
BEGIN
 SELECT ga.* INTO a FROM hotel_guest_access ga JOIN hotel_stays s ON s.id=ga.stay_id JOIN hotel_rooms r ON r.id=s.room_id JOIN profiles p ON p.id=ga.user_id WHERE hotel_room_key(r.number)=hotel_room_key(p_room) AND s.status='checked_in' AND p.active AND ga.revoked_at IS NULL AND ga.expires_at>now() AND hotel_module_enabled('accommodation');
 IF a.user_id IS NULL THEN RETURN NULL;END IF;
 INSERT INTO hotel_login_limits(key,attempts) VALUES('room-pin:'||a.user_id::text,1) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN hotel_login_limits.window_start<now()-interval '15 minutes' THEN 1 ELSE hotel_login_limits.attempts+1 END,window_start=CASE WHEN hotel_login_limits.window_start<now()-interval '15 minutes' THEN now() ELSE hotel_login_limits.window_start END RETURNING attempts INTO n;
 IF n>5 THEN RETURN jsonb_build_object('blocked',true);END IF;
 RETURN jsonb_build_object('username',a.username,'stay_id',a.stay_id,'user_id',a.user_id);
END $$;
REVOKE ALL ON FUNCTION public.hotel_room_login(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hotel_room_login(text) TO service_role;
-- Many hotel guests share one NAT address; the room-specific five-attempt limit remains strict.
CREATE OR REPLACE FUNCTION public.hotel_login_ip_attempt(p_key text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE n integer;
BEGIN
 INSERT INTO hotel_login_limits(key,attempts) VALUES('ip:'||p_key,1) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN hotel_login_limits.window_start<now()-interval '15 minutes' THEN 1 ELSE hotel_login_limits.attempts+1 END,window_start=CASE WHEN hotel_login_limits.window_start<now()-interval '15 minutes' THEN now() ELSE hotel_login_limits.window_start END RETURNING attempts INTO n;
 RETURN n<=200;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
