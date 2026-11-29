ALTER TABLE public.hotel_sms_settings ADD COLUMN IF NOT EXISTS checkin_time time NOT NULL DEFAULT '14:00';
CREATE TABLE IF NOT EXISTS public.hotel_reception_notes(
 id uuid PRIMARY KEY, body text NOT NULL CHECK(length(body) BETWEEN 1 AND 600),
 due_at timestamptz NOT NULL, room_id uuid REFERENCES public.hotel_rooms(id),
 created_by uuid NOT NULL, done_at timestamptz);
ALTER TABLE public.hotel_reception_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hotel_reception_notes FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.hotel_reception_notes TO service_role;
CREATE OR REPLACE FUNCTION public.hotel_local_zone() RETURNS text LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT CASE WHEN hotel_market()->>'country'='TR' THEN 'Europe/Istanbul' ELSE 'Asia/Tehran' END $$;
DO $desk$
DECLARE def text; sig regprocedure;
BEGIN
 FOREACH sig IN ARRAY ARRAY['hotel_guest_issue_begin(uuid,uuid,uuid,uuid,text,jsonb,text)'::regprocedure,'hotel_guest_issue_finish(uuid,uuid,uuid,uuid,uuid,boolean)'::regprocedure] LOOP
 def:=pg_get_functiondef(sig);
 def:=replace(def,'FUNCTION public.hotel_guest_issue_', 'FUNCTION public.hotel_manual_issue_');
 def:=replace(def,'NOT hotel_sms_permission(p_actor,false) OR ','');
 def:=replace(def,'IF NOT EXISTS(SELECT 1 FROM hotel_sms_settings WHERE enabled AND encrypted_key IS NOT NULL AND guest_url<>'''')','IF false');
 def:=replace(def,'p_phone !~ ''^09[0-9]{9}$'' OR ','');
 def:=replace(def,'IF NOT EXISTS(SELECT 1 FROM hotel_sms_logs WHERE id=p_request AND state<>''sending'')','IF false');
 def:=replace(def,'''smsId'',p_request','''delivery'',''manual''');
 def:=replace(def,'''Asia/Tehran''','hotel_local_zone()');
 EXECUTE def;
 END LOOP;
 EXECUTE replace(pg_get_functiondef('hotel_guest_access_sync()'::regprocedure),'''Asia/Tehran''','hotel_local_zone()');
END $desk$;
REVOKE ALL ON FUNCTION public.hotel_manual_issue_begin(uuid,uuid,uuid,uuid,text,jsonb,text), public.hotel_manual_issue_finish(uuid,uuid,uuid,uuid,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hotel_manual_issue_begin(uuid,uuid,uuid,uuid,text,jsonb,text), public.hotel_manual_issue_finish(uuid,uuid,uuid,uuid,uuid,boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.hotel_reception_desk(actor uuid, op text, data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE zone text:=hotel_local_zone(); cfg hotel_sms_settings;
BEGIN
 IF NOT hotel_accommodation_permission(actor,true) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF op='hours' THEN
  IF NOT EXISTS(SELECT FROM user_roles WHERE user_id=actor AND role='admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  UPDATE hotel_sms_settings SET checkin_time=(data->>'arrival')::time,checkout_time=(data->>'departure')::time WHERE id='main';
  UPDATE hotel_guest_access a SET checkout_time=c.checkout_time, expires_at=(s.departure+c.checkout_time) AT TIME ZONE zone FROM hotel_stays s,hotel_sms_settings c WHERE s.id=a.stay_id AND s.status='checked_in' AND c.id='main';
 ELSIF op='note' THEN
  INSERT INTO hotel_reception_notes(id,body,due_at,room_id,created_by) VALUES ((data->>'id')::uuid,trim(data->>'body'),(data->>'due')::timestamp AT TIME ZONE zone,(data->>'room')::uuid,actor) ON CONFLICT(id) DO NOTHING;
 ELSIF op='done' THEN
  UPDATE hotel_reception_notes SET done_at=now() WHERE id=(data->>'id')::uuid AND done_at IS NULL;
 ELSIF op<>'desk' THEN RAISE EXCEPTION 'invalid_input'; END IF;
 SELECT * INTO STRICT cfg FROM hotel_sms_settings WHERE id='main';
 RETURN jsonb_build_object('arrival',to_char(cfg.checkin_time,'HH24:MI'),'departure',to_char(cfg.checkout_time,'HH24:MI'),
 'notes',coalesce((SELECT jsonb_agg(jsonb_build_object('id',n.id,'body',body,'room',r.number,'due',due_at,'dueNow',due_at<=now()) ORDER BY due_at) FROM hotel_reception_notes n LEFT JOIN hotel_rooms r ON r.id=n.room_id WHERE done_at IS NULL),'[]'::jsonb),
 'overdue',coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'room',r.number,'date',s.departure)) FROM hotel_stays s JOIN hotel_rooms r ON r.id=s.room_id WHERE s.status='checked_in' AND (s.departure+cfg.checkout_time) AT TIME ZONE zone<=now()),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.hotel_reception_desk(uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hotel_reception_desk(uuid,text,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';

DO $guard$
DECLARE def text:=pg_get_functiondef('hotel_ticket_snapshot()'::regprocedure);
BEGIN
 IF position('IF m IS NULL THEN' IN def)>0 THEN
 EXECUTE replace(def,'IF m IS NULL THEN','IF m IS NULL OR coalesce((m->>''removed'')::boolean,false) OR NOT coalesce((m->>''active'')::boolean,true) THEN');
 END IF;
END $guard$;
