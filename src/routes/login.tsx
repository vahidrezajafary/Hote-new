import { hotelPageHead } from "@/lib/page-head";
import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Eye, EyeOff, Lock, User as UserIcon } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import { Logo } from "@/components/ely/Logo";
import { LangSwitch } from "@/components/ely/LangSwitch";
import { GlassExperience, ExperienceThemeButton } from "@/components/ely/GlassExperience";
import type { User } from "@/lib/seed";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>): { installer?: boolean } => s["installer"] === true || s["installer"] === "true" ? { installer: true } : {},
  loader: () => apiHotelIdentity(),
  head: ({ loaderData }) => hotelPageHead("Sign in", "Sign in to your ELY guest, staff or manager panel.", loaderData?.name),
  component: Login,
});

export function homeFor(u: User) { return u.role === "admin" ? "/admin" : ["staff","department_manager"].includes(u.role) ? "/staff" : "/guest"; }


function Login() {
  const { launch } = useStore();
  const Frame = launch?.active ? GlassExperience : "main";
  const installerLogin = Route.useSearch().installer;
  const { login, logout } = useAuth();
  const { t } = useLang();
  const nav = useNavigate();
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (un = u, pw = p) => {
    if (busy) return; setBusy(true);
    const found = await login(un, pw).catch(() => null); setBusy(false);
    if (!found) { setErr(true); return; }
    if (installerLogin && !found.installer) { await logout(); setErr(true); return; }
    // Keep the language the visitor already picked; don't switch to the account's default.
    const next = sessionStorage.getItem("ely_next"); sessionStorage.removeItem("ely_next");
    if (!found.mustChangePassword && found.role === "guest" && next?.startsWith("/guest")) { nav({ to: next as "/guest" }); return; }
    nav({ to: found.mustChangePassword ? "/change-password" : found.installer ? "/super-admin" : homeFor(found) });
  };
  return (
    <Frame className="login-experience bg-background text-foreground">
      <div className="flex min-h-screen flex-col p-6 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-3">{installerLogin ? <strong>پنل راه‌اندازی ELY</strong> : <Logo />}{launch?.active && <div className="flex items-center gap-2"><ExperienceThemeButton /><LangSwitch /></div>}</div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-semibold">{!installerLogin && launch?.active ? t("login_title") : "ورود مسئول راه‌اندازی"}</h1>
          <form aria-busy={busy} onSubmit={(e) => { e.preventDefault(); submit(); }} className="mt-8 space-y-4">
            <div><label htmlFor="login-username" className="mb-2 block text-sm font-medium">{t("username")}</label><div className="flex items-center gap-3 rounded-xl border border-input bg-background px-4 focus-within:ring-2 focus-within:ring-primary/30">
              <UserIcon className="h-4 w-4 text-muted-foreground" />
              <input id="login-username" aria-invalid={err} aria-describedby={err ? "login-error" : undefined} value={u} onChange={(e) => { setU(e.target.value); setErr(false); }} placeholder={t("username")} className="h-12 min-w-0 flex-1 bg-transparent outline-none" autoComplete="username" />
            </div></div>
            <div><label htmlFor="login-password" className="mb-2 block text-sm font-medium">{t("password")}</label><div className="flex items-center gap-3 rounded-xl border border-input bg-background px-4 focus-within:ring-2 focus-within:ring-primary/30">
              <Lock className="h-4 w-4 text-muted-foreground" />
              <input id="login-password" aria-invalid={err} aria-describedby={err ? "login-error" : undefined} type={showPassword ? "text" : "password"} value={p} onChange={(e) => { setP(e.target.value); setErr(false); }} placeholder={t("password")} className="h-12 min-w-0 flex-1 bg-transparent outline-none" autoComplete="current-password" />
              <Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label={t("password")} title={t("password")} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div></div>
            {err && <p id="login-error" role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{t("login_err")}</p>}
            <Button type="submit" disabled={busy} className="min-h-12 w-full">{busy && <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}{t("nav_login")}</Button>
          </form>
          </div>
        </div>
      </div>
    </Frame>
  );
}
