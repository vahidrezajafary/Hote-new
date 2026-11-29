BEGIN;
-- Direct Supabase REST reads must follow the same launch boundary as server functions.
-- Existing per-table policies still determine which records each role can access.
CREATE FUNCTION public.hotel_installation_visible() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM hotel_installation_state WHERE id=1 AND activated_at IS NOT NULL)
 OR (public.hotel_account_bearer_valid() AND EXISTS(
  SELECT 1 FROM app_config c JOIN user_roles r ON r.user_id=auth.uid()
  WHERE c.id='installation_acl' AND c.data->'userIds' ? auth.uid()::text AND r.role='admin'
 ));
$$;
REVOKE ALL ON FUNCTION public.hotel_installation_visible() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.hotel_installation_visible() TO anon,authenticated,service_role;
DO $$ DECLARE t record; BEGIN
 FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' AND rowsecurity LOOP
  EXECUTE format('CREATE POLICY installation_boundary ON public.%I AS RESTRICTIVE FOR ALL TO anon,authenticated USING(public.hotel_installation_visible()) WITH CHECK(public.hotel_installation_visible())',t.tablename);
 END LOOP;
END $$;
COMMIT;
NOTIFY pgrst, 'reload schema';
