import React, { useEffect, useState } from "react";
import axios from "axios";

const Reports = () => {
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchReports = async () => {
            try {
                const token = localStorage.getItem("access");

                const res = await axios.get(
                    "http://127.0.0.1:8000/api/reports/",
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                setReports(res.data);
            } catch (err) {
                console.error("Failed to load reports", err);
            } finally {
                setLoading(false);
            }
        };

        fetchReports();
    }, []);

    if (loading) {
        return <p className="text-center mt-10">Loading reports...</p>;
    }

    if (reports.length === 0) {
        return <p className="text-center mt-10">No reports found</p>;
    }

    return (
        <div className="min-h-screen bg-pink-50 p-6">
            <h1 className="text-3xl font-bold text-center mb-8">
                Previous Reports
            </h1>

            <div className="max-w-5xl mx-auto space-y-6">
                {reports.map((r) => (
                    <div
                        key={r.id}
                        className="bg-white rounded-xl shadow-md p-6"
                    >
                        {/* HEADER */}
                        <div className="flex justify-between mb-4">
                            <h2 className="text-xl font-bold">
                                Cycle #{r.id}
                            </h2>
                            <span className="text-sm text-gray-500">
                                {new Date(r.created_at).toLocaleDateString()}
                            </span>
                        </div>

                        <p className="mb-2">
                            <strong>User:</strong> {r.username}
                        </p>

                        {/* BASIC DETAILS */}
                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <p><strong>Age:</strong> {r.age}</p>
                            <p><strong>BMI:</strong> {r.bmi}</p>
                            <p><strong>Life Stage:</strong> {r.life_stage}</p>
                            <p><strong>Cycle Length:</strong> {r.avg_cycle_length} days</p>
                            <p><strong>Bleeding Days:</strong> {r.avg_bleeding_days}</p>
                            <p><strong>Pain Score:</strong> {r.pain_score}</p>
                            <p><strong>Variation:</strong> {r.cycle_length_variation}</p>
                            <p><strong>Pattern Score:</strong> {r.pattern_disruption_score}</p>
                        </div>

                        {/* AI RESULT */}
                        <div className="mt-4 p-4 bg-pink-100 rounded-lg">
                            <p>
                                <strong>AI Prediction:</strong>{" "}
                                <span
                                    className={
                                        r.irregularity_prediction === "Irregular"
                                            ? "text-red-600 font-semibold"
                                            : "text-green-600 font-semibold"
                                    }
                                >
                                    {r.irregularity_prediction}
                                </span>
                            </p>

                            {/* 🔥 TYPE OF IRREGULARITY (FIXED) */}
                            {r.irregularity_prediction === "Irregular" &&
                                r.irregularity_type && (
                                    <p className="text-red-700 mt-1">
                                        <strong>Type of Irregularity:</strong>{" "}
                                        {r.irregularity_type}
                                    </p>
                                )}

                            <p>
                                <strong>Confidence:</strong>{" "}
                                {(r.irregularity_probability * 100).toFixed(1)}%
                            </p>
                        </div>

                        {/* SYMPTOMS */}
                        <div className="mt-4">
                            <h3 className="font-semibold mb-2">Symptoms</h3>

                            {r.symptoms.length === 0 ? (
                                <p className="text-sm text-gray-500">
                                    No symptoms recorded
                                </p>
                            ) : (
                                <ul className="list-disc list-inside text-sm">
                                    {r.symptoms.map((s, i) => (
                                        <li key={i}>
                                            {s.symptom_name} — severity: {s.severity}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Reports;
