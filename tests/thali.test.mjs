import assert from "node:assert/strict";
import test from "node:test";
import { THALI_GROUPS, THALI_PRESETS, THALI_STARTER, buildThaliMeal, getThali } from "../src/thali.mjs";

test("the starter has one dish per group and totals match the selected dishes", () => {
  const { dishes, totals } = getThali(THALI_STARTER);
  assert.equal(dishes.length, 4);
  for (const nutrient of Object.keys(totals)) {
    const sum = dishes.reduce((value, dish) => value + dish.nutrition[nutrient], 0);
    assert.equal(totals[nutrient], Number(sum.toFixed(1)));
  }
});

test("swapping roti for rice replaces that dish and updates the totals", () => {
  const starter = getThali(THALI_STARTER);
  const rice = getThali({ ...THALI_STARTER, grain: "rice" });
  assert.deepEqual(rice.dishes.map(({ id }) => id), [THALI_STARTER.dal, THALI_STARTER.sabzi, "rice", THALI_STARTER.side]);
  assert.notEqual(rice.totals.calories, starter.totals.calories);
});

test("empty or invalid selections do not count toward a thali", () => {
  assert.deepEqual(getThali({ grain: "toor", side: "unknown" }), {
    dishes: [], totals: { calories: 0, protein: 0, carbs: 0, fat: 0 },
  });
});

test("all catalog servings and presets are valid with rich variety per group", () => {
  for (const group of THALI_GROUPS) {
    assert.ok(group.dishes.length >= 5, `${group.id} should offer at least 5 options`);
    for (const dish of group.dishes) {
      assert.match(dish.portion, /\d/);
      assert.ok(Object.values(dish.nutrition).every(value => Number.isFinite(value) && value >= 0));
    }
  }
  for (const preset of THALI_PRESETS) {
    const { dishes } = getThali(preset.selection);
    assert.equal(dishes.length, 4, `${preset.id} preset should select 4 dishes`);
  }
});

test("buildThaliMeal converts a thali selection into a meal plan item", () => {
  const meal = buildThaliMeal(THALI_STARTER, "Dinner");
  assert.ok(meal.name.startsWith("Dinner: Custom Indian Thali"));
  assert.equal(meal.ingredients.length, 4);
  assert.ok(meal.approx_calories > 0);
  assert.ok(meal.macros.protein_g > 0);
  assert.equal(buildThaliMeal({}), null);
});
