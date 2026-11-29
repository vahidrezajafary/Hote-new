import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { hotelPageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { MenuOrder } from "@/components/ely/MenuOrder";
export const Route = createFileRoute("/guest/restaurant")({ loader: () => apiHotelIdentity(), head: ({ loaderData }) => hotelPageHead("Restaurant", "Explore dishes, prices and ingredients, and speak with the hotel concierge.", loaderData?.name), component: () => <MenuOrder deptId="d-rest" /> });
