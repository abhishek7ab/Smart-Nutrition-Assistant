import React from "react";
import { t } from "../../i18n.js";
import { displayMeasurement, measurementLimits } from "../../planner-review.mjs";
import { BmiGaugeVisualizer } from "./Visualizers.jsx";

export function ProfileForm({
  form,
  status,
  unitSystem,
  liveMetrics,
  loading,
  generatingType,
  onChange,
  onConditionToggle,
  onToggleUnitSystem,
  onGeneratePlan,
}) {
  return (
    <form
      className="floating-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onGeneratePlan("1day");
      }}
    >
      <div className="field">
        <label htmlFor="profile-name">{t("Full name (optional)")}</label>
        <input
          id="profile-name"
          name="name"
          maxLength={100}
          placeholder={t("e.g. Aarav Sharma (or leave blank for 'You')")}
          value={form.name}
          onChange={onChange}
          autoComplete="name"
        />
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="profile-age">{t("Age")}</label>
          <input
            id="profile-age"
            aria-invalid={status?.invalidFields.includes("age") || undefined}
            aria-describedby={status?.invalidFields.includes("age") ? "planner-status" : undefined}
            name="age"
            type="number"
            min={measurementLimits.age[0]}
            max={measurementLimits.age[1]}
            placeholder={t("Years")}
            value={form.age}
            onChange={onChange}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="profile-sex">{t("Sex")}</label>
          <select id="profile-sex" name="sex" value={form.sex} onChange={onChange}>
            <option value="male">{t("Male")}</option>
            <option value="female">{t("Female")}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="profile-activity">{t("Activity level")}</label>
          <select id="profile-activity" name="activity" value={form.activity} onChange={onChange}>
            <option value="low">{t("Low — mostly seated")}</option>
            <option value="medium">{t("Moderate — 3–4 workouts")}</option>
            <option value="high">{t("High — daily training")}</option>
          </select>
        </div>
      </div>

      <div className="field-row">
        <div className="field">
          <div className="field-label-row">
            <label htmlFor="profile-height">{unitSystem === "metric" ? t("Height (cm)") : t("Height (inches)")}</label>
            <button type="button" className="unit-toggle" onClick={onToggleUnitSystem}>
              {unitSystem === "metric" ? t("Use imperial") : t("Use metric")}
            </button>
          </div>
          <input
            id="profile-height"
            aria-invalid={status?.invalidFields.includes("height_cm") || undefined}
            aria-describedby={status?.invalidFields.includes("height_cm") ? "planner-status" : undefined}
            name="height_cm"
            type="number"
            min={displayMeasurement(measurementLimits.height_cm[0], "height_cm", unitSystem)}
            max={displayMeasurement(measurementLimits.height_cm[1], "height_cm", unitSystem)}
            step="any"
            placeholder={unitSystem === "metric" ? t("Height in cm") : t("Total inches")}
            value={displayMeasurement(form.height_cm, "height_cm", unitSystem)}
            onChange={onChange}
            required
          />
          <span className="field-hint">
            {unitSystem === "metric" ? t("Centimetres") : t("Total inches, e.g. 70")}
          </span>
        </div>
        <div className="field">
          <label htmlFor="profile-weight">{unitSystem === "metric" ? t("Weight (kg)") : t("Weight (lbs)")}</label>
          <input
            id="profile-weight"
            aria-invalid={status?.invalidFields.includes("weight_kg") || undefined}
            aria-describedby={status?.invalidFields.includes("weight_kg") ? "planner-status" : undefined}
            name="weight_kg"
            type="number"
            min={displayMeasurement(measurementLimits.weight_kg[0], "weight_kg", unitSystem)}
            max={displayMeasurement(measurementLimits.weight_kg[1], "weight_kg", unitSystem)}
            step="any"
            placeholder={unitSystem === "metric" ? t("Weight in kg") : t("Weight in pounds")}
            value={displayMeasurement(form.weight_kg, "weight_kg", unitSystem)}
            onChange={onChange}
            required
          />
          <span className="field-hint">
            {unitSystem === "metric" ? t("Kilograms") : t("Pounds")}
          </span>
        </div>
        <div className="field">
          <label htmlFor="profile-goal">{t("Fitness goal")}</label>
          <select id="profile-goal" name="goal" value={form.goal} onChange={onChange}>
            <option value="weight_loss">{t("Weight loss — calorie deficit")}</option>
            <option value="muscle_gain">{t("Muscle gain — lean surplus")}</option>
            <option value="maintain">{t("Maintain weight")}</option>
          </select>
        </div>
      </div>

      {liveMetrics && (
        <BmiGaugeVisualizer
          bmi={liveMetrics.bmi}
          category={liveMetrics.category}
          catColor={liveMetrics.catColor}
          tdee={liveMetrics.tdee}
          waterLiters={liveMetrics.waterLiters}
        />
      )}

      <div className="field-row fields-2">
        <div className="field">
          <label htmlFor="profile-diet">{t("Diet preference")}</label>
          <select id="profile-diet" name="diet" value={form.diet} onChange={onChange}>
            <option value="indian vegetarian">{t("Indian vegetarian")}</option>
            <option value="jain vegetarian">{t("Jain vegetarian (no onion, garlic, roots)")}</option>
            <option value="vrat fasting">{t("Vrat / Fasting friendly (Navratri/Ekadashi)")}</option>
            <option value="indian vegan">{t("Indian vegan (dairy-free)")}</option>
            <option value="indian eggetarian">{t("Eggetarian")}</option>
            <option value="indian non-vegetarian">{t("Indian non-vegetarian")}</option>
            <option value="balanced">{t("Balanced (vegetarian and non-vegetarian)")}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="profile-allergies">{t("Allergies and exclusions")}</label>
          <input
            id="profile-allergies"
            name="allergies"
            placeholder={t("e.g. milk, peanuts, shellfish")}
            value={form.allergies}
            onChange={onChange}
          />
          <span className="field-hint">{t("Separate multiple items with commas.")}</span>
        </div>
      </div>

      <div className="field-row fields-2">
        <div className="field">
          <label htmlFor="profile-cuisine">{t("Regional Indian Cuisine")}</label>
          <select id="profile-cuisine" name="cuisine" value={form.cuisine || "any"} onChange={onChange}>
            <option value="any">{t("All Regional & Pan-Indian Cuisines")}</option>
            <option value="north_indian">{t("North Indian (Roti, Dal, Paneer, Rajma)")}</option>
            <option value="south_indian">{t("South Indian (Idli, Dosa, Sambar, Ragi)")}</option>
            <option value="west_indian">{t("West Indian (Bhakri, Thepla, Dhokla, Usal)")}</option>
            <option value="east_indian">{t("East Indian (Rice, Rohu Fish, Posto, Dalma)")}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="profile-budget">{t("Budget / Ingredient Style")}</label>
          <select id="profile-budget" name="budget" value={form.budget || "medium"} onChange={onChange}>
            <option value="low">{t("Desi Staples / Pocket-friendly (Sattu, Chana, Millets)")}</option>
            <option value="medium">{t("Moderate (Fresh Daily Produce & Paneer)")}</option>
            <option value="high">{t("Premium (Seeds, Nuts, Organic Produce)")}</option>
          </select>
        </div>
      </div>

      <div className="field-row fields-full" style={{ gridColumn: "1 / -1", marginTop: "6px" }}>
        <div className="field" style={{ width: "100%" }}>
          <label>{t("Health Focus & Conditions (ICMR Targeted)")}</label>
          <div className="condition-chips-wrap">
            {[
              { id: "diabetes", label: t("Diabetes / Pre-diabetes (Low GI)") },
              { id: "pcos", label: t("PCOS / Hormonal Balance") },
              { id: "hypertension", label: t("Hypertension (Low Sodium)") },
              { id: "thyroid", label: t("Thyroid Support") },
              { id: "fatty_liver", label: t("Fatty Liver Care") },
            ].map((cond) => {
              const active = (form.conditions || []).includes(cond.id);
              return (
                <button
                  key={cond.id}
                  type="button"
                  onClick={() => onConditionToggle(cond.id)}
                  className={`condition-chip-btn ${active ? "active" : ""}`}
                >
                  <span className="condition-chip-icon">{active ? "✓" : "+"}</span>
                  <span>{cond.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="btn-actions-row">
        <button
          className="generate-btn"
          type="submit"
          disabled={loading}
        >
          {loading && generatingType === "1day" ? (
            <>
              <span className="spinner"></span>
              <span>{t("Generating daily plan…")}</span>
            </>
          ) : (
            t("Generate 1-day plan")
          )}
        </button>

        <button
          className="generate-btn weekly-btn"
          type="button"
          disabled={loading}
          onClick={() => onGeneratePlan("7day")}
        >
          {loading && generatingType === "7day" ? (
            <>
              <span className="spinner"></span>
              <span>{t("Building weekly plan…")}</span>
            </>
          ) : (
            t("Generate 7-day plan")
          )}
        </button>
      </div>
    </form>
  );
}
