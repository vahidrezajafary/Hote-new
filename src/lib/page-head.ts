import { BRAND } from "@/config/brand";

export function hotelPageHead(page: string, description: string, name: string = BRAND.name) {
  const title = `${page} — ${name}`;
  return { meta: [
    { title }, { name: "description", content: description },
    { property: "og:title", content: title }, { property: "og:description", content: description },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] };
}