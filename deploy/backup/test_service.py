import importlib.util,tempfile,pathlib,unittest,json,zipfile,hashlib,hmac
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('backup',pathlib.Path(__file__).with_name('service.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class ArchiveTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=pathlib.Path(self.tmp.name);m.ROOT=self.root;m.KEY=b'test-only';m.image=lambda:'image1';m.identity=lambda:'installation1'
 def tearDown(self):self.tmp.cleanup()
 def archive(self,files=None,**change):
  files=files or {'hotel.dump':b'fixture'};manifest={'format':1,'installation':'installation1','image':'image1','files':{n:hashlib.sha256(v).hexdigest() for n,v in files.items()}};manifest.update(change);raw=json.dumps(manifest).encode();p=self.root/'test.zip'
  with zipfile.ZipFile(p,'w') as z:
   for n,v in files.items():z.writestr(n,v)
   z.writestr('manifest.json',raw);z.writestr('signature',hmac.new(m.KEY,raw,hashlib.sha256).hexdigest())
  return p
 def test_valid(self):self.assertEqual(m.validate(self.archive(),self.root/'out')['image'],'image1')
 def test_traversal(self):
  with self.assertRaisesRegex(ValueError,'unsafe_archive'):m.validate(self.archive({'../escape':b'x'}),self.root/'out')
 def test_wrong_installation(self):
  with self.assertRaisesRegex(ValueError,'mismatch'):m.validate(self.archive(installation='other'),self.root/'out')
 def test_wrong_version(self):
  with self.assertRaisesRegex(ValueError,'mismatch'):m.validate(self.archive(image='other'),self.root/'out')
 def test_wrong_key(self):
  p=self.archive();m.KEY=b'other'
  with self.assertRaisesRegex(ValueError,'signature'):m.validate(p,self.root/'out')
 def test_symlink(self):
  p=self.archive()
  with zipfile.ZipFile(p,'a') as z:
   i=zipfile.ZipInfo('link');i.external_attr=0o120777<<16;z.writestr(i,'/etc/passwd')
  with self.assertRaisesRegex(ValueError,'unsafe_archive'):m.validate(p,self.root/'out')
class RecoveryTests(unittest.TestCase):
 def test_partial_stop_restarts_writers(self):
  with patch.object(m,'writers',return_value=['ely_main-app-1']),patch.object(m,'docker',side_effect=[RuntimeError('stop failed'),None]) as d:
   with self.assertRaises(RuntimeError):m.stop()
   self.assertEqual(d.call_args_list[1].args,('start','ely_main-app-1'))
if __name__=='__main__':unittest.main()
