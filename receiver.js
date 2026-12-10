// const { createServer } = require('http');
// const next = require('next')
// const websocket = require('ws');

// const app = next({ dev: true });
// const handle = app.getRequestHandler();

// app.prepare().then(() => {
//     const server = createServer((req, res) => {
//         handle(req, res);
//     });

//     const wss = new websocket.Server({ server });
//     wss.on('connection', (ws) => {
//         console.log('user connection');

//         ws.on('message', (data) => {
//             const message = data.toString();
//             wss.clients.forEach((client) => {
//                 if (client.readyState == websocket.OPEN) {
//                     client.send(message);
//                 }
//             });
//         });
//     });

//     server.listen(3000, () => {
//         console.log('Ready! Open http://localhost:3000');
//     });

// })





