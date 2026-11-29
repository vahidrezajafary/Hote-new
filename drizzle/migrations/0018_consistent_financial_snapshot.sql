BEGIN;
CREATE OR REPLACE FUNCTION public.hotel_finance_snapshot(p_actor uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE actor_role text; actor_dept text;
BEGIN
 SELECT r.role,p.dept_id INTO actor_role,actor_dept FROM profiles p JOIN user_roles r ON r.user_id=p.id WHERE p.id=p_actor AND p.active;
 IF actor_role IS NULL OR actor_role NOT IN ('admin','department_manager') OR (actor_role='department_manager' AND actor_dept IS NULL) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 RETURN (WITH s AS MATERIALIZED (SELECT * FROM hotel_shifts WHERE actor_role='admin' OR dept_id=actor_dept),
 p AS MATERIALIZED (SELECT * FROM hotel_payments WHERE actor_role='admin' OR dept_id=actor_dept),
 t AS MATERIALIZED (SELECT data FROM tickets WHERE data->>'status'='done' AND (actor_role='admin' OR data->>'deptId'=actor_dept))
 SELECT jsonb_build_object('shifts',coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY opened_at DESC,id) FROM s),'[]'::jsonb),
 'payments',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY created_at DESC,id) FROM p),'[]'::jsonb),
 'orders',coalesce((SELECT jsonb_agg(data ORDER BY (data->>'createdAt')::bigint DESC,data->>'id') FROM t),'[]'::jsonb),
 'reports',coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'shift_id',r.shift_id,'version',r.version,'report',r.report-'payments')) FROM hotel_shift_reports r JOIN s ON s.id=r.shift_id),'[]'::jsonb),
 'asOf',statement_timestamp()));
END $$;
REVOKE ALL ON FUNCTION public.hotel_finance_snapshot(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hotel_finance_snapshot(uuid) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
