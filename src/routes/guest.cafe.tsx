import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { hotelPageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { MenuOrder } from "@/components/ely/MenuOrder";
import { useLang } from "@/lib/i18n";
export const Route = createFileRoute("/guest/cafe")({ loader: () => apiHotelIdentity(), head: ({ loaderData }) => hotelPageHead("Café", "Explore hot and cold drinks and contact café staff in your language.", loaderData?.name), component: Cafe });
function Cafe() { const { t } = useLang(); return <MenuOrder deptId="d-cafe" groups={[{ cat: "hot", label: t("hot") }, { cat: "cold", label: t("cold") }]} />; }
