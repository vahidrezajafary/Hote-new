import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { apiPasswordChange } from "@/lib/accounts.functions";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { useLang } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hotelPageHead } from "@/lib/page-head";
export const Route=createFileRoute("/change-password")({loader: () => apiHotelIdentity(), head: ({ loaderData }) => hotelPageHead("Change password", "Secure your hotel account with a new password.", loaderData?.name),component:PasswordChange});
function PasswordChange(){const {token}=useStore();const {logout}=useAuth();const {t}=useLang();const nav=useNavigate();const change=useServerFn(apiPasswordChange);const [current,setCurrent]=useState("");const [password,setPassword]=useState("");const [confirm,setConfirm]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState(false);
return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6"><h1 className="mb-6 text-3xl">{t("change_password")}</h1><form className="space-y-4" onSubmit={async e=>{e.preventDefault();if(!token||password!==confirm){setError(true);return;}setBusy(true);try{await change({data:{token,current,password}});await logout();nav({to:"/login",replace:true});}catch{setError(true);}finally{setBusy(false);}}}><label className="block text-sm">{t("current_password")}<Input type="password" required autoComplete="current-password" value={current} onChange={e=>setCurrent(e.target.value)}/></label><label className="block text-sm">{t("new_password")}<Input type="password" required minLength={6} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><label className="block text-sm">{t("confirm_password")}<Input type="password" required value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>{error&&<p role="alert" className="text-destructive">{t("password_error")}</p>}<Button disabled={busy||!token} type="submit" className="w-full">{t("save")}</Button></form></main>;
}