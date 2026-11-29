CREATE OR REPLACE FUNCTION public.hotel_order_attribution_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW.data->'createdBy' IS DISTINCT FROM OLD.data->'createdBy' THEN RAISE EXCEPTION 'immutable_order_creator'; END IF;
 IF TG_OP='INSERT' AND NEW.data ? 'createdBy' THEN
  IF NOT EXISTS (SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.id WHERE p.id=(NEW.data->'createdBy'->>'id')::uuid AND p.active AND r.role=NEW.data->'createdBy'->>'role' AND p.display_name=NEW.data->'createdBy'->>'name' AND ((r.role='guest' AND p.id::text=NEW.data->>'guestId') OR r.role='admin' OR (r.role IN ('staff','department_manager') AND p.dept_id=NEW.data->>'deptId'))) THEN RAISE EXCEPTION 'invalid_order_creator'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.id WHERE p.id::text=NEW.data->>'guestId' AND p.active AND r.role='guest') THEN RAISE EXCEPTION 'invalid_order_guest'; END IF;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER order_attribution_guard BEFORE INSERT OR UPDATE ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.hotel_order_attribution_guard();
CREATE OR REPLACE FUNCTION public.hotel_order_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF TG_OP='INSERT' AND NEW.data ? 'createdBy' THEN
  INSERT INTO public.hotel_audit(actor_id,action,entity_id,details) VALUES((NEW.data->'createdBy'->>'id')::uuid,'order_created',NEW.id,jsonb_build_object('guestId',NEW.data->>'guestId','deptId',NEW.data->>'deptId','creator',NEW.data->'createdBy'));
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER order_creation_audit AFTER INSERT ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.hotel_order_audit();