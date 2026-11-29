import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { createFileRoute } from "@tanstack/react-router";
import { MenuOrder } from "@/components/ely/MenuOrder";
import { hotelPageHead } from "@/lib/page-head";

export const Route = createFileRoute("/guest/department/$deptId")({
  loader: () => apiHotelIdentity(), head: ({ loaderData }) => hotelPageHead("Additional hotel department", "Browse the hotel's additional services and send requests to the department.", loaderData?.name),
  component: Department,
});
function Department() { const { deptId } = Route.useParams(); return <MenuOrder deptId={deptId} />; }