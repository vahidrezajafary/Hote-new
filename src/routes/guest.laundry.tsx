import { apiHotelIdentity } from "@/lib/hotel-identity.functions";
import { hotelPageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { MenuOrder } from "@/components/ely/MenuOrder";
export const Route = createFileRoute("/guest/laundry")({ loader: () => apiHotelIdentity(), head: ({ loaderData }) => hotelPageHead("Laundry", "Browse laundry services and arrange collection.", loaderData?.name), component: () => <MenuOrder deptId="d-laun" pickup /> });
