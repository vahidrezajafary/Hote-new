BEGIN;
ALTER TABLE hotel_print_agents ADD COLUMN IF NOT EXISTS platform text NOT NULL DEFAULT 'unknown', ADD COLUMN IF NOT EXISTS version text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS connected boolean NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS latency_ms integer, ADD COLUMN IF NOT EXISTS printer_states jsonb NOT NULL DEFAULT '[]', ADD COLUMN IF NOT EXISTS probe_id uuid, ADD COLUMN IF NOT EXISTS probe_requested_at timestamptz, ADD COLUMN IF NOT EXISTS probe_ack_at timestamptz;
ALTER TABLE hotel_printers ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false;
ALTER TABLE hotel_print_jobs ADD COLUMN IF NOT EXISTS lease_id uuid, ADD COLUMN IF NOT EXISTS spool_id text;
ALTER TABLE hotel_print_settings ADD COLUMN IF NOT EXISTS connection_mode text NOT NULL DEFAULT 'local', ADD COLUMN IF NOT EXISTS server_url text NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS hotel_print_pairings(code_hash text PRIMARY KEY,agent_id uuid NOT NULL REFERENCES hotel_print_agents(id),expires_at timestamptz NOT NULL,used_at timestamptz);
CREATE TABLE IF NOT EXISTS hotel_print_events(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,agent_id uuid NOT NULL REFERENCES hotel_print_agents(id),kind text NOT NULL,occurred_at timestamptz NOT NULL DEFAULT now(),observed_at timestamptz NOT NULL DEFAULT now(),detail text NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS hotel_print_events_recent ON hotel_print_events(occurred_at DESC);
ALTER TABLE hotel_print_pairings ENABLE ROW LEVEL SECURITY;
ALTER TABLE hotel_print_events ENABLE ROW LEVEL SECURITY;
GRANT ALL ON hotel_print_pairings,hotel_print_events TO service_role;
GRANT USAGE,SELECT ON SEQUENCE hotel_print_events_id_seq TO service_role;
CREATE OR REPLACE FUNCTION hotel_print_pair(p_code text,p_token text,p_platform text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE aid uuid;
BEGIN
 UPDATE hotel_print_pairings SET used_at=now() WHERE code_hash=p_code AND used_at IS NULL AND expires_at>now() RETURNING agent_id INTO aid;
 IF aid IS NULL THEN RAISE EXCEPTION 'pairing_expired_or_used'; END IF;
 UPDATE hotel_print_agents SET token_hash=p_token,platform=p_platform WHERE id=aid AND NOT revoked;
 IF NOT FOUND THEN RAISE EXCEPTION 'agent_revoked'; END IF;
 INSERT INTO hotel_print_events(agent_id,kind) VALUES(aid,'paired');
 RETURN aid;
END $$;
CREATE OR REPLACE FUNCTION hotel_print_sweep() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a record;
BEGIN
 FOR a IN UPDATE hotel_print_agents SET connected=false WHERE connected AND last_seen < now()-interval '30 seconds' RETURNING id,last_seen LOOP
 INSERT INTO hotel_print_events(agent_id,kind,occurred_at,detail) VALUES(a.id,'disconnected',a.last_seen+interval '30 seconds','heartbeat_timeout');
 END LOOP;
 UPDATE hotel_print_jobs SET status='uncertain',error='delivery_confirmation_missing',updated_at=now() WHERE status='sent' AND updated_at<now()-interval '120 seconds';
END $$;
CREATE OR REPLACE FUNCTION hotel_print_heartbeat(p_agent uuid,p_printers jsonb,p_states jsonb,p_platform text,p_version text,p_latency integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a hotel_print_agents;
BEGIN
 PERFORM hotel_print_sweep();
 SELECT * INTO a FROM hotel_print_agents WHERE id=p_agent AND NOT revoked FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'unauthorized'; END IF;
 IF NOT a.connected THEN INSERT INTO hotel_print_events(agent_id,kind) VALUES(a.id,'connected'); END IF;
 UPDATE hotel_print_agents SET last_seen=now(),connected=true,printers=p_printers,printer_states=p_states,platform=p_platform,version=p_version,latency_ms=p_latency WHERE id=a.id;
 RETURN jsonb_build_object('probe',CASE WHEN a.probe_ack_at IS NULL OR a.probe_ack_at<a.probe_requested_at THEN a.probe_id ELSE NULL END,'serverTime',now());
END $$;
CREATE OR REPLACE FUNCTION hotel_print_claim(p_agent uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE j hotel_print_jobs;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM hotel_print_agents WHERE id=p_agent AND NOT revoked) THEN RAISE EXCEPTION 'unauthorized'; END IF;
 SELECT q.* INTO j FROM hotel_print_jobs q JOIN hotel_printers p ON p.id=q.printer_id WHERE p.agent_id=p_agent AND p.active AND NOT p.archived AND q.status='pending' ORDER BY q.created_at FOR UPDATE OF q SKIP LOCKED LIMIT 1;
 IF NOT FOUND THEN RETURN NULL; END IF;
 UPDATE hotel_print_jobs SET status='sent',lease_id=gen_random_uuid(),attempts=attempts+1,updated_at=now() WHERE id=j.id RETURNING * INTO j;
 RETURN to_jsonb(j);
END $$;
CREATE OR REPLACE FUNCTION hotel_print_result(p_agent uuid,p_job uuid,p_lease uuid,p_status text,p_error text,p_spool text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE j hotel_print_jobs;
BEGIN
 IF p_status NOT IN ('submitted','failed','uncertain') THEN RAISE EXCEPTION 'invalid_status'; END IF;
 SELECT q.* INTO j FROM hotel_print_jobs q JOIN hotel_printers p ON p.id=q.printer_id JOIN hotel_print_agents a ON a.id=p.agent_id WHERE q.id=p_job AND a.id=p_agent AND NOT a.revoked FOR UPDATE OF q;
 IF NOT FOUND OR j.lease_id IS DISTINCT FROM p_lease THEN RAISE EXCEPTION 'invalid_lease'; END IF;
 IF j.status='submitted' THEN RETURN; END IF;
 IF j.status NOT IN ('sent','uncertain') THEN RETURN; END IF;
 UPDATE hotel_print_jobs SET status=p_status,error=nullif(left(p_error,500),''),spool_id=nullif(left(p_spool,200),''),updated_at=now() WHERE id=p_job;
END $$;
CREATE OR REPLACE FUNCTION hotel_print_probe_ack(p_agent uuid,p_probe uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE hotel_print_agents SET probe_ack_at=now() WHERE id=p_agent AND NOT revoked AND probe_id=p_probe AND (probe_ack_at IS NULL OR probe_ack_at<probe_requested_at);
 IF FOUND THEN INSERT INTO hotel_print_events(agent_id,kind) VALUES(p_agent,'probe_ok'); END IF;
END $$;
REVOKE ALL ON FUNCTION hotel_print_pair(text,text,text),hotel_print_sweep(),hotel_print_heartbeat(uuid,jsonb,jsonb,text,text,integer),hotel_print_claim(uuid),hotel_print_result(uuid,uuid,uuid,text,text,text),hotel_print_probe_ack(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION hotel_print_pair(text,text,text),hotel_print_sweep(),hotel_print_heartbeat(uuid,jsonb,jsonb,text,text,integer),hotel_print_claim(uuid),hotel_print_result(uuid,uuid,uuid,text,text,text),hotel_print_probe_ack(uuid,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
