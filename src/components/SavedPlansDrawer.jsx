import React from "react";
import { t } from "../../i18n.js";

export function SavedPlansDrawer({ history, onRestorePlan, onClose, onRequestAction }) {
  return (
    <div className="history-drawer" id="saved-plans-drawer">
      <div className="history-header">
        <h3>{t("Saved plans")}</h3>
        <button className="close-btn" type="button" onClick={onClose} aria-label="Close saved plans">×</button>
      </div>
      {history.length === 0 ? (
        <p className="no-history">{t("No saved plans yet. Generate your first plan to see it here.")}</p>
      ) : (
        <div className="history-list">
          {history.map((h) => {
            const title = h.title || h.user_id;
            return (
              <div key={h.browserId} className="grid gap-2">
                <button type="button" className="history-item text-left" onClick={() => onRestorePlan(h, title)}>
                  <span>
                    <strong>{title}</strong>
                    <span className="history-date">{h.is_weekly ? t("7-day plan") : t("1-day plan")} · {h.date}</span>
                  </span>
                  <span className="history-cal">{h.target_calories} {t("kcal")}</span>
                </button>
                <div className="flex gap-2">
                  <button type="button" className="copy-grocery-btn" onClick={() => onRequestAction({ kind: "rename", planId: h.browserId, title })}>{t("Rename")}</button>
                  <button type="button" className="copy-grocery-btn" onClick={() => onRequestAction({ kind: "delete", planId: h.browserId, title })}>{t("Delete")}</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
