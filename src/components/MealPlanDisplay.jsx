import React, { useState } from "react";
import { t, dayShort } from "../../i18n.js";
import { adjustPortions, mealTotals, scaledIngredientText } from "../../planner-review.mjs";
import { MacroDonutChart, WeeklyTrendVisualizer, MealTimelineVisualizer } from "./Visualizers.jsx";
import { RecipeModal } from "./RecipeModal.jsx";
import { getGroceryCategories } from "./PrintableFridgeSheet.jsx";

export function MealPlanDisplay({ plan, onSwapMeal, onAdjustPortions, onStartCooking, onOpenFridgeSheet, selectedDay: externalDay, onSelectDay }) {
  const [activeTab, setActiveTab] = useState("plan"); // "plan" | "grocery"
  const [internalDay, setInternalDay] = useState("Monday");
  const selectedDay = externalDay !== undefined ? externalDay : internalDay;
  const setSelectedDay = onSelectDay || setInternalDay;
  const [checkedItems, setCheckedItems] = useState({});
  const [swappingIdx, setSwappingIdx] = useState(null);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [copyFeedback, setCopyFeedback] = useState("");

  if (!plan || plan.error) {
    return plan && plan.error ? (
      <div className="result-card error">
        <h2>{t("We could not generate this plan")}</h2>
        <pre>{plan.error}</pre>
        {plan.raw && <pre>{plan.raw.slice(0, 500)}</pre>}
      </div>
    ) : null;
  }

  const isWeekly = plan.is_weekly && plan.days;
  const daysList = isWeekly ? Object.keys(plan.days) : [];
  const currentDayData = isWeekly ? (plan.days[selectedDay] || Object.values(plan.days)[0]) : plan;
  const currentMeals = currentDayData.meals || [];

  const groceryCategories = getGroceryCategories(plan);

  const toggleCheck = (itemKey) => {
    setCheckedItems((prev) => ({ ...prev, [itemKey]: !prev[itemKey] }));
  };

  const handleSwapClick = async (idx, mealName) => {
    setSwappingIdx(idx);
    try {
      await onSwapMeal(idx, mealName, selectedDay);
    } finally {
      setSwappingIdx(null);
    }
  };

  const copyGroceryList = async () => {
    let output = `${t("Grocery list")}\n\n`;
    Object.entries(groceryCategories).forEach(([category, items]) => {
      if (items.length > 0) {
        output += `${t(category)}:\n`;
        items.forEach((item) => {
          output += `  [${checkedItems[item.key] ? "x" : " "}] ${item.text}\n`;
        });
        output += `\n`;
      }
    });

    try {
      await navigator.clipboard.writeText(output);
      setCopyFeedback(t("Grocery list copied to your clipboard."));
    } catch {
      setCopyFeedback(t("Could not copy the list. Select the items to copy them manually."));
    }
    setTimeout(() => setCopyFeedback(""), 4000);
  };

  const { actual_calories: actualCalories, total_macros: totalMacros } = mealTotals(currentMeals);
  const targetCal = currentDayData.target_calories ?? plan.target_calories ?? 0;
  const difference = targetCal - actualCalories;
  const canAdjust = targetCal > 0 && difference !== 0 && Boolean(adjustPortions(currentMeals, targetCal));

  return (
    <div id="results-dashboard" tabIndex={-1} className="result-card scroll-mt-24 !p-4 sm:!p-6 lg:!p-8">
      <div className="result-header rounded-2xl bg-[var(--bg-secondary)] px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="title-row">
          <div>
            <h2>{plan.title || (isWeekly ? t("Your 7-day nutrition plan") : t("Your daily nutrition plan"))}</h2>
            <p className="plan-subtitle">{t("Prepared for")} <b>{plan.user_id}</b> · {plan.date}</p>
          </div>
        </div>

        {isWeekly && (
          <div className="day-selector-row">
            <span className="day-selector-label">{t("Day")}</span>
            <div className="day-pills">
              {daysList.map((day) => (
                <button
                  key={day}
                  type="button"
                  className={`day-pill ${selectedDay === day ? "active" : ""}`}
                  aria-pressed={selectedDay === day}
                  onClick={() => setSelectedDay(day)}
                >
                  <span className="day-name">{dayShort(day)}</span>
                  <span className="day-cal">{mealTotals(plan.days[day].meals || []).actual_calories} {t("kcal")}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="result-actions-bar">
        {isWeekly && <span className="result-active-day">{t("Day")}: {t(selectedDay)}</span>}
        <div className="view-tabs" role="group" aria-label={t("Meal plan views")}>
          <button
            type="button"
            className={`tab-btn ${activeTab === "plan" ? "active" : ""}`}
            aria-pressed={activeTab === "plan"}
            onClick={() => setActiveTab("plan")}
          >
            {t("Meals")}
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "grocery" ? "active" : ""}`}
            aria-pressed={activeTab === "grocery"}
            onClick={() => setActiveTab("grocery")}
          >
            {t("Grocery list")}
          </button>
          <button
            className="tab-btn"
            type="button"
            onClick={onOpenFridgeSheet}
            aria-haspopup="dialog"
          >
            {t("Print")}
          </button>
        </div>
      </div>

      {activeTab === "plan" ? (
        <>
          <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl bg-[var(--bg-secondary)] p-3 text-center sm:gap-4 sm:p-4">
            {[
              [t("Target"), targetCal],
              [t("Planned"), actualCalories],
              [difference < 0 ? t("Over target") : t("Remaining"), Math.abs(difference)],
            ].map(([label, value]) => (
              <div key={label}>
                <div className="text-xs text-[var(--text-muted)]">{label}</div>
                <strong className="text-sm sm:text-lg">{value} {t("kcal")}</strong>
              </div>
            ))}
          </div>
          {difference !== 0 && !currentMeals.some((meal) => meal.unavailable) && (
            <div className="my-4 flex flex-wrap items-center gap-3 text-sm">
              {canAdjust ? (
                <>
                  <button type="button" className="copy-grocery-btn" onClick={() => onAdjustPortions(selectedDay)}>
                    {t("Adjust portions to target")}
                  </button>
                  <span>{t("Scales the listed meals and grocery quantities for this day.")}</span>
                </>
              ) : (
                <p>{t("The listed portions are too far from your target to adjust together. Try swapping a meal.")}</p>
              )}
            </div>
          )}

          <div className="meals-list !gap-4">
            {currentMeals.map((meal, idx) => {
              const lower = (meal.name || "").toLowerCase();
              let slot = t("Meal {n}", { n: idx + 1 });
              let cleanTitle = meal.name;

              if (lower.startsWith("breakfast")) {
                slot = t("Breakfast");
                cleanTitle = meal.name.replace(/^breakfast[:\s-]*/i, "");
              } else if (lower.startsWith("lunch")) {
                slot = t("Lunch");
                cleanTitle = meal.name.replace(/^lunch[:\s-]*/i, "");
              } else if (lower.startsWith("dinner")) {
                slot = t("Dinner");
                cleanTitle = meal.name.replace(/^dinner[:\s-]*/i, "");
              } else if (lower.startsWith("snack")) {
                slot = t("Snack");
                cleanTitle = meal.name.replace(/^snack[:\s-]*/i, "");
              } else {
                const defaultSlots = [t("Breakfast"), t("Lunch"), t("Dinner"), t("Snack")];
                slot = defaultSlots[idx] || t("Meal {n}", { n: idx + 1 });
              }

              const mP = Number(meal.macros?.protein_g) || 20;
              const mC = Number(meal.macros?.carbs_g) || 40;
              const mF = Number(meal.macros?.fats_g) || 10;
              const mTotalCal = (mP * 4) + (mC * 4) + (mF * 9) || 1;
              const pW = Math.round(((mP * 4) / mTotalCal) * 100);
              const cW = Math.round(((mC * 4) / mTotalCal) * 100);
              const fW = Math.max(0, 100 - pW - cW);

              return (
                <article className={`meal-item !p-4 sm:!p-6 ${meal.unavailable ? "meal-blocked" : ""}`} key={idx}>
                  <div className="meal-header">
                    <div className="meal-title-group !min-w-0">
                      <div className="meal-heading-wrapper">
                        <span className="meal-slot-tag">{slot}</span>
                        <h3 className="meal-title">{t(cleanTitle)}</h3>
                        <div className="meal-meta-tags">
                          {meal.serving_multiplier && (
                            <span className="meal-tag">{t("{n}× base portion", { n: Number(meal.serving_multiplier.toFixed(2)) })}</span>
                          )}
                          <span className="meal-tag">{meal.prep_time || "10 mins"} {t("prep")}</span>
                          <span className="meal-tag">{meal.cook_time || "15 mins"} {t("cook")}</span>
                          <span className="meal-tag difficulty">{t(meal.difficulty || "Easy")}</span>
                          {mP >= 28 && (
                            <span className="meal-highlight-badge badge-high-protein">
                              {t("High protein")}
                            </span>
                          )}
                          {mC >= 45 && (
                            <span className="meal-highlight-badge badge-high-fiber">
                              {t("Sustained energy")}
                            </span>
                          )}
                          {(meal.prep_time || "").includes("5") && (
                            <span className="meal-highlight-badge badge-quick">
                              {t("Quick prep")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="meal-header-actions flex-wrap">
                      <span className="cal-badge">{meal.approx_calories} {t("kcal")}</span>
                      {!meal.unavailable && (
                        <>
                          <button
                            className="recipe-btn"
                            type="button"
                            onClick={() => setSelectedRecipe(meal)}
                          >
                            {t("Recipe")}
                          </button>
                          <button
                            className="cook-now-btn"
                            type="button"
                            onClick={() => onStartCooking && onStartCooking(meal)}
                            title="Start step-by-step kitchen cooking mode"
                          >
                            {t("🍳 Cook")}
                          </button>
                        </>
                      )}
                      <button
                        className="swap-meal-btn"
                        type="button"
                        onClick={() => handleSwapClick(idx, meal.name)}
                        disabled={!onSwapMeal || swappingIdx !== null || meal.unavailable}
                        title={!onSwapMeal ? t("Generate a fresh plan to swap meals.") : undefined}
                      >
                        {swappingIdx === idx ? t("Swapping…") : t("Swap")}
                      </button>
                    </div>
                  </div>

                  <div
                    className="meal-macro-ratio-bar"
                    title={`Macros: ${mP}g Protein (${pW}%), ${mC}g Carbs (${cW}%), ${mF}g Fats (${fW}%)`}
                  >
                    <div className="ratio-seg ratio-p" style={{ width: `${pW}%` }} />
                    <div className="ratio-seg ratio-c" style={{ width: `${cW}%` }} />
                    <div className="ratio-seg ratio-f" style={{ width: `${fW}%` }} />
                  </div>

                  <div className="meal-body">
                    {meal.ingredients && meal.ingredients.length > 0 && (
                      <div className="ingr-block">
                        <span className="sub-heading">{t("Key ingredients")}</span>
                        <div className="ingr-chips-wrap">
                          {meal.ingredients.map((ing, i) => (
                            <span className="ingr-chip" key={i}>
                              {t(scaledIngredientText(ing, meal.serving_multiplier))}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="details-block">
                      {meal.reason && (
                        <div className="reason-box">
                          <span className="label">{t("Why this meal works")}</span>
                          <p className="reason-text">
                            {typeof meal.reason === "object" ? JSON.stringify(meal.reason) : meal.reason}
                          </p>
                        </div>
                      )}

                      {meal.macros && (
                        <div className="meal-mini-macros">
                          <span className="macro-mini-pill p">{t("Protein")} <b>{meal.macros.protein_g}g</b></span>
                          <span className="macro-mini-pill c">{t("Carbs")} <b>{meal.macros.carbs_g}g</b></span>
                          <span className="macro-mini-pill f">{t("Fats")} <b>{meal.macros.fats_g}g</b></span>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <details className="mt-6 rounded-xl border border-[var(--card-border)] p-4">
            <summary className="cursor-pointer font-semibold">{t("Nutrition details")}</summary>
            <div className="mt-4">
              {isWeekly && (
                <WeeklyTrendVisualizer
                  days={plan.days}
                  selectedDay={selectedDay}
                  onSelectDay={setSelectedDay}
                />
              )}

              <div className="macro-dashboard-grid">
                <div className="macro-chart-box-container">
                  <span className="dashboard-subheading">{t("Calorie & macro distribution")}</span>
                  <MacroDonutChart
                    protein_g={totalMacros.protein_g}
                    carbs_g={totalMacros.carbs_g}
                    fats_g={totalMacros.fats_g}
                    target_calories={targetCal}
                    meals={currentMeals}
                  />
                </div>

                <div className="energy-stats-box">
                  <span className="dashboard-subheading">{t("Energy & metabolic targets")}</span>
                  <div className="stat-tiles">
                    <div className="stat-tile">
                      <span className="stat-tile-label">{t("Basal Metabolic Rate (BMR)")}</span>
                      <span className="stat-tile-val">{plan.bmr ?? "—"} kcal</span>
                      <span className="stat-tile-desc">{t("Calories burned at complete rest")}</span>
                    </div>
                    <div className="stat-tile">
                      <span className="stat-tile-label">{t("Maintenance Energy (TDEE)")}</span>
                      <span className="stat-tile-val">{plan.tdee ?? "—"} kcal</span>
                      <span className="stat-tile-desc">{t("Total daily energy expenditure")}</span>
                    </div>
                    <div className="stat-tile highlight">
                      <span className="stat-tile-label">{t("Target Intake")}</span>
                      <span className="stat-tile-val">{targetCal} kcal</span>
                      <span className="stat-tile-desc">{t("Optimized for your fitness goal")}</span>
                    </div>
                    <div className="stat-tile">
                      <span className="stat-tile-label">{t("Plate Calories (from recipes)")}</span>
                      <span className="stat-tile-val">{actualCalories} kcal</span>
                      <span className="stat-tile-desc">{t("Estimated calories from the listed portions")}</span>
                    </div>
                  </div>
                </div>
              </div>

              <MealTimelineVisualizer meals={currentMeals} />
            </div>
          </details>
        </>
      ) : (
        <div className="grocery-section">
          <div className="grocery-toolbar">
            <div>
              <h3>{isWeekly ? t("Weekly grocery list") : t("Grocery list")}</h3>
              <p className="grocery-subtitle">{t("Everything you need for the meals in this plan")}</p>
            </div>
            <button className="copy-grocery-btn w-full sm:w-auto" type="button" onClick={copyGroceryList}>
              {t("Copy list")}
            </button>
          </div>

          {copyFeedback && <div className="grocery-feedback" role="status">{copyFeedback}</div>}
          {Object.keys(groceryCategories).length === 0 && <p>{t("No ingredients are available for these meals.")}</p>}

          <div className="grocery-grid">
            {Object.entries(groceryCategories).map(([category, items]) =>
              items.length > 0 && (
                <div key={category} className="grocery-card">
                  <h4>{t(category)}</h4>
                  <ul className="checklist">
                    {items.map((item) => {
                      const isChecked = !!checkedItems[item.key];
                      return (
                        <li key={item.key} className={isChecked ? "checked" : ""}>
                          <label className="flex gap-2">
                            <input type="checkbox" checked={isChecked} onChange={() => toggleCheck(item.key)} />
                            <span>{item.text}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {selectedRecipe && (
        <RecipeModal
          meal={selectedRecipe}
          onClose={() => setSelectedRecipe(null)}
          onStartCooking={onStartCooking}
        />
      )}
    </div>
  );
}
