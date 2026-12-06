import React, { useState, useEffect, useCallback } from "react";
import { t } from "../../i18n.js";
import { scaledIngredientText } from "../../planner-review.mjs";
import { Icon } from "./Icon.jsx";
import { PlannerDialog } from "./PlannerDialog.jsx";

export function KitchenCookingMode({ meal, onClose }) {
  const [currentStep, setCurrentStep] = useState(0);
  const [checkedIngredients, setCheckedIngredients] = useState({});
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerEnded, setTimerEnded] = useState(false);

  const instructions = meal.instructions && meal.instructions.length > 0
    ? meal.instructions
    : [
        t("Prepare and wash all fresh whole-food ingredients thoroughly."),
        t("Cook over gentle heat with minimal cold-pressed oil or ghee until tender and aromatic."),
        t("Plate fresh and garnish with garden herbs.")
      ];

  const totalSteps = instructions.length;

  // Web Audio chime for timer expiry
  const playTimerChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.9);
    } catch {}
  }, []);

  // Timer countdown effect
  useEffect(() => {
    if (!timerRunning) return;
    if (timerSeconds <= 0) {
      setTimerRunning(false);
      setTimerEnded(true);
      playTimerChime();
      return;
    }
    const interval = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setTimerRunning(false);
          setTimerEnded(true);
          playTimerChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning, timerSeconds, playTimerChime]);

  const startTimer = (secs) => {
    setTimerSeconds(secs);
    setTimerRunning(true);
    setTimerEnded(false);
  };

  const toggleTimer = () => {
    if (timerSeconds === 0) {
      startTimer(300);
    } else {
      setTimerRunning((r) => !r);
    }
  };

  const resetTimer = () => {
    setTimerRunning(false);
    setTimerSeconds(0);
    setTimerEnded(false);
  };

  const formatTimer = (totalSecs) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const toggleIngredient = (idx) => {
    setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const ingredientsList = meal.ingredients || [];
  const checkedCount = Object.values(checkedIngredients).filter(Boolean).length;
  const progressPct = Math.round(((currentStep + 1) / totalSteps) * 100);

  return (
    <PlannerDialog className="kitchen-overlay" label={t("Kitchen Cooking Mode")} onClose={onClose}>
      <header className="kitchen-header">
        <div className="kitchen-title-box">
          <span className="kitchen-badge">{t("🍳 Interactive Kitchen Mode")}</span>
          <h1 className="kitchen-recipe-title">{t(meal.name)}</h1>
          {meal.serving_multiplier && (
            <p>{t("Ingredient amounts reflect your planned portion.")}</p>
          )}
        </div>
        <div className="kitchen-header-actions">
          <button className="btn-exit-kitchen" type="button" onClick={onClose}>
            {t("✕ Exit Cooking Mode")}
          </button>
        </div>
      </header>

      <div className="kitchen-progress-track">
        <div className="kitchen-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      <main className="kitchen-body" onKeyDown={(event) => {
        if (event.key === "ArrowRight") setCurrentStep((step) => Math.min(totalSteps - 1, step + 1));
        if (event.key === "ArrowLeft") setCurrentStep((step) => Math.max(0, step - 1));
      }}>
        <aside className="kitchen-ingredients-panel">
          <div className="kitchen-panel-header">
            <h2 className="kitchen-panel-title">{t("Mise en place")}</h2>
            <span className="kitchen-ingr-count">{t("{a} of {b} ready", { a: checkedCount, b: ingredientsList.length })}</span>
          </div>
          <p style={{ fontSize: "0.76rem", color: "var(--text-light)", margin: "0" }}>
            {t("Tap ingredients as you prep or add them to the pan:")}
          </p>
          <ul className="kitchen-checklist">
            {ingredientsList.map((ing, i) => {
              const text = scaledIngredientText(ing, meal.serving_multiplier);
              const isChecked = !!checkedIngredients[i];
              return (
                <li key={i}>
                  <button
                    type="button"
                    className={`kitchen-check-item ${isChecked ? "checked" : ""}`}
                    onClick={() => toggleIngredient(i)}
                    aria-pressed={isChecked}
                  >
                    <span className="kitchen-check-box" aria-hidden="true">{isChecked && "✓"}</span>
                    <span className="kitchen-check-text">{t(text)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className="kitchen-step-panel">
          <div className="kitchen-step-card">
            <div className="kitchen-step-meta">
              <span className="kitchen-step-number-tag">
                {t("Step {n} of {m}", { n: currentStep + 1, m: totalSteps })}
              </span>
              <div className="kitchen-step-dots">
                {instructions.map((_, idx) => (
                  <div
                    key={idx}
                    className={`kitchen-step-dot ${idx === currentStep ? "active" : idx < currentStep ? "completed" : ""}`}
                    onClick={() => setCurrentStep(idx)}
                    style={{ cursor: "pointer" }}
                    title={`Jump to step ${idx + 1}`}
                  />
                ))}
              </div>
            </div>

            <p className="kitchen-step-instruction">
              {t(instructions[currentStep])}
            </p>

            <div className="kitchen-timer-module">
              <div className="kitchen-timer-left">
                <div className="kitchen-timer-icon-wrap">
                  <Icon.refresh style={{ width: 20, height: 20 }} />
                </div>
                <div>
                  <div className={`kitchen-timer-display ${timerRunning ? "running" : timerEnded ? "ended" : ""}`}>
                    {timerEnded ? t("00:00 — Ready!") : formatTimer(timerSeconds)}
                  </div>
                  <div style={{ fontSize: "0.68rem", color: "var(--text-light)", textTransform: "uppercase", letterSpacing: "0.06em", marginTop: "2px" }}>
                    {t("Kitchen Timer")}
                  </div>
                </div>
              </div>

              <div className="kitchen-timer-presets">
                <button type="button" className="timer-preset-btn" onClick={() => startTimer(60)}>+1m</button>
                <button type="button" className="timer-preset-btn" onClick={() => startTimer(300)}>+5m</button>
                <button type="button" className="timer-preset-btn" onClick={() => startTimer(600)}>+10m</button>
                <button type="button" className="timer-preset-btn" onClick={() => startTimer(900)}>+15m</button>
              </div>

              <div className="kitchen-timer-controls">
                <button type="button" className="btn-timer-primary" onClick={toggleTimer}>
                  {timerRunning ? t("Pause") : timerSeconds > 0 ? t("Resume") : t("Start 5m")}
                </button>
                {timerSeconds > 0 && (
                  <button type="button" className="btn-timer-reset" onClick={resetTimer}>{t("Reset")}</button>
                )}
              </div>
            </div>
          </div>

          <footer className="kitchen-nav-bar">
            <button
              type="button"
              className="btn-kitchen-prev"
              onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}
              disabled={currentStep === 0}
            >
              {t("← Previous step")}
            </button>

            {currentStep < totalSteps - 1 ? (
              <button
                type="button"
                className="btn-kitchen-next"
                onClick={() => setCurrentStep((s) => Math.min(totalSteps - 1, s + 1))}
              >
                {t("Next step →")}
              </button>
            ) : (
              <button
                type="button"
                className="btn-kitchen-done"
                onClick={onClose}
              >
                {t("🎉 Meal complete! Enjoy")}
              </button>
            )}
          </footer>
        </section>
      </main>
    </PlannerDialog>
  );
}
