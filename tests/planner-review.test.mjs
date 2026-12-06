import test from "node:test";
import assert from "node:assert/strict";
import { displayMeasurement, toMetricMeasurement, invalidMeasurements, mealTotals, adjustPortions, aggregateIngredients, matchPantry, scaledIngredientText, browserSwapPreferences, pantryIngredientKey, mealMacroRatios } from "../planner-review.mjs";

test("displaying imperial units preserves canonical measurements", () => {
  assert.equal(displayMeasurement(74, "weight_kg", "imperial"), 163.14);
  assert.ok(Math.abs(toMetricMeasurement(163.14, "weight_kg", "imperial") - 74) < 0.01);
  assert.equal(displayMeasurement(178, "height_cm", "imperial"), 70.08);
  assert.equal(displayMeasurement("", "height_cm", "imperial"), "");
});

test("shared validation rejects missing, out-of-range and fractional ages", () => {
  assert.deepEqual(invalidMeasurements({ age: 121, height_cm: 178, weight_kg: "" }), ["age", "weight_kg"]);
  assert.deepEqual(invalidMeasurements({ age: 28.5, height_cm: 178, weight_kg: 74 }), ["age"]);
  assert.deepEqual(invalidMeasurements({ age: 28, height_cm: 178, weight_kg: 74 }), []);
});

test("portion adjustment closes a reasonable gap without changing the base recipe", () => {
  const meals = [{ approx_calories: 430, ingredients: ["2 chillas"], macros: { protein_g: 28 } }, { approx_calories: 540 }];
  const adjusted = adjustPortions(meals, 1500);
  assert.equal(mealTotals(adjusted).actual_calories, 1500);
  assert.deepEqual(adjusted[0].ingredients, ["2 chillas"]);
  assert.ok(adjusted[0].serving_multiplier > 1);
  assert.equal(adjustPortions([{ ...meals[0], unavailable: true }], 900), null);
  assert.equal(adjustPortions(meals, 2500), null);
});

test("grocery quantities combine across meals and retain distinct units", () => {
  const entries = aggregateIngredients([
    { ingredients: ["1/2 cup rice", "100g paneer", "salt to taste"] },
    { ingredients: ["1 cup rice", "50 g paneer", "2 tbsp rice", "salt to taste"] },
    { ingredients: ["1/4 cup rice"], serving_multiplier: 2 },
  ]);
  assert.deepEqual(entries.map(({ text }) => text), ["2 cups rice", "150 g paneer", "salt to taste", "2 tbsp rice"]);
});

test("pantry matches report missing ingredients without matching inside words", () => {
  const match = matchPantry(["1 cup rice", "100 g paneer", "salt to taste"], ["rice", "pea"]);
  assert.deepEqual(match, { found: ["1 cup rice"], missing: ["100 g paneer", "salt to taste"] });
});

test("pantry matches handle singular and plural forms safely", () => {
  const match = matchPantry(["2 tomatoes", "1 onion", "2 tbsp peanuts"], ["tomato", "onions", "pea"]);
  assert.deepEqual(match, { found: ["2 tomatoes", "1 onion"], missing: ["2 tbsp peanuts"] });
});

test("pantry ingredient aliases work in Marathi and Romanized spellings", () => {
  assert.equal(pantryIngredientKey("  पालक "), pantryIngredientKey("spinach"));
  assert.deepEqual(matchPantry(["1 cup spinach", "1 cup dahi", "1 chopped onion", "3 tsp moong dal"], ["पालक", "curd", "kanda", "chana dal"]), {
    found: ["1 cup spinach", "1 cup dahi", "1 chopped onion"],
    missing: ["3 tsp moong dal"],
  });
  assert.equal(matchPantry(["1 cup spinach"], ["baby palak"]).found.length, 0);
});

test("macro bars use the recorded grams and omit unavailable or unknown data", () => {
  assert.deepEqual(mealMacroRatios({ protein_g: 0, carbs_g: 20, fats_g: 0 }), { protein: 0, carbs: 100, fat: 0 });
  assert.deepEqual(mealMacroRatios({ protein_g: 1, carbs_g: 1, fats_g: 0 }), { protein: 50, carbs: 50, fat: 0 });
  assert.equal(mealMacroRatios({ protein_g: 0, carbs_g: 0, fats_g: 0 }), null);
  assert.equal(mealMacroRatios({ protein_g: 0, carbs_g: 10 }), null);
  assert.equal(mealMacroRatios({ protein_g: 1, carbs_g: 10, fats_g: null }), null);
});

test("cooking quantities use the shopping-list conversion rules", () => {
  assert.equal(scaledIngredientText("150g paneer", 1.6), "240 g paneer");
  assert.equal(scaledIngredientText({ name: "rice", amount: "½ cup" }, 2), "1 cup rice");
  assert.equal(scaledIngredientText("salt to taste", 2), "salt to taste");
  assert.equal(scaledIngredientText("2–3 green chillies", 1.5), "2–3 green chillies");
  assert.equal(scaledIngredientText("150g paneer"), "150g paneer");
});

test("saved swap preferences omit names and body measurements", () => {
  const allergies = ["nuts"];
  const saved = browserSwapPreferences({ name: "Example", age: 29, weight_kg: 70, height_cm: 175,
    diet: "indian vegetarian", allergies, conditions: ["thyroid"], cuisine: "indian", budget: "low" });
  assert.deepEqual(saved, { diet: "indian vegetarian", allergies: ["nuts"], conditions: ["thyroid"], cuisine: "indian", budget: "low" });
  allergies.push("milk");
  assert.deepEqual(saved.allergies, ["nuts"]);
});
