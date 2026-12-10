export const THALI_SOURCE = "https://www.nin.res.in/ebooks/IFCT2017_16122024.pdf";

// ICMR-NIN Indian Food Composition Tables 2017, Table 1.
// Each row lists energy (kJ), protein, available carbohydrate and fat per 100 g.
const ingredientRows = {
  toor: [1384, 21.7, 55.23, 1.56], // B021 Red gram, dal
  moong: [1363, 23.88, 52.59, 1.35], // B010 Green gram, dal
  masoor: [1376, 24.35, 53.5, 0.75], // Red lentil, dal
  chana_dal: [1377, 21.55, 46.72, 5.31], // B002 Bengal gram, dal
  rajma: [1252, 19.91, 48.61, 1.77], // B014 Rajma, red
  bhindi: [115, 2.08, 3.62, 0.22], // D056 Ladies finger
  pumpkin: [97, 0.84, 4, 0.16], // D066 Pumpkin, orange
  spinach: [102, 2.14, 2.05, 0.64], // Spinach
  brinjal: [106, 1.48, 3.52, 0.32], // Brinjal
  cauliflower: [96, 2.15, 2.03, 0.44], // Cauliflower
  potato: [292, 1.54, 14.89, 0.23], // Potato
  peas: [340, 7.25, 11.88, 0.13], // Peas, green
  atta: [1340, 10.57, 64.17, 1.53], // A019 Wheat flour, atta
  rice: [1491, 7.94, 78.24, 0.52], // A015 Rice, raw, milled
  brown_rice: [1480, 8.1, 75.5, 1.8], // Rice, brown
  jowar: [1398, 9.97, 67.68, 1.73], // Sorghum (Jowar)
  bajra: [1456, 10.96, 61.78, 5.43], // Pearl millet (Bajra)
  tomato: [79, 0.76, 3.2, 0.25], // D075 Tomato, ripe
  cucumber: [54, 0.71, 1.98, 0.16], // Cucumber
  paneer: [1278, 18.86, 2.41, 24.78], // L003 Paneer
  curd: [257, 3.1, 4.7, 3.3], // Cow milk curd (Dahi)
  buttermilk: [112, 1.6, 2.4, 1.2], // Spiced buttermilk (Chaas)
  sprouts: [195, 4.5, 7.2, 0.3], // Sprouted moong
  oil: [3765.6, 0, 0, 100], // 9 kcal per gram of oil
};

const nutrientKeys = ["calories", "protein", "carbs", "fat"];
const roundEstimate = (value) => Number(value.toFixed(1));

function dish(id, name, portion, ingredients, allergen) {
  const values = [0, 0, 0, 0];
  for (const [ingredient, grams] of ingredients) {
    ingredientRows[ingredient].forEach((value, index) => {
      values[index] += value * grams / 100;
    });
  }
  values[0] /= 4.184;
  return {
    id, name, portion, allergen,
    nutrition: Object.fromEntries(nutrientKeys.map((key, index) => [key, roundEstimate(values[index])])),
  };
}

export const THALI_GROUPS = [
  { id: "dal", name: "Dal", dishes: [
    dish("toor", "Toor dal", "1 katori cooked · 35 g dry dal + 3 g oil", [["toor", 35], ["oil", 3]]),
    dish("moong", "Moong dal", "1 katori cooked · 35 g dry dal + 3 g oil", [["moong", 35], ["oil", 3]]),
    dish("masoor", "Masoor dal", "1 katori cooked · 35 g dry red lentil + 3 g oil", [["masoor", 35], ["oil", 3]]),
    dish("chana_dal", "Chana dal", "1 katori cooked · 35 g dry chana dal + 3 g oil", [["chana_dal", 35], ["oil", 3]]),
    dish("rajma", "Rajma masala", "1 katori cooked · 40 g dry rajma + 4 g oil", [["rajma", 40], ["oil", 4]]),
  ] },
  { id: "sabzi", name: "Sabzi", dishes: [
    dish("bhindi", "Bhindi sabzi", "1 portion · 100 g raw bhindi + 5 g oil", [["bhindi", 100], ["oil", 5]]),
    dish("pumpkin", "Kaddu sabzi", "1 portion · 100 g raw pumpkin + 5 g oil", [["pumpkin", 100], ["oil", 5]]),
    dish("palak", "Palak paneer", "1 portion · 100 g spinach + 40 g paneer + 4 g oil", [["spinach", 100], ["paneer", 40], ["oil", 4]], "Contains milk"),
    dish("baingan", "Baingan bharta", "1 portion · 120 g roasted brinjal + 4 g oil", [["brinjal", 120], ["oil", 4]]),
    dish("gobi", "Aloo gobi", "1 portion · 70 g cauliflower + 50 g potato + 5 g oil", [["cauliflower", 70], ["potato", 50], ["oil", 5]]),
    dish("matar", "Green peas masala", "1 portion · 75 g green peas + 4 g oil", [["peas", 75], ["oil", 4]]),
  ] },
  { id: "grain", name: "Roti or rice", dishes: [
    dish("roti", "2 phulkas", "2 plain phulkas · 60 g atta total", [["atta", 60]], "Contains wheat"),
    dish("rice", "Steamed rice", "1 katori cooked · from 50 g dry rice", [["rice", 50]]),
    dish("brown_rice", "Brown rice", "1 katori cooked · from 50 g dry brown rice", [["brown_rice", 50]]),
    dish("jowar", "Jowar bhakri", "1 bhakri · 60 g jowar flour", [["jowar", 60]]),
    dish("bajra", "Bajra bhakri", "1 bhakri · 60 g bajra flour", [["bajra", 60]]),
  ] },
  { id: "side", name: "Side", dishes: [
    dish("salad", "Tomato koshimbir", "Small side · 80 g raw tomato", [["tomato", 80]]),
    dish("paneer", "Plain paneer", "Small side · 50 g paneer", [["paneer", 50]], "Contains milk"),
    dish("curd", "Fresh curd (Dahi)", "1 katori · 100 g curd", [["curd", 100]], "Contains milk"),
    dish("raita", "Cucumber raita", "1 katori · 80 g curd + 50 g cucumber", [["curd", 80], ["cucumber", 50]], "Contains milk"),
    dish("chaas", "Masala chaas", "1 glass · 200 ml spiced buttermilk", [["buttermilk", 200]], "Contains milk"),
    dish("sprouts", "Moong sprouts", "1 small katori · 50 g sprouted moong", [["sprouts", 50]]),
  ] },
];

export const THALI_STARTER = { dal: "toor", sabzi: "bhindi", grain: "roti", side: "salad" };

export const THALI_PRESETS = [
  { id: "classic", label: "Classic Everyday", selection: THALI_STARTER },
  { id: "protein", label: "High-Protein Plate", selection: { dal: "moong", sabzi: "palak", grain: "roti", side: "paneer" } },
  { id: "millet", label: "Gluten-Free Millet", selection: { dal: "chana_dal", sabzi: "baingan", grain: "jowar", side: "raita" } },
  { id: "vegan", label: "Dairy-Free Vegan", selection: { dal: "rajma", sabzi: "matar", grain: "brown_rice", side: "sprouts" } },
];

export function getThali(selection) {
  const dishes = THALI_GROUPS.flatMap((group) =>
    group.dishes.filter((option) => option.id === selection[group.id])
  );
  const totals = Object.fromEntries(nutrientKeys.map((key) => [
    key, roundEstimate(dishes.reduce((sum, option) => sum + option.nutrition[key], 0)),
  ]));
  return { dishes, totals };
}

export function buildThaliMeal(selection, slot = "Lunch") {
  const { dishes, totals } = getThali(selection);
  if (dishes.length === 0) return null;
  const label = slot === "Dinner" ? "Dinner" : "Lunch";
  const summary = dishes.map((dishItem) => dishItem.name).join(", ");
  return {
    name: `${label}: Custom Indian Thali (${summary})`,
    ingredients: dishes.map((dishItem) => `${dishItem.name} (${dishItem.portion})`),
    approx_calories: Math.round(totals.calories),
    macros: {
      protein_g: Math.round(totals.protein),
      carbs_g: Math.round(totals.carbs),
      fats_g: Math.round(totals.fat),
    },
    reason: "Custom ICMR-NIN Indian thali built from your selected dishes.",
    prep_time: "15 mins",
    cook_time: "25 mins",
    difficulty: "Easy",
    instructions: dishes.map((dishItem) => `Prepare ${dishItem.name}: ${dishItem.portion}`),
  };
}
