import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { hotelPageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { MenuOrder } from "@/components/ely/MenuOrder";
import { useLang } from "@/lib/i18n";
export const Route = createFileRoute("/guest/spa")({ loader: () => apiHotelIdentity(), head: ({ loaderData }) => hotelPageHead("Spa and pool", "Explore hotel wellness services and request a session.", loaderData?.name), component: Spa });
function Spa() { const { t } = useLang(); return <MenuOrder deptId="d-spa" pickup timeLabel={t("session_time")} />; }
