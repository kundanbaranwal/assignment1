const socketIO = require("socket.io");
const jwt = require("jsonwebtoken");

const configureWebSocket = (server) => {
  const io = socketIO(server, {
    cors: {
      origin: (origin, callback) => {
        const allowedOrigins = [
          "http://localhost:3000",
          "http://localhost:3001",
          process.env.FRONTEND_URL,
        ].filter(Boolean);

        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error("Not allowed by CORS"));
        }
      },
      credentials: true,
      methods: ["GET", "POST"],
    },
  });

  // Middleware to verify JWT on connection
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error("No token provided"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = decoded;
      next();
    } catch (error) {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    console.log(
      `User ${socket.user.username} connected with socket ${socket.id}`
    );

    // Join channel room
    socket.on("join-channel", async (channelId) => {
      try {
        socket.join(channelId);
        console.log(`User ${socket.user.username} joined channel ${channelId}`);

        // Get all users currently in this channel
        const sockets = io.sockets.adapter.rooms.get(channelId);
        if (sockets) {
          const onlineUsers = new Set();
          for (const socketId of sockets) {
            const userSocket = io.sockets.sockets.get(socketId);
            if (userSocket && userSocket.user) {
              onlineUsers.add(
                JSON.stringify({
                  id: userSocket.user.userId,
                  username: userSocket.user.username,
                })
              );
            }
          }
          const uniqueUsers = Array.from(onlineUsers).map((u) => JSON.parse(u));
          socket.emit("channel-online-users", uniqueUsers);
        }

        // Notify others
        socket.to(channelId).emit("user-online", {
          userId: socket.user.userId,
          username: socket.user.username,
        });
      } catch (error) {
        console.error("Join channel error:", error);
      }
    });

    // Leave channel room
    socket.on("leave-channel", (channelId) => {
      socket.leave(channelId);
      socket.to(channelId).emit("user-offline", {
        userId: socket.user.userId,
        username: socket.user.username,
      });
      console.log(`User ${socket.user.username} left channel ${channelId}`);
    });

    // Handle new message
    socket.on("new-message", (data) => {
      const { channelId, message } = data;
      io.to(channelId).emit("receive-message", {
        ...message,
        sender: {
          _id: socket.user.userId,
          username: socket.user.username,
        },
      });
      console.log(
        `Message sent by ${socket.user.username} in channel ${channelId}`
      );
    });

    // Handle typing indicator
    socket.on("typing", (data) => {
      const { channelId } = data;
      socket.to(channelId).emit("user-typing", {
        username: socket.user.username,
        userId: socket.user.userId,
      });
    });

    // Handle stop typing
    socket.on("stop-typing", (data) => {
      const { channelId } = data;
      socket.to(channelId).emit("user-stop-typing", {
        username: socket.user.username,
        userId: socket.user.userId,
      });
    });

    // Disconnect
    socket.on("disconnect", () => {
      console.log(`User ${socket.user.username} disconnected`);
    });
  });

  return io;
};

module.exports = configureWebSocket;
