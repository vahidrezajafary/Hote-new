import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { hotelPageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { MenuOrder } from "@/components/ely/MenuOrder";
import { useLang } from "@/lib/i18n";
export const Route = createFileRoute("/guest/halls")({ loader: () => apiHotelIdentity(), head: ({ loaderData }) => hotelPageHead("Conference halls", "Browse conference and seminar spaces and request a booking.", loaderData?.name), component: Halls });
function Halls() { const { t } = useLang(); return <MenuOrder deptId="d-halls" pickup timeType="datetime-local" timeLabel={t("booking_time")} info={t("halls_note")} />; }
