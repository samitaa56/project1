// src/pages/PredictForm.jsx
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
    avg_bleeding_days: "",
    bleeding_volume_score: "",
    intermenstrual_episodes: "",
  });

  const [loading, setLoading] = useState(false);

  // ✅ submit error (general)
  const [error, setError] = useState("");

  // ✅ show "Add Cycle" button if not enough cycles
  const [needsCycles, setNeedsCycles] = useState(false);

  // ✅ show login button if not authorized
  const [needsLogin, setNeedsLogin] = useState(false);

  // ✅ field-level errors (instant)
  const [fieldErrors, setFieldErrors] = useState({});

  const validateField = (name, value) => {
    const num = Number(value);

    if (name === "pain_score") {
      if (value === "") return "";
      if (Number.isNaN(num)) return "Pain score must be a number";
      if (num < 0 || num > 10) return "Pain score must be between 0 and 10";
      return "";
    }

    if (name === "avg_bleeding_days") {
      if (value === "") return "";
      if (Number.isNaN(num)) return "Bleeding days must be a number";
      if (num < 3 || num > 7)
        return "Average bleeding days must be between 3 and 7";
      return "";
    }

    if (name === "bleeding_volume_score") {
      if (value === "") return "";
      if (Number.isNaN(num)) return "Bleeding volume score must be a number";
      if (num < 1 || num > 10)
        return "Bleeding volume score must be between 1 and 10";
      return "";
    }

    if (name === "intermenstrual_episodes") {
      if (value === "") return "";
      if (Number.isNaN(num)) return "Intermenstrual episodes must be a number";
      if (num < 0) return "Intermenstrual episodes cannot be negative";
      return "";
    }

    if (name === "age") {
      if (value === "") return "";
      if (Number.isNaN(num)) return "Age must be a number";
      if (num < 10 || num > 60) return "Age must be between 10 and 60";
      return "";
    }

    if (name === "bmi") {
      if (value === "") return "";
      if (Number.isNaN(num)) return "BMI must be a number";
      if (num < 10 || num > 60) return "BMI must be between 10 and 60";
      return "";
    }

    if (name === "tracking_duration") {
      if (value === "") return "";
      if (Number.isNaN(num)) return "Tracking duration must be a number";
      if (num < 1 || num > 60)
        return "Tracking duration must be between 1 and 60 months";
      return "";
    }

    if (name === "life_stage") {
      if (value.trim() === "")
        return "Life stage is required (e.g. reproductive)";
      return "";
    }

    return "";
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({ ...prev, [name]: value }));

    // ✅ clear errors while typing
    setError("");
    setNeedsCycles(false);
    setNeedsLogin(false);

    const msg = validateField(name, value);
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (msg) next[name] = msg;
      else delete next[name];
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setNeedsCycles(false);
    setNeedsLogin(false);

    if (Object.keys(fieldErrors).length > 0) {
      setError("Please fix the errors before predicting.");
      setLoading(false);
      return;
    }

    const bleedingDays = Number(formData.avg_bleeding_days);
    const painScore = Number(formData.pain_score);
    const volumeScore = Number(formData.bleeding_volume_score);

    if (bleedingDays < 3 || bleedingDays > 7) {
      setError("Average bleeding days must be between 3 and 7");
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

    // ✅ payload without cycle_lengths (backend auto fetches)
    const payload = {
      age: Number(formData.age),
      bmi: Number(formData.bmi),
      life_stage: formData.life_stage.trim().toLowerCase(),
      tracking_duration: Number(formData.tracking_duration),

      pain_score: painScore,
      avg_bleeding_days: bleedingDays,
      bleeding_volume_score: volumeScore,
      intermenstrual_episodes: Number(formData.intermenstrual_episodes),
    };

    try {
      const token =
        localStorage.getItem("access") ||
        localStorage.getItem("access_token") ||
        localStorage.getItem("token");

      const res = await axios.post(API_URL, payload, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      navigate("/results", {
        state: {
          result: res.data,
          inputData: payload,
        },
      });
    } catch (err) {
      const statusCode = err.response?.status;

      const msg =
        err.response?.data?.detail ||
        err.response?.data?.error ||
        "Prediction failed.";

      setError(msg);

      // ✅ If user is not logged in (401) show login button
      if (statusCode === 401) {
        setNeedsLogin(true);
      }

      // ✅ detect "not enough cycles" and show add cycle page button
      if (msg.toLowerCase().includes("at least 2 cycles")) {
        setNeedsCycles(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-pink-50 p-6 flex justify-center">
      <div className="max-w-4xl w-full bg-white p-10 rounded-xl shadow-lg">
        <h1 className="text-3xl font-bold text-center mb-3">
          Predict Menstrual Irregularity
        </h1>

        <p className="text-center text-gray-600 mb-6">
          ✅ Cycle history is automatically taken from your saved records. You
          only need to enter symptoms.
        </p>

        {/* ✅ Error + buttons */}
        {error && (
          <div className="text-center mb-4">
            <p className="text-red-600 font-semibold">{error}</p>

            {needsCycles && (
              <button
                type="button"
                onClick={() => navigate("/cycles/history")}
                className="mt-3 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
              >
                Add Cycle History First
              </button>
            )}

            {needsLogin && (
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="mt-3 ml-3 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
              >
                Go to Login
              </button>
            )}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          <Input
            label="Age"
            name="age"
            value={formData.age}
            onChange={handleChange}
            error={fieldErrors.age}
            type="number"
          />
          <Input
            label="BMI"
            name="bmi"
            value={formData.bmi}
            onChange={handleChange}
            error={fieldErrors.bmi}
            type="number"
          />
          <Input
            label="Life Stage (e.g. reproductive)"
            name="life_stage"
            value={formData.life_stage}
            onChange={handleChange}
            error={fieldErrors.life_stage}
          />
          <Input
            label="Tracking Duration (months)"
            name="tracking_duration"
            value={formData.tracking_duration}
            onChange={handleChange}
            error={fieldErrors.tracking_duration}
            type="number"
          />

          <Input
            label="Pain Score (0–10)"
            name="pain_score"
            value={formData.pain_score}
            onChange={handleChange}
            error={fieldErrors.pain_score}
            type="number"
            min="0"
            max="10"
          />

          <Input
            label="Average Bleeding Days (3–7)"
            name="avg_bleeding_days"
            value={formData.avg_bleeding_days}
            onChange={handleChange}
            error={fieldErrors.avg_bleeding_days}
            type="number"
            min="3"
            max="7"
          />

          <Input
            label="Bleeding Volume Score (1–10)"
            name="bleeding_volume_score"
            value={formData.bleeding_volume_score}
            onChange={handleChange}
            error={fieldErrors.bleeding_volume_score}
            type="number"
            min="1"
            max="10"
          />

          <Input
            label="Intermenstrual Episodes"
            name="intermenstrual_episodes"
            value={formData.intermenstrual_episodes}
            onChange={handleChange}
            error={fieldErrors.intermenstrual_episodes}
            type="number"
            min="0"
          />

          <button
            type="submit"
            disabled={loading || Object.keys(fieldErrors).length > 0}
            className={`col-span-full text-white p-3 rounded-lg font-semibold transition ${loading || Object.keys(fieldErrors).length > 0
                ? "bg-gray-400 cursor-not-allowed"
                : "bg-pink-600 hover:bg-pink-700"
              }`}
          >
            {loading ? "Predicting..." : "Predict"}
          </button>
        </form>
      </div>
    </div>
  );
}

/* Reusable Input Component */
const Input = ({
  label,
  name,
  value,
  onChange,
  placeholder,
  error,
  type = "text",
  min,
  max,
}) => (
  <div className="flex flex-col">
    <label className="font-semibold text-gray-700 mb-1">{label}</label>
    <input
      name={name}
      value={value}
      onChange={onChange}
      placeholder={placeholder || label}
      type={type}
      min={min}
      max={max}
      className={`p-3 border rounded-lg focus:ring focus:ring-pink-300 outline-none ${error ? "border-red-500" : ""
        }`}
      required
    />
    {error && <p className="text-red-600 text-sm mt-1">{error}</p>}
  </div>
);

export default PredictForm;
