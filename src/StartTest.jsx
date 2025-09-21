// src/StartTest.jsx
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { fetchQuestions } from "./api";

export default function StartTest() {
    const [username, setUsername] = useState("");
    const [subject, setSubject] = useState("Quantitative Aptitude");
    const [time, setTime] = useState(1);
    const navigate = useNavigate();
    const [numQuestions, setNumQuestions] = useState(1);
    const [maxQuestions, setMaxQuestions] = useState(1);

    useEffect(() => {
        async function loadCount() {
            try {
                const data = await fetchQuestions(subject);
                setMaxQuestions(data.length);
                if (numQuestions > data.length) {
                    setNumQuestions(data.length);
                }
            } catch (err) {
                console.error("Failed to fetch questions:", err);
            }
        }
        loadCount();
    }, [subject]); // re-run when subject changes


    const handleSubmit = (e) => {
        e.preventDefault();

        if (!username) {
            alert("Please enter your name!");
            return;
        }

        // Navigate to App.jsx with props (state)
        navigate("/test", {
            state: { username, subject, time, numQuestions }
        });
    };


    return (
        <>
            <div className="container-fluid d-flex vh-100 align-items-center justify-content-center bg-secondary text-light">
                {/* <div className={`d-flex align-items-center justify-content-between border rounded px-3 py-2 mb-2 ${theme === "dark" ? "bg-dark text-light" : "bg-light text-dark"}`}> */}

                <div className="card p-4 shadow bg-dark text-light" style={{ maxWidth: "400px", width: "100%" }}>
                    <h4 className="mb-3 text-center">Start Your Test</h4>

                    <form onSubmit={handleSubmit}>
                        {/* Username */}
                        <div className="mb-3">
                            <label className="form-label">Your Name</label>
                            <input
                                type="text"
                                className="form-control bg-secondary text-light"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="Enter your name"
                                required
                            />
                        </div>

                        {/* Subject */}
                        <div className="mb-3bg-dark text-light">
                            <label className="form-label">Select Subject</label>
                            <select
                                className="form-select bg-secondary text-light"
                                value={subject}
                                onChange={(e) => setSubject(e.target.value)}
                            >
                                <option className="bg-dark text-light">Quantitative Aptitude</option>
                                <option className="bg-dark text-light">Reasoning</option>
                                <option className="bg-dark text-light">General Science</option>
                                <option className="bg-dark text-light">General Knowledge</option>
                            </select>
                        </div>

                        {/* Timer */}

                        {/* Number of Questions */}
                        <div className="mb-3">
                            <label className="form-label">
                                Number of Questions (Max: {maxQuestions})
                            </label>
                            <input
                                type="number"
                                className="form-control bg-secondary text-light"
                                min={1}
                                max={maxQuestions}
                                value={numQuestions}
                                onChange={(e) => {
                                    let val = Number(e.target.value);

                                    // Ensure within range
                                    if (isNaN(val) || val < 1) val = 1;
                                    if (val > maxQuestions) val = maxQuestions;

                                    setNumQuestions(val);
                                }}
                            />
                        </div>


                        <div className="mb-3">
                            <label className="form-label">Test Duration (minutes)</label>
                            <input
                                type="number"
                                className="form-control bg-secondary text-light"
                                min="1"
                                max="1800"
                                value={time}
                                onChange={(e) => setTime(Number(e.target.value))}
                            />
                        </div>

                        <button type="submit" className="btn btn-secondary w-100">
                            Start Test
                        </button>
                    </form>
                </div>
            </div>
        </>
    );
}
