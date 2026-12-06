import { useId, useState } from "react";
import { t } from "../../i18n.js";
import { getThali, THALI_GROUPS, THALI_SOURCE, THALI_STARTER } from "../thali.mjs";

export function ThaliBuilder() {
  const inputPrefix = useId();
  const [selection, setSelection] = useState(THALI_STARTER);
  const { dishes, totals } = getThali(selection);
  const isStarter = THALI_GROUPS.every(({ id }) => selection[id] === THALI_STARTER[id]);
  const macros = [
    [t("Protein"), totals.protein],
    [t("Available carbs"), totals.carbs],
    [t("Fat"), totals.fat],
  ];

  return (
    <section id="thali-builder" className="thali-builder" aria-labelledby="thali-title">
      <header className="thali-header">
        <div>
          <h2 id="thali-title">{t("Build your thali")}</h2>
          <p>{t("Start with a simple Indian plate. Swap any dish to see how the nutrition changes.")}</p>
        </div>
        {!isStarter && (
          <button type="button" className="thali-reset" onClick={() => setSelection(THALI_STARTER)}>
            {t("Reset to starter")}
          </button>
        )}
      </header>

      <div className="thali-mobile-total" aria-hidden="true">
        <span>{t("Estimated per plate")}</span>
        <strong>{Math.round(totals.calories)} {t("kcal")}</strong>
      </div>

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
          <ul className="thali-breakdown" aria-label={t("Selected dishes")}>
            {dishes.map((dish) => (
              <li key={dish.id}>
                <span>{t(dish.name)}</span>
                <span>{Math.round(dish.nutrition.calories)} {t("kcal")}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
      <details className="thali-source">
        <summary>{t("How we estimate nutrition")}</summary>
        <p>{t("Estimates use the listed ingredient weights and oil. Water, salt, and seasonings are not counted. The nutrition in your own recipe can vary.")}</p>
        <a href={THALI_SOURCE} target="_blank" rel="noreferrer">{t("Indian Food Composition Tables · ICMR–NIN")}</a>
      </details>
    </section>
  );
}
