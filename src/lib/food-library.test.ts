import { describe, expect, it } from "vitest";
import { FOOD_CATALOG, matchesOutlet, findTemplateItem, foodMatches, templateToItem } from "./food-library";
import { menuItemSchema } from "./menu-rules";
import { hotelKnowledge } from "./hotel-knowledge";
import { makeSeed } from "./seed";
describe("restaurant food library", () => {
  it("preserves the Iranian catalog and adds unique international dishes", () => {
    expect(FOOD_CATALOG).toHaveLength(1134);
    expect(new Set(FOOD_CATALOG.map(f => f.id)).size).toBe(1134);
    expect(new Set(FOOD_CATALOG.map(f => f.name)).size).toBe(1134);
    expect(new Set(FOOD_CATALOG.filter(f => f.id.startsWith("food-")).flatMap(f => f.groups)).size).toBe(18);
    expect(FOOD_CATALOG.filter(f => f.markets.includes("ir") && f.groups.includes("پیتزا"))).toHaveLength(15);
  });
  it("supports Turkish country selection, native search and drink types", () => {
    const foods = FOOD_CATALOG.filter(f => /^tr-\d/.test(f.id));
    expect(foods).toHaveLength(128);
    expect(new Set(foods.flatMap(f => f.groups)).size).toBe(16);
    const iskender = foods.find(f => f.nativeName === "İskender Kebap")!;
    expect(foodMatches(iskender, "iskender")).toBe(true);
    expect(foodMatches(iskender, "İSKENDER")).toBe(true);
    const tea = foods.find(f => f.nativeName === "Türk Çayı")!;
    expect(foodMatches(tea, "turk cayi")).toBe(true);
    expect(templateToItem(tea, "rest", "tea").cat).toBe("hot");
    expect(templateToItem(tea, "rest", "tea").name.tr).toBe("Türk Çayı");
    expect(templateToItem(foods.find(f => f.nativeName === "Ayran")!, "rest", "ayran").cat).toBe("cold");
  });
  it("supports Spanish search and preserves the native language on import", () => {
    const foods = FOOD_CATALOG.filter(f => f.markets.includes("es"));
    expect(foods).toHaveLength(97);
    expect(new Set(foods.flatMap(f => f.groups)).size).toBe(13);
    const dish = foods.find(f => f.nativeName === "Paella valenciana")!;
    expect(foodMatches(dish, "پائیای والنسیایی")).toBe(true);
    expect(foodMatches(dish, "PAELLA VALENCIANA")).toBe(true);
    const item = menuItemSchema.parse(templateToItem(dish, "rest", "paella"));
    expect(item.name).toMatchObject({ es: "Paella valenciana" });
    expect(item.name).not.toHaveProperty("tr");
    expect(item.active).toBe(false);
    const coffee = foods.find(f => f.nativeName === "Café bombón")!;
    expect(foodMatches(coffee, "cafe bombon")).toBe(true);
    expect(templateToItem(coffee, "rest", "coffee").cat).toBe("hot");
    const sangria = foods.find(f => f.nativeName === "Sangría")!;
    expect(templateToItem(sangria, "rest", "sangria").cat).toBe("cold");
    expect(sangria.desc).toContain("الکلی");
    expect(foods.find(f => f.nativeName === "Jamón ibérico")!.contents).toContain("خوک");
  });
  it("reuses existing Italian dishes without duplicate IDs and supports native import", () => {
    const foods = FOOD_CATALOG.filter(f => f.markets.includes("it"));
    expect(foods).toHaveLength(91);
    expect(FOOD_CATALOG.filter(f => f.name === "پیتزا مارگاریتا")).toHaveLength(1);
    const pizza = foods.find(f => f.nativeName === "Pizza Margherita")!;
    expect(pizza.id).toBe("food-18-01");
    expect(pizza.markets).toContain("ir");
    const tiramisu = foods.find(f => f.nativeName === "Tiramisù")!;
    expect(foodMatches(tiramisu, "TIRAMISU")).toBe(true);
    expect(menuItemSchema.parse(templateToItem(tiramisu, "rest", "dessert")).name).toMatchObject({it:"Tiramisù"});
    expect(foods.find(f => f.nativeName === "Spaghetti alla carbonara")!.contents).toContain("خوک");
    expect(templateToItem(foods.find(f => f.nativeName === "Espresso")!, "rest", "coffee").cat).toBe("hot");
    expect(templateToItem(foods.find(f => f.nativeName === "Negroni")!, "rest", "drink").cat).toBe("cold");
  });
  it("supports French accents and ligatures while reusing existing desserts", () => {
    const foods = FOOD_CATALOG.filter(f => f.markets.includes("fr"));
    expect(foods).toHaveLength(95);
    expect(new Set(foods.flatMap(f => f.groups)).size).toBe(15);
    const beef = foods.find(f => f.nativeName === "Bœuf bourguignon")!;
    expect(foodMatches(beef, "BOEUF BOURGUIGNON")).toBe(true);
    expect(beef.contents).toContain("شراب");
    expect(beef.contents).toContain("خوک");
    const eggs = foods.find(f => f.nativeName === "Œufs mayonnaise")!;
    expect(foodMatches(eggs, "oeufs mayonnaise")).toBe(true);
    const dessert = foods.find(f => f.nativeName === "Crème brûlée")!;
    expect(foodMatches(dessert, "creme brulee")).toBe(true);
    expect(menuItemSchema.parse(templateToItem(dessert, "rest", "creme")).name).toMatchObject({fr:"Crème brûlée"});
    expect(FOOD_CATALOG.filter(f => f.name === "موس شکلات")).toHaveLength(1);
    expect(foods.find(f => f.name === "موس شکلات")!.markets).toContain("ir");
    expect(templateToItem(foods.find(f => f.nativeName === "Café crème")!, "rest", "coffee").cat).toBe("hot");
    expect(templateToItem(foods.find(f => f.nativeName === "Kir")!, "rest", "kir").cat).toBe("cold");
  });
  it("supports Saudi selection, Arabic names and shared dishes without duplication", () => {
    const foods = FOOD_CATALOG.filter(f => f.markets.includes("sa"));
    expect(foods).toHaveLength(85);
    expect(new Set(foods.flatMap(f => f.groups)).size).toBe(14);
    const kabsa = foods.find(f => f.nativeName === "كبسة دجاج")!;
    expect(foodMatches(kabsa, "كَبْسَة دَجَاج")).toBe(true);
    expect(foodMatches(kabsa, "chicken kabsa")).toBe(true);
    expect(foodMatches(kabsa, "کبسه مرغ")).toBe(true);
    const item = menuItemSchema.parse(templateToItem(kabsa, "rest", "kabsa"));
    expect(item.name).toMatchObject({ar:"كبسة دجاج",fa:"کبسه مرغ"});
    const rice = foods.find(f => f.nativeName === "أرز حساوي باللحم")!;
    expect(foodMatches(rice, "ارز حساوي")).toBe(true);
    const hummus = foods.find(f => f.name === "حمص")!;
    expect(FOOD_CATALOG.filter(f => f.name === "حمص")).toHaveLength(1);
    expect(hummus.markets).toContain("ir");
    expect(foodMatches(hummus, "عربستان")).toBe(true);
    expect(templateToItem(foods.find(f => f.nativeName === "قهوة سعودية")!, "rest", "coffee").cat).toBe("hot");
    expect(templateToItem(foods.find(f => f.nativeName === "لبن بارد")!, "rest", "laban").cat).toBe("cold");
  });
  it("supports Austrian dishes, German spelling variants and native language", () => {
    const foods = FOOD_CATALOG.filter(f => f.markets.includes("at"));
    expect(foods).toHaveLength(77);
    expect(new Set(foods.flatMap(f => f.groups)).size).toBe(13);
    const schnitzel = foods.find(f => f.nativeName === "Wiener Schnitzel")!;
    expect(schnitzel.contents).toContain("گوساله");
    expect(schnitzel.contents).not.toContain("خوک");
    expect(menuItemSchema.parse(templateToItem(schnitzel, "rest", "schnitzel")).name).toMatchObject({de:"Wiener Schnitzel"});
    const noodles = foods.find(f => f.nativeName === "Käsespätzle")!;
    expect(foodMatches(noodles, "kaesespaetzle")).toBe(true);
    expect(foodMatches(noodles, "kasespatzle")).toBe(true);
    expect(foodMatches(foods.find(f => f.nativeName === "Weißer Spritzer")!, "weisser spritzer")).toBe(true);
    expect(templateToItem(foods.find(f => f.nativeName === "Wiener Melange")!, "rest", "coffee").cat).toBe("hot");
    expect(templateToItem(foods.find(f => f.nativeName === "Almdudler")!, "rest", "drink").cat).toBe("cold");
  });
  it("supports American dishes and reuses existing pizza and desserts", () => {
    const foods = FOOD_CATALOG.filter(f => f.markets.includes("us"));
    expect(foods).toHaveLength(98);
    expect(new Set(foods.flatMap(f => f.groups)).size).toBe(15);
    const burger = foods.find(f => f.nativeName === "Double smash burger")!;
    expect(foodMatches(burger, "DOUBLE SMASH BURGER")).toBe(true);
    expect(foodMatches(burger, "دبل اسمش برگر")).toBe(true);
    expect(menuItemSchema.parse(templateToItem(burger, "rest", "burger")).name).toMatchObject({en:"Double smash burger",fa:"دبل اسمش‌برگر"});
    const pizza = foods.find(f => f.nativeName === "Pepperoni pizza")!;
    expect(pizza.id).toBe("food-18-02");
    expect(pizza.markets).toContain("ir");
    expect(FOOD_CATALOG.filter(f => f.name === "پیتزا پپرونی")).toHaveLength(1);
    expect(FOOD_CATALOG.filter(f => f.name === "چیزکیک")).toHaveLength(1);
    expect(templateToItem(foods.find(f => f.nativeName === "Drip coffee")!, "rest", "coffee").cat).toBe("hot");
    expect(templateToItem(foods.find(f => f.nativeName === "Cold brew coffee")!, "rest", "coldbrew").cat).toBe("cold");
    expect(foods.find(f => f.nativeName === "Bacon cheeseburger")!.contents).toContain("خوک");
  });
  it("supports Germany and shares existing Austrian drinks by ID", () => {
    const foods = FOOD_CATALOG.filter(f => f.markets.includes("de"));
    expect(foods).toHaveLength(77);
    expect(new Set(foods.flatMap(f => f.groups)).size).toBe(13);
    const sausage = foods.find(f => f.nativeName === "Münchner Weißwurst")!;
    expect(foodMatches(sausage, "muenchner weisswurst")).toBe(true);
    expect(foodMatches(sausage, "munchner weisswurst")).toBe(true);
    expect(menuItemSchema.parse(templateToItem(sausage, "rest", "sausage")).name).toMatchObject({de:"Münchner Weißwurst"});
    const drink = foods.find(f => f.nativeName === "Apfelsaft gespritzt")!;
    expect(drink.id).toMatch(/^at-/);
    expect(drink.markets).toContain("at");
    expect(foodMatches(drink, "Apfelschorle")).toBe(true);
    expect(foodMatches(drink, "آلمان")).toBe(true);
    expect(FOOD_CATALOG.filter(f => f.nativeName === "Apfelsaft gespritzt")).toHaveLength(1);
    expect(templateToItem(foods.find(f => f.nativeName === "Filterkaffee")!, "rest", "coffee").cat).toBe("hot");
    expect(templateToItem(drink, "rest", "drink").cat).toBe("cold");
    expect(sausage.contents).toContain("خوک");
  });
  it("independently filters outlet types and countries without duplicate shared dishes", () => {
    for (const country of ["ir", "tr"]) {
      for (const outlet of ["restaurant", "fastfood", "cafe", "lounge"] as const) {
        expect(FOOD_CATALOG.filter(f => f.markets.includes(country) && matchesOutlet(f, outlet)).length).toBeGreaterThan(15);
      }
    }
    const pizza = FOOD_CATALOG.find(f => f.id === "food-18-01")!;
    expect(matchesOutlet(pizza, "restaurant")).toBe(true);
    expect(matchesOutlet(pizza, "fastfood")).toBe(true);
    const kebab = FOOD_CATALOG.find(f => f.name === "چلوکباب کوبیده")!;
    expect(matchesOutlet(kebab, "cafe")).toBe(false);
    const coffee = FOOD_CATALOG.find(f => f.nativeName === "Espresso")!;
    expect(FOOD_CATALOG.filter(f => f.nativeName === "Espresso")).toHaveLength(1);
    expect(coffee.markets).toEqual(expect.arrayContaining(["it", "ir", "tr"]));
    expect(matchesOutlet(coffee, "cafe")).toBe(true);
    expect(matchesOutlet(coffee, "lounge")).toBe(true);
    expect(templateToItem(coffee, "d-cafe", "coffee").cat).toBe("hot");
    const cold = FOOD_CATALOG.find(f => f.name === "آیس‌لاته")!;
    expect(templateToItem(cold, "d-lounge", "cold").cat).toBe("cold");
    expect(templateToItem(cold, "d-lounge", "cold").name.tr).toBe("Buzlu latte");
    const draft = templateToItem(cold, "d-lounge", "cold");
    expect(findTemplateItem([draft], cold)?.id).toBe("cold");
    expect(draft.active).toBe(false);
    const basque = FOOD_CATALOG.filter(f => f.nativeName === "Tarta de queso vasca");
    expect(basque).toHaveLength(1);
    expect(matchesOutlet(basque[0]!, "cafe")).toBe(true);
  });
  it("creates valid Persian sample drafts with available catalog images", () => {
    for (const f of FOOD_CATALOG) {
      const item = menuItemSchema.parse(templateToItem(f, "d-restaurant", f.id));
      expect(item.active).toBe(false); expect(item.image === undefined || item.image.startsWith("/menu-images/")).toBe(true);
      expect(item.imageRemoved).toBe(!item.image); expect(item.price).toBeGreaterThan(0);
      expect(item.details?.contents.fa).toBeTruthy();
    }
  });
  it("normalizes Arabic letters and half spaces and avoids duplicate menu additions", () => {
    const food = FOOD_CATALOG.find(f => f.name === "کشک‌بادمجان")!;
    expect(foodMatches(food, "كشك بادمجان")).toBe(true);
    const item = templateToItem(food,"d-restaurant","custom");
    expect(findTemplateItem([{...item,libraryId:undefined}],food)?.id).toBe("custom");
  });
  it("does not expose inactive or removed dishes to the assistant", () => {
    const db = makeSeed();
    db.menu = [templateToItem(FOOD_CATALOG[0]!, "d-restaurant", "draft"), {...templateToItem(FOOD_CATALOG[1]!, "d-restaurant", "gone"),active:true,removed:true}];
    expect(hotelKnowledge(db).menu).toEqual([]);
  });
});
