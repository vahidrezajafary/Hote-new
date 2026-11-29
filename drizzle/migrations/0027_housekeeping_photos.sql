BEGIN;
UPDATE app_config SET data=jsonb_set(data,'{menu}',(SELECT jsonb_agg(CASE WHEN m->>'id' IN ('hk-clean','hk-towels','hk-linen','hk-amenities','hk-trash') AND nullif(m->>'image','') IS NULL AND nullif(m->>'imagePath','') IS NULL AND NOT coalesce((m->>'imageRemoved')::boolean,false) THEN m||jsonb_build_object('image','/service-images/housekeeping/'||(m->>'id')||'.jpg') ELSE m END ORDER BY n) FROM jsonb_array_elements(data->'menu') WITH ORDINALITY AS x(m,n))),updated_at=now() WHERE id='main';
COMMIT;
