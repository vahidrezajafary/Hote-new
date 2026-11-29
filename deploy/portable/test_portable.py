import importlib.util, pathlib, unittest, tempfile, tarfile, io, json, hashlib
p=pathlib.Path(__file__).with_name('ely.py');spec=importlib.util.spec_from_file_location('portable',p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class PortableTests(unittest.TestCase):
 def test_distinct_customer_secrets(self):
  a,b=m.runtime_keys(),m.runtime_keys()
  for key in ['JWT_SECRET','POSTGRES_PASSWORD','AI_SETTINGS_ENCRYPTION_KEY','HOTEL_CONTROL_KEY','ANON_KEY']:self.assertNotEqual(a[key],b[key])
 def test_migration_wrappers(self):
  text=b"-- note\r\nBEGIN;\r\nDO $$ BEGIN PERFORM 1; END $$;\r\nCOMMIT;\r\nNOTIFY pgrst,'reload schema';"
  body=m.migration_body(text)
  self.assertNotIn('BEGIN;',body);self.assertNotIn('COMMIT;',body);self.assertIn('DO $$ BEGIN',body)
 def test_all_migrations_can_be_atomic(self):
  for p in pathlib.Path(__file__).parents[2].joinpath('drizzle/migrations').glob('*.sql'):
   body=m.migration_body(p.read_bytes());self.assertNotRegex(body,r'(?m)^COMMIT;\s*$')
 def test_archive_escape(self):
  with tempfile.TemporaryDirectory() as tmp:
   archive=pathlib.Path(tmp)/'bad.tar'
   with tarfile.open(archive,'w') as t:
    info=tarfile.TarInfo('../escape');info.size=1;t.addfile(info,io.BytesIO(b'x'))
   with self.assertRaises(RuntimeError):m.unpack(archive,pathlib.Path(tmp)/'target')
 def test_bundle_tampering(self):
  with tempfile.TemporaryDirectory() as tmp:
   root=pathlib.Path(tmp);(root/'one').write_text('ok');(root/'manifest.json').write_text(json.dumps({'files':{'one':m.digest(root/'one')}}))
   m.verify_bundle(root);(root/'one').write_text('changed')
   with self.assertRaises(RuntimeError):m.verify_bundle(root)
 def test_starter_has_no_customer_accounts(self):
  c=json.loads(p.with_name('starter.json').read_text())
  self.assertEqual(c['users'],[]);self.assertNotIn('tickets',c);self.assertEqual(c['hotel']['phone'],'');self.assertGreater(len(c['menu']),900)
  self.assertTrue(all(x.get('priceIsSample') for x in c['menu']))
  self.assertTrue(all(not x.get('imagePath') for x in c['menu'] if not x.get('imageRemoved')))
if __name__=='__main__':unittest.main()
