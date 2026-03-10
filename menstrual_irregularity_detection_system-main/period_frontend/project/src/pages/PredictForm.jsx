import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

const API_URL = "http://127.0.0.1:8000/api/predict/";

function PredictForm() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    age: "",
    bmi: "",
    life_stage: "",
    tracking_duration: "",
    pain_score: "",
    cycle_lengths: "",
    avg_bleeding_days: "",
    bleeding_volume_score: "",
    intermenstrual_episodes: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    /* ===============================
       1️⃣ Parse cycle lengths
    =============================== */
    const cycleArray = formData.cycle_lengths
      .split(",")
      .map((v) => Number(v.trim()))
      .filter((v) => !isNaN(v) && v >= 15 && v <= 60);

    if (cycleArray.length < 2) {
      setError("Enter at least 2 valid cycle lengths (e.g. 28,30)");
      setLoading(false);
      return;
    }

    /* ===============================
       2️⃣ Validation (important)
    =============================== */
    const bleedingDays = Number(formData.avg_bleeding_days);
    const painScore = Number(formData.pain_score);
    const volumeScore = Number(formData.bleeding_volume_score);

    if (bleedingDays < 1 || bleedingDays > 10) {
      setError("Bleeding days must be between 1 and 10");
      setLoading(false);
      return;
    }

    if (painScore < 0 || painScore > 10) {
      setError("Pain score must be between 0 and 10");
      setLoading(false);
      return;
    }

    if (volumeScore < 1 || volumeScore > 10) {
      setError("Bleeding volume score must be between 1 and 10");
      setLoading(false);
      return;
    }

    /* ===============================
       3️⃣ Final payload
    =============================== */
    const payload = {
      age: Number(formData.age),
      bmi: Number(formData.bmi),
      life_stage: formData.life_stage.trim().toLowerCase(),
      tracking_duration: Number(formData.tracking_duration),
      pain_score: painScore,
      cycle_lengths: cycleArray,
      avg_bleeding_days: bleedingDays,
      bleeding_volume_score: volumeScore,
      intermenstrual_episodes: Number(formData.intermenstrual_episodes),
    };

    try {
      const res = await axios.post(API_URL, payload);

      navigate("/results", {
        state: {
          result: res.data,
          inputData: payload,
        },
      });
    } catch (err) {
      console.error(err.response?.data || err.message);
      setError(
        err.response?.data?.error ||
        "Prediction failed. Please check inputs."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-pink-50 p-6 flex justify-center">
      <div className="max-w-4xl w-full bg-white p-10 rounded-xl shadow-lg">
        <h1 className="text-3xl font-bold text-center mb-8">
          Predict Menstrual Irregularity
        </h1>

        {error && (
          <p className="text-red-600 text-center mb-4 font-semibold">
            {error}
          </p>
        )}

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          <Input label="Age" name="age" value={formData.age} onChange={handleChange} />
          <Input label="BMI" name="bmi" value={formData.bmi} onChange={handleChange} />
          <Input label="Life Stage (e.g. reproductive)" name="life_stage" value={formData.life_stage} onChange={handleChange} />
          <Input label="Tracking Duration (months)" name="tracking_duration" value={formData.tracking_duration} onChange={handleChange} />
          <Input label="Pain Score (0–10)" name="pain_score" value={formData.pain_score} onChange={handleChange} />

          {/* 🔥 Key user-friendly input */}
          <Input
            label="Last Few Cycle Lengths (days)"
            name="cycle_lengths"
            placeholder="e.g. 28,30,27,29"
            value={formData.cycle_lengths}
            onChange={handleChange}
          />

          <Input
            label="Average Bleeding Days (3–7)"
            name="avg_bleeding_days"
            value={formData.avg_bleeding_days}
            onChange={handleChange}
          />
          <Input
            label="Bleeding Volume Score (1–10)"
            name="bleeding_volume_score"
            value={formData.bleeding_volume_score}
            onChange={handleChange}
          />
          <Input
            label="Intermenstrual Episodes"
            name="intermenstrual_episodes"
            value={formData.intermenstrual_episodes}
            onChange={handleChange}
          />

          <button
            type="submit"
            disabled={loading}
            className="col-span-full bg-pink-600 text-white p-3 rounded-lg font-semibold hover:bg-pink-700 transition disabled:opacity-50"
          >
            {loading ? "Predicting..." : "Predict"}
          </button>
        </form>
      </div>
    </div>
  );
}

/* 🔹 Reusable Input Component */
const Input = ({ label, name, value, onChange, placeholder }) => (
  <div className="flex flex-col">
    <label className="font-semibold text-gray-700 mb-1">{label}</label>
    <input
      name={name}
      value={value}
      onChange={onChange}
      placeholder={placeholder || label}
      className="p-3 border rounded-lg focus:ring focus:ring-pink-300 outline-none"
      required
    />
  </div>
);

export default PredictForm;
