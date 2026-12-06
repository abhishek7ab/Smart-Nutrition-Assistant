export const THALI_SOURCE = "https://www.nin.res.in/ebooks/IFCT2017_16122024.pdf";

// ICMR-NIN Indian Food Composition Tables 2017, Table 1.
// Each row lists energy (kJ), protein, available carbohydrate and fat per 100 g.
const ingredientRows = {
  toor: [1384, 21.7, 55.23, 1.56], // B021
  moong: [1363, 23.88, 52.59, 1.35], // B010
  bhindi: [115, 2.08, 3.62, 0.22], // D056
  pumpkin: [97, 0.84, 4, 0.16], // D066
  atta: [1340, 10.57, 64.17, 1.53], // A019
  rice: [1491, 7.94, 78.24, 0.52], // A015
  tomato: [79, 0.76, 3.2, 0.25], // D075
  paneer: [1278, 18.86, 2.41, 24.78], // L003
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
  ] },
  { id: "sabzi", name: "Sabzi", dishes: [
    dish("bhindi", "Bhindi sabzi", "1 portion · 100 g raw bhindi + 5 g oil", [["bhindi", 100], ["oil", 5]]),
    dish("pumpkin", "Kaddu sabzi", "1 portion · 100 g raw pumpkin + 5 g oil", [["pumpkin", 100], ["oil", 5]]),
  ] },
  { id: "grain", name: "Roti or rice", dishes: [
    dish("roti", "2 phulkas", "2 plain phulkas · 60 g atta total", [["atta", 60]], "Contains wheat"),
    dish("rice", "Steamed rice", "1 katori cooked · from 50 g dry rice", [["rice", 50]]),
  ] },
  { id: "side", name: "Side", dishes: [
    dish("salad", "Tomato koshimbir", "Small side · 80 g raw tomato", [["tomato", 80]]),
    dish("paneer", "Plain paneer", "Small side · 50 g paneer", [["paneer", 50]], "Contains milk"),
  ] },
];

export const THALI_STARTER = { dal: "toor", sabzi: "bhindi", grain: "roti", side: "salad" };

export function getThali(selection) {
  const dishes = THALI_GROUPS.flatMap((group) =>
    group.dishes.filter((option) => option.id === selection[group.id])
  );
  const totals = Object.fromEntries(nutrientKeys.map((key) => [
    key, roundEstimate(dishes.reduce((sum, option) => sum + option.nutrition[key], 0)),
  ]));
  return { dishes, totals };
}
