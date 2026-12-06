import React, { useState, useMemo } from "react";
import { t } from "../../i18n.js";
import { matchPantry } from "../../planner-review.mjs";
import { filterAllergies, getAllCatalogMeals } from "../../nutritionEngineClient.js";
import { Icon } from "./Icon.jsx";

const STAPLE_CHIPS = [
  "Spinach", "Paneer", "Eggs", "Oats", "Curd", "Rice",
  "Chickpeas", "Chicken", "Tomatoes", "Tofu", "Lentils", "Cucumber"
];

export function PantryMatcher({ diet, allergies, onOpenRecipe, onStartCooking }) {
  const [selectedPantry, setSelectedPantry] = useState(["Spinach", "Paneer", "Tomatoes"]);
  const [customInput, setCustomInput] = useState("");

  const handleToggleStaple = (chip) => {
    setSelectedPantry((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
    );
  };

  const handleAddCustom = (e) => {
    e.preventDefault();
    const val = customInput.trim();
    if (!val) return;
    if (!selectedPantry.map((s) => s.toLowerCase()).includes(val.toLowerCase())) {
      setSelectedPantry((prev) => [...prev, val]);
    }
    setCustomInput("");
  };

  const handleRemove = (item) => {
    setSelectedPantry((prev) => prev.filter((c) => c !== item));
  };

  // Rank meals by how many selected pantry items they contain
  const matchedMeals = useMemo(() => {
    if (selectedPantry.length === 0) return [];
    const exclusions = Array.isArray(allergies) ? allergies : (allergies || "").split(",").map((term) => term.trim()).filter(Boolean);
    return filterAllergies(getAllCatalogMeals(diet), exclusions)
      .map((meal) => ({ meal, ...matchPantry(meal.ingredients || [], selectedPantry) }))
      .filter(({ found }) => found.length > 0)
      .sort((a, b) => a.missing.length - b.missing.length || b.found.length - a.found.length)
      .slice(0, 6);
  }, [selectedPantry, diet, allergies]);

  return (
    <section id="pantry-matcher" className="pantry-matcher-section" aria-labelledby="pantry-title">
      <div className="pantry-matcher-card">
        <header className="pantry-header">
          <div className="pantry-tag">
            <Icon.leaf style={{ width: 14, height: 14 }} />
            {t("Pantry matcher")}
          </div>
          <h2 id="pantry-title" className="pantry-title">{t("What's in your fridge right now?")}</h2>
          <p className="pantry-description">
            {t("Add what you have to see matching recipes and what you still need.")}
            {" "}{t("Diet: {diet}. Your listed exclusions are applied.", { diet: t(diet || "balanced") })}
          </p>
        </header>

        <div className="pantry-workspace">
          <aside className="pantry-controls-wrap" aria-labelledby="pantry-ingredients-title">
            <h3 id="pantry-ingredients-title">{t("Your ingredients")}</h3>
            <form className="pantry-input-row" onSubmit={handleAddCustom}>
              <input
                type="text"
                className="pantry-text-input"
                aria-label={t("Ingredient name")}
                placeholder={t("e.g. sweet potato")}
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
              />
              <button className="btn-add-ingredient" type="submit" disabled={!customInput.trim()} aria-label={t("Add ingredient")}>
                {t("Add")}
              </button>
            </form>

            <div>
              <div className="pantry-staples-label">{t("Popular staple pantry items:")}</div>
              <div className="pantry-staple-chips">
                {STAPLE_CHIPS.map((chip) => {
                  const isSelected = selectedPantry.includes(chip);
                  return (
                    <button
                      key={chip}
                      type="button"
                      className={`staple-chip ${isSelected ? "selected" : ""}`}
                      aria-pressed={isSelected}
                      onClick={() => handleToggleStaple(chip)}
                    >
                      <span aria-hidden="true">{isSelected ? "✓" : "+"}</span> {t(chip)}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedPantry.length > 0 && (
              <div className="pantry-active-tags">
                <span className="pantry-active-label">{t("In your kitchen ({n}):", { n: selectedPantry.length })}</span>
                {selectedPantry.map((item) => (
                  <span key={item} className="active-ingr-pill">
                    {t(item)}
                    <button
                      type="button"
                      className="btn-remove-ingr"
                      onClick={() => handleRemove(item)}
                      aria-label={t("Remove {ingredient}", { ingredient: t(item) })}
                    >
                      ×
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  className="btn-clear-pantry"
                  onClick={() => setSelectedPantry([])}
                >
                  {t("Clear all")}
                </button>
              </div>
            )}
          </aside>

          <div className="pantry-results">
            <div className="pantry-results-header">
              <h3>{t("Recipe matches")}</h3>
              <span className="pantry-results-count" role="status">
                {matchedMeals.length > 0
                  ? t("{n} recipes", { n: matchedMeals.length })
                  : selectedPantry.length === 0
                  ? t("Select ingredients above to find matching meals.")
                  : t("No matching recipes found with these exact ingredients.")}
              </span>
            </div>

            {matchedMeals.length > 0 ? (
              <div className="pantry-results-grid">
                {matchedMeals.map(({ meal, found, missing }) => {
                  const slot = meal.name.match(/^(Breakfast|Lunch|Dinner|Snack):\s*/i);
                  const title = t(meal.name);
                  const total = found.length + missing.length;
                  return (
                    <article key={meal.name} className={`pantry-meal-card ${missing.length ? "" : "pantry-meal-ready"}`}>
                      <div className="pantry-meal-card-top">
                        {slot && <span className="pantry-meal-slot">{t(slot[1])}</span>}
                        <h4 className="pantry-meal-name">{slot ? title.replace(/^[^:]+:\s*/, "") : title}</h4>
                        <div className="pantry-meal-macros">
                          <span><strong>{meal.approx_calories}</strong> {t("kcal")}</span>
                          <span><strong>{meal.macros?.protein_g || 0}g</strong> {t("Protein")}</span>
                          {meal.cook_time && <span>{meal.cook_time}</span>}
                        </div>
                        <div className="pantry-readiness">
                          <div className="pantry-match-badge">
                            {t("You have {have} of {total} ingredients", { have: found.length, total })}
                          </div>
                          <progress className="pantry-match-meter" aria-label={t("Ingredients matched")} value={found.length} max={total} />
                          {missing.length ? (
                            <div className="pantry-missing">
                              <span>{t("Still needed:")}</span>
                              <ul>{missing.map((item, index) => <li key={index}>{t(item)}</li>)}</ul>
                            </div>
                          ) : <p className="pantry-ready-message">{t("All listed ingredients matched.")}</p>}
                        </div>
                      </div>

                      <div className="pantry-meal-actions">
                        <button
                          type="button"
                          className={missing.length ? "btn-pantry-primary" : "btn-pantry-secondary"}
                          aria-haspopup="dialog"
                          onClick={() => onOpenRecipe(meal)}
                        >
                          {t("Recipe Details")}
                        </button>
                        <button
                          type="button"
                          className={missing.length ? "btn-pantry-secondary" : "btn-pantry-primary"}
                          aria-haspopup="dialog"
                          onClick={() => onStartCooking(meal)}
                        >
                          {t("Cook")}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : selectedPantry.length > 0 ? (
              <div className="pantry-empty-prompt">
                {t("Try clicking popular staples like")} <strong>{t("Spinach")}</strong>, <strong>{t("Paneer")}</strong>, {t("or")} <strong>{t("Oats")}</strong>.
              </div>
            ) : (
              <div className="pantry-empty-prompt">{t("Add a few ingredients to get started.")}</div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
