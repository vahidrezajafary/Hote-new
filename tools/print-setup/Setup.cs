using System;
using System.IO;
using System.Text;
using System.Drawing;
using System.Diagnostics;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Reflection;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Drawing.Text;
using System.Runtime.InteropServices;
[assembly: AssemblyTitle("ELY Print Setup")]
[assembly: AssemblyVersion("2.2.0.0")]
partial class SetupForm : Form {
 readonly JavaScriptSerializer json=new JavaScriptSerializer();
 TextBox code; Label title,help,status,address; ListBox printers; Button install,repair,refresh,remove,panel,settings,paste; ComboBox language; ProgressBar progress;
 PrivateFontCollection fonts=new PrivateFontCollection();
 string stage="",server=""; bool working=false,tr=false;
 string T(string fa,string tur){return tr?tur:fa;}
 public SetupForm(){
  BuildUi();
  Shown+=async(s,e)=>{
#if QA
   if(Environment.GetCommandLineArgs().Length>1)return;
#endif
   await Run("inspect",null);
  };
  FormClosing+=(s,e)=>{if(working){e.Cancel=true;return;}Cleanup();};
 }
 public static Dictionary<string,object> Decode(string text){
  if(text==null||!text.Trim().StartsWith("ELY2:")||text.Length>4096)throw new Exception("invalid_code");
  Dictionary<string,object> d;try{d=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(Encoding.UTF8.GetString(Convert.FromBase64String(text.Trim().Substring(5))));}catch{throw new Exception("invalid_code");}
  Uri u;string url=d.ContainsKey("url")?Convert.ToString(d["url"]):"";
  if(!Uri.TryCreate(url,UriKind.Absolute,out u)||u.UserInfo!=""||u.Query!=""||u.Fragment!=""||u.AbsolutePath!="/"||(u.Scheme!="https"&&!(u.Scheme=="http"&&u.IsLoopback)))throw new Exception("invalid_server");
  if(!d.ContainsKey("code")||!System.Text.RegularExpressions.Regex.IsMatch(Convert.ToString(d["code"]),"^[A-Za-z0-9_-]{24,100}$"))throw new Exception("invalid_code");
  return new Dictionary<string,object>{{"url",u.GetLeftPart(UriPartial.Authority)},{"code",d["code"]}};
 }
 async Task Install(){Dictionary<string,object> d;try{d=Decode(code.Text);}catch(Exception e){status.Text=Error(e.Message);return;}
  string next=Convert.ToString(d["url"]);
  if(server.Length>0&&server!=next){if(MessageBox.Show(T("این کامپیوتر به سرور دیگری وصل است. اتصال جایگزین شود؟","Bu bilgisayar başka sunucuya bağlı. Bağlantı değiştirilsin mi?"),"ELY",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;d["replace"]=true;}
  AddAccount(d);
  await Run("install",d);
 }
 void Prepare(){if(stage.Length>0)return;string parent=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),"ELYPrintSetup");
  if(Directory.Exists(parent)&&(File.GetAttributes(parent)&FileAttributes.ReparsePoint)!=0)throw new Exception("unsafe_directory");
  Directory.CreateDirectory(parent);var security=new DirectorySecurity();security.SetAccessRuleProtection(true,false);foreach(var sid in new[]{WellKnownSidType.LocalSystemSid,WellKnownSidType.BuiltinAdministratorsSid})security.AddAccessRule(new FileSystemAccessRule(new SecurityIdentifier(sid,null),FileSystemRights.FullControl,InheritanceFlags.ContainerInherit|InheritanceFlags.ObjectInherit,PropagationFlags.None,AccessControlType.Allow));Directory.SetAccessControl(parent,security);
  stage=Path.Combine(parent,Guid.NewGuid().ToString("N"));Directory.CreateDirectory(stage);
  File.Copy(Application.ExecutablePath,Path.Combine(stage,"ELY Print Setup.exe"));
  foreach(string name in new[]{"engine.ps1","ely-print-agent.ps1","IRANSansX-Regular.ttf","IRANSansX-Bold.ttf"})using(var input=Assembly.GetExecutingAssembly().GetManifestResourceStream(name))using(var output=File.Create(Path.Combine(stage,name))){if(input==null)throw new Exception("bundle_incomplete");input.CopyTo(output);}
 }
 Dictionary<string,object> Engine(string action,Dictionary<string,object> payload){
  Prepare();var pi=new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System),"WindowsPowerShell\\v1.0\\powershell.exe"),"-NoProfile -ExecutionPolicy Bypass -File \""+Path.Combine(stage,"engine.ps1")+"\" -Action "+action){UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Encoding.UTF8};
  using(var p=Process.Start(pi)){p.StandardInput.Write(payload==null?"":json.Serialize(payload));p.StandardInput.Close();var output=p.StandardOutput.ReadToEndAsync();var errors=p.StandardError.ReadToEndAsync();if(!p.WaitForExit(65000)){p.Kill();throw new Exception("setup_timeout");}Task.WaitAll(output,errors);try{return json.Deserialize<Dictionary<string,object>>(output.Result.Trim());}catch{throw new Exception("setup_failed");}}
 }
 async Task Run(string action,Dictionary<string,object> payload){if(working)return;working=true;foreach(var b in new[]{install,paste,repair,refresh,remove,panel,settings,saveAccount})b.Enabled=false;SetInputs(false);progress.Visible=true;status.ForeColor=Muted;status.Text=T("در حال بررسی و اتصال… ممکن است حدود یک دقیقه طول بکشد.","Kontrol ediliyor… Yaklaşık bir dakika sürebilir.");
  try{string failure=null;
  try{var r=await Task.Run(()=>Engine(action,payload));if(!Flag(r,"ok"))throw new Exception(Convert.ToString(r["error"]));
   if(Flag(r,"removed")){statusBadge.Text=T("اجرای خودکار غیرفعال","Otomatik başlatma kapalı");status.Text=T("اجرای خودکار حذف شد؛ تنظیمات و سوابق حفظ شدند.","Otomatik başlatma kaldırıldı; kayıtlar korundu.");printers.Items.Clear();workerIdentity="";UpdatePrinterCaption();return;}
   ApplyAccountState(r);
   server=r.ContainsKey("url")?Convert.ToString(r["url"]):"";address.Text=server;printers.Items.Clear();var list=r.ContainsKey("printers")?r["printers"] as System.Collections.IEnumerable:null;if(list!=null)foreach(var n in list)printers.Items.Add(Convert.ToString(n));
   bool online=Flag(r,"online"),installed=Flag(r,"installed"),startup=Flag(r,"startup");status.ForeColor=online?Success:Warning;
   statusBadge.Text=online?T("متصل","Bağlı"):T("منتظر اتصال","Bağlantı bekleniyor");
   if(online && !Flag(r,"identityVerified")){statusBadge.Text=T("حساب نیاز به بررسی دارد","Hesabı kontrol edin");status.ForeColor=Warning;}
   UpdatePrinterCaption();
   status.Text=online?(printers.Items.Count>0?T("اتصال برقرار است. حالا «تعیین بخش هر چاپگر» را بزنید. اجرای خودکار: ","Bağlandı. 'Bölümleri seç' düğmesine basın. Otomatik başlatma: "):T("متصل است؛ چاپگری پیدا نشد. از «چاپگرهای ویندوز» درایور را نصب کنید. اجرای خودکار: ","Bağlandı; yazıcı yok. Windows yazıcılarından sürücüyü kurun. Otomatik başlatma: "))+(startup?T("فعال","Etkin"):T("غیرفعال؛ تعمیر را بزنید","Kapalı; Onar'a basın")):
    installed?T("نصب شده؛ هنوز پاسخ زنده نداریم. اینترنت و روشن‌بودن سرور را بررسی کنید؛ «بررسی وضعیت» یا «تعمیر» را بزنید.","Kurulu; canlı yanıt yok. İnternet ve sunucuyu kontrol edin; Durum veya Onar'a basın."):T("آمادهٔ نصب است. کد راه‌اندازی پنل هتل را وارد کنید.","Kuruluma hazır. Otel panelindeki kodu girin.");
   if(!online && Convert.ToString(r["spooler"])!="Running")status.Text=T("سرویس چاپ ویندوز متوقف است؛ «تعمیر / به‌روزرسانی» را بزنید.","Windows yazdırma hizmeti durmuş; Onar / güncelle düğmesini kullanın.");
   if(!online && r.ContainsKey("error") && Convert.ToString(r["error"])=="access_revoked")status.Text=Error("access_revoked");
   if(action=="install"||action=="repair"||action=="account"){code.Clear();ShowPage(1);}
  }catch(Exception e){failure=e.Message;}
  if(failure!=null){
   // Pairing can succeed before task registration fails. Expose repair/account controls immediately.
   if(action!="inspect")try{var saved=await Task.Run(()=>Engine("inspect",null));if(Flag(saved,"ok")){ApplyAccountState(saved);server=Convert.ToString(saved["url"]);address.Text=server;}}catch{}
   if(failure=="credentials_required"||failure=="task_registration_failed")ShowPage(0);
   status.ForeColor=Danger;statusBadge.Text=T("نیاز به بررسی","Kontrol gerekli");status.Text=Error(failure);}
  }finally{working=false;password.Clear();if(payload!=null)payload.Remove("password");SetInputs(true);saveAccount.Enabled=isInstalled;progress.Visible=false;foreach(var b in new[]{install,paste,repair,refresh,remove,settings})b.Enabled=true;panel.Enabled=server.Length>0;}
 }
 static bool Flag(Dictionary<string,object> d,string key){return d.ContainsKey(key)&&d[key] is bool&&(bool)d[key];}
 string Error(string key){switch(key){case "setup_in_progress":return T("نصب دیگری در حال اجراست؛ پس از پایان آن دوباره امتحان کنید.","Başka bir kurulum çalışıyor; bitince yeniden deneyin.");case "worker_stop_failed":return T("رابط قبلی هنوز متوقف نشده؛ چند لحظه بعد دوباره تعمیر را بزنید.","Önceki bağlantı henüz durmadı; biraz sonra Onar düğmesini deneyin.");case "invalid_account":return T("نام حساب ویندوز پیدا نشد؛ نام را به صورت DOMAIN\\user یا COMPUTER\\user وارد کنید.","Windows hesabı bulunamadı; DOMAIN\\user veya COMPUTER\\user girin.");case "credentials_required":return T("حساب شبکه نیاز به رمز دارد. در راه‌اندازی، رمز را وارد کنید و «ذخیره حساب و اتصال» را بزنید.","Ağ hesabının parolası gerekli. Kurulumda parolayı girip hesabı kaydedin.");case "account_logon_failed":return T("ویندوز ورود این حساب را نپذیرفت؛ نام، رمز یا سیاست ورود شبکه را بررسی کنید.","Windows oturumu reddetti. Hesap, parola ve ağ oturum politikasını kontrol edin.");case "task_registration_failed":return T("ویندوز اجرای خودکار را نپذیرفت؛ رمز حساب و مجوز Log on as a batch job را بررسی کنید.","Windows otomatik görevi reddetti; parola ve Log on as a batch job iznini kontrol edin.");case "access_revoked":return T("دسترسی این رابط لغو یا جایگزین شده است. در پنل برای همین کامپیوتر کد جدید بسازید و دوباره نصب و اتصال را بزنید.","Bu bağlantının erişimi iptal edilmiş. Panelde aynı bilgisayar için yeni kod oluşturup yeniden bağlanın.");case "invalid_code":return T("کد کامل راه‌اندازی را از پنل کپی کنید؛ باید با ELY2: شروع شود.","Tam kodu kopyalayın; ELY2: ile başlamalıdır.");case "pairing_expired_or_used":return T("کد مصرف شده یا منقضی است؛ برای همین کامپیوتر کد جدید بسازید.","Kod kullanılmış veya süresi dolmuş; aynı bilgisayar için yeni kod oluşturun.");case "server_unreachable":return T("سرور در دسترس نیست. اینترنت و HTTPS را بررسی کنید. localhost فقط روی خود سرور کار می‌کند.","Sunucuya erişilemiyor. İnternet ve HTTPS'i kontrol edin. localhost yalnızca sunucuda çalışır.");case "invalid_server":return T("آدرس سرور معتبر نیست؛ از پنل کد جدید بسازید.","Sunucu adresi geçersiz; yeni kod oluşturun.");case "not_installed":return T("ابتدا کد راه‌اندازی را وارد و نصب کنید.","Önce kodu girip kurun.");case "windows_version":return T("ویندوز ۱۰ یا جدیدتر لازم است.","Windows 10 veya üzeri gerekir.");default:return T("نصب کامل نشد. دسترسی مدیر، سرویس چاپ و سیاست امنیتی سازمان را بررسی کنید. اگر کد مصرف شده، ابتدا «تعمیر» را بزنید. خطا: ","Kurulum tamamlanmadı. Yönetici izni, yazdırma servisi ve kuruluş politikasını kontrol edin. Kod kullanıldıysa önce Onar'a basın. Hata: ")+key;}}
 void Open(string uri){try{Process.Start(new ProcessStartInfo(uri){UseShellExecute=true});}catch{status.Text=T("پنجره باز نشد؛ آدرس را در مرورگر باز کنید.","Pencere açılamadı; adresi tarayıcıda açın.");}}
 void Cleanup(){if(stage.Length==0)return;try{foreach(string name in new[]{"engine.ps1","ely-print-agent.ps1","IRANSansX-Regular.ttf","IRANSansX-Bold.ttf","ELY Print Setup.exe"})File.Delete(Path.Combine(stage,name));Directory.Delete(stage);}catch{}}
 [STAThread] static int Main(string[] args){EnableDpi();Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(true);
#if QA
  if(args.Length>0&&args[0]=="--self-test"){try{Decode("bad");return 1;}catch{}var d=Decode("ELY2:"+Convert.ToBase64String(Encoding.UTF8.GetBytes("{\"url\":\"https://hotel.example.com\",\"code\":\"abcdefghijklmnopqrstuvwxyz\"}")));return Convert.ToString(d["url"])=="https://hotel.example.com"?0:2;}
#endif
  using(var form=new SetupForm()){
#if QA
   if(args.Length>0&&args[0]=="--layout-test"){form.Show();foreach(bool turkish in new[]{false,true}){form.language.SelectedIndex=turkish?1:0;foreach(var size in new[]{new Size(740,620),new Size(920,880)}){form.Size=size;form.networkAccount.Checked=true;Application.DoEvents();if(form.username.Width<250||form.password.Width<250||!form.password.UseSystemPasswordChar||form.setupPage.HorizontalScroll.Visible||form.install.Height<40||form.Font.FontFamily.Name.IndexOf("IRANSans",StringComparison.OrdinalIgnoreCase)<0)return 3;}}return 0;}
   if(args.Length>1&&args[0]=="--preview"){form.Show();if(args.Length>2 && args[2]=="account")form.networkAccount.Checked=true;if(args.Length>2 && args[2]=="printers")form.PreviewPrinters();if(args.Length>2 && args[2]=="tr")form.language.SelectedIndex=1;if(args.Length>2 && args[2]=="small")form.Size=new Size(740,620);if(args.Length>2 && args[2]=="scaled")form.Scale(new SizeF(1.5f,1.5f));Application.DoEvents();if(args.Length>2 && args[2]=="account"){form.setupPage.AutoScrollPosition=new Point(0,form.setupPage.VerticalScroll.Maximum);Application.DoEvents();}using(var bitmap=new Bitmap(form.Width,form.Height)){form.DrawToBitmap(bitmap,new Rectangle(0,0,form.Width,form.Height));bitmap.Save(args[1]);}return 0;}
#endif
   Application.Run(form);
  }return 0;
 }
}
