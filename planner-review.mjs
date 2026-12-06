export const measurementLimits = {
  age: [10, 120],
  height_cm: [50, 300],
  weight_kg: [20, 400],
};

const imperialPerMetric = { height_cm: 1 / 2.54, weight_kg: 2.20462262185 };

export function displayMeasurement(value, field, units) {
  if (value === "" || units !== "imperial") return value;
  return Number((value * imperialPerMetric[field]).toFixed(2));
}

export function toMetricMeasurement(value, field, units) {
  if (value === "" || units !== "imperial") return value;
  return Number((Number(value) / imperialPerMetric[field]).toFixed(2));
}

export function invalidMeasurements(profile) {
  return Object.entries(measurementLimits).filter(([field, [min, max]]) => {
    const value = Number(profile[field]);
    return !Number.isFinite(value) || value < min || value > max || (field === "age" && !Number.isInteger(value));
  }).map(([field]) => field);
}

export function mealTotals(meals) {
  const totals = { actual_calories: 0, total_macros: { protein_g: 0, carbs_g: 0, fats_g: 0 } };
  for (const meal of meals) {
    if (meal.unavailable) continue;
    totals.actual_calories += Number(meal.approx_calories) || 0;
    for (const key of Object.keys(totals.total_macros)) totals.total_macros[key] += Number(meal.macros?.[key]) || 0;
  }
  return totals;
}

export function mealMacroRatios(macros) {
  const grams = [macros?.protein_g, macros?.carbs_g, macros?.fats_g];
  if (grams.some(value => value == null || value === "" || !Number.isFinite(Number(value)) || Number(value) < 0)) return null;
  const energy = grams.map((value, index) => Number(value) * (index === 2 ? 9 : 4));
  const total = energy.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return null;
  const [protein, carbs, fat] = energy.map(value => value * 100 / total);
  return { protein, carbs, fat };
}

export function adjustPortions(meals, target) {
  const total = mealTotals(meals).actual_calories;
  const ratio = target / total;
  if (!Number.isFinite(ratio) || ratio < 0.5 || ratio > 2 || meals.some(meal =>
    meal.unavailable || !meal.approx_calories || (meal.serving_multiplier ?? 1) * ratio < 0.5 ||
    (meal.serving_multiplier ?? 1) * ratio > 2
  )) return null;

  let apportioned = 0;
  return meals.map((meal, index) => {
    const calories = index === meals.length - 1 ? target - apportioned : Math.round(meal.approx_calories * ratio);
    apportioned += calories;
    return {
      ...meal,
      approx_calories: calories,
      serving_multiplier: (meal.serving_multiplier ?? 1) * ratio,
      macros: Object.fromEntries(Object.entries(meal.macros ?? {}).map(([key, value]) => [key, Math.round(value * ratio)])),
    };
  });
}

export function ingredientText(ingredient) {
  if (ingredient && typeof ingredient === "object") {
    const name = ingredient.name || ingredient.item;
    return name ? [ingredient.amount || ingredient.quantity, name].filter(Boolean).join(" ") : Object.values(ingredient).join(" - ");
  }
  return String(ingredient ?? "").trim();
}

const fractions = { "¼": "1/4", "½": "1/2", "¾": "3/4", "⅓": "1/3", "⅔": "2/3", "⅛": "1/8" };
const units = { cup: "cup", cups: "cup", tbsp: "tbsp", tsp: "tsp", g: "g", kg: "kg", ml: "ml", l: "L", oz: "oz", lb: "lb" };

function parseIngredient(text) {
  const normalized = text.replace(/[¼½¾⅓⅔⅛]/g, (char, index) => (/\d/.test(text[index - 1] || "") ? " " : "") + fractions[char]);
  const match = normalized.match(/^(\d+(?:\.\d+)?(?:\s+\d+\/\d+|\/\d+)?)\s*(.+)$/);
  if (!match || /^[\d/–—-]/.test(match[2])) return { amount: null, unit: "", name: text };
  const amount = match[1].split(/\s+/).reduce((sum, part) => {
    const [numerator, denominator = 1] = part.split("/").map(Number);
    return sum + numerator / denominator;
  }, 0);
  if (!Number.isFinite(amount)) return { amount: null, unit: "", name: text };
  const parts = match[2].match(/^(cups?|tbsp|tsp|kg|g|ml|l|oz|lb)\s+(.+)$/i);
  return { amount, unit: parts ? units[parts[1].toLowerCase()] : "", name: parts ? parts[2] : match[2] };
}

function formatIngredient({ amount, unit, name }) {
  const quantity = amount === null ? null : Number(amount.toFixed(2));
  const displayUnit = unit === "cup" && quantity > 1 ? "cups" : unit;
  return [quantity, displayUnit, name].filter(value => value !== null && value !== "").join(" ");
}

export function scaledIngredientText(ingredient, multiplier = 1) {
  const text = ingredientText(ingredient);
  if (multiplier === 1) return text;
  const item = parseIngredient(text);
  if (item.amount === null) return text;
  return formatIngredient({ ...item, amount: item.amount * multiplier });
}

export function browserSwapPreferences(profile) {
  return {
    diet: profile.diet,
    allergies: [...(profile.allergies ?? [])],
    conditions: [...(profile.conditions ?? [])],
    cuisine: profile.cuisine,
    budget: profile.budget,
  };
}

export function aggregateIngredients(meals) {
  const items = new Map();
  for (const meal of meals) {
    if (meal.unavailable) continue;
    for (const ingredient of meal.ingredients ?? []) {
      const text = ingredientText(ingredient);
      if (!text) continue;
      const item = parseIngredient(text);
      const key = JSON.stringify([item.name.toLowerCase().replace(/\s+/g, " "), item.unit, item.amount === null]);
      const previous = items.get(key);
      if (item.amount !== null) item.amount = (previous?.amount ?? 0) + item.amount * (meal.serving_multiplier ?? 1);
      items.set(key, item);
    }
  }
  return Array.from(items, ([key, item]) => ({ key, name: item.name, text: formatIngredient(item) }));
}

const pantryAliases = [
  ["spinach", "palak", "पालक"],
  ["curd", "dahi", "दही", "yogurt", "yoghurt"],
  ["onion", "kanda", "कांदा", "कांदे", "pyaaz", "pyaz", "प्याज"],
  ["tomato", "tamatar", "टोमॅटो", "टमाटर"],
  ["cucumber", "kakdi", "काकडी", "खीरा"],
  ["potato", "batata", "बटाटा", "बटाटे", "aloo", "आलू"],
  ["paneer", "पनीर"],
  ["okra", "bhindi", "भेंडी", "भिंडी"],
  ["chickpea", "chickpeas", "kabuli chana", "काबुली चणे", "chole", "छोले"],
  ["moong", "mung", "मूग", "मूंग"],
  ["rice", "तांदूळ", "chawal", "चावल"],
  ["cooked rice", "भात", "शिजवलेला भात"],
];

const tokenizePantry = (text) =>
  String(text).normalize("NFKC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)?.join(" ") ?? "";

export function pantryIngredientKey(ingredient) {
  const term = tokenizePantry(ingredient);
  return pantryAliases.find((names) => names.includes(term))?.[0] ?? term;
}

function pantryTermVariants(term) {
  const variants = new Set([term]);
  if (term.endsWith("es") && term.length > 4) variants.add(term.slice(0, -2));
  if (term.endsWith("s") && term.length > 3) variants.add(term.slice(0, -1));
  if (!term.endsWith("s")) {
    variants.add(`${term}s`);
    variants.add(`${term}es`);
  }
  return Array.from(variants);
}

export function matchPantry(ingredients, pantry) {
  const terms = [...new Set(pantry.map(pantryIngredientKey).filter(Boolean).flatMap((key) => {
    const names = pantryAliases.find(([canonical]) => canonical === key) || [key];
    return names.flatMap(pantryTermVariants);
  }))];
  const found = [], missing = [];
  for (const ingredient of ingredients) {
    const text = ingredientText(ingredient);
    const name = " " + tokenizePantry(parseIngredient(text).name) + " ";
    (terms.some((term) => name.includes(" " + term + " ")) ? found : missing).push(text);
  }
  return { found, missing };
}

export function getGroceryCategories(plan) {
  const categories = {
    "Fresh produce": [],
    "Protein & dairy": [],
    "Grains & carbohydrates": [],
    "Pantry & oils": [],
  };
  const meals = plan.is_weekly && plan.days
    ? Object.values(plan.days).flatMap((day) => day.meals || [])
    : plan.meals || [];
  for (const item of aggregateIngredients(meals)) {
    const name = item.name.toLowerCase();
    let category = "Pantry & oils";
    if (/\b(eggs?|chicken|salmon|fish|tofu|paneer|turkey|yogurt|milk|curd|cheese|soya)\b/.test(name)) {
      category = "Protein & dairy";
    } else if (/\b(spinach|palak|berries|apples?|bananas?|tomato(?:es)?|cucumbers?|broccoli|avocados?|peppers?|onions?|oranges?|guavas?|pomegranates?)\b/.test(name)) {
      category = "Fresh produce";
    } else if (/\b(oats?|rice|quinoa|bread|toast|wraps?|roti|paratha|chickpeas?|rajma|dal|lentils?|poha|khichdi|beans)\b/.test(name)) {
      category = "Grains & carbohydrates";
    }
    categories[category].push(item);
  }
  return Object.fromEntries(Object.entries(categories).filter(([, items]) => items.length));
}
