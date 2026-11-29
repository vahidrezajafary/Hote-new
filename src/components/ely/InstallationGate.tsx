import { Link, Navigate, useLocation, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ShieldCheck, Settings2, LoaderCircle } from "lucide-react";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { useLang } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

export function InstallationGate({ children }: { children: ReactNode }) {
  const { ready, launch, launchError, me, refresh } = useStore();
  const { t, dir } = useLang();
  const { logout } = useAuth();
  const path = useLocation({ select: l => l.pathname });
  const navigate = useNavigate();
  const [previewFor, setPreviewFor] = useState<string | null>(null);
  if (!ready || !launch) return <main dir={dir} className="grid min-h-screen place-items-center bg-background p-6 text-foreground">
    <div role="status" className="max-w-md space-y-5 text-center">
      <ShieldCheck className="mx-auto h-12 w-12 text-primary" />
      <h1 className="text-xl font-semibold">{t(launchError ? "guest_offline" : "guest_loading")}</h1>
      {launchError ? <Button onClick={() => void refresh()}>{t("guest_retry")}</Button> : <LoaderCircle className="mx-auto animate-spin motion-reduce:animate-none" />}
    </div>
  </main>;
  // Keep the outlet at the same position when activation removes the setup banner.
  // Otherwise the final save remounts the wizard and loses its success feedback.
  if (launch.active) return <>{null}{children}</>;
  if (path === "/login") return children;
  if (launch.installer && me) {
    if (path !== "/super-admin" && previewFor !== me.id) return <Navigate to="/super-admin" replace />;
    return <>
      <aside dir="rtl" className="flex flex-wrap items-center justify-between gap-3 border-b border-primary/30 bg-background px-5 py-3 text-sm text-foreground" aria-label="وضعیت راه‌اندازی">
        <span className="flex items-center gap-2"><ShieldCheck size={18} className="text-primary" />{path === "/super-admin" ? "برنامه تا تکمیل راه‌اندازی برای دیگران بسته است." : "پیش‌نمایش مسئول نصب · تغییرات ذخیره می‌شوند؛ برنامه برای دیگران بسته است."}</span>
        <div className="flex gap-2">
          {path === "/super-admin" ? <Button size="sm" variant="outline" onClick={() => { setPreviewFor(me.id); void navigate({ to: "/admin" }); }}>پیش‌نمایش مسئول نصب</Button> : <Button size="sm" onClick={() => { setPreviewFor(null); void navigate({ to: "/super-admin" }); }}>ادامهٔ راه‌اندازی</Button>}
          <Button size="sm" variant="ghost" onClick={() => { setPreviewFor(null); void logout(); }}>خروج</Button>
        </div>
      </aside>
      {children}
    </>;
  }
  return <main dir={dir} className="grid min-h-screen place-items-center bg-background px-5 py-12 text-foreground">
    <section className="w-full max-w-lg rounded-3xl border border-border bg-card p-8 text-center shadow-lg sm:p-12">
      <div className="mx-auto mb-7 grid h-16 w-16 place-items-center rounded-2xl bg-primary/10 text-primary"><Settings2 size={30} /></div>
      <p className="mb-3 text-sm tracking-widest text-primary">ELY</p>
      <h1 className="text-2xl font-semibold">{t("guest_setup")}</h1>
      <p className="mt-4 text-sm leading-7 text-muted-foreground">{t("guest_setup_details")}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button variant="outline" onClick={() => void refresh()}>{t("guest_retry")}</Button>
        {me ? <Button variant="ghost" onClick={() => void logout()}>{t("nav_logout")}</Button> : <Button asChild><Link to="/login">{t("installer_login")}</Link></Button>}
      </div>
      {me && <p className="mt-4 text-xs text-muted-foreground">{t("guest_no_setup_access")}</p>}
    </section>
  </main>;
}
