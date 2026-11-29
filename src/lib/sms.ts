import { z } from "zod";
export function iranMobile(input: string) {
  let s = input.trim().replace(/[۰-۹]/g, c => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/[٠-٩]/g,c=>String("٠١٢٣٤٥٦٧٨٩".indexOf(c))).replace(/[\s()-]/g, "");
  if (s.startsWith("0098")) s = "0" + s.slice(4);
  else if (s.startsWith("+98")) s = "0" + s.slice(3);
  else if (/^98\d{10}$/.test(s)) s = "0" + s.slice(2);
  if (!/^09\d{9}$/.test(s)) throw Error("invalid_mobile");
  return s;
}
export const mobileSchema = z.string().max(40).transform((s,ctx)=>{try{return iranMobile(s);}catch{ctx.addIssue({code:"custom",message:"invalid_mobile"});return z.NEVER;}});
export const guestUrlSchema = z.string().max(300).transform(s=>s.trim().replace(/\/$/,"" )).refine(s=>{
  try { const u=new URL(s);return ["http:","https:"].includes(u.protocol)&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname==="/"&&!/^(localhost|127\.|0\.|\[?::1\]?)/i.test(u.hostname); }catch{return false;}
},"guest_url_required");
export const smsSettingsSchema=z.object({enabled:z.boolean(),line:z.string().regex(/^\d{3,16}$/).refine(s=>Number.isSafeInteger(Number(s))),guestUrl:guestUrlSchema,checkoutTime:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),key:z.string().trim().max(256).optional()});
export const smsInput=z.discriminatedUnion("action",[
 z.object({action:z.literal("manual"),requestId:z.string().uuid(),stayId:z.string().uuid()}),
 z.object({action:z.literal("desk")}),
 z.object({action:z.literal("hours"),arrival:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),departure:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)}),
 z.object({action:z.literal("note"),id:z.string().uuid(),body:z.string().trim().min(1).max(600),due:z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),room:z.string().uuid().nullable()}),
 z.object({action:z.literal("done"),id:z.string().uuid()}),
 z.object({action:z.literal("load")}),
 z.object({action:z.literal("save"),settings:smsSettingsSchema}),
 z.object({action:z.literal("test"),requestId:z.string().uuid(),phone:mobileSchema}),
 z.object({action:z.literal("check"),id:z.string().uuid()}),
 z.object({action:z.literal("credit")}),
 z.object({action:z.literal("create"),requestId:z.string().uuid(),roomId:z.string().uuid(),name:z.string().trim().min(2).max(100),phone:mobileSchema,nights:z.number().int().min(1).max(366),people:z.number().int().min(1).max(20)}),
 z.object({action:z.literal("issue"),requestId:z.string().uuid(),stayId:z.string().uuid(),phone:mobileSchema}),
 z.object({action:z.literal("revoke"),stayId:z.string().uuid()})
]);
export type SmsInput=z.infer<typeof smsInput>;
export type SmsLog={id:string;kind:string;recipient:string;state:string;provider_code:number|null;provider_id:number|null;delivery_state:number|null;created_at:string;checked_at:string|null;actor_name:string;stay_id:string|null};
export type GuestAccess={stay_id:string;username:string;phone:string;expires_at:string;revoked_at:string|null;user_id:string|null;pending_id:string|null;lease_until:string|null;last_request:string|null};
export type SmsSnapshot={canManage:boolean;canReceive:boolean;settings:{enabled:boolean;hasKey:boolean;line:string;guestUrl:string;checkoutTime:string};logs:SmsLog[];access:GuestAccess[]};
export const smsStateLabel=(s:string)=>({sending:"در حال ارسال؛ نتیجه هنوز مشخص نیست",submitted:"پذیرفته‌شده توسط سرویس",failed:"رد شده توسط سرویس",unknown:"نتیجه نامشخص؛ پیش از تکرار بررسی کنید"}[s]??s);
export function smsError(e:unknown){const s=e instanceof Error?e.message:String(e);return Object.entries({room_username_conflict:"شماره اتاق با نام یک حساب موجود یکسان است؛ ابتدا نام اتاق را اصلاح کنید.",invalid_mobile:"شماره موبایل ایران را درست وارد کنید.",guest_url_required:"آدرس قابل دسترس مهمان را وارد کنید؛ localhost مناسب موبایل مهمان نیست.",sms_disabled:"ابتدا تنظیمات پیامک را ذخیره و ارسال را فعال کنید.",missing_key:"کلید سرویس پیامک تنظیم نشده است.",Forbidden:"به این بخش دسترسی ندارید.",iran_only:"این سرویس فقط برای نصب ایران فعال است.",operation_busy:"عملیات قبلی هنوز در حال انجام است؛ کمی بعد تازه‌سازی کنید.",resume_pending:"ارسال قبلی نیمه‌تمام است؛ «ادامه عملیات» را بزنید.",stay_not_active:"اقامت باید در حال حضور و دارای تاریخ خروج معتبر باشد.",room_not_ready:"اتاق آماده تحویل نیست.",room_occupied:"اتاق اشغال است.",version_conflict:"اطلاعات تغییر کرده؛ صفحه را تازه‌سازی کنید.",idempotency_conflict:"درخواست با اطلاعات متفاوت تکرار شده است.",sms_rate_limit:"برای ارسال مجدد یک دقیقه صبر کنید.",provider_unavailable:"اتصال به سرویس برقرار نشد؛ تنظیمات و ارتباط سرور را بررسی کنید.",auth_unavailable:"ساخت حساب کامل نشد؛ با «ادامه عملیات» دوباره تلاش کنید.",date_conflict:"اتاق در این بازه رزرو است."}).find(([k])=>s.includes(k))?.[1]??"عملیات انجام نشد؛ دوباره وضعیت را بررسی کنید.";}

// Delivery mappings: official SMS.ir Laravel SDK, resources/lang/fa.php.
export function smsDeliveryLabel(code:number){return ({1:'تحویل گوشی شد',2:'به گوشی تحویل نشد',3:'در حال پردازش مخابرات',4:'مخابرات دریافت نکرد',5:'دریافت توسط مخابرات تأیید شد',6:'تحویل با خطا مواجه شد',7:'دریافت پیامک در این شماره مسدود است'} as Record<number,string>)[code]??'وضعیت تحویل هنوز مشخص نیست';}
export function smsFailureLabel(code:number){return ({10:'کلید API معتبر نیست',11:'کلید API غیرفعال شده',12:'آدرس IP سرور در پنل پیامک مجاز نیست',13:'حساب پیامک غیرفعال است',14:'حساب پیامک تعلیق شده',20:'تعداد درخواست‌ها از محدودیت سرویس عبور کرده',101:'خط ارسال را در پنل پیامک بررسی کنید',102:'اعتبار پنل پیامک کافی نیست',104:'شماره گیرنده پذیرفته نشد',111:'گزارش این پیام در سرویس پیدا نشد'} as Record<number,string>)[code]??`پاسخ سرویس: ${code}`;}
