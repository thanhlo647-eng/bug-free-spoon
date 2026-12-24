const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));
const fs = require('fs');

app.get('/', (_req, res) => {
  const candidates = [
    path.join(__dirname, 'public', 'index.html'),
    path.join(__dirname, 'public ', 'index.html'),
    path.join(__dirname, 'index.html'),
  ];
  const found = candidates.find((p) => fs.existsSync(p));
  if (found) return res.sendFile(found);
  res.status(404).send('Chua tim thay index.html');
});

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

io.on('connection', (socket) => {
  socket.on('join-room', ({ username, room }) => {
    const cleanName = String(username || '').trim().slice(0, 24);
    const cleanRoom = String(room || '').trim().toLowerCase().slice(0, 24);
    if (!cleanName || !cleanRoom) return;

    if (socket.data.room) {
      socket.leave(socket.data.room);
      socket.to(socket.data.room).emit('system', `${socket.data.username} đã rời phòng.`);
    }

    socket.data.username = cleanName;
    socket.data.room = cleanRoom;
    socket.join(cleanRoom);

    socket.to(cleanRoom).emit('system', `${cleanName} đã vào phòng.`);
  });

  socket.on('chat-message', (text) => {
    const cleanText = String(text || '').trim().slice(0, 500);
    const { username, room } = socket.data;
    if (!cleanText || !username || !room) return;

    io.to(room).emit('chat-message', {
      username,
      text: cleanText,
      time: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
  });

  socket.on('disconnect', () => {
    const { username, room } = socket.data;
    if (username && room) {
      socket.to(room).emit('system', `${username} đã rời phòng.`);
    }
  });
});

const PORT = Number(process.env.PORT) || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on ${PORT}`);
});
