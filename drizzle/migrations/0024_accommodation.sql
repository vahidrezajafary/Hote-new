BEGIN;
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;
SET LOCAL search_path=public,extensions;
CREATE TABLE public.hotel_rooms (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),number text NOT NULL CHECK(length(number) BETWEEN 1 AND 30),floor text NOT NULL DEFAULT '' CHECK(length(floor)<=30),room_type text NOT NULL DEFAULT '' CHECK(length(room_type)<=80),capacity integer NOT NULL CHECK(capacity BETWEEN 1 AND 20),condition text NOT NULL DEFAULT 'ready' CHECK(condition IN ('ready','dirty','maintenance')),active boolean NOT NULL DEFAULT true,note text NOT NULL DEFAULT '' CHECK(length(note)<=500),version integer NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX hotel_room_number_unique ON public.hotel_rooms(lower(trim(number)));
CREATE TABLE public.hotel_stays (
 id uuid PRIMARY KEY,code bigint GENERATED ALWAYS AS IDENTITY UNIQUE,room_id uuid NOT NULL REFERENCES public.hotel_rooms(id),guest_name text NOT NULL CHECK(length(trim(guest_name)) BETWEEN 2 AND 100),phone text NOT NULL DEFAULT '' CHECK(length(phone)<=40),party_size integer NOT NULL CHECK(party_size BETWEEN 1 AND 20),arrival date NOT NULL,departure date NOT NULL,status text NOT NULL DEFAULT 'reserved' CHECK(status IN ('reserved','checked_in','checked_out','cancelled','no_show')),checked_in_at timestamptz,checked_out_at timestamptz,note text NOT NULL DEFAULT '' CHECK(length(note)<=2000),version integer NOT NULL DEFAULT 1,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),CHECK(departure>arrival AND departure<=arrival+366)
);
CREATE UNIQUE INDEX hotel_one_active_stay_per_room ON public.hotel_stays(room_id) WHERE status='checked_in';
CREATE INDEX hotel_stay_dates ON public.hotel_stays(arrival,departure);
CREATE TABLE public.hotel_room_allocations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),stay_id uuid NOT NULL REFERENCES public.hotel_stays(id),room_id uuid NOT NULL REFERENCES public.hotel_rooms(id),starts_on date NOT NULL,ends_on date NOT NULL,state text NOT NULL CHECK(state IN ('reserved','in_house','closed','released')),CHECK(ends_on>=starts_on),
 EXCLUDE USING gist (room_id WITH =,daterange(starts_on,ends_on,'[)') WITH &&) WHERE (state IN ('reserved','in_house'))
);
CREATE TABLE public.hotel_housekeeping_tasks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),room_id uuid NOT NULL REFERENCES public.hotel_rooms(id),status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_progress','done','cancelled')),assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,note text NOT NULL DEFAULT '' CHECK(length(note)<=500),version integer NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now(),started_at timestamptz,finished_at timestamptz
);
CREATE UNIQUE INDEX hotel_one_open_cleaning_task ON public.hotel_housekeeping_tasks(room_id) WHERE status IN ('pending','in_progress');
CREATE TABLE public.hotel_accommodation_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),actor_id uuid NOT NULL,action text NOT NULL,entity_id text NOT NULL,details jsonb NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.hotel_accommodation_commands(id uuid PRIMARY KEY,actor_id uuid NOT NULL,action text NOT NULL,input jsonb NOT NULL,result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.hotel_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_stays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_room_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_housekeeping_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_accommodation_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_accommodation_commands ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hotel_rooms,public.hotel_stays,public.hotel_room_allocations,public.hotel_housekeeping_tasks,public.hotel_accommodation_events,public.hotel_accommodation_commands FROM anon,authenticated;
GRANT ALL ON public.hotel_rooms,public.hotel_stays,public.hotel_room_allocations,public.hotel_housekeeping_tasks,public.hotel_accommodation_events,public.hotel_accommodation_commands TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.hotel_stays_code_seq TO service_role;
CREATE FUNCTION public.hotel_stay_today() RETURNS date LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT (now() AT TIME ZONE CASE WHEN hotel_market()->>'country'='TR' THEN 'Europe/Istanbul' ELSE 'Asia/Tehran' END)::date $$;
CREATE FUNCTION public.hotel_accommodation_permission(p_actor uuid,p_manage boolean) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT hotel_module_enabled('accommodation') AND EXISTS(SELECT 1 FROM profiles p JOIN user_roles r ON r.user_id=p.id WHERE p.id=p_actor AND p.active AND (r.role='admin' OR (r.role IN ('department_manager','staff') AND EXISTS(SELECT 1 FROM app_config c CROSS JOIN LATERAL jsonb_array_elements(c.data->'depts') d WHERE c.id='main' AND d->>'id'=p.dept_id AND coalesce((d->>'active')::boolean,true) AND hotel_module_enabled(d->>'kind') AND (d->>'kind'='reception' OR (NOT p_manage AND d->>'kind'='housekeeping'))))))
$$;
CREATE FUNCTION public.hotel_enqueue_cleaning(p_room uuid,p_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 UPDATE hotel_rooms SET condition='dirty',version=version+1,updated_at=now() WHERE id=p_room AND condition<>'maintenance';
 IF hotel_module_enabled('housekeeping') THEN INSERT INTO hotel_housekeeping_tasks(room_id,note) VALUES(p_room,left(p_note,500)) ON CONFLICT(room_id) WHERE status IN ('pending','in_progress') DO NOTHING; END IF;
END $$;
CREATE FUNCTION public.hotel_protect_active_stays() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NEW.id='installation_business' AND NOT (NEW.data->'modules' ? 'accommodation') AND EXISTS(SELECT 1 FROM hotel_stays WHERE status IN ('reserved','checked_in')) THEN RAISE EXCEPTION 'stay_in_progress'; END IF;
 IF NEW.id='installation_business' AND NOT (NEW.data->'modules' ? 'housekeeping') AND EXISTS(SELECT 1 FROM hotel_housekeeping_tasks WHERE status='in_progress') THEN RAISE EXCEPTION 'cleaning_in_progress'; END IF;
 IF NEW.id='installation' AND NEW.data->>'country' IS DISTINCT FROM coalesce(OLD.data->>'country','IR') AND EXISTS(SELECT 1 FROM hotel_stays) THEN RAISE EXCEPTION 'market_locked_by_history'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER ac_protect_active_stays BEFORE INSERT OR UPDATE ON public.app_config FOR EACH ROW EXECUTE FUNCTION public.hotel_protect_active_stays();
CREATE FUNCTION public.hotel_accommodation_action(p_actor uuid,p_request uuid,p_action text,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE manage boolean; today date:=hotel_stay_today(); r hotel_rooms; s hotel_stays; task hotel_housekeeping_tasks; previous hotel_accommodation_commands; target uuid; ident uuid; arrival date; departure date; people integer; result jsonb; before_data jsonb; entity text; v integer;
BEGIN
 PERFORM pg_advisory_xact_lock(17370421); PERFORM pg_advisory_xact_lock(17370424);
 IF NOT hotel_accommodation_permission(p_actor,false) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 manage=hotel_accommodation_permission(p_actor,true);
 IF NOT manage AND p_action NOT IN ('request_clean','start_task','finish_task','ready') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF p_request IS NULL OR p_data IS NULL OR jsonb_typeof(p_data)<>'object' OR length(p_data::text)>12000 THEN RAISE EXCEPTION 'invalid_input'; END IF;
 SELECT * INTO previous FROM hotel_accommodation_commands WHERE id=p_request;
 IF FOUND THEN IF previous.actor_id<>p_actor OR previous.action<>p_action OR previous.input<>p_data THEN RAISE EXCEPTION 'idempotency_conflict'; END IF; RETURN previous.result; END IF;
 ident=(p_data->>'id')::uuid;
 IF ident IS NULL THEN RAISE EXCEPTION 'id_required'; END IF;
 entity=ident::text;
 IF p_action='save_room' THEN
  SELECT * INTO r FROM hotel_rooms WHERE id=ident FOR UPDATE;before_data=to_jsonb(r);
  IF FOUND AND r.version IS DISTINCT FROM (p_data->>'version')::integer THEN RAISE EXCEPTION 'version_conflict'; END IF;
  IF NOT coalesce((p_data->>'active')::boolean,true) AND EXISTS(SELECT 1 FROM hotel_stays WHERE room_id=ident AND status IN ('reserved','checked_in')) THEN RAISE EXCEPTION 'room_has_reservations'; END IF;
  IF p_data->>'condition'='maintenance' AND EXISTS(SELECT 1 FROM hotel_stays WHERE room_id=ident AND status='checked_in') THEN RAISE EXCEPTION 'room_occupied'; END IF;
  IF EXISTS(SELECT 1 FROM hotel_stays WHERE room_id=ident AND status IN ('reserved','checked_in') AND party_size>(p_data->>'capacity')::integer) THEN RAISE EXCEPTION 'capacity_too_small'; END IF;
  IF NOT coalesce((p_data->>'active')::boolean,true) AND EXISTS(SELECT 1 FROM hotel_housekeeping_tasks WHERE room_id=ident AND status='in_progress') THEN RAISE EXCEPTION 'cleaning_in_progress'; END IF;
  INSERT INTO hotel_rooms(id,number,floor,room_type,capacity,condition,active,note) VALUES(ident,trim(p_data->>'number'),coalesce(trim(p_data->>'floor'),''),coalesce(trim(p_data->>'room_type'),''),(p_data->>'capacity')::integer,coalesce(p_data->>'condition','ready'),coalesce((p_data->>'active')::boolean,true),coalesce(p_data->>'note','')) ON CONFLICT(id) DO UPDATE SET number=excluded.number,floor=excluded.floor,room_type=excluded.room_type,capacity=excluded.capacity,condition=excluded.condition,active=excluded.active,note=excluded.note,version=hotel_rooms.version+1,updated_at=now();
  IF p_data->>'condition'='ready' THEN UPDATE hotel_housekeeping_tasks SET status='done',assigned_to=coalesce(assigned_to,p_actor),finished_at=now(),version=version+1 WHERE room_id=ident AND status IN ('pending','in_progress'); END IF;
  IF p_data->>'condition'='dirty' AND coalesce((p_data->>'active')::boolean,true) AND hotel_module_enabled('housekeeping') THEN INSERT INTO hotel_housekeeping_tasks(room_id) VALUES(ident) ON CONFLICT(room_id) WHERE status IN ('pending','in_progress') DO NOTHING; END IF;
  IF NOT coalesce((p_data->>'active')::boolean,true) THEN UPDATE hotel_housekeeping_tasks SET status='cancelled',finished_at=now(),version=version+1 WHERE room_id=ident AND status='pending'; END IF;
 ELSIF p_action IN ('request_clean','ready') THEN
  SELECT * INTO r FROM hotel_rooms WHERE id=ident AND active FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION 'room_unavailable'; END IF;before_data=to_jsonb(r);
  IF r.version IS DISTINCT FROM (p_data->>'version')::integer THEN RAISE EXCEPTION 'version_conflict'; END IF;
  IF r.condition='maintenance' THEN RAISE EXCEPTION 'room_maintenance'; END IF;
  IF p_action='request_clean' THEN PERFORM hotel_enqueue_cleaning(ident,coalesce(p_data->>'note',''));
  ELSE
   IF NOT manage AND EXISTS(SELECT 1 FROM hotel_housekeeping_tasks WHERE room_id=ident AND status IN ('pending','in_progress') AND assigned_to IS NOT NULL AND assigned_to<>p_actor) THEN RAISE EXCEPTION 'task_assigned_elsewhere'; END IF;
   UPDATE hotel_rooms SET condition='ready',version=version+1,updated_at=now() WHERE id=ident;
   UPDATE hotel_housekeeping_tasks SET status='done',assigned_to=coalesce(assigned_to,p_actor),finished_at=now(),version=version+1 WHERE room_id=ident AND status IN ('pending','in_progress');
  END IF;
 ELSIF p_action IN ('assign_task','start_task','finish_task') THEN
  IF NOT hotel_module_enabled('housekeeping') THEN RAISE EXCEPTION 'module_disabled'; END IF;
  SELECT * INTO task FROM hotel_housekeeping_tasks WHERE id=ident FOR UPDATE;IF NOT FOUND OR task.status NOT IN ('pending','in_progress') THEN RAISE EXCEPTION 'task_closed'; END IF;before_data=to_jsonb(task);
  IF task.version IS DISTINCT FROM (p_data->>'version')::integer THEN RAISE EXCEPTION 'version_conflict'; END IF;
  IF NOT manage AND task.assigned_to IS NOT NULL AND task.assigned_to<>p_actor THEN RAISE EXCEPTION 'task_assigned_elsewhere'; END IF;
  IF p_action='assign_task' THEN
   target=nullif(p_data->>'assigned_to','')::uuid;
   IF target IS NOT NULL AND NOT hotel_accommodation_permission(target,false) THEN RAISE EXCEPTION 'invalid_staff'; END IF;
   UPDATE hotel_housekeeping_tasks SET assigned_to=target,version=version+1 WHERE id=ident;
  ELSIF p_action='start_task' THEN UPDATE hotel_housekeeping_tasks SET status='in_progress',assigned_to=coalesce(assigned_to,p_actor),started_at=coalesce(started_at,now()),version=version+1 WHERE id=ident;
  ELSE
   IF EXISTS(SELECT 1 FROM hotel_rooms WHERE id=task.room_id AND condition='maintenance') THEN RAISE EXCEPTION 'room_maintenance'; END IF;
   UPDATE hotel_housekeeping_tasks SET status='done',assigned_to=coalesce(assigned_to,p_actor),finished_at=now(),version=version+1 WHERE id=ident;
   UPDATE hotel_rooms SET condition='ready',version=version+1,updated_at=now() WHERE id=task.room_id;
  END IF;
 ELSIF p_action='save_stay' THEN
  SELECT * INTO s FROM hotel_stays WHERE id=ident FOR UPDATE;before_data=to_jsonb(s);
  IF FOUND AND (s.status<>'reserved' OR s.version IS DISTINCT FROM (p_data->>'version')::integer) THEN RAISE EXCEPTION 'version_conflict'; END IF;
  target=(p_data->>'room_id')::uuid;arrival=(p_data->>'arrival')::date;departure=(p_data->>'departure')::date;people=(p_data->>'party_size')::integer;
  IF arrival<least(today,coalesce(s.arrival,today)) OR departure<=greatest(arrival,today) OR departure>arrival+366 THEN RAISE EXCEPTION 'invalid_dates'; END IF;
  SELECT * INTO r FROM hotel_rooms WHERE id=target AND active FOR UPDATE;IF NOT FOUND OR r.condition='maintenance' THEN RAISE EXCEPTION 'room_unavailable'; END IF;
  IF people>r.capacity THEN RAISE EXCEPTION 'capacity_exceeded'; END IF;
  INSERT INTO hotel_stays(id,room_id,guest_name,phone,party_size,arrival,departure,note,created_by) VALUES(ident,target,trim(p_data->>'guest_name'),coalesce(p_data->>'phone',''),people,arrival,departure,coalesce(p_data->>'note',''),p_actor) ON CONFLICT(id) DO UPDATE SET room_id=excluded.room_id,guest_name=excluded.guest_name,phone=excluded.phone,party_size=excluded.party_size,arrival=excluded.arrival,departure=excluded.departure,note=excluded.note,version=hotel_stays.version+1,updated_at=now();
  UPDATE hotel_room_allocations SET state='released' WHERE stay_id=ident AND state='reserved';
  INSERT INTO hotel_room_allocations(stay_id,room_id,starts_on,ends_on,state) VALUES(ident,target,arrival,departure,'reserved');
 ELSIF p_action IN ('check_in','check_out','cancel','no_show','move','extend') THEN
  SELECT * INTO s FROM hotel_stays WHERE id=ident FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION 'stay_missing'; END IF;before_data=to_jsonb(s);
  IF s.version IS DISTINCT FROM (p_data->>'version')::integer THEN RAISE EXCEPTION 'version_conflict'; END IF;
  IF p_action='check_in' THEN
   IF s.status<>'reserved' OR s.arrival>today OR s.departure<=today THEN RAISE EXCEPTION 'check_in_date'; END IF;
   SELECT * INTO r FROM hotel_rooms WHERE id=s.room_id AND active AND condition='ready' FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION 'room_not_ready'; END IF;
   IF EXISTS(SELECT 1 FROM hotel_stays WHERE room_id=s.room_id AND status='checked_in') THEN RAISE EXCEPTION 'room_occupied'; END IF;
   UPDATE hotel_stays SET status='checked_in',checked_in_at=now(),version=version+1,updated_at=now() WHERE id=ident;
   UPDATE hotel_room_allocations SET state='in_house',starts_on=today WHERE stay_id=ident AND state='reserved';
  ELSIF p_action='check_out' THEN
   IF s.status<>'checked_in' THEN RAISE EXCEPTION 'invalid_transition'; END IF;
   UPDATE hotel_stays SET status='checked_out',checked_out_at=now(),version=version+1,updated_at=now() WHERE id=ident;
   UPDATE hotel_room_allocations SET state='closed',ends_on=greatest(starts_on,today) WHERE stay_id=ident AND state='in_house';
   PERFORM hotel_enqueue_cleaning(s.room_id,'checkout_cleanup');
  ELSIF p_action IN ('cancel','no_show') THEN
   IF s.status<>'reserved' OR (p_action='no_show' AND s.arrival>today) THEN RAISE EXCEPTION 'invalid_transition'; END IF;
   UPDATE hotel_stays SET status=CASE WHEN p_action='cancel' THEN 'cancelled' ELSE 'no_show' END,version=version+1,updated_at=now() WHERE id=ident;
   UPDATE hotel_room_allocations SET state='released' WHERE stay_id=ident AND state='reserved';
  ELSIF p_action='extend' THEN
   departure=(p_data->>'departure')::date;
   IF s.status<>'checked_in' OR departure<=greatest(today,s.arrival) OR departure>s.arrival+366 THEN RAISE EXCEPTION 'invalid_dates'; END IF;
   UPDATE hotel_stays SET departure=(p_data->>'departure')::date,version=version+1,updated_at=now() WHERE id=ident;
   UPDATE hotel_room_allocations a SET ends_on=departure WHERE a.stay_id=ident AND state='in_house';
  ELSE
   target=(p_data->>'room_id')::uuid;
   IF s.status<>'checked_in' OR target=s.room_id OR s.departure<=today THEN RAISE EXCEPTION 'invalid_transition'; END IF;
   SELECT * INTO r FROM hotel_rooms WHERE id=target AND active AND condition='ready' FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION 'room_not_ready'; END IF;
   IF s.party_size>r.capacity THEN RAISE EXCEPTION 'capacity_exceeded'; END IF;
   IF EXISTS(SELECT 1 FROM hotel_stays WHERE room_id=target AND status='checked_in') THEN RAISE EXCEPTION 'room_occupied'; END IF;
   UPDATE hotel_room_allocations SET state='closed',ends_on=greatest(starts_on,today) WHERE stay_id=ident AND state='in_house';
   INSERT INTO hotel_room_allocations(stay_id,room_id,starts_on,ends_on,state) VALUES(ident,target,today,s.departure,'in_house');
   UPDATE hotel_stays SET room_id=target,version=version+1,updated_at=now() WHERE id=ident;
   PERFORM hotel_enqueue_cleaning(s.room_id,'room_move_cleanup');
  END IF;
 ELSE RAISE EXCEPTION 'invalid_action'; END IF;
 result=jsonb_build_object('id',ident,'ok',true);
 INSERT INTO hotel_accommodation_events(actor_id,action,entity_id,details) VALUES(p_actor,p_action,entity,jsonb_build_object('before',before_data,'input',p_data));
 INSERT INTO hotel_accommodation_commands(id,actor_id,action,input,result) VALUES(p_request,p_actor,p_action,p_data,result);
 RETURN result;
END $$;
CREATE FUNCTION public.hotel_accommodation_snapshot(p_actor uuid,p_from date,p_to date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE manage boolean;today date:=hotel_stay_today();result jsonb;
BEGIN
 IF NOT hotel_accommodation_permission(p_actor,false) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_to<=p_from OR p_to>p_from+62 THEN RAISE EXCEPTION 'invalid_range'; END IF;
 manage=hotel_accommodation_permission(p_actor,true);
 SELECT jsonb_build_object(
 'canManage',manage,'canClean',true,'today',today,
 'rooms',coalesce((SELECT jsonb_agg(to_jsonb(r)||jsonb_build_object('occupied',EXISTS(SELECT 1 FROM hotel_stays s WHERE s.room_id=r.id AND s.status='checked_in')) ORDER BY r.floor,r.number) FROM hotel_rooms r),'[]'::jsonb),
 'stays',CASE WHEN manage THEN coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY s.arrival,s.code) FROM hotel_stays s WHERE (s.arrival<p_to AND s.departure>p_from) OR s.status='checked_in' OR EXISTS(SELECT 1 FROM hotel_room_allocations a WHERE a.stay_id=s.id AND a.state<>'released' AND a.starts_on<p_to AND a.ends_on>p_from)),'[]'::jsonb) ELSE '[]'::jsonb END,
 'allocations',CASE WHEN manage THEN coalesce((SELECT jsonb_agg(to_jsonb(a)) FROM hotel_room_allocations a WHERE a.starts_on<p_to AND a.ends_on>p_from AND a.state<>'released'),'[]'::jsonb) ELSE '[]'::jsonb END,
 'tasks',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.created_at DESC) FROM hotel_housekeeping_tasks t WHERE t.status IN ('pending','in_progress') OR t.finished_at>now()-interval '7 days'),'[]'::jsonb),
 'cleaners',coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name)) FROM profiles p WHERE p.active AND hotel_accommodation_permission(p.id,false)),'[]'::jsonb),
 'daily',CASE WHEN manage THEN coalesce((SELECT jsonb_agg(jsonb_build_object('day',d::date,'reserved',(SELECT count(DISTINCT room_id) FROM hotel_room_allocations WHERE starts_on<=d::date AND ends_on>d::date AND state='reserved'),'occupied',(SELECT count(DISTINCT room_id) FROM hotel_room_allocations WHERE starts_on<=d::date AND ends_on>d::date AND state IN ('in_house','closed')),'capacity',(SELECT count(*) FROM hotel_rooms WHERE active)) ORDER BY d) FROM generate_series(p_from::timestamp,(p_to-1)::timestamp,interval '1 day') d),'[]'::jsonb) ELSE '[]'::jsonb END,
 'events',CASE WHEN manage THEN coalesce((SELECT jsonb_agg(e) FROM (SELECT a.id,a.action,a.created_at,a.entity_id,coalesce(p.display_name,'—') actor_name FROM hotel_accommodation_events a LEFT JOIN profiles p ON p.id=a.actor_id ORDER BY a.created_at DESC LIMIT 100)e),'[]'::jsonb) ELSE '[]'::jsonb END,
 'summary',jsonb_build_object('arrivals',(SELECT count(*) FROM hotel_stays WHERE arrival=today AND status='reserved'),'departures',(SELECT count(*) FROM hotel_stays WHERE departure=today AND status='checked_in'),'inHouse',(SELECT count(*) FROM hotel_stays WHERE status='checked_in'),'overdue',(SELECT count(*) FROM hotel_stays WHERE status='checked_in' AND departure<today),'ready',(SELECT count(*) FROM hotel_rooms r WHERE active AND condition='ready' AND NOT EXISTS(SELECT 1 FROM hotel_stays WHERE room_id=r.id AND status='checked_in')),'dirty',(SELECT count(*) FROM hotel_rooms WHERE active AND condition='dirty'),'maintenance',(SELECT count(*) FROM hotel_rooms WHERE active AND condition='maintenance'),'cancelled',(SELECT count(*) FROM hotel_stays WHERE status='cancelled' AND arrival>=p_from AND arrival<p_to),'noShow',(SELECT count(*) FROM hotel_stays WHERE status='no_show' AND arrival>=p_from AND arrival<p_to))
 ) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.hotel_stay_today(),public.hotel_accommodation_permission(uuid,boolean),public.hotel_enqueue_cleaning(uuid,text),public.hotel_accommodation_action(uuid,uuid,text,jsonb),public.hotel_accommodation_snapshot(uuid,date,date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hotel_stay_today(),public.hotel_accommodation_permission(uuid,boolean),public.hotel_accommodation_action(uuid,uuid,text,jsonb),public.hotel_accommodation_snapshot(uuid,date,date) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
