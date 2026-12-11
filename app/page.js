"use client";

import { useEffect, useState, useRef } from "react";

export default function AuthChatPage() {

    const [token, setToken] = useState(null);
    const [currentUser, setCurrentUser] = useState("");
    const [usernameInput, setUsernameInput] = useState("");
    const [passwordInput, setPasswordInput] = useState("");
    const [error, setError] = useState("");

    const [msgs, setMsgs] = useState([]);
    const [input, setInput] = useState("");
    const [recipient, setRecipient] = useState("priya");
    const ws = useRef(null);

    const handleLogin = async (e) => {
        e.preventDefault();
        setError("");

        const res = await fetch("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: usernameInput.toLowerCase(), password: passwordInput }),
        });

        const data = await res.json();

        if (data.success) {
            setToken(data.token);
            setCurrentUser(data.username);
            setRecipient("all");
        } else {
            setError(data.message);
        }
    };

    useEffect(() => {
        if (!token) return;
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        ws.current = new WebSocket(`${protocol}//${window.location.host}/ws?token=${token}`);

        ws.current.onmessage = (event) => {
            setMsgs((prev) => [...prev, event.data]);
        };
        return () => ws.current?.close();
    }, [token]);

    const sendMsg = () => {
        if (input.trim() !== "" && ws.current) {
            const payload = JSON.stringify({
                to: recipient,
                text: input,
            });
            ws.current.send(payload);
            setInput("");
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === "Enter") {
            sendMsg();
        }
    };

    const handleLogout = () => {
        ws.current?.close();
        setToken(null);
        setMsgs([]);
    };

    if (!token) {
        return (
            <div style={{ padding: "40px", fontFamily: "sans-serif", maxWidth: "350px", text: "center" }}>
                <h2>Login to Chat</h2>
                {/* <p style={{ fontSize: "13px", color: "#555" }}>
                    Test users: <b>arun</b>, <b>priya</b>, or <b>admin</b> (Password: <b>1234</b>)
                </p> */}

                <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <input
                        type="text"
                        placeholder="Username (e.g., arun)"
                        value={usernameInput}
                        onChange={(e) => setUsernameInput(e.target.value)}
                        style={{ padding: "8px" }}
                        required
                    />
                    <input
                        type="password"
                        placeholder="Password (1234)"
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        style={{ padding: "8px" }}
                        required
                    />

                    {error && <p style={{ color: "red", marginTop: "10px" }}>{error}</p>}
                    <button type="submit" style={{ padding: "10px", cursor: "pointer" }}>
                        Login
                    </button>
                </form>


            </div>
        );
    }

    const otherUsers = ["arun", "priya", "admin"].filter((u) => u !== currentUser);

    return (
        <div style={{ padding: "30px", fontFamily: "sans-serif" }}>
            <div style={{ display: "flex", justifyContent: "space-between", width: "400px", alignItems: "center" }}>
                <h2>Logged in as: {currentUser}!</h2>
                <button onClick={handleLogout} style={{ padding: "5px 10px" }}>Logout</button>
            </div>

            <div style={{ marginBottom: "10px" }}>
                <label style={{ marginRight: "8px", fontWeight: "bold" }}>Send to:</label>
                <select
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    style={{ padding: "5px" }}
                >
                    <option value="all" >🌐 Everyone (Group Chat)</option>
                    {otherUsers.map((user) => (
                        <option key={user} value={user}> 👤 {user}(Private Chat)</option>
                    ))}
                </select>
            </div>

            <div style={{ border: "1px solid #333", height: "250px", width: "350px", overflowY: "auto", padding: "10px", marginBottom: "10px" }}>
                {msgs.map((msg, index) => (
                    <div key={index} style={{ margin: "5px 0" }}>💬 {msg}</div>
                ))}
            </div>
            <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type..."
                style={{ padding: "8px", width: "250px", marginRight: "10px" }}
            />
            <button onClick={sendMsg} style={{ padding: "8px 15px", cursor: "pointer" }}>
                Send
            </button>
        </div>
    );
}
