import React, { useState } from "react";
import { t } from "../../i18n.js";
import { Icon } from "./Icon.jsx";

const QUICK_QUESTIONS = [
  "How can I reach my protein target?",
  "Best healthy Indian evening snacks?",
  "How do I keep meals low-GI for diabetes?",
  "Easy batch meal-prep tips for busy weekdays?",
];

function buildOfflineAdvice(question, form, mealPlan) {
  const q = (question || "").toLowerCase();
  const diet = form?.diet || "balanced";
  const goal = form?.goal || "maintain";
  const isVegan = diet.includes("vegan");
  const isJain = diet.includes("jain");

  if (q.includes("protein")) {
    const sources = isVegan
      ? "tofu, soya chunks, roasted chana, moong sprouts, and dal + millet combinations"
      : "paneer, hung curd, roasted chana, sattu, moong dal chilla, and soya chunks";
    return `For a ${diet} profile, spread protein across all 4 meals using ${sources}.${mealPlan?.target_macros?.protein_g ? ` Aim for roughly ${Math.round(mealPlan.target_macros.protein_g / 4)}g protein per meal to hit your ${mealPlan.target_macros.protein_g}g daily goal.` : ""}`;
  }

  if (q.includes("snack")) {
    return isVegan
      ? "Try roasted makhana, sprouted moong chaat with lemon, roasted chana, or peanut butter with banana or apple slices."
      : "Try roasted makhana with almonds, salted chaas, cucumber hung-curd dip with carrots, or sprouted moong chaat.";
  }

  if (q.includes("diabetes") || q.includes("gi") || q.includes("sugar")) {
    return "Pair complex carbs (jowar, bajra, ragi, or brown rice) with fiber and protein (dal, paneer/tofu, leafy greens) and start lunch or dinner with a small kachumber salad to blunt glucose spikes.";
  }

  if (q.includes("prep") || q.includes("batch") || q.includes("busy")) {
    return isJain
      ? "Soak moong/chana dal ahead, boil fresh paneer or press chhena, roast makhana in bulk, and prep jowar/multigrain dough for quick weekday meals."
      : "Batch-boil chickpeas/rajma, roast makhana and peanuts in jars, wash and chop spinach/salad veggies, and prep moong batter for 2–3 days of quick chillas.";
  }

  const goalTip = goal === "weight_loss"
    ? "Keep cooking oil measured (1 tsp per dish), prioritize protein + high-volume sabzis, and stay hydrated with water or chaas."
    : goal === "muscle_gain"
    ? "Include a reliable protein anchor at breakfast, lunch, and dinner, and add calorie-dense whole foods like peanuts, almonds, or paneer/tofu."
    : "Balance half your plate with seasonal sabzi and salad, a quarter with dal/paneer/protein, and a quarter with phulkas, millets, or brown rice.";

  return `Quick guidance for your ${diet} plan: ${goalTip}`;
}

export function NutritionAssistant({ form, mealPlan, onRequestApi }) {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  const askQuestion = async (rawText) => {
    const prompt = String(rawText || "").trim();
    if (!prompt || loading) return;

    setQuestion("");
    setMessages((prev) => [...prev, { role: "user", text: prompt }]);
    setLoading(true);

    let reply = "";
    try {
      const profilePayload = {
        name: (form?.name || "").trim() || "Friend",
        age: Number(form?.age) || 28,
        sex: form?.sex || "male",
        height_cm: Number(form?.height_cm) || 170,
        weight_kg: Number(form?.weight_kg) || 68,
        goal: form?.goal || "maintain",
        diet: form?.diet || "indian vegetarian",
        activity: form?.activity || "medium",
        allergies: form?.allergies
          ? (Array.isArray(form.allergies) ? form.allergies : form.allergies.split(",").map((item) => item.trim()).filter(Boolean))
          : [],
        conditions: Array.isArray(form?.conditions) ? form.conditions : [],
        cuisine: form?.cuisine || "any",
        budget: form?.budget || "medium",
      };

      const res = await onRequestApi("/ai_chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prompt, profile: profilePayload }),
      });

      if (res?.ok) {
        const data = await res.json();
        reply = data?.reply || "";
      }
    } catch {
      // Fall back to deterministic built-in nutrition guidance when backend is offline.
    }

    if (!reply) {
      reply = buildOfflineAdvice(prompt, form, mealPlan);
    }

    setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
    setLoading(false);
  };

  return (
    <div className="nutrition-qa-card" aria-labelledby="nutrition-qa-title">
      <div className="nutrition-qa-header">
        <div className="nutrition-qa-title-wrap">
          <Icon.leaf style={{ width: 18, height: 18, color: "var(--accent-green)" }} />
          <div>
            <h3 id="nutrition-qa-title">{t("Ask a nutrition question")}</h3>
            <p>{t("Get quick advice on Indian meal swaps, protein targets, and prep tailored to your profile.")}</p>
          </div>
        </div>
      </div>

      <div className="nutrition-qa-prompts" role="group" aria-label={t("Suggested questions")}>
        {QUICK_QUESTIONS.map((item) => (
          <button
            key={item}
            type="button"
            className="nutrition-qa-chip"
            disabled={loading}
            onClick={() => askQuestion(item)}
          >
            {t(item)}
          </button>
        ))}
      </div>

      {messages.length > 0 && (
        <div className="nutrition-qa-thread" role="log" aria-live="polite">
          {messages.map((msg, idx) => (
            <div key={idx} className={`nutrition-qa-msg ${msg.role}`}>
              <span className="nutrition-qa-role">{msg.role === "user" ? t("You") : t("Nutrition Assistant")}</span>
              <p>{msg.text}</p>
            </div>
          ))}
        </div>
      )}

      <form
        className="nutrition-qa-form"
        onSubmit={(e) => {
          e.preventDefault();
          askQuestion(question);
        }}
      >
        <input
          type="text"
          className="nutrition-qa-input"
          aria-label={t("Ask a nutrition question")}
          placeholder={t("e.g. How can I add more vegetarian protein to lunch?")}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button type="submit" className="nutrition-qa-submit" disabled={loading || !question.trim()}>
          {loading ? t("Thinking…") : t("Ask")}
        </button>
      </form>
    </div>
  );
}
