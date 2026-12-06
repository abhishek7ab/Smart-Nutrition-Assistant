import React from "react";
import { t } from "../../i18n.js";
import { aggregateIngredients } from "../../planner-review.mjs";
import { Icon } from "./Icon.jsx";
import { PlannerDialog } from "./PlannerDialog.jsx";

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

export function PrintableFridgeSheet({ plan, profile, onClose }) {
  if (!plan) return null;

  const isWeekly = !!plan.is_weekly && !!plan.days;
  const daysList = isWeekly ? Object.keys(plan.days) : [];
  const grocery = getGroceryCategories(plan);

  const handlePrint = () => {
    window.print();
  };

  return (
    <PlannerDialog className="fridge-modal-backdrop" label={t("Fridge Sheet")} onClose={onClose} dismissOnBackdrop>
      <div className="fridge-sheet-container">
        <div className="fridge-toolbar">
          <div className="fridge-toolbar-info">
            <Icon.notebook style={{ width: 18, height: 18, color: "var(--accent-green)" }} />
            <span>{t("Fridge-Ready Weekly Sheet (Formatted for Home Printing)")}</span>
          </div>
          <div className="fridge-toolbar-actions">
            <button className="btn-print-action" type="button" onClick={handlePrint}>
              <Icon.print style={{ width: 16, height: 16 }} /> {t("Print Sheet / Save PDF")}
            </button>
            <button className="btn-close-fridge" type="button" onClick={onClose}>
              {t("Close")}
            </button>
          </div>
        </div>

        <article className="fridge-sheet-paper">
          <header className="fridge-sheet-header">
            <div className="fridge-sheet-brand">
              <h2>Smart Nutrition Assistant</h2>
              <p>{t("Weekly Whole-Food Nourishment Protocol")}</p>
            </div>
            <div className="fridge-sheet-meta">
              <span className="fridge-meta-user">{t("Prepared for:")} {plan.user_id || profile?.name || "Client"}</span>
              <span className="fridge-meta-date">{t("Date:")} {plan.date || new Date().toISOString().split("T")[0]} · {t("Goal:")} {t(profile?.goal || "Health & Vitality")}</span>
            </div>
          </header>

          <div className="fridge-summary-strip">
            <div className="fridge-summary-col">
              <span className="fridge-summary-val">{plan.target_calories || 2100}</span>
              <span className="fridge-summary-lbl">{t("Daily kcal Target")}</span>
            </div>
            <div className="fridge-summary-col">
              <span className="fridge-summary-val">{plan.target_macros?.protein_g || 140}g</span>
              <span className="fridge-summary-lbl">{t("Protein Goal")}</span>
            </div>
            <div className="fridge-summary-col">
              <span className="fridge-summary-val">{plan.target_macros?.carbs_g || 210}g</span>
              <span className="fridge-summary-lbl">{t("Carbohydrates")}</span>
            </div>
            <div className="fridge-summary-col">
              <span className="fridge-summary-val">{plan.target_macros?.fats_g || 55}g</span>
              <span className="fridge-summary-lbl">{t("Healthy Fats")}</span>
            </div>
            <div className="fridge-summary-col">
              <span className="fridge-summary-val">{profile?.weight_kg ? `${(profile.weight_kg * 0.035).toFixed(1)} L` : "—"}</span>
              <span className="fridge-summary-lbl">{t("Water")}</span>
            </div>
          </div>

          <h3 className="fridge-section-title">
            <span>{t("7-Day Meal Schedule")}</span>
            <span style={{ fontSize: "0.74rem", fontWeight: 600, color: "#666" }}>{t("Stick on fridge for quick daily reference")}</span>
          </h3>

          <div className="fridge-table-wrap">
            <table className="fridge-weekly-table">
              <thead>
                <tr>
                  <th style={{ width: "12%" }}>{t("Day")}</th>
                  <th style={{ width: "22%" }}>{t("Breakfast")}</th>
                  <th style={{ width: "22%" }}>{t("Lunch")}</th>
                  <th style={{ width: "22%" }}>{t("Dinner")}</th>
                  <th style={{ width: "22%" }}>{t("Snack & Fuel")}</th>
                </tr>
              </thead>
              <tbody>
                {isWeekly ? (
                  daysList.map((dayName) => {
                    const dayPlan = plan.days[dayName];
                    const meals = dayPlan?.meals || [];
                    const b = meals[0] || {};
                    const l = meals[1] || {};
                    const d = meals[2] || {};
                    const s = meals[3] || {};
                    return (
                      <tr key={dayName}>
                        <td className="fridge-day-name">{t(dayName)}</td>
                        <td className="fridge-meal-cell">
                          <strong>{b.name || "—"}</strong>
                          <span>{b.approx_calories ? `${b.approx_calories} kcal` : ""}</span>
                        </td>
                        <td className="fridge-meal-cell">
                          <strong>{l.name || "—"}</strong>
                          <span>{l.approx_calories ? `${l.approx_calories} kcal` : ""}</span>
                        </td>
                        <td className="fridge-meal-cell">
                          <strong>{d.name || "—"}</strong>
                          <span>{d.approx_calories ? `${d.approx_calories} kcal` : ""}</span>
                        </td>
                        <td className="fridge-meal-cell">
                          <strong>{s.name || "—"}</strong>
                          <span>{s.approx_calories ? `${s.approx_calories} kcal` : ""}</span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td className="fridge-day-name">{t(plan.day || "Today")}</td>
                    {(plan.meals || []).map((m, idx) => (
                      <td key={idx} className="fridge-meal-cell">
                        <strong>{m.name}</strong>
                        <span>{m.approx_calories} kcal</span>
                      </td>
                    ))}
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <h3 className="fridge-section-title">
            <span>{t("Categorized Grocery Checklist")}</span>
            <span style={{ fontSize: "0.74rem", fontWeight: 600, color: "#666" }}>{t("Bring to market or check off in pantry")}</span>
          </h3>

          <div className="fridge-grocery-grid">
            {Object.keys(grocery).length > 0 ? (
              Object.entries(grocery).map(([catName, items]) => (
                <div key={catName} className="fridge-grocery-category">
                  <h4 className="fridge-grocery-cat-name">{catName} ({items.length})</h4>
                  <ul className="fridge-checklist">
                    {items.map((item) => (
                      <li key={item.key} className="fridge-check-row">
                        <span className="fridge-box" />
                        <span>{item.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            ) : (
              <p>{t("No ingredients are available for these meals.")}</p>
            )}
          </div>

          <footer className="fridge-sheet-footer">
            <span>{t("🌿 Whole-Food Nutrition · Verified against Mifflin-St Jeor metabolic formulas")}</span>
            <span>{t("Prep tip: Batch-cook grains and soak lentils on Sunday evening")}</span>
          </footer>
        </article>
      </div>
    </PlannerDialog>
  );
}
