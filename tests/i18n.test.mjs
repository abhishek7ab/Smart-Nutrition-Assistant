import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MR_CATALOG_MEALS, MR_CATALOG_INGREDIENTS } from "../i18n-catalog.mjs";

test("Marathi catalog dictionary covers all meal titles and ingredients", () => {
  const catalog = JSON.parse(readFileSync(new URL("../data/meal_catalog.json", import.meta.url), "utf8"));
  for (const slots of Object.values(catalog.diets || {})) {
    for (const meals of Object.values(slots || {})) {
      for (const meal of meals || []) {
        const cleanName = meal.name.replace(/^(Breakfast|Lunch|Dinner|Snack):\s*/i, "");
        assert.ok(MR_CATALOG_MEALS[cleanName], `Missing Marathi meal title: ${cleanName}`);
        for (const ing of meal.ingredients || []) {
          const text = typeof ing === "string" ? ing : ing.name || "";
          assert.ok(MR_CATALOG_INGREDIENTS[text], `Missing Marathi ingredient: ${text}`);
        }
      }
    }
  }
});
