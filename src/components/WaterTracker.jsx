import React, { useState, useCallback } from "react";
import { t } from "../../i18n.js";
import { Icon } from "./Icon.jsx";

export function WaterTracker({ weight_kg }) {
  const weight = parseFloat(weight_kg) || 70;
  const targetLiters = (weight * 0.035).toFixed(1);
  const targetMl = Math.round(weight * 35);

  const todayKey = `smart_nutrition_water_${new Date().toISOString().split("T")[0]}`;

  const [drankMl, setDrankMl] = useState(() => {
    try {
      return parseInt(localStorage.getItem(todayKey) || "0", 10);
    } catch {
      return 0;
    }
  });

  const [toastMessage, setToastMessage] = useState("");

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 2500);
  }, []);

  const updateWater = useCallback((delta) => {
    setDrankMl((prev) => {
      const updated = Math.max(0, prev + delta);
      try {
        localStorage.setItem(todayKey, updated.toString());
      } catch (e) {
        console.error(e);
      }
      if (updated >= targetMl && prev < targetMl) {
        showToast(t("Daily hydration goal reached."));
      } else if (delta > 0) {
        showToast(t("Logged {n} ml", { n: delta }));
      }
      return updated;
    });
  }, [todayKey, targetMl, showToast]);

  const resetWater = useCallback(() => {
    setDrankMl(0);
    try {
      localStorage.setItem(todayKey, "0");
    } catch (e) {
      console.error(e);
    }
    showToast(t("Tracker reset for today."));
  }, [todayKey, showToast]);

  const pct = Math.min(100, Math.round((drankMl / targetMl) * 100));
  const loggedL = (drankMl / 1000).toFixed(2);
  const remainingL = Math.max(0, (targetMl - drankMl) / 1000).toFixed(2);

  return (
    <div className="water-tracker-card" aria-label="Daily Hydration Tracker">
      <div className="water-header">
        <div className="water-title-wrap">
          <div className="water-icon-circle"><Icon.droplet /></div>
          <div>
            <h3>{t("Daily hydration")}</h3>
            <p className="water-subtitle">{t("A simple fluid goal based on your body weight")}</p>
          </div>
        </div>
        <span className={`water-pct-badge ${pct >= 100 ? "complete" : ""}`}>
          {pct}{t("% of goal")}
        </span>
      </div>

      <div className="water-dashboard-layout">
        <div className="water-stats-col">
          <div className="water-metrics-tiles">
            <div className="water-metric-box">
              <span className="water-metric-lbl">{t("Target")}</span>
              <span className="water-metric-val">{targetLiters} L</span>
            </div>
            <div className="water-metric-box active-log">
              <span className="water-metric-lbl">{t("Logged")}</span>
              <span className="water-metric-val">{loggedL} L</span>
            </div>
            <div className="water-metric-box">
              <span className="water-metric-lbl">{t("Remaining")}</span>
              <span className="water-metric-val">{remainingL} L</span>
            </div>
          </div>

          <div className="water-bar-track">
            <div className="water-bar-fill" style={{ width: `${pct}%` }}></div>
          </div>

          {toastMessage && <span className="water-toast">{toastMessage}</span>}
        </div>

        <div className="water-actions-col">
          <div className="water-btn-grid">
            <button className="water-quick-btn" type="button" onClick={() => updateWater(250)}>
              +250 ml
            </button>
            <button className="water-quick-btn primary-add" type="button" onClick={() => updateWater(500)}>
              +500 ml
            </button>
            <button className="water-quick-btn" type="button" onClick={() => updateWater(750)}>
              +750 ml
            </button>
            <button className="water-quick-btn" type="button" onClick={() => updateWater(1000)}>
              +1 L
            </button>
          </div>

          <div className="water-reset-row">
            <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>{t("Quick add")}</span>
            <button className="water-reset-btn" type="button" onClick={resetWater}>
              {t("Reset")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
