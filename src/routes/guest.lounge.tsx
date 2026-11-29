import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { hotelPageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { MenuOrder } from "@/components/ely/MenuOrder";
import { useLang } from "@/lib/i18n";
export const Route = createFileRoute("/guest/lounge")({ loader: () => apiHotelIdentity(), head: ({ loaderData }) => hotelPageHead("Lounge", "Browse lounge drinks and refreshments.", loaderData?.name), component: Lounge });
function Lounge() { const { t } = useLang(); return <MenuOrder deptId="d-lounge" groups={[{ cat: "hot", label: t("hot") }, { cat: "cold", label: t("cold") }, { cat: "food", label: t("sweets") }]} />; }
