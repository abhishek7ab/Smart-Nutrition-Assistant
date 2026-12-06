import React from "react";
import { t } from "../../i18n.js";

export function CalorieTracker({ plan, eatenMeals, onToggleMeal, currentDay = "Monday" }) {
  const meals = plan.is_weekly && plan.days
    ? (plan.days[currentDay]?.meals || Object.values(plan.days)[0]?.meals || [])
    : (plan.meals || []);

  const target = plan.target_calories || 2000;
  const eaten = meals.reduce((sum, m) => eatenMeals[m.name] ? sum + (m.approx_calories || 0) : sum, 0);
  const pct = Math.min(100, Math.round((eaten / target) * 100));
  const remaining = Math.max(0, target - eaten);

  // Compute macro targets & eaten macros
  const targetP = plan.target_macros?.protein_g || 120;
  const targetC = plan.target_macros?.carbs_g || 200;
  const targetF = plan.target_macros?.fats_g || 50;

  let eatenP = 0;
  let eatenC = 0;
  let eatenF = 0;

  meals.forEach((m) => {
    if (eatenMeals[m.name] && m.macros) {
      eatenP += Number(m.macros.protein_g) || 0;
      eatenC += Number(m.macros.carbs_g) || 0;
      eatenF += Number(m.macros.fats_g) || 0;
    }
  });

  const pPct = Math.min(100, Math.round((eatenP / targetP) * 100));
  const cPct = Math.min(100, Math.round((eatenC / targetC) * 100));
  const fPct = Math.min(100, Math.round((eatenF / targetF) * 100));

  const slotLabels = [t("Breakfast"), t("Lunch"), t("Dinner"), t("Snack")];

  return (
    <div className="calorie-tracker-card">
      <div className="calorie-tracker-header">
        <div className="calorie-tracker-heading">
          <h3>{t("Today's progress")}</h3>
          <p>{t("Select a meal to mark it eaten and update your totals.")}</p>
        </div>
        <span className={`calorie-pct-badge ${pct >= 100 ? "complete" : ""}`}>{pct}{t("% eaten")}</span>
      </div>

      <div className="calorie-progress-bar-track">
        <div className="calorie-progress-bar-fill" style={{ width: `${pct}%` }} />
      </div>

      <div className="calorie-stats-row">
        <div className="calorie-stat-box">
          <span className="calorie-stat-label">{t("Target")}</span>
          <span className="calorie-stat-val">{target} {t("kcal")}</span>
        </div>
        <div className="calorie-stat-box">
          <span className="calorie-stat-label">{t("Eaten")}</span>
          <span className="calorie-stat-val positive">{eaten} {t("kcal")}</span>
        </div>
        <div className="calorie-stat-box">
          <span className="calorie-stat-label">{t("Remaining")}</span>
          <span className="calorie-stat-val">{remaining} {t("kcal")}</span>
        </div>
      </div>

      <div className="macro-progress-tracker-grid">
        <div className="macro-prog-box">
          <div className="macro-prog-top">
            <span className="macro-prog-label">{t("Protein")}</span>
            <span className="macro-prog-nums">{eatenP} / {targetP}g ({pPct}%)</span>
          </div>
          <div className="macro-prog-track">
            <div className="macro-prog-fill fill-protein" style={{ width: `${pPct}%` }} />
          </div>
        </div>

        <div className="macro-prog-box">
          <div className="macro-prog-top">
            <span className="macro-prog-label">{t("Carbs")}</span>
            <span className="macro-prog-nums">{eatenC} / {targetC}g ({cPct}%)</span>
          </div>
          <div className="macro-prog-track">
            <div className="macro-prog-fill fill-carbs" style={{ width: `${cPct}%` }} />
          </div>
        </div>

        <div className="macro-prog-box">
          <div className="macro-prog-top">
            <span className="macro-prog-label">{t("Fats")}</span>
            <span className="macro-prog-nums">{eatenF} / {targetF}g ({fPct}%)</span>
          </div>
          <div className="macro-prog-track">
            <div className="macro-prog-fill fill-fats" style={{ width: `${fPct}%` }} />
          </div>
        </div>
      </div>

      <div className="calorie-meals-grid">
        {meals.map((meal, idx) => {
          const isEaten = !!eatenMeals[meal.name];
          return (
            <button
              key={meal.name}
              type="button"
              className={`calorie-meal-btn ${isEaten ? "eaten" : ""}`}
              onClick={() => onToggleMeal(meal.name)}
              aria-pressed={isEaten}
            >
              <span className="calorie-meal-slot">{slotLabels[idx] || `Meal ${idx + 1}`}</span>
              <span className="calorie-meal-name">{t((meal.name || "").replace(/^(breakfast|lunch|dinner|snack)[:\s-]*/i, ""))}</span>
              <span className="calorie-meal-cal">{meal.approx_calories} {t("kcal")}</span>
              {isEaten && <span className="calorie-meal-check" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
