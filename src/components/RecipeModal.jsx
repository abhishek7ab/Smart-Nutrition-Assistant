import React from "react";
import { t } from "../../i18n.js";
import { scaledIngredientText } from "../../planner-review.mjs";
import { PlannerDialog } from "./PlannerDialog.jsx";

export function RecipeModal({ meal, onClose, onStartCooking }) {
  if (!meal) return null;

  return (
    <PlannerDialog className="modal-backdrop" label={t(meal.name)} onClose={onClose} dismissOnBackdrop>
      <div className="recipe-modal">
        <div className="recipe-modal-header">
          <div className="recipe-title-group">
            <span className="recipe-badge">{t(meal.difficulty || "Easy")}</span>
            <h2>{t(meal.name)}</h2>
          </div>
          <button className="close-btn" type="button" aria-label={t("Close recipe")} onClick={onClose}>✕</button>
        </div>

        <div className="recipe-meta-row">
          <div className="meta-item">
            <span className="meta-label">{t("Prep time")}</span>
            <strong>{t(meal.prep_time || "10 mins")}</strong>
          </div>
          <div className="meta-item">
            <span className="meta-label">{t("Cook time")}</span>
            <strong>{t(meal.cook_time || "15 mins")}</strong>
          </div>
          <div className="meta-item">
            <span className="meta-label">{t("Calories")}</span>
            <strong>{meal.approx_calories} kcal</strong>
          </div>
          <div className="meta-item">
            <span className="meta-label">{t("Goal alignment")}</span>
            <strong>
              {meal._goal
                ? meal._goal
                : meal.macros && meal.macros.protein_g > meal.macros.carbs_g
                ? t("High protein")
                : meal.macros && meal.macros.carbs_g > (meal.macros.protein_g + meal.macros.fats_g)
                ? t("High carbohydrate")
                : t("Balanced macros")}
            </strong>
          </div>
        </div>

        <div className="recipe-body">
          {meal.serving_multiplier && (
            <p>{t("Ingredient amounts reflect your planned portion.")}</p>
          )}
          <div className="recipe-section">
            <h3>{t("Ingredients")}</h3>
            <ul className="recipe-ingr-list">
              {meal.ingredients && meal.ingredients.map((ing, i) => (
                <li key={i}>
                  <span className="bullet">✓</span>
                  <span>{t(scaledIngredientText(ing, meal.serving_multiplier))}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="recipe-section">
            <h3>{t("Method")}</h3>
            <ol className="cooking-steps-list">
              {meal.instructions && meal.instructions.length > 0 ? (
                meal.instructions.map((step, idx) => (
                  <li key={idx} className="step-item">
                    <span className="step-num">{idx + 1}</span>
                    <p className="step-text">{t(step)}</p>
                  </li>
                ))
              ) : (
                <li className="step-item">
                  <span className="step-num">1</span>
                  <p className="step-text">{t("Prepare and wash all ingredients freshly. Cook with minimal healthy cold-pressed oil or ghee.")}</p>
                </li>
              )}
            </ol>
          </div>

          {meal.reason && (
            <div className="recipe-purpose-box">
              <strong>{t("Why this meal works:")}</strong> {typeof meal.reason === "object" ? JSON.stringify(meal.reason) : meal.reason}
            </div>
          )}
        </div>

        <div className="recipe-modal-footer">
          <button
            className="btn-kitchen-mode-trigger"
            type="button"
            onClick={() => onStartCooking?.(meal)}
          >
            {t("🍳 Start Kitchen Cooking Mode")}
          </button>
          <button className="secondary-btn" type="button" onClick={onClose}>{t("Close recipe")}</button>
        </div>
      </div>
    </PlannerDialog>
  );
}
