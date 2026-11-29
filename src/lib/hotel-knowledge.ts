import {businessOf,businessDeptActive} from "./business";
import { LANG_CURRENCY } from "./currencies";
import type { DB } from "./seed";
import { DETAILS, menuDetails } from "./details";
import { marketRules } from "./market";
import { hotelSettings } from "./hotel-settings";
export function hotelKnowledge(db: Pick<DB, "business" | "market" | "menu" | "depts" | "rates" | "hotel">, deptId?: string) {
  const market = marketRules(db.market);
  return {
    business: businessOf(db.business),
    hotel: hotelSettings(db.hotel).hotelName,
    baseCurrency: market.currency,
    timeZone: market.timeZone,
    hotelLocalTime: new Intl.DateTimeFormat("en-GB",{timeZone:market.timeZone,dateStyle:"full",timeStyle:"short"}).format(new Date()),
    exchangeRates: { baseMajorUnitsPerUnit: { USD: db.rates.usd, SAR: db.rates.sar, ...(db.rates.fx ?? {}) }, guestLanguageCurrency: { ...LANG_CURRENCY, ...(db.rates.langCurrency ?? {}) } },
    priceRule: `Menu price is in major units of ${market.currency}. Always quote the hotel's base currency, regardless of the guest's language. Foreign-currency conversion is indicative, not an accepted settlement currency. Only convert with an explicitly supplied positive rate; never invent a rate. Do not call TRY amounts toman.`,
    departments: db.depts.filter((d) => businessDeptActive(d,db.business) && (!deptId || d.id === deptId)),
    menu: db.menu.filter((m) => m.active !== false && !m.removed && db.depts.some(d => d.id === m.deptId && businessDeptActive(d,db.business)) && (!deptId || m.deptId === deptId)).map((m) => ({
      id: m.id, deptId: m.deptId, name: m.name, description: m.desc, price: m.price / 10 ** market.scale, currency: market.currency, ...(market.country === "IR" ? {priceToman:m.price} : {}),
      details: menuDetails(m.details ?? DETAILS[m.id]) ?? null,
      detailsSource: m.details ? "hotel-edited; not independently verified" : "illustrative sample; confirm ingredients with staff",
    })),
  };
}