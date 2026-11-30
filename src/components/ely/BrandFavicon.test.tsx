import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BrandFavicon } from "./BrandFavicon";
const state=vi.hoisted(()=>({hotel:{name:"Misagh",media:{logo:{url:"https://example.test/logo.webp",removed:false}}},location:{href:"/"}}));
vi.mock("@/lib/use-hotel",()=>({useHotel:()=>state.hotel}));
vi.mock("@tanstack/react-router",()=>({useLocation:()=>state.location}));
afterEach(()=>{cleanup();document.head.querySelectorAll('link[rel="icon"]').forEach(x=>x.remove());});
it("uses the configured logo and follows replacement, navigation and removal",()=>{
  const link=document.createElement("link");link.rel="icon";link.href="/favicon.svg";link.type="image/svg+xml";document.head.appendChild(link);
  const view=render(<BrandFavicon/>);
  expect(link.href).toBe(state.hotel.media.logo.url);expect(link.hasAttribute("type")).toBe(false);
  state.hotel.media.logo.url="https://example.test/replacement.png";view.rerender(<BrandFavicon/>);
  expect(link.href).toBe(state.hotel.media.logo.url);
  link.href="/favicon.svg";state.location.href="/guest/restaurant";view.rerender(<BrandFavicon/>);
  expect(link.href).toBe(state.hotel.media.logo.url);
  state.hotel.media.logo.removed=true;view.rerender(<BrandFavicon/>);
  expect(decodeURIComponent(link.href)).toContain(">M</text>");
});
