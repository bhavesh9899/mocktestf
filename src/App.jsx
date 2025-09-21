import React, { useEffect, useState, useRef } from "react";
import { fetchQuestions, submitAttempt } from "./api";
import { useLocation, useNavigate } from "react-router-dom";

const STORAGE_KEY = "mocktest_state_v1";

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const { username, subject, time: timeFromStart, numQuestions: numQuestionsFromStart } = location.state || {};
  const [questions, setQuestions] = useState([]);
  const totalTimeMinutes = timeFromStart || 30;
  const totalSeconds = totalTimeMinutes * 60;
  const [theme, setTheme] = useState("dark");
  const timerRef = useRef(null);


  useEffect(() => {
    async function loadData() {
      try {
        const data = await fetchQuestions(subject); // <-- API call
        const shuffled = data.sort(() => Math.random() - 0.5);
        const limited = numQuestionsFromStart ? shuffled.slice(0, numQuestionsFromStart) : shuffled;
        const normalized = limited.map(q => ({ ...q, correctIndex: Number(q.correctIndex), marks: Number(q.marks) || 1 }));
        setQuestions(normalized);
        setState(initial(normalized));
      } catch (error) { console.error(error); }
    }
    loadData();
  }, [subject, numQuestionsFromStart]);

  const initial = (questions = []) => {
    const qstatus = {};
    const selected = {};
    questions.forEach(q => { qstatus[q._id] = "notVisited"; selected[q._id] = null; });
    return { qstatus, selected, currentIndex: 0, timeLeft: totalSeconds, submitted: false, questionsCount: questions.length, result: null };
  };


  const [state, setState] = useState(initial);
  const { qstatus, selected, currentIndex, timeLeft, submitted, result } = state;

  // Save to localStorage when state changes
  useEffect(() => {
    if (submitted) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setState((prev) => {
        if (prev.timeLeft <= 1) {
          clearInterval(timerRef.current);
          timerRef.current = null;

          // Use handleSubmit with latest state
          handleSubmit(prev);

          return { ...prev, timeLeft: 0, submitted: true };
        }

        return { ...prev, timeLeft: prev.timeLeft - 1 };
      });
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, [submitted]);


  // Helpers
  const formatTime = (sec) => {
    const m = Math.floor(sec / 60).toString().padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const goToQuestion = (index) => {
    const q = questions[index];
    setState((prev) => {
      const next = { ...prev };
      // if notVisited becomes notAnswered on first open
      if (next.qstatus[q._id] === "notVisited") next.qstatus[q._id] = "notAnswered";
      next.currentIndex = index;
      return next;
    });
  };

  const selectOption = (qId, optIndex) => {
    setState((prev) => {
      const qstatusNew = { ...prev.qstatus };
      const selectedNew = { ...prev.selected };
      selectedNew[qId] = optIndex;
      // if currently review and had answer -> become answered_review
      if (qstatusNew[qId] === "review") qstatusNew[qId] = "answered_review";
      else qstatusNew[qId] = "answered";
      return { ...prev, qstatus: qstatusNew, selected: selectedNew };
    });
  };

  const saveAndNext = () => {
    const curQ = questions[currentIndex];
    setState((prev) => {
      const next = { ...prev };
      // if no selection but visited -> notAnswered
      if (next.selected[curQ._id] === null) next.qstatus[curQ._id] = "notAnswered";
      else {
        // if already review with answer keep answered_review, else answered
        next.qstatus[curQ._id] =
          next.qstatus[curQ._id] === "review" || next.qstatus[curQ._id] === "answered_review"
            ? "answered_review"
            : "answered";
      }
      // move to next question if possible
      next.currentIndex = Math.min(prev.currentIndex + 1, questions.length - 1);
      return next;
    });
  };

  const clearResponse = () => {
    const curQ = questions[currentIndex];
    setState((prev) => {
      const next = { ...prev };
      next.selected = { ...prev.selected, [curQ._id]: null };
      // if it was answered_review -> become review (no selected)
      if (next.qstatus[curQ._id] === "answered_review") next.qstatus[curQ._id] = "review";
      else next.qstatus[curQ._id] = "notAnswered";
      return next;
    });
  };

  const markForReviewNext = () => {
    const curQ = questions[currentIndex];
    setState((prev) => {
      const next = { ...prev };
      // if has an answer -> answered_review, else review
      next.qstatus[curQ._id] = next.selected[curQ._id] !== null ? "answered_review" : "review";
      next.currentIndex = Math.min(prev.currentIndex + 1, questions.length - 1);
      return next;
    });
  };

  const handleSubmit = async (currentState = state) => {
    const qlist = questions.length ? questions : currentState.questions || [];
    if (!qlist.length) return;

    const currentSelected = { ...currentState.selected };
    const scores = { total: 0, correct: 0, wrong: 0, notAttempted: 0 };

    qlist.forEach((q) => {
      const sel = currentSelected[q._id];
      if (sel === null || sel === undefined) {
        scores.notAttempted++;
        return;
      }
      if (Number(sel) === q.correctIndex) {
        scores.total += q.marks;
        scores.correct++;
      } else {
        scores.total -= q.marks / 3;
        scores.wrong++;
      }
    });

    const final = {
      ...scores,
      maxMarks: qlist.reduce((s, q) => s + q.marks, 0),
    };

    if (timerRef.current) clearInterval(timerRef.current);

    setState((prev) => ({
      ...prev,
      submitted: true,
      result: final,
    }));

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...currentState,
        submitted: true,
        result: final,
        questions: qlist,
      })
    );

    try {
      await submitAttempt({
        user: username || "Bhavesh Vaghela",
        answers: currentSelected,
        score: final.total,
        maxScore: final.maxMarks,
      });
      console.log("✅ Attempt saved, score:", final.total);
    } catch (err) {
      console.error("❌ Failed to save attempt:", err);
    }
  };



  // UI helpers
  const getPaletteClass = (status) => {
    switch (status) {
      case "answered":
        return "btn-success";
      case "notAnswered":
        return "btn-danger";
      case "notVisited":
        return "btn-secondary";
      case "review":
        return "btn-warning text-dark";
      case "answered_review":
        return "btn-warning text-dark"; // visually review colored but considered answered
      default:
        return "btn-secondary";
    }
  };

  const curQuestion = questions[currentIndex];

  // Test Reset
  const resetTest = () => {
    localStorage.removeItem(STORAGE_KEY); // Clears any persisted test data

    // Re-initialize the test state (reset timer, question answers, etc.)
    setState(initial());
  };


  return (
    <div className={`container-fluid min-vh-100 d-flex flex-column p-2 ${theme === "dark" ? "bg-black text-light" : "bg-light text-dark"}`}>

      {/* Header: Test name + timer + submit */}
      <div className={`d-flex align-items-center justify-content-between rounded px-3 py-2 mb-2 ${theme === "dark" ? "bg-dark text-light" : "bg-light text-dark border"}`}>
        <div>
          <h5 className="mb-0">Mock Test</h5>
          <small className="text-secondary">Subject: {subject || "Default"}</small>
        </div>

        <div className="d-flex align-items-center">
          <div className="me-3 text-center">
            <small className="d-block">Time Left</small>
            <div className="h5 mb-0 fw-bold text-danger">{formatTime(timeLeft)}</div>
          </div>
          <button
            className="btn btn-danger btn-sm"
            onClick={() => {
              if (confirm("Do you want to submit the test now?")) handleSubmit();
            }} disabled={submitted}>Submit</button>
          <button className="btn btn-sm" onClick={() => setTheme(theme === "light" ? "dark" : "light")}>{theme === "light" ? "🌙" : "☀️"}</button>
        </div>
      </div>

      {/* Main content */}
      <div className="row flex-grow-1">
        {/* Left: Question area */}
        <div className="col-lg-8 col-md-7 col-12 mb-2">
          <div className={`card h-100 ${theme === "dark" ? "border-dark" : ""}`}>
            <div className={`card-body d-flex flex-column ${theme === "dark" ? "bg-dark text-light" : "bg-light text-dark"}`}>
              <div>
                <div className="d-flex justify-content-between align-items-start">
                  <div>
                    <h6 className="mb-1">Question No. {currentIndex + 1}</h6>
                    <div className="text-secondary small">Question Type: Multiple Choice</div>
                  </div>
                  <div>
                    {/* <select className="form-select form-select-sm"> */}
                    {/* <select className={`form-select form-select-sm ${theme === "dark" ? "bg-dark text-light" : "bg-light text-dark"}`}>
                      <option>View in: English</option>
                      <option>हिंदी</option>
                    </select> */}
                  </div>
                </div>

                <hr />
                {questions.length > 0 ? (
                  <>
                    <h6 className="text-bold">{questions[currentIndex].text}</h6>

                    <div>
                      {questions[currentIndex].options.map((opt, idx) => (
                        <div className="form-check mb-2" key={idx}>
                          <input
                            className="form-check-input"
                            type="radio"
                            name={questions[currentIndex]._id}
                            id={`${questions[currentIndex]._id}_opt_${idx}`}
                            checked={selected[questions[currentIndex]._id] === idx}
                            onChange={() => selectOption(questions[currentIndex]._id, idx)}
                            disabled={submitted}
                          />
                          <label className="form-check-label" htmlFor={`${questions[currentIndex]._id}_opt_${idx}`}>
                            {opt}
                          </label>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-center">⏳ Loading questions...</p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-auto d-flex gap-2 pt-3">
                <button className="btn btn-secondary" onClick={clearResponse} disabled={submitted}>
                  Clear Response
                </button>
                <button className="btn btn-warning text-dark" onClick={markForReviewNext} disabled={submitted}>
                  Mark For Review & Next
                </button>

                {/* Navigation */}
                <div className="ms-auto">
                  <button className="btn btn-primary" onClick={saveAndNext} disabled={submitted}>
                    Save & Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Info + Palette */}
        <div className="col-lg-4 col-md-5 col-12 mb-2">
          <div className={`card mb-2 ${theme === "dark" ? "border-dark" : ""}`}>
            <div className={`card-body ${theme === "dark" ? "bg-dark text-light" : "bg-light text-dark"}`}>
              {/* Candidate box */}
              <div className="d-flex align-items-center mb-3">
                <img
                  src={`user-profile.jpg`}
                  alt="avatar"
                  style={{ width: 56, height: 56 }}
                  className="rounded-circle me-2 border"
                />
                <div>
                  <div className="fw-bold">{username || "Bhavesh Vaghela"}</div>
                  <div className="text-secondary small">Correct Anser : 1 Mark, Negative Mark : 1/3</div>
                </div>
              </div>

              <hr />

              {/* Legend */}
              {/* <div className="card"> */}
              <div className="card-body small">
                <div className="mb-2"><strong>Legend</strong></div>
                <div className="d-flex justify-content-between align-items-center mb-1"><div><span className="badge bg-success me-2">&nbsp;</span>Answered</div><div>Green</div></div>
                <div className="d-flex justify-content-between align-items-center mb-1"><div><span className="badge bg-danger me-2">&nbsp;</span>Not Answered</div><div>Red</div></div>
                <div className="d-flex justify-content-between align-items-center mb-1"><div><span className="badge bg-secondary me-2">&nbsp;</span>Not Visited</div><div>Gray</div></div>
                <div className="d-flex justify-content-between align-items-center"><div><span className="badge bg-warning text-dark me-2">&nbsp;</span>Marked for Review</div><div>Yellow</div></div>
              </div>
              {/* </div> */}

              <h6 className="mb-2">Choose a Question</h6>
              <div className="d-flex flex-wrap">
                {questions.map((q, idx) => (
                  <button
                    key={q._id}
                    className={`btn btn-sm m-1 ${getPaletteClass(qstatus[q._id])}`}
                    style={{ width: 44, height: 44 }}
                    onClick={() => goToQuestion(idx)}
                    disabled={submitted}
                    title={`Q${idx + 1} — ${qstatus[q._id]}`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Result quick view (if submitted) */}
          {submitted && result && (
            <div className={`card mt-2 border-success ${theme === "dark" ? "bg-dark text-light" : "bg-light text-dark"}`}>
              <div className="card-body">
                <h6 className="mb-2">Result Summary</h6>
                <div className="small">Score: <strong>{result.total.toFixed(2)}</strong> / {result.maxMarks}</div>
                <div className="small">Correct: {result.correct}</div>
                <div className="small">Wrong: {result.wrong}</div>
                <div className="small">Not Attempted: {result.notAttempted}</div>
                <button onClick={() => navigate("/")} className="btn btn-success">
                  Start New Test
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
