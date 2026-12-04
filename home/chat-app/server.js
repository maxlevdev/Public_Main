const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// 정적 파일 제공
app.use(express.static(__dirname));

// 메인 페이지
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// 메모리 안에서만 잠깐 보관
const users = new Map(); // socket.id -> nickname

function cleanName(name) {
  const trimmed = String(name || "").trim();
  if (!trimmed) return "익명";
  return trimmed.slice(0, 20).replace(/[<>]/g, "");
}

function cleanMessage(msg) {
  const text = String(msg || "").trim();
  return text.slice(0, 500);
}

io.on("connection", (socket) => {
  const defaultName = `사용자${Math.floor(Math.random() * 9000 + 1000)}`;
  users.set(socket.id, defaultName);

  socket.emit("system", {
    type: "welcome",
    text: `환영합니다. 현재 이름은 "${defaultName}" 입니다.`
  });

  socket.broadcast.emit("system", {
    type: "join",
    text: `${defaultName} 님이 입장했습니다.`
  });

  socket.on("set nickname", (name) => {
    const oldName = users.get(socket.id) || "익명";
    const newName = cleanName(name);
    users.set(socket.id, newName);

    socket.emit("system", {
      type: "nickname",
      text: `이름이 "${newName}" 으로 변경되었습니다.`
    });

    socket.broadcast.emit("system", {
      type: "nickname",
      text: `${oldName} 님이 "${newName}" 으로 이름을 바꿨습니다.`
    });
  });

  socket.on("chat message", (msg) => {
    const text = cleanMessage(msg);
    if (!text) return;

    const name = users.get(socket.id) || "익명";

    io.emit("chat message", {
      name,
      text,
      time: new Date().toLocaleTimeString("ko-KR", {
        hour: "2-digit",
        minute: "2-digit"
      })
    });
  });

  socket.on("typing", (isTyping) => {
    const name = users.get(socket.id) || "익명";
    socket.broadcast.emit("typing", {
      name,
      isTyping: !!isTyping
    });
  });

  socket.on("disconnect", () => {
    const name = users.get(socket.id) || "익명";
    users.delete(socket.id);

    socket.broadcast.emit("system", {
      type: "leave",
      text: `${name} 님이 나갔습니다.`
    });
  });
});

server.listen(PORT, () => {
  console.log(`Warm chat server running on http://localhost:${PORT}`);
});
