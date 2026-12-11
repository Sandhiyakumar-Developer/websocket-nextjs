const Sentry = require('@sentry/nextjs');

Sentry.init({
    dsn: "https://44c19699d6a543ba0a8d32717180f87e@o4512575990726656.ingest.us.sentry.io/4512576030048256",
    tracesSampleRate: 1.0,
});

const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');
const websocket = require('ws');

const dev = process.env.NODE_ENV !== "production";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev });
const handle = app.getRequestHandler();

// Dynamic users list (priya, arun, divya)
const USERS = {
    priya: '1234',
    arun: '1234',
    divya: '1234',
};

const activeSessions = new Map();
const onlineUsers = new Map();

// Broadcast online users list to all connected clients
function broadcastOnlineUsers() {
    const onlineList = Array.from(onlineUsers.keys());
    const payload = JSON.stringify({
        type: 'presence',
        onlineUsers: onlineList,
    });
    onlineUsers.forEach((clientSocket) => {
        if (clientSocket.readyState === websocket.OPEN) {
            clientSocket.send(payload);
        }
    });
}

app.prepare().then(() => {
    const server = createServer((req, res) => {
        const parsedUrl = parse(req.url || '/', true);

        if (req.method === 'GET' && parsedUrl.pathname === '/api/health') {
            res.writeHead(200, { 'Content-Type': 'text/plain' });
            res.end('OK');
            return;
        }

        if (req.method === 'POST' && parsedUrl.pathname === '/api/login') {
            let body = '';
            req.on('data', (chunk) => (body += chunk.toString()));
            req.on('end', () => {
                try {
                    const { username, password } = JSON.parse(body);

                    if (USERS[username] && USERS[username] === password) {
                        const token = `secret-${username}-${Date.now()}`;
                        activeSessions.set(token, username);

                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({
                            success: true,
                            token,
                            username,
                            allUsers: Object.keys(USERS),
                        }));
                    } else {
                        res.writeHead(401, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ success: false, message: 'Invalid credentials' }));
                    }
                } catch (e) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ success: false, message: 'Bad request' }));
                }
            });
            return;
        }

        handle(req, res);
    });

    const wss = new websocket.Server({ noServer: true });

    server.on('upgrade', (request, socket, head) => {
        const { pathname, query } = parse(request.url || '/', true);

        if (pathname === '/ws') {
            const username = activeSessions.get(query.token);

            if (!username) {
                socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
                socket.destroy();
                return;
            }

            wss.handleUpgrade(request, socket, head, (ws) => {
                ws.username = username;
                wss.emit('connection', ws, request);
            });
        }
    });

    wss.on('connection', (ws) => {
        onlineUsers.set(ws.username, ws);
        console.log(`${ws.username} is online!`);
        broadcastOnlineUsers();

        ws.on('message', (data) => {
            try {
                const { to, text } = JSON.parse(data.toString());
                const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                // 1. Team Group Chat
                if (to === 'group') {
                    const payload = JSON.stringify({
                        type: 'chat',
                        chatId: 'group',
                        from: ws.username,
                        to: 'group',
                        text,
                        time,
                    });
                    onlineUsers.forEach((clientSocket) => {
                        if (clientSocket.readyState === websocket.OPEN) {
                            clientSocket.send(payload);
                        }
                    });
                    return;
                }

                // 2. Private 1-on-1 Chat
                const recipientSocket = onlineUsers.get(to);

                // Show message in sender's chat window for `to`
                ws.send(JSON.stringify({
                    type: 'chat',
                    chatId: to,
                    from: ws.username,
                    to,
                    text,
                    time,
                }));

                if (recipientSocket && recipientSocket.readyState === websocket.OPEN) {
                    // Show message in recipient's chat window for `ws.username`
                    recipientSocket.send(JSON.stringify({
                        type: 'chat',
                        chatId: ws.username,
                        from: ws.username,
                        to,
                        text,
                        time,
                    }));
                }
                // else {
                //     ws.send(JSON.stringify({
                //         type: 'system',
                //         chatId: to,
                //         text: `⚠️ ${to} is currently offline.`,
                //     }));
                // }
            } catch (error) {
                console.error('Invalid message format:', error);
                Sentry.captureException(error);
            }
        });

        ws.on('close', () => {
            onlineUsers.delete(ws.username);
            console.log(`${ws.username} went offline.`);
            broadcastOnlineUsers();
        });
    });

    server.listen(port, () => {
        console.log(`> Ready on http://localhost:${port}`);
    });
});
