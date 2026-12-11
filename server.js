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

const USERS = {
    arun: '1234',
    priya: '1234',
    admin: '1234',
};

const activeSessions = new Map();
const onlineUsers = new Map();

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
                const { username, password } = JSON.parse(body);

                if (USERS[username] && USERS[username] === password) {
                    const token = `secret-${username}-${Date.now()}`;
                    activeSessions.set(token, username);

                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ success: true, token, username }));
                } else {
                    res.writeHead(401, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ success: false, message: 'Invalid credentials' }));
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

        ws.on('message', (data) => {
            try {

                const { to, text } = JSON.parse(data.toString());

                if (to === 'all') {
                    onlineUsers.forEach((clientSocket) => {
                        if (clientSocket.readyState === websocket.OPEN) {
                            clientSocket.send(`[Group - ${ws.username}]: ${text}`);
                        }
                    });
                    return;
                }

                const recipientSocket = onlineUsers.get(to);

                if (recipientSocket && recipientSocket.readyState === websocket.OPEN) {
                    recipientSocket.send(`${ws.username} (privately): ${text}`);
                    ws.send(`You (to ${to} privately): ${text}`);
                } else {
                    ws.send(`⚠️ System: ${to} is currently offline.`);
                }
            } catch (error) {
                console.error('Invalid message format:', error);
                Sentry.captureException(error);
            }
        });

        ws.on('close', () => {
            onlineUsers.delete(ws.username);
            console.log(`${ws.username} went offline.`);
        });
    });

    server.listen(port, () => {
        console.log(`> Ready on http://localhost:${port}`);
    });
});
