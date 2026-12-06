import React, { useState, useMemo, useEffect } from "react";
import { t } from "../../i18n.js";
import { matchPantry, pantryIngredientKey } from "../../planner-review.mjs";
import { filterAllergies, getAllCatalogMeals } from "../../nutritionEngineClient.js";
import { Icon } from "./Icon.jsx";

const PANTRY_STORAGE_KEY = "smart_nutrition_pantry";
const DEFAULT_PANTRY = ["Spinach", "Paneer", "Tomato"];

// Diet tags: "meat" (chicken/fish), "egg", "dairy" (milk/curd/paneer), "root" (onion/garlic/potato), "grain" (oats/rice/dal/chickpeas/rajma)
const STAPLE_ITEMS = [
  { name: "Spinach", tags: [] },
  { name: "Paneer", tags: ["dairy"] },
  { name: "Curd", tags: ["dairy"] },
  { name: "Dal", tags: ["grain"] },
  { name: "Moong", tags: ["grain"] },
  { name: "Rice", tags: ["grain"] },
  { name: "Oats", tags: ["grain"] },
  { name: "Tomato", tags: [] },
  { name: "Onion", tags: ["root"] },
  { name: "Cucumber", tags: [] },
  { name: "Mint", tags: [] },
  { name: "Lemon", tags: [] },
  { name: "Peas", tags: [] },
  { name: "Carrot", tags: ["root"] },
  { name: "Potato", tags: ["root"] },
  { name: "Banana", tags: [] },
  { name: "Peanuts", tags: [] },
  { name: "Chickpeas", tags: ["grain"] },
  { name: "Sprouts", tags: [] },
  { name: "Rajma", tags: ["grain"] },
  { name: "Tofu", tags: [] },
  { name: "Soya", tags: [] },
  { name: "Milk", tags: ["dairy"] },
  { name: "Almonds", tags: [] },
  { name: "Eggs", tags: ["egg"] },
  { name: "Chicken", tags: ["meat"] },
  { name: "Fish", tags: ["meat"] },
];

const DIET_LABELS = {
  "indian vegetarian": "Indian Vegetarian",
  "jain vegetarian": "Jain Vegetarian",
  "vrat fasting": "Vrat / Fasting",
  "indian vegan": "Indian Vegan",
  "indian eggetarian": "Eggetarian",
  "indian non-vegetarian": "Indian Non-Vegetarian",
  balanced: "Balanced",
};

const SLOT_FILTERS = ["all", "breakfast", "lunch", "dinner", "snack"];

function isStapleAllowed(item, diet, exclusions) {
  const d = (diet || "").toLowerCase();
  const tags = item.tags || [];
  if (tags.includes("meat") && !d.includes("non-veg") && d !== "balanced") return false;
  if (tags.includes("egg") && !d.includes("egg") && !d.includes("non-veg") && d !== "balanced") return false;
  if (tags.includes("dairy") && d.includes("vegan")) return false;
  if (tags.includes("root") && d.includes("jain")) return false;
  if (d.includes("vrat") && tags.includes("grain") && item.name !== "Rice") return false;

  const lowerName = item.name.toLowerCase();
  if (exclusions.some((ex) => lowerName.includes(ex) || ex.includes(lowerName))) return false;
  return true;
}

function cleanIngredientForPantry(rawText, availableStaples) {
  const lower = String(rawText || "").toLowerCase();
  const stapleMatch = availableStaples.find((s) => {
    const token = s.name.toLowerCase();
    return new RegExp(`\\b${token}s?\\b`, "i").test(lower);
  });
  if (stapleMatch) return stapleMatch.name;

  return String(rawText || "")
    .replace(/\([^)]*\)/g, "")
    .replace(/^\s*[\d¼½¾⅓⅔⅛/.\s–-]+\s*(?:cups?|tbsp|tsp|kg|g|ml|l|oz|lb|slices?|pieces?)?\s*/i, "")
    .trim();
}

export function PantryMatcher({ diet, allergies, onOpenRecipe, onStartCooking }) {
  const [selectedPantry, setSelectedPantry] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PANTRY_STORAGE_KEY) || "null");
      if (Array.isArray(saved) && saved.every((item) => typeof item === "string")) {
        return saved;
      }
    } catch {}
    return DEFAULT_PANTRY;
  });
  const [customInput, setCustomInput] = useState("");
  const [slotFilter, setSlotFilter] = useState("all");
  const [readyOnly, setReadyOnly] = useState(false);
  const [showAllMatches, setShowAllMatches] = useState(false);
  const [showAllStaples, setShowAllStaples] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(PANTRY_STORAGE_KEY, JSON.stringify(selectedPantry));
    } catch {}
  }, [selectedPantry]);

  const exclusions = useMemo(() => (
    (Array.isArray(allergies) ? allergies : (allergies || "").split(","))
      .map((term) => term.trim().toLowerCase())
      .filter(Boolean)
  ), [allergies]);

  const visibleStaples = useMemo(
    () => STAPLE_ITEMS.filter((item) => isStapleAllowed(item, diet, exclusions)),
    [diet, exclusions]
  );

  const visibleStapleNames = useMemo(
    () => new Set(visibleStaples.map((item) => item.name.toLowerCase())),
    [visibleStaples]
  );

  const presets = useMemo(() => {
    const pick = (items) => items.filter((name) => visibleStapleNames.has(name.toLowerCase()));
    return [
      { id: "desi", label: "Desi Kitchen", items: pick(["Paneer", "Dal", "Rice", "Curd", "Onion", "Tomato", "Cucumber"]) },
      { id: "protein", label: "High Protein", items: pick(["Chicken", "Eggs", "Fish", "Paneer", "Tofu", "Soya", "Moong", "Chickpeas", "Curd", "Almonds"]) },
      { id: "breakfast", label: "Quick Breakfast", items: pick(["Oats", "Banana", "Milk", "Curd", "Peanuts", "Moong", "Eggs", "Sprouts"]) },
    ].filter((preset) => preset.items.length >= 2);
  }, [visibleStapleNames]);

  const addPantryItem = (rawValue) => {
    const val = String(rawValue || "").trim();
    const key = pantryIngredientKey(val);
    if (!key) return;
    setSelectedPantry((prev) => (
      prev.some((item) => pantryIngredientKey(item) === key) ? prev : [...prev, val]
    ));
  };

  const handleToggleStaple = (chip) => {
    const key = pantryIngredientKey(chip);
    setSelectedPantry((prev) =>
      prev.some((c) => pantryIngredientKey(c) === key)
        ? prev.filter((c) => pantryIngredientKey(c) !== key)
        : [...prev, chip]
    );
  };

  const handleAddCustom = (e) => {
    e.preventDefault();
    if (!customInput.trim()) return;
    addPantryItem(customInput);
    setCustomInput("");
  };

  const handleRemove = (item) => {
    setSelectedPantry((prev) => prev.filter((c) => c !== item));
  };

  const allMatches = useMemo(() => {
    if (selectedPantry.length === 0) return [];
    return filterAllergies(getAllCatalogMeals(diet), exclusions)
      .map((meal) => {
        const slotMatch = (meal.name || "").match(/^(Breakfast|Lunch|Dinner|Snack):\s*/i);
        const slot = slotMatch ? slotMatch[1].toLowerCase() : "other";
        return { meal, slot, ...matchPantry(meal.ingredients || [], selectedPantry) };
      })
      .filter(({ found }) => found.length > 0)
      .sort((a, b) => a.missing.length - b.missing.length || b.found.length - a.found.length);
  }, [selectedPantry, diet, exclusions]);

  const filteredMatches = useMemo(() => allMatches.filter((entry) => {
    if (slotFilter !== "all" && entry.slot !== slotFilter) return false;
    if (readyOnly && entry.missing.length > 0) return false;
    return true;
  }), [allMatches, slotFilter, readyOnly]);

  const displayedMatches = showAllMatches ? filteredMatches : filteredMatches.slice(0, 6);
  const readyCount = useMemo(() => allMatches.filter((entry) => entry.missing.length === 0).length, [allMatches]);

  const copyMissingItems = async () => {
    const missingSet = new Set();
    displayedMatches.forEach(({ missing }) => missing.forEach((item) => missingSet.add(item)));
    const items = Array.from(missingSet);
    if (items.length === 0) return;

    const text = `${t("Still needed:")}\n${items.map((item) => `- ${item}`).join("\n")}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus(t("Copied {n} missing items.", { n: items.length }));
    } catch {
      setCopyStatus(t("Could not copy the list. Select the items to copy them manually."));
    }
    setTimeout(() => setCopyStatus(""), 3500);
  };

  const dietLabel = DIET_LABELS[(diet || "").toLowerCase()] || diet || "Balanced";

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
            {" "}{t("Diet: {diet}. Your listed exclusions are applied.", { diet: t(dietLabel) })}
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
                placeholder={t("e.g. palak or dahi")}
                value={customInput}
                maxLength={64}
                onChange={(e) => setCustomInput(e.target.value)}
              />
              <button className="btn-add-ingredient" type="submit" disabled={!customInput.trim()} aria-label={t("Add ingredient")}>
                {t("Add")}
              </button>
            </form>

            {filteredMatches.length > 0 && (
              <a className="pantry-jump-results" href="#pantry-recipe-matches">
                {t("See recipe matches")} <span aria-hidden="true">↓</span>
              </a>
            )}

            {presets.length > 0 && (
              <div>
                <div className="pantry-staples-label">{t("Quick fridge presets:")}</div>
                <div className="pantry-preset-chips">
                  {presets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className="pantry-preset-btn"
                      onClick={() => {
                        setSelectedPantry(preset.items);
                        setSlotFilter("all");
                        setReadyOnly(false);
                      }}
                    >
                      {t(preset.label)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="pantry-staples-label">{t("Popular staple pantry items:")}</div>
              <div className="pantry-staple-chips" id="pantry-staples">
                {(showAllStaples ? visibleStaples : visibleStaples.slice(0, 10)).map((item) => {
                  const isSelected = selectedPantry.some((s) => pantryIngredientKey(s) === pantryIngredientKey(item.name));
                  return (
                    <button
                      key={item.name}
                      type="button"
                      className={`staple-chip ${isSelected ? "selected" : ""}`}
                      aria-pressed={isSelected}
                      onClick={() => handleToggleStaple(item.name)}
                    >
                      <span aria-hidden="true">{isSelected ? "✓" : "+"}</span> {t(item.name)}
                    </button>
                  );
                })}
              </div>
              {visibleStaples.length > 10 && (
                <button type="button" className="pantry-more-staples" aria-expanded={showAllStaples} aria-controls="pantry-staples"
                  onClick={() => setShowAllStaples((previous) => !previous)}>
                  {t(showAllStaples ? "Show fewer staples" : "Show all staples")}
                </button>
              )}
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
              <div className="pantry-results-title-group">
                <h3 id="pantry-recipe-matches" tabIndex={-1}>{t("Recipe matches")}</h3>
                <span className="pantry-results-count" role="status">
                  {filteredMatches.length > 0
                    ? t("{n} recipes", { n: filteredMatches.length })
                    : selectedPantry.length === 0
                    ? t("Select ingredients above to find matching meals.")
                    : t("No matching recipes found with these filters.")}
                  {readyCount > 0 ? ` · ${t("{n} ready now", { n: readyCount })}` : ""}
                </span>
              </div>

              {displayedMatches.some((entry) => entry.missing.length > 0) && (
                <button type="button" className="btn-copy-missing" onClick={copyMissingItems}>
                  {t("Copy missing list")}
                </button>
              )}
            </div>

            {copyStatus && <div className="pantry-copy-status" role="status">{copyStatus}</div>}

            {allMatches.length > 0 && (
              <div className="pantry-filter-bar" role="group" aria-label={t("Filter recipe matches")}>
                <div className="pantry-slot-pills">
                  {SLOT_FILTERS.map((slot) => {
                    const label = slot === "all" ? "All" : slot.charAt(0).toUpperCase() + slot.slice(1);
                    return (
                      <button
                        key={slot}
                        type="button"
                        className={`pantry-filter-pill ${slotFilter === slot ? "active" : ""}`}
                        aria-pressed={slotFilter === slot}
                        onClick={() => setSlotFilter(slot)}
                      >
                        {t(label)}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className={`pantry-filter-pill pantry-ready-toggle ${readyOnly ? "active" : ""}`}
                  aria-pressed={readyOnly}
                  onClick={() => setReadyOnly((prev) => !prev)}
                >
                  {t("Ready only")} ({readyCount})
                </button>
              </div>
            )}

            {displayedMatches.length > 0 ? (
              <>
                <div className="pantry-results-grid">
                  {displayedMatches.map(({ meal, found, missing }) => {
                    const slot = meal.name.match(/^(Breakfast|Lunch|Dinner|Snack):\s*/i);
                    const title = t(meal.name);
                    const total = found.length + missing.length;
                    const isReady = missing.length === 0;
                    return (
                      <article key={meal.name} className={`pantry-meal-card ${isReady ? "pantry-meal-ready" : ""}`}>
                        <div className="pantry-meal-card-top">
                          <div className="pantry-card-slot-row">
                            {slot && <span className="pantry-meal-slot">{t(slot[1])}</span>}
                            {isReady && <span className="pantry-ready-badge">{t("Ready to cook")}</span>}
                          </div>
                          <h4 className="pantry-meal-name">{slot ? title.replace(/^[^:]+:\s*/, "") : title}</h4>
                          <div className="pantry-meal-macros">
                            <span><strong>{meal.approx_calories}</strong> {t("kcal")}</span>
                            <span><strong>{meal.macros?.protein_g || 0}g</strong> {t("Protein")}</span>
                            <span><strong>{meal.macros?.carbs_g || 0}g</strong> {t("Carbs")}</span>
                            {meal.cook_time && <span>{t(meal.cook_time)}</span>}
                          </div>
                          <div className="pantry-readiness">
                            <div className="pantry-match-badge">
                              {t("You have {have} of {total} ingredients", { have: found.length, total })}
                            </div>
                            <progress className="pantry-match-meter" aria-label={t("Ingredients matched")} value={found.length} max={total} />
                            {missing.length ? (
                              <div className="pantry-missing">
                                <span>{t("Still needed:")}</span>
                                <ul>
                                  {missing.map((item, index) => {
                                    const pantryTerm = cleanIngredientForPantry(item, visibleStaples);
                                    return (
                                      <li key={index} className="pantry-missing-row">
                                        <span>{t(item)}</span>
                                        {pantryTerm && (
                                          <button
                                            type="button"
                                            className="btn-have-item"
                                            title={t("Mark as in your kitchen")}
                                            aria-label={t("Add {ingredient} to kitchen", { ingredient: pantryTerm })}
                                            onClick={() => addPantryItem(pantryTerm)}
                                          >
                                            +
                                          </button>
                                        )}
                                      </li>
                                    );
                                  })}
                                </ul>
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

                {filteredMatches.length > 6 && (
                  <div className="pantry-show-more-wrap">
                    <button
                      type="button"
                      className="btn-pantry-secondary"
                      onClick={() => setShowAllMatches((prev) => !prev)}
                    >
                      {showAllMatches
                        ? t("Show top 6")
                        : t("Show all {n} recipes", { n: filteredMatches.length })}
                    </button>
                  </div>
                )}
              </>
            ) : allMatches.length > 0 ? (
              <div className="pantry-empty-prompt">
                {t("No matches in this filter. Try switching back to All meals or turning off Ready only.")}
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
