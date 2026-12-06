import React, { useState } from "react";
import { t, dayShort } from "../../i18n.js";

// ---------------------------------------------------------------------------
// 1. Semi-Circular BMI Speedometer Gauge Visualizer
// ---------------------------------------------------------------------------
export function BmiGaugeVisualizer({ bmi, category, catColor, tdee, waterLiters }) {
  const numericBmi = parseFloat(bmi) || 22.0;
  // Map BMI 15 -> -90 deg (left), 40 -> +90 deg (right)
  const clamped = Math.min(40, Math.max(15, numericBmi));
  const angle = ((clamped - 15) / (40 - 15)) * 180 - 90; // -90deg to +90deg

  return (
    <div className="bmi-gauge-card">
      <div className="bmi-gauge-header">
        <span className="bmi-gauge-title">{t("Live estimate")}</span>
        <span className="bmi-cat-sub">{t(category)}</span>
      </div>

      <div className="bmi-gauge-body">
        <div className="bmi-gauge-svg-wrap">
          <svg className="bmi-gauge-svg" viewBox="0 0 180 100" role="img" aria-label={`BMI ${numericBmi}, ${category}`}>
            <defs>
              <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#b8862e" />
                <stop offset="35%" stopColor="#2e8b4f" />
                <stop offset="70%" stopColor="#b8862e" />
                <stop offset="100%" stopColor="#b4443a" />
              </linearGradient>
            </defs>
            <path
              d="M 15 90 A 75 75 0 0 1 165 90"
              fill="none"
              stroke="var(--data-track)"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <path
              d="M 15 90 A 75 75 0 0 1 165 90"
              fill="none"
              stroke="url(#gaugeGradient)"
              strokeWidth="10"
              strokeLinecap="round"
              opacity="0.85"
            />
            <g className="bmi-needle" transform={`rotate(${angle}, 90, 90)`} style={{ transformOrigin: "90px 90px" }}>
              <line x1="90" y1="90" x2="90" y2="32" stroke="var(--text-main)" strokeWidth="2.5" strokeLinecap="round" />
            </g>
            <circle cx="90" cy="90" r="5" fill="var(--text-main)" />
          </svg>

          <div className="bmi-readout-center">
            <span className="bmi-val-big">{numericBmi}</span>
            <span className="bmi-readout-unit">{t("BMI index")}</span>
          </div>
        </div>

        <div className="energy-flow-visualizer">
          <div className="energy-flow-step">
            <span className="step-lbl">{t("Est. maintenance")}</span>
            <span className="step-val">{tdee ? `${tdee} kcal` : "—"}</span>
          </div>
          <div className="energy-flow-step">
            <span className="step-lbl">{t("Daily hydration")}</span>
            <span className="step-val">{waterLiters ? `${waterLiters} L` : "—"}</span>
          </div>
        </div>
      </div>

      <div className="bmi-gauge-legend">
        <span><i className="bmi-dot" style={{ background: "#fbbf24" }} /> {t("<18.5 Under")}</span>
        <span><i className="bmi-dot" style={{ background: "#10b981" }} /> {t("18.5–22.9 Healthy (ICMR)")}</span>
        <span><i className="bmi-dot" style={{ background: "#f97316" }} /> {t("23–24.9 Over")}</span>
        <span><i className="bmi-dot" style={{ background: "#ef4444" }} /> {t("25+ Obese")}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Interactive SVG Macro Donut & Per-Meal Budget Visualizer
// ---------------------------------------------------------------------------
export function MacroDonutChart({ protein_g, carbs_g, fats_g, target_calories, meals = [] }) {
  const [hoveredMacro, setHoveredMacro] = useState(null); // 'p' | 'c' | 'f' | null

  const p = Number(protein_g) || 120;
  const c = Number(carbs_g) || 200;
  const f = Number(fats_g) || 50;

  const pCal = p * 4;
  const cCal = c * 4;
  const fCal = f * 9;
  const totalCal = pCal + cCal + fCal || target_calories || 2000;

  const pPct = Math.round((pCal / totalCal) * 100);
  const cPct = Math.round((cCal / totalCal) * 100);
  const fPct = Math.max(0, 100 - pPct - cPct);

  // SVG Circumference calculations (radius = 38, perimeter = 2 * PI * 38 ≈ 238.76)
  const perimeter = 238.76;
  const pOffset = 0;
  const pStroke = (pPct / 100) * perimeter;

  const cOffset = -pStroke;
  const cStroke = (cPct / 100) * perimeter;

  const fOffset = -(pStroke + cStroke);
  const fStroke = (fPct / 100) * perimeter;

  // Active Center readout based on hover
  let centerNumber = target_calories;
  let centerUnit = t("kcal / day");
  if (hoveredMacro === "p") {
    centerNumber = `${p}g`;
    centerUnit = `${t("Protein")} (${pCal} ${t("kcal")})`;
  } else if (hoveredMacro === "c") {
    centerNumber = `${c}g`;
    centerUnit = `${t("Carbs")} (${cCal} ${t("kcal")})`;
  } else if (hoveredMacro === "f") {
    centerNumber = `${f}g`;
    centerUnit = `${t("Fats")} (${fCal} ${t("kcal")})`;
  }

  // Calculate per-meal calorie shares
  const mealColors = ["#2e8b4f", "#b8862e", "#6b5ca5", "#2b6cb0"];
  const validMeals = meals && meals.length > 0 ? meals : [];
  const mealsTotal = validMeals.reduce((acc, m) => acc + (m.approx_calories || 0), 0) || 1;

  return (
    <div className="macro-chart-wrapper" style={{ flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 24, width: "100%", flexWrap: "wrap" }}>
        <div className="donut-chart-box macro-donut-interactive">
          <svg className="donut-svg" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="38" className="donut-bg" />
            <circle
              cx="50"
              cy="50"
              r="38"
              className={`donut-segment segment-protein ${hoveredMacro === "p" ? "active-hover" : ""}`}
              strokeDasharray={`${pStroke} ${perimeter}`}
              strokeDashoffset={pOffset}
              onMouseEnter={() => setHoveredMacro("p")}
              onMouseLeave={() => setHoveredMacro(null)}
            />
            <circle
              cx="50"
              cy="50"
              r="38"
              className={`donut-segment segment-carbs ${hoveredMacro === "c" ? "active-hover" : ""}`}
              strokeDasharray={`${cStroke} ${perimeter}`}
              strokeDashoffset={cOffset}
              onMouseEnter={() => setHoveredMacro("c")}
              onMouseLeave={() => setHoveredMacro(null)}
            />
            <circle
              cx="50"
              cy="50"
              r="38"
              className={`donut-segment segment-fats ${hoveredMacro === "f" ? "active-hover" : ""}`}
              strokeDasharray={`${fStroke} ${perimeter}`}
              strokeDashoffset={fOffset}
              onMouseEnter={() => setHoveredMacro("f")}
              onMouseLeave={() => setHoveredMacro(null)}
            />
          </svg>
          <div className="donut-center-text">
            <span className="center-cal-number">{centerNumber}</span>
            <span className="center-cal-unit">{centerUnit}</span>
          </div>
        </div>

        <div className="macro-breakdown-details">
          <div
            className={`macro-detail-pill protein-pill ${hoveredMacro === "p" ? "active" : ""}`}
            onMouseEnter={() => setHoveredMacro("p")}
            onMouseLeave={() => setHoveredMacro(null)}
          >
            <div className="pill-dot"></div>
            <div className="pill-info">
              <span className="pill-title">{t("Protein")} ({pPct}%)</span>
              <strong>{p}g</strong>
            </div>
          </div>
          <div
            className={`macro-detail-pill carbs-pill ${hoveredMacro === "c" ? "active" : ""}`}
            onMouseEnter={() => setHoveredMacro("c")}
            onMouseLeave={() => setHoveredMacro(null)}
          >
            <div className="pill-dot"></div>
            <div className="pill-info">
              <span className="pill-title">{t("Carbohydrates")} ({cPct}%)</span>
              <strong>{c}g</strong>
            </div>
          </div>
          <div
            className={`macro-detail-pill fats-pill ${hoveredMacro === "f" ? "active" : ""}`}
            onMouseEnter={() => setHoveredMacro("f")}
            onMouseLeave={() => setHoveredMacro(null)}
          >
            <div className="pill-dot"></div>
            <div className="pill-info">
              <span className="pill-title">{t("Healthy Fats")} ({fPct}%)</span>
              <strong>{f}g</strong>
            </div>
          </div>
        </div>
      </div>

      {validMeals.length > 0 && (
        <div className="per-meal-budget-section">
          <div className="per-meal-budget-header">
            <span>{t("Calorie Budget by Meal")}</span>
            <span>{target_calories} {t("kcal target")}</span>
          </div>
          <div className="per-meal-budget-bar">
            {validMeals.map((m, i) => {
              const share = Math.max(5, Math.round(((m.approx_calories || 0) / mealsTotal) * 100));
              return (
                <div
                  key={i}
                  className="meal-budget-segment"
                  style={{
                    flexGrow: share,
                    background: mealColors[i % mealColors.length],
                  }}
                  title={`${m.name}: ${m.approx_calories} kcal (${share}%)`}
                />
              );
            })}
          </div>
          <div className="per-meal-budget-legend">
            {validMeals.map((m, i) => (
              <div key={i} className="meal-budget-item">
                <span
                  className="meal-budget-dot"
                  style={{ background: mealColors[i % mealColors.length] }}
                />
                <span>
                  {t((m.name || "").replace(/^(breakfast|lunch|dinner|snack)[:\s-]*/i, "")).slice(0, 20)} ({m.approx_calories} {t("kcal")})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. 7-Day Weekly Calorie & Macro Trend Bar Chart
// ---------------------------------------------------------------------------
export function WeeklyTrendVisualizer({ days, selectedDay, onSelectDay }) {
  if (!days) return null;
  const dayNames = Object.keys(days);
  if (dayNames.length === 0) return null;

  const dayCalories = dayNames.map(
    (day) => days[day]?.actual_calories || days[day]?.target_calories || 2000
  );
  const maxCal = Math.max(...dayCalories, 1);

  return (
    <div className="weekly-trend-chart-card">
      <div className="weekly-trend-header">
        <span className="weekly-trend-title">{t("7-day calorie overview")}</span>
        <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
          {t("Select a day to view its meals")}
        </span>
      </div>

      <div className="weekly-trend-bars-container">
        {dayNames.map((day) => {
          const cal = days[day]?.actual_calories || days[day]?.target_calories || 2000;
          const heightPct = Math.max(30, Math.round((cal / maxCal) * 100));
          const isActive = selectedDay === day;

          return (
            <button
              key={day}
              type="button"
              className={`weekly-day-bar-column ${isActive ? "active" : ""}`}
              onClick={() => onSelectDay(day)}
              title={`${day}: ${cal} kcal`}
            >
              <span className="weekly-bar-cal-label">{cal}</span>
              <div
                className="weekly-bar-pill"
                style={{ height: `${heightPct}%` }}
              />
            </button>
          );
        })}
      </div>

      <div className="weekly-day-labels-row">
        {dayNames.map((day) => (
          <span
            key={day}
            className={`weekly-day-name-tag ${selectedDay === day ? "active" : ""}`}
          >
            {dayShort(day)}
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Chrono-Nutrition & Fasting Window Timeline
// ---------------------------------------------------------------------------
export function MealTimelineVisualizer({ meals = [] }) {
  const defaultSlots = [
    { slot: "Breakfast", time: "08:30 AM", minutes: 510 },
    { slot: "Lunch", time: "01:15 PM", minutes: 795 },
    { slot: "Snack", time: "04:45 PM", minutes: 1005 },
    { slot: "Dinner", time: "07:45 PM", minutes: 1185 },
  ];

  const items = meals.length > 0
    ? meals
        .map((m, i) => {
          const lower = (m.name || "").toLowerCase();
          let entry = defaultSlots[i] || { slot: `Meal ${i + 1}`, time: "12:00 PM", minutes: 720 };

          if (lower.includes("breakfast")) entry = defaultSlots[0];
          else if (lower.includes("lunch")) entry = defaultSlots[1];
          else if (lower.includes("snack")) entry = defaultSlots[2];
          else if (lower.includes("dinner")) entry = defaultSlots[3];

          return { ...entry, name: m.name };
        })
        .sort((a, b) => a.minutes - b.minutes)
    : [];

  if (items.length === 0) return null;

  return (
    <div className="chrono-timeline-card">
      <div className="chrono-timeline-header">
        <span className="chrono-title">{t("Meal timing")}</span>
        <span className="fasting-badge">{t("About 13 hours overnight")}</span>
      </div>

      <div className="chrono-track-wrap">
        <div className="chrono-track-line" />
        {items.map((it, idx) => (
          <div key={idx} className="chrono-milestone">
            <span className="chrono-node" />
            <span className="chrono-time">{it.time}</span>
            <span className="chrono-slot-name">{t(it.slot)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
