const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PAGE_HTML = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Chat Bạn Bè</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; background: #f2f4f8; display: grid; place-items: center; min-height: 100vh; padding: 16px; }
    .card { width: 100%; max-width: 460px; background: #fff; border-radius: 14px; box-shadow: 0 8px 24px rgba(0,0,0,.08); overflow: hidden; }
    header { background: #2563eb; color: #fff; padding: 14px 16px; font-weight: 600; display: flex; justify-content: space-between; align-items: center; }
    #join-box { padding: 18px; display: grid; gap: 10px; }
    #chat-box { display: none; grid-template-rows: 380px auto; }
    #messages { padding: 14px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; }
    .msg { max-width: 82%; padding: 8px 12px; border-radius: 12px; background: #e5e7eb; align-self: flex-start; word-break: break-word; }
    .msg.mine { background: #2563eb; color: #fff; align-self: flex-end; }
    .meta { font-size: 11px; opacity: .75; margin-bottom: 2px; }
    .sys { text-align: center; font-size: 12px; color: #6b7280; }
    form.send { display: flex; gap: 8px; padding: 12px; border-top: 1px solid #e5e7eb; }
    input, button { padding: 10px 12px; border-radius: 10px; border: 1px solid #d1d5db; font-size: 14px; }
    form.send input { flex: 1; }
    button { background: #2563eb; color: #fff; border: none; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <header>
      <span>Chat Bạn Bè</span>
      <span id="room-label"></span>
    </header>
    <form id="join-box">
      <input id="username" placeholder="Tên hiển thị của bạn" maxlength="24" required />
      <input id="room" placeholder="Mã phòng chung (ví dụ: nhom-ban-than)" maxlength="24" required />
      <button type="submit">Vào phòng chat</button>
    </form>
    <div id="chat-box">
      <div id="messages"></div>
      <form class="send" id="send-form">
        <input id="text" placeholder="Nhập tin nhắn..." maxlength="500" autocomplete="off" required />
        <button type="submit">Gửi</button>
      </form>
    </div>
  </div>
  <script src="/socket.io/socket.io.js"></script>
  <script>
    const socket = io();
    let myName = '';
    const joinBox = document.getElementById('join-box');
    const chatBox = document.getElementById('chat-box');
    const messages = document.getElementById('messages');
    const roomLabel = document.getElementById('room-label');

    function addSystem(text) {
      const div = document.createElement('div');
      div.className = 'sys';
      div.textContent = text;
      messages.appendChild(div);
      messages.scrollTop = messages.scrollHeight;
    }

    function addMessage({ username, text, time }) {
      const wrap = document.createElement('div');
      wrap.className = 'msg' + (username === myName ? ' mine' : '');
      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent = username + ' · ' + time;
      const body = document.createElement('div');
      body.textContent = text;
      wrap.append(meta, body);
      messages.appendChild(wrap);
      messages.scrollTop = messages.scrollHeight;
    }

    joinBox.addEventListener('submit', (e) => {
      e.preventDefault();
      myName = document.getElementById('username').value.trim();
      const room = document.getElementById('room').value.trim();
      if (!myName || !room) return;
      socket.emit('join-room', { username: myName, room });
      roomLabel.textContent = '#' + room.toLowerCase();
      joinBox.style.display = 'none';
      chatBox.style.display = 'grid';
      addSystem('Bạn đã vào phòng #' + room.toLowerCase());
    });

    document.getElementById('send-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('text');
      const text = input.value.trim();
      if (!text) return;
      socket.emit('chat-message', text);
      input.value = '';
    });

    socket.on('chat-message', addMessage);
    socket.on('system', addSystem);
  </script>
</body>
</html>`;

app.get('/', (_req, res) => {
  res.type('html').send(PAGE_HTML);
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
