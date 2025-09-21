const API_BASE = "https://mocktestb.onrender.com/api"; // later replace with your hosted backend URL

// Fetch questions, optionally filtered by subject
export async function fetchQuestions(subject) {
    let url = `${API_BASE}/questions`;
    if (subject) {
        url += `?subject=${encodeURIComponent(subject)}`;
    }

    const res = await fetch(url);
    if (!res.ok) {
        throw new Error("Failed to fetch questions");
    }
    return res.json();
}

export async function submitAttempt(data) {
    const res = await fetch(`${API_BASE}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
    });
    if (!res.ok) {
        throw new Error("Failed to submit attempt");
    }
    return res.json();
}


