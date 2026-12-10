import { useId, useState } from "react";
import { t } from "../../i18n.js";
import { buildThaliMeal, getThali, THALI_GROUPS, THALI_PRESETS, THALI_SOURCE, THALI_STARTER } from "../thali.mjs";

export function ThaliBuilder({ diet = "", allergies = "", mealPlan = null, selectedDay = "Monday", onApplyToPlan }) {
  const inputPrefix = useId();
  const [selection, setSelection] = useState(THALI_STARTER);
  const [targetSlot, setTargetSlot] = useState("Lunch");
  const [applyStatus, setApplyStatus] = useState("");
  const { dishes, totals } = getThali(selection);
  const isStarter = THALI_GROUPS.every(({ id }) => selection[id] === THALI_STARTER[id]);
  const macros = [
    [t("Protein"), totals.protein],
    [t("Available carbs"), totals.carbs],
    [t("Fat"), totals.fat],
  ];

  const lowerDiet = (diet || "").toLowerCase();
  const lowerAllergies = (Array.isArray(allergies) ? allergies.join(",") : String(allergies || "")).toLowerCase();
  const allergenWarnings = dishes
    .map((item) => item.allergen)
    .filter((allergen) => {
      if (!allergen) return false;
      if (allergen === "Contains milk" && (lowerDiet.includes("vegan") || lowerAllergies.includes("milk") || lowerAllergies.includes("dairy"))) {
        return true;
      }
      if (allergen === "Contains wheat" && (lowerAllergies.includes("wheat") || lowerAllergies.includes("gluten"))) {
        return true;
      }
      return false;
    });

  const activeDayPlan = mealPlan && !mealPlan.error
    ? (mealPlan.is_weekly ? mealPlan.days?.[selectedDay] || Object.values(mealPlan.days || {})[0] : mealPlan)
    : null;
  const planTargetCal = activeDayPlan?.target_calories ?? mealPlan?.target_calories ?? 0;
  const planTargetProtein = mealPlan?.target_macros?.protein_g ?? 0;
  const calShare = planTargetCal > 0 ? Math.round((totals.calories / planTargetCal) * 100) : 0;
  const proteinShare = planTargetProtein > 0 ? Math.round((totals.protein / planTargetProtein) * 100) : 0;

  const handleApplyThali = () => {
    const customMeal = buildThaliMeal(selection, targetSlot);
    if (!customMeal || !onApplyToPlan) return;
    onApplyToPlan(targetSlot, customMeal);
    setApplyStatus(t("Applied this thali to {slot}.", { slot: t(targetSlot) }));
    setTimeout(() => setApplyStatus(""), 3500);
  };

  return (
    <section id="thali-builder" className="thali-builder" aria-labelledby="thali-title">
      <header className="thali-header">
        <div>
          <h2 id="thali-title">{t("Build your thali")}</h2>
          <p>{t("Start with a simple Indian plate. Swap any dish to see how the nutrition changes.")}</p>
        </div>
        <div className="thali-header-controls">
          <div className="thali-presets" role="group" aria-label={t("Quick thali presets")}>
            {THALI_PRESETS.map((preset) => {
              const active = THALI_GROUPS.every(({ id }) => selection[id] === preset.selection[id]);
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`thali-preset-btn ${active ? "active" : ""}`}
                  aria-pressed={active}
                  onClick={() => setSelection(preset.selection)}
                >
                  {t(preset.label)}
                </button>
              );
            })}
          </div>
          {!isStarter && (
            <button type="button" className="thali-reset" onClick={() => setSelection(THALI_STARTER)}>
              {t("Reset to starter")}
            </button>
          )}
        </div>
      </header>

      <div className="thali-workspace">
        <div className="thali-dish-grid">
          {THALI_GROUPS.map((group) => {
            const selected = group.dishes.find((dish) => dish.id === selection[group.id]);
            const options = group.id === "side"
              ? [...group.dishes, { id: "", name: "No side" }]
              : group.dishes;
            return (
              <fieldset className="thali-dish-group" key={group.id}>
                <legend>{t(group.name)}</legend>
                <div className="thali-options">
                  {options.map((dish) => (
                    <label className="thali-choice" key={dish.id}>
                      <input
                        type="radio"
                        name={`${inputPrefix}-${group.id}`}
                        value={dish.id}
                        checked={selection[group.id] === dish.id}
                        onChange={() => setSelection((previous) => ({ ...previous, [group.id]: dish.id }))}
                      />
                      <span>{t(dish.name)}</span>
                    </label>
                  ))}
                </div>
                {selected && (
                  <p className="thali-portion">
                    {t(selected.portion)}
                    {selected.allergen && <span>{t(selected.allergen)}</span>}
                  </p>
                )}
              </fieldset>
            );
          })}
        </div>

        <aside className="thali-summary" aria-labelledby="thali-summary-title">
          <h3 id="thali-summary-title">{t("Your plate")}</h3>
          <div className="thali-estimate" role="status">
            <p>{t("Estimated per plate")}</p>
            <div className="thali-calories">
              <strong>{Math.round(totals.calories)}</strong> {t("kcal")}
            </div>
            <dl className="thali-macros">
              {macros.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value} {t("g")}</dd>
                </div>
              ))}
            </dl>
          </div>
          {planTargetCal > 0 && (
            <div className="thali-target-fit">
              <span>{t("{pct}% of {cal} kcal daily target", { pct: calShare, cal: planTargetCal })}</span>
              {planTargetProtein > 0 && (
                <span>{t("{pct}% of {g}g protein goal", { pct: proteinShare, g: planTargetProtein })}</span>
              )}
            </div>
          )}
          {allergenWarnings.length > 0 && (
            <p className="thali-diet-note" role="status">
              {t("Note: selected dishes conflict with your active diet or exclusions ({items}).", {
                items: [...new Set(allergenWarnings)].map((item) => t(item)).join(", "),
              })}
            </p>
          )}
          <ul className="thali-breakdown" aria-label={t("Selected dishes")}>
            {dishes.map((dish) => (
              <li key={dish.id}>
                <span>{t(dish.name)}</span>
                <span>{Math.round(dish.nutrition.calories)} {t("kcal")}</span>
              </li>
            ))}
          </ul>
          {activeDayPlan && onApplyToPlan ? (
            <div className="thali-apply-box">
              <div className="thali-apply-row">
                <select
                  aria-label={t("Meal slot")}
                  className="thali-slot-select"
                  value={targetSlot}
                  onChange={(e) => setTargetSlot(e.target.value)}
                >
                  <option value="Lunch">{t("Lunch")}</option>
                  <option value="Dinner">{t("Dinner")}</option>
                </select>
                <button type="button" className="thali-apply-btn" onClick={handleApplyThali}>
                  {t("Use in my plan")}
                </button>
              </div>
              {applyStatus && <p className="thali-apply-status" role="status">{applyStatus}</p>}
            </div>
          ) : (
            <p className="thali-plan-hint">{t("Generate a plan above to compare against your calorie target or swap this thali into Lunch/Dinner.")}</p>
          )}
        </aside>
      </div>
      <details className="thali-source">
        <summary>{t("How we estimate nutrition")}</summary>
        <p>{t("Estimates use the listed ingredient weights and oil. Water, salt, and seasonings are not counted. The nutrition in your own recipe can vary.")}</p>
        <p><a href={THALI_SOURCE} target="_blank" rel="noreferrer">{t("Indian Food Composition Tables · ICMR–NIN")}</a></p>
      </details>
    </section>
  );
}
