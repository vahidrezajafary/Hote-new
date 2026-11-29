BEGIN;
DO $$
DECLARE cfg jsonb; old_ids text[]; d jsonb:='{"id": "d-housekeeping", "kind": "housekeeping", "name": {"fa": "خانه‌داری", "tr": "Kat hizmetleri", "en": "Housekeeping", "ar": "التدبير المنزلي"}, "active": true}'::jsonb; m jsonb; defaults jsonb:='[{"id": "hk-clean", "deptId": "d-housekeeping", "cat": "service", "name": {"fa": "نظافت اتاق", "tr": "Oda temizliği", "en": "Room cleaning", "ar": "تنظيف الغرفة"}, "desc": {"fa": "درخواست برای اتاق شما؛ زمان انجام با هماهنگی خانه‌داری.", "tr": "Odanız için talep; zamanlama kat hizmetleriyle koordine edilir.", "en": "A request for your room; timing is coordinated with housekeeping.", "ar": "طلب لغرفتك؛ يتم تنسيق الموعد مع خدمة الغرف."}, "price": 0, "active": true}, {"id": "hk-towels", "deptId": "d-housekeeping", "cat": "service", "name": {"fa": "تعویض حوله", "tr": "Havlu değişimi", "en": "Fresh towels", "ar": "تغيير المناشف"}, "desc": {"fa": "درخواست برای اتاق شما؛ زمان انجام با هماهنگی خانه‌داری.", "tr": "Odanız için talep; zamanlama kat hizmetleriyle koordine edilir.", "en": "A request for your room; timing is coordinated with housekeeping.", "ar": "طلب لغرفتك؛ يتم تنسيق الموعد مع خدمة الغرف."}, "price": 0, "active": true}, {"id": "hk-linen", "deptId": "d-housekeeping", "cat": "service", "name": {"fa": "تعویض ملحفه", "tr": "Çarşaf değişimi", "en": "Fresh bed linen", "ar": "تغيير أغطية السرير"}, "desc": {"fa": "درخواست برای اتاق شما؛ زمان انجام با هماهنگی خانه‌داری.", "tr": "Odanız için talep; zamanlama kat hizmetleriyle koordine edilir.", "en": "A request for your room; timing is coordinated with housekeeping.", "ar": "طلب لغرفتك؛ يتم تنسيق الموعد مع خدمة الغرف."}, "price": 0, "active": true}, {"id": "hk-amenities", "deptId": "d-housekeeping", "cat": "service", "name": {"fa": "لوازم بهداشتی اتاق", "tr": "Banyo malzemeleri", "en": "Bathroom amenities", "ar": "مستلزمات الحمام"}, "desc": {"fa": "درخواست برای اتاق شما؛ زمان انجام با هماهنگی خانه‌داری.", "tr": "Odanız için talep; zamanlama kat hizmetleriyle koordine edilir.", "en": "A request for your room; timing is coordinated with housekeeping.", "ar": "طلب لغرفتك؛ يتم تنسيق الموعد مع خدمة الغرف."}, "price": 0, "active": true}, {"id": "hk-trash", "deptId": "d-housekeeping", "cat": "service", "name": {"fa": "جمع‌آوری زباله", "tr": "Çöp toplama", "en": "Empty waste bins", "ar": "جمع النفايات"}, "desc": {"fa": "درخواست برای اتاق شما؛ زمان انجام با هماهنگی خانه‌داری.", "tr": "Odanız için talep; zamanlama kat hizmetleriyle koordine edilir.", "en": "A request for your room; timing is coordinated with housekeeping.", "ar": "طلب لغرفتك؛ يتم تنسيق الموعد مع خدمة الغرف."}, "price": 0, "active": true}]'::jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(17370421);
 SELECT data INTO cfg FROM app_config WHERE id='main' FOR UPDATE;
 IF cfg IS NOT NULL THEN
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(cfg->'depts') x WHERE x->>'id'=d->>'id' OR x->>'kind'='housekeeping') THEN
   cfg=jsonb_set(cfg,'{depts}',(cfg->'depts')||jsonb_build_array(d));
   FOR m IN SELECT value FROM jsonb_array_elements(defaults) LOOP
    IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(cfg->'menu') x WHERE x->>'id'=m->>'id') THEN cfg=jsonb_set(cfg,'{menu}',(cfg->'menu')||jsonb_build_array(m)); END IF;
   END LOOP;
   UPDATE app_config SET data=cfg,updated_at=now() WHERE id='main';
  END IF;
 END IF;
END $$;
UPDATE app_config SET data=jsonb_set(jsonb_set(data,'{IR,seed}',coalesce(data#>'{IR,seed}','{}'::jsonb)||'{"hk-clean": 0, "hk-towels": 0, "hk-linen": 0, "hk-amenities": 0, "hk-trash": 0}'::jsonb),'{TR,seed}',coalesce(data#>'{TR,seed}','{}'::jsonb)||'{"hk-clean": 0, "hk-towels": 0, "hk-linen": 0, "hk-amenities": 0, "hk-trash": 0}'::jsonb),updated_at=now() WHERE id='menu_sample_prices';
NOTIFY pgrst,'reload schema';
COMMIT;
