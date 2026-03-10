import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";

const API_URL = "http://127.0.0.1:8000/api";

const Results = () => {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  /* ===============================
     Safety Check
  =============================== */
  if (!state?.result || !state?.inputData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-lg text-red-600">No results found</p>
      </div>
    );
  }

  /* ===============================
     Extract backend results
  =============================== */
  const {
    irregularity_prediction,
    irregularity_probability,
    irregularity_type = null, // ✅ SAFE DEFAULT
    avg_cycle_length,
    cycle_length_variation,
    cycle_variation_coefficient,
    pattern_disruption_score,
    next_cycle_prediction,
  } = state.result;

  const roundedNextCycle = Math.round(
    Array.isArray(next_cycle_prediction)
      ? next_cycle_prediction[0]
      : next_cycle_prediction
  );

  const inputData = state.inputData;

  const token =
    localStorage.getItem("access") ||
    localStorage.getItem("access_token") ||
    localStorage.getItem("token");

  /* ===============================
     Save Cycle
  =============================== */
  const handleSaveCycle = async () => {
    setSaving(true);
    setError("");

    if (!token) {
      setError("Authentication token missing. Please login again.");
      setSaving(false);
      return;
    }

    // ✅ FINAL PAYLOAD (100% BACKEND MATCH)
    const savePayload = {
      // 👤 User inputs
      age: inputData.age,
      bmi: inputData.bmi,
      life_stage: inputData.life_stage,
      tracking_duration: inputData.tracking_duration,
      pain_score: inputData.pain_score,

      // 🔢 Calculated metrics
      avg_cycle_length,
      cycle_length_variation,
      cycle_variation_coefficient,
      pattern_disruption_score,

      // 🩸 Bleeding data
      avg_bleeding_days: inputData.avg_bleeding_days,
      bleeding_volume_score: inputData.bleeding_volume_score,
      intermenstrual_episodes: inputData.intermenstrual_episodes,

      // 🤖 AI outputs
      irregularity_prediction,
      irregularity_probability,
      irregularity_type, // 🔥 STORED IN DB
      next_cycle_prediction: roundedNextCycle,
    };

    try {
      await axios.post(`${API_URL}/cycles/save/`, savePayload, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      // ✅ AFTER SAVE → GO TO SYMPTOMS
      navigate("/symptoms");
    } catch (err) {
      console.error(err.response?.data || err.message);
      setError("Failed to save cycle");
    } finally {
      setSaving(false);
    }
  };

  /* ===============================
     UI
  =============================== */
  return (
    <div className="min-h-screen bg-pink-100 p-6">
      <div className="max-w-xl mx-auto bg-white p-8 rounded shadow">
        <h1 className="text-2xl font-bold mb-6 text-center">
          Prediction Result
        </h1>

        {/* Status */}
        <p className="mb-2">
          <strong>Status:</strong>{" "}
          <span
            className={
              irregularity_prediction === "Irregular"
                ? "text-red-600 font-semibold"
                : "text-green-600 font-semibold"
            }
          >
            {irregularity_prediction}
          </span>
        </p>

        {/* 🔥 Irregularity Type */}
        {irregularity_prediction === "Irregular" && irregularity_type && (
          <p className="mb-2 text-red-700">
            <strong>Type of Irregularity:</strong> {irregularity_type}
          </p>
        )}

        {/* Confidence */}
        <p className="mb-2">
          <strong>Confidence:</strong>{" "}
          {(irregularity_probability * 100).toFixed(1)}%
        </p>

        {/* Next Cycle */}
        <p className="mb-4">
          <strong>Next Cycle Length:</strong> {roundedNextCycle} days
        </p>

        {error && (
          <p className="text-red-600 text-center my-3">{error}</p>
        )}

        <button
          onClick={handleSaveCycle}
          disabled={saving}
          className="w-full bg-green-600 text-white py-2 rounded mb-3 hover:bg-green-700 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Cycle"}
        </button>

        <button
          onClick={() => navigate("/predict")}
          className="w-full bg-pink-600 text-white py-2 rounded hover:bg-pink-700"
        >
          Predict Again
        </button>
      </div>
    </div>
  );
};

export default Results;
