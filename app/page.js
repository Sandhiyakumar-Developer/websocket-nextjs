"use client";

import { useEffect, useState, useRef } from "react";

export default function WhatsAppClonePage() {
    const [token, setToken] = useState(null);
    const [currentUser, setCurrentUser] = useState("");
    const [allUsers, setAllUsers] = useState([]);
    const [onlineList, setOnlineList] = useState([]);

    const [usernameInput, setUsernameInput] = useState("");
    const [passwordInput, setPasswordInput] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const [activeChat, setActiveChat] = useState("group");
    const [chatHistories, setChatHistories] = useState({ group: [] });
    const [unreadCounts, setUnreadCounts] = useState({});

    const [input, setInput] = useState("");

    const [isMobile, setIsMobile] = useState(false);
    const [showMobileChat, setShowMobileChat] = useState(false);

    // 1. Mobile-la list screen-la irundha (isMobile && !showMobileChat), current open chat null!
    useEffect(() => {
        const currentOpenRoom = isMobile && !showMobileChat ? null : activeChat;
        activeChatRef.current = currentOpenRoom;

        if (currentOpenRoom) {
            setUnreadCounts((prev) => ({ ...prev, [currentOpenRoom]: 0 }));
        }
    }, [activeChat, isMobile, showMobileChat]);


    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768);
        checkMobile();
        window.addEventListener("resize", checkMobile);
        return () => window.removeEventListener("resize", checkMobile);
    }, []);


    const ws = useRef(null);
    const activeChatRef = useRef("group");
    const messagesEndRef = useRef(null);

    useEffect(() => {
        activeChatRef.current = activeChat;
        setUnreadCounts((prev) => ({ ...prev, [activeChat]: 0 }));
    }, [activeChat]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [chatHistories, activeChat]);

    const handleLogin = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const res = await fetch("/api/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    username: usernameInput.trim().toLowerCase(),
                    password: passwordInput,
                }),
            });

            const data = await res.json();

            if (data.success) {
                setToken(data.token);
                setCurrentUser(data.username);
                setAllUsers(data.allUsers || ["priya", "arun", "divya"]);
                setActiveChat("group");
            } else {
                setError(data.message || "Invalid credentials");
            }
        } catch {
            setError("Server connection failed.");
        } finally {
            setLoading(false);
        }
    };

    const quickFill = (user) => {
        setUsernameInput(user);
        setPasswordInput("1234");
        setError("");
    };

    useEffect(() => {
        if (!token) return;
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        ws.current = new WebSocket(`${protocol}//${window.location.host}/ws?token=${token}`);

        ws.current.onmessage = (event) => {
            const data = JSON.parse(event.data);

            if (data.type === "presence") {
                setOnlineList(data.onlineUsers);
                return;
            }

            if (data.type === "chat" || data.type === "system") {
                const room = data.chatId;
                setChatHistories((prev) => ({
                    ...prev,
                    [room]: [...(prev[room] || []), data],
                }));

                if (room !== activeChatRef.current) {
                    setUnreadCounts((prev) => ({
                        ...prev,
                        [room]: (prev[room] || 0) + 1,
                    }));
                }
            }
        };

        return () => ws.current?.close();
    }, [token]);

    const sendMsg = () => {
        if (input.trim() !== "" && ws.current && ws.current.readyState === WebSocket.OPEN) {
            ws.current.send(
                JSON.stringify({
                    to: activeChat,
                    text: input.trim(),
                })
            );
            setInput("");
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === "Enter") sendMsg();
    };

    const handleLogout = () => {
        ws.current?.close();
        setToken(null);
        setChatHistories({ group: [] });
        setUnreadCounts({});
        setUsernameInput("");
        setPasswordInput("");
    };

    const openChat = (chatId) => {
        setActiveChat(chatId);
        if (isMobile) setShowMobileChat(true);
    };


    if (!token) {
        return (
            <div style={styles.loginWrapper}>
                <div style={styles.loginCard}>
                    <div style={styles.waLogo}>💬</div>
                    <h2 style={styles.loginTitle}>WhatsApp Web Clone</h2>
                    <p style={styles.loginSub}>Real-time Group & Private Chat</p>

                    <div style={styles.demoBox}>
                        <span style={styles.demoLabel}>Quick Login (Password: 1234)</span>
                        <div style={styles.demoRow}>
                            {["priya", "arun", "divya"].map((u) => (
                                <button key={u} type="button" onClick={() => quickFill(u)} style={styles.demoChip}>
                                    👤 {u}
                                </button>
                            ))}
                        </div>
                    </div>

                    <form onSubmit={handleLogin} style={styles.form}>
                        <input
                            type="text"
                            placeholder="Username (priya, arun, divya)"
                            value={usernameInput}
                            onChange={(e) => setUsernameInput(e.target.value)}
                            style={styles.input}
                            required
                        />
                        <input
                            type="password"
                            placeholder="Password (1234)"
                            value={passwordInput}
                            onChange={(e) => setPasswordInput(e.target.value)}
                            style={styles.input}
                            required
                        />
                        {error && <div style={styles.errorBox}>{error}</div>}
                        <button type="submit" disabled={loading} style={styles.loginBtn}>
                            {loading ? "Connecting..." : "Login to WhatsApp"}
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    const contacts = allUsers.filter((u) => u !== currentUser);
    const currentMessages = chatHistories[activeChat] || [];
    const isContactOnline = activeChat !== "group" && onlineList.includes(activeChat);

    const getLastMessagePreview = (roomId) => {
        const list = chatHistories[roomId] || [];
        if (list.length === 0) return roomId === "group" ? "Priya, Arun, Divya" : "Tap to start private chat";
        const last = list[list.length - 1];
        if (last.type === "system") return last.text;
        return `${last.from === currentUser ? "You" : last.from}: ${last.text}`;
    };

    return (
        <div style={{ ...styles.appBg, padding: isMobile ? "0px" : "12px" }}>
            <div style={{
                ...styles.waWindow,
                height: isMobile ? "100dvh" : "92vh",
                borderRadius: isMobile ? "0px" : "12px",
            }}>
                {(!isMobile || !showMobileChat) && (
                    <div style={{
                        ...styles.sidebar,
                        width: isMobile ? "100%" : "320px",
                    }}>
                        <div style={styles.sidebarHeader}>
                            <div style={styles.myProfile}>
                                <div style={styles.myAvatar}>{currentUser.charAt(0).toUpperCase()}</div>
                                <div>
                                    <div style={styles.myName}>{currentUser}</div>
                                    <div style={styles.myStatus}>● Online</div>
                                </div>
                            </div>
                            <button onClick={handleLogout} style={styles.logoutBtn}>Logout</button>
                        </div>

                        <div style={styles.sectionTitle}>CHATS</div>

                        <div
                            onClick={() => openChat("group")}
                            style={{
                                ...styles.chatItem,
                                backgroundColor: activeChat === "group" ? "#E9EDEF" : "#FFFFFF",
                            }}
                        >
                            <div style={{ ...styles.chatAvatar, backgroundColor: "#00A884" }}>👥</div>
                            <div style={styles.chatMeta}>
                                <div style={styles.chatTopRow}>
                                    <span style={styles.chatName}>Team Group</span>
                                    {unreadCounts["group"] > 0 && (
                                        <span style={styles.unreadBadge}>{unreadCounts["group"]}</span>
                                    )}
                                </div>
                                <div style={styles.chatPreview}>{getLastMessagePreview("group")}</div>
                            </div>
                        </div>

                        {contacts.map((user) => {
                            const isOnline = onlineList.includes(user);
                            return (
                                <div
                                    key={user}
                                    onClick={() => openChat(user)}
                                    style={{
                                        ...styles.chatItem,
                                        backgroundColor: activeChat === user ? "#E9EDEF" : "#FFFFFF",
                                    }}
                                >
                                    <div style={styles.avatarWrapper}>
                                        <div style={{ ...styles.chatAvatar, backgroundColor: "#54656F" }}>
                                            {user.charAt(0).toUpperCase()}
                                        </div>
                                        <span
                                            style={{
                                                ...styles.statusDot,
                                                backgroundColor: isOnline ? "#25D366" : "#9CA3AF",
                                            }}
                                        />
                                    </div>
                                    <div style={styles.chatMeta}>
                                        <div style={styles.chatTopRow}>
                                            <span style={styles.chatName}>{user}</span>
                                            {unreadCounts[user] > 0 && (
                                                <span style={styles.unreadBadge}>{unreadCounts[user]}</span>
                                            )}
                                        </div>
                                        <div style={styles.chatPreview}>{getLastMessagePreview(user)}</div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {(!isMobile || showMobileChat) && (
                    <div style={{ ...styles.chatArea, width: "100%" }}>
                        <div style={styles.mainHeader}>
                            {isMobile && (
                                <button
                                    onClick={() => setShowMobileChat(false)}
                                    style={{
                                        background: "none",
                                        border: "none",
                                        fontSize: "20px",
                                        cursor: "pointer",
                                        padding: "0 6px 0 0",
                                        color: "#008069",
                                        fontWeight: "bold",
                                    }}
                                >
                                    ←
                                </button>
                            )}
                            <div style={{ ...styles.chatAvatar, backgroundColor: activeChat === "group" ? "#00A884" : "#54656F" }}>
                                {activeChat === "group" ? "👥" : activeChat.charAt(0).toUpperCase()}
                            </div>
                            <div>
                                <div style={styles.mainChatTitle}>
                                    {activeChat === "group" ? "Team Group" : activeChat}
                                </div>
                                <div style={styles.mainChatSub}>
                                    {activeChat === "group"
                                        ? `Members: ${allUsers.join(", ")} (${onlineList.length} online)`
                                        : isContactOnline
                                            ? "🟢 Online"
                                            : "⚪ Offline"}
                                </div>
                            </div>
                        </div>


                        <div style={styles.messagesContainer}>
                            {currentMessages.length === 0 ? (
                                <div style={styles.emptyChat}>
                                    <div style={styles.emptyPill}>
                                        {activeChat === "group"
                                            ? "👋 Welcome to Team Group! Messages sent here reach Priya, Arun & Divya."
                                            : `🔒 Messages with ${activeChat} are private.`}
                                    </div>
                                </div>
                            ) : (
                                currentMessages.map((msg, idx) => {
                                    if (msg.type === "system") {
                                        return (
                                            <div key={idx} style={styles.systemPill}>
                                                {msg.text}
                                            </div>
                                        );
                                    }

                                    const isMe = msg.from === currentUser;
                                    return (
                                        <div
                                            key={idx}
                                            style={{
                                                ...styles.bubble,
                                                alignSelf: isMe ? "flex-end" : "flex-start",
                                                backgroundColor: isMe ? "#D9FDD3" : "#FFFFFF",
                                                borderRadius: isMe ? "10px 0px 10px 10px" : "0px 10px 10px 10px",
                                            }}
                                        >
                                            {activeChat === "group" && !isMe && (
                                                <div style={styles.senderLabel}>{msg.from}</div>
                                            )}
                                            <div style={styles.msgText}>{msg.text}</div>
                                            <div style={styles.msgTime}>{msg.time}</div>
                                        </div>
                                    );
                                })
                            )}
                            <div ref={messagesEndRef} />
                        </div>

                        <div style={styles.inputBar}>
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder={
                                    activeChat === "group"
                                        ? "Type a message to Team Group..."
                                        : `Message ${activeChat} privately...`
                                }
                                style={styles.textInput}
                            />
                            <button onClick={sendMsg} style={styles.sendBtn}>
                                ➤
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

const styles = {
    loginWrapper: {
        minHeight: "100vh",
        backgroundColor: "#EFEAE2",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    },
    loginCard: {
        backgroundColor: "#FFFFFF",
        width: "100%",
        maxWidth: "380px",
        borderRadius: "16px",
        padding: "28px",
        boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
        textAlign: "center",
    },
    waLogo: {
        width: "52px",
        height: "52px",
        borderRadius: "50%",
        backgroundColor: "#25D366",
        color: "#FFFFFF",
        fontSize: "26px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        margin: "0 auto 12px auto",
    },
    loginTitle: { margin: "0 0 4px 0", fontSize: "20px", color: "#111B21" },
    loginSub: { margin: "0 0 18px 0", fontSize: "13px", color: "#667781" },
    demoBox: {
        backgroundColor: "#F0F2F5",
        padding: "10px",
        borderRadius: "10px",
        marginBottom: "16px",
    },
    demoLabel: { display: "block", fontSize: "11px", color: "#54656F", marginBottom: "6px", fontWeight: "600" },
    demoRow: { display: "flex", gap: "8px", justifyContent: "center" },
    demoChip: {
        backgroundColor: "#FFFFFF",
        border: "1px solid #D1D7DB",
        borderRadius: "6px",
        padding: "5px 10px",
        fontSize: "12px",
        cursor: "pointer",
        textTransform: "capitalize",
    },
    form: { display: "flex", flexDirection: "column", gap: "12px" },
    input: {
        padding: "11px 14px",
        borderRadius: "8px",
        border: "1px solid #D1D7DB",
        fontSize: "16px",
        outline: "none",
    },
    errorBox: { backgroundColor: "#FEE2E2", color: "#B91C1C", fontSize: "12px", padding: "8px", borderRadius: "6px" },
    loginBtn: {
        padding: "12px",
        backgroundColor: "#00A884",
        color: "#FFFFFF",
        border: "none",
        borderRadius: "8px",
        fontSize: "15px",
        fontWeight: "600",
        cursor: "pointer",
    },
    appBg: {
        height: "100vh",
        backgroundColor: "#D1D7DB",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "12px",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    },
    waWindow: {
        width: "100%",
        maxWidth: "960px",
        height: "92vh",
        backgroundColor: "#FFFFFF",
        borderRadius: "12px",
        boxShadow: "0 6px 24px rgba(0,0,0,0.12)",
        display: "flex",
        overflow: "hidden",
    },
    sidebar: {
        width: "320px",
        borderRight: "1px solid #E9EDEF",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#FFFFFF",
    },
    sidebarHeader: {
        backgroundColor: "#008069",
        color: "#FFFFFF",
        padding: "12px 16px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
    },
    myProfile: { display: "flex", alignItems: "center", gap: "10px" },
    myAvatar: {
        width: "38px",
        height: "38px",
        borderRadius: "50%",
        backgroundColor: "#25D366",
        color: "#004D40",
        fontWeight: "700",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
    },
    myName: { fontWeight: "600", fontSize: "15px", textTransform: "capitalize" },
    myStatus: { fontSize: "11px", color: "#D1FAE5" },
    logoutBtn: {
        backgroundColor: "rgba(255,255,255,0.18)",
        color: "#FFFFFF",
        border: "none",
        padding: "5px 10px",
        borderRadius: "6px",
        fontSize: "12px",
        cursor: "pointer",
    },
    sectionTitle: {
        padding: "10px 16px 6px 16px",
        fontSize: "11px",
        fontWeight: "700",
        color: "#008069",
        letterSpacing: "0.5px",
    },
    chatItem: {
        display: "flex",
        alignItems: "center",
        gap: "12px",
        padding: "12px 16px",
        cursor: "pointer",
        borderBottom: "1px solid #F0F2F5",
    },
    avatarWrapper: { position: "relative" },
    chatAvatar: {
        width: "44px",
        height: "44px",
        borderRadius: "50%",
        color: "#FFFFFF",
        fontWeight: "700",
        fontSize: "17px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
    },
    statusDot: {
        position: "absolute",
        bottom: "1px",
        right: "1px",
        width: "11px",
        height: "11px",
        borderRadius: "50%",
        border: "2px solid #FFFFFF",
    },
    chatMeta: { flex: 1, minWidth: 0 },
    chatTopRow: { display: "flex", justifyContent: "space-between", alignItems: "center" },
    chatName: { fontWeight: "600", fontSize: "15px", color: "#111B21", textTransform: "capitalize" },
    unreadBadge: {
        backgroundColor: "#25D366",
        color: "#FFFFFF",
        fontSize: "11px",
        fontWeight: "700",
        padding: "2px 7px",
        borderRadius: "999px",
    },
    chatPreview: {
        fontSize: "12px",
        color: "#667781",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
        marginTop: "2px",
    },
    chatArea: {
        flex: 1,
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#EFEAE2",
    },
    mainHeader: {
        backgroundColor: "#F0F2F5",
        padding: "10px 18px",
        borderBottom: "1px solid #D1D7DB",
        display: "flex",
        alignItems: "center",
        gap: "12px",
    },
    mainChatTitle: { fontWeight: "600", fontSize: "16px", color: "#111B21", textTransform: "capitalize" },
    mainChatSub: { fontSize: "12px", color: "#667781", textTransform: "capitalize" },
    messagesContainer: {
        flex: 1,
        padding: "18px",
        overflowY: "auto",
        overflowX: "hidden",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
    },
    emptyChat: { margin: "auto", textAlign: "center" },
    emptyPill: {
        backgroundColor: "#FFEECD",
        color: "#54656F",
        fontSize: "12px",
        padding: "8px 14px",
        borderRadius: "8px",
        boxShadow: "0 1px 1px rgba(0,0,0,0.06)",
    },
    systemPill: {
        alignSelf: "center",
        backgroundColor: "#DCF8C6",
        color: "#111827",
        fontSize: "12px",
        padding: "5px 12px",
        borderRadius: "8px",
        wordBreak: "break-word",
    },
    bubble: {
        maxWidth: "70%",
        padding: "8px 12px",
        boxShadow: "0 1px 1px rgba(0,0,0,0.1)",
        wordBreak: "break-word",
        overflowWrap: "anywhere",
    },
    senderLabel: {
        fontSize: "11px",
        fontWeight: "700",
        color: "#008069",
        textTransform: "capitalize",
        marginBottom: "2px",
    },
    msgText: { fontSize: "14px", color: "#111B21", lineHeight: "1.4" },
    msgTime: { fontSize: "10px", color: "#667781", textAlign: "right", marginTop: "3px" },
    inputBar: {
        backgroundColor: "#F0F2F5",
        padding: "10px 16px",
        display: "flex",
        gap: "10px",
        alignItems: "center",
    },
    textInput: {
        flex: 1,
        minWidth: 0,
        padding: "11px 16px",
        borderRadius: "999px",
        border: "none",
        backgroundColor: "#FFFFFF",
        fontSize: "16px",
        outline: "none",
    },
    sendBtn: {
        width: "42px",
        height: "42px",
        flexShrink: 0,
        borderRadius: "50%",
        backgroundColor: "#00A884",
        color: "#FFFFFF",
        border: "none",
        fontSize: "18px",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
    },
};
