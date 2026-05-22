import express from "express";
import http from "http";
import path from "path";
import { Server as SocketIOServer } from "socket.io";
import { createServer as createViteServer } from "vite";

import { db } from "./server/db";
import { gameEngine } from "./server/game";
import { generateToken, authenticateJWT, requireAdmin, AuthenticatedRequest } from "./server/auth";
import { ChatMessage, GameStatus } from "./src/types";

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = 3000;

  // Middleware for body parsing
  app.use(express.json());

  // Memory chat store with some fun seeded messages
  let chatMessages: ChatMessage[] = [
    {
      id: "seed_1",
      username: "CryptoKing",
      message: "Aviator is taking off today! 🚀🚀",
      timestamp: new Date(Date.now() - 120000).toISOString()
    },
    {
      id: "seed_2",
      username: "LuckyAviator",
      message: "Just cashed out 3.4x in the last flight! Let's go!",
      timestamp: new Date(Date.now() - 90000).toISOString()
    },
    {
      id: "seed_3",
      username: "NoCrashGuy",
      message: "Got trapped at 1.02x... RIP my balance. Back to grinding!",
      timestamp: new Date(Date.now() - 45000).toISOString()
    },
    {
      id: "seed_4",
      username: "System",
      message: "Welcome to Aviator! Get free 1,000 virtual coins on registration. Try demo/demo123 to play immediately!",
      timestamp: new Date(Date.now() - 10000).toISOString(),
      isSystem: true
    }
  ];

  // Socket.IO Server Setup
  const io = new SocketIOServer(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  gameEngine.setSocketServer(io);

  io.on("connection", (socket) => {
    let currentUserId: string | null = null;
    let currentUsername: string | null = null;

    console.log(`[SOCKET] Client connected: ${socket.id}`);

    // Join room / authenticates user on connection
    socket.on("user:init", (data: { userId?: string; username?: string }) => {
      if (data?.userId) {
        currentUserId = data.userId;
        currentUsername = data.username || "Anonymous";
        socket.join(data.userId);
        console.log(`[SOCKET] User ${currentUsername} (${data.userId}) joined room.`);
      }
    });

    // Provide initial sync packet
    socket.emit("game:state", {
      status: gameEngine.status,
      multiplier: parseFloat(gameEngine.multiplier.toFixed(2)),
      countdown: Math.max(0, parseFloat(gameEngine.countdown.toFixed(1))),
      currentRoundId: gameEngine.currentRoundId,
      bets: gameEngine.bets
    });

    socket.emit("game:history", gameEngine.getGameHistory());
    
    // Send standard chat overview
    chatMessages.forEach(msg => socket.emit("chat:message", msg));

    // Places a bet over WebSockets
    socket.on("game:place_bet", (data: { amount: number; autoCashout: number | null }, callback) => {
      if (!currentUserId || !currentUsername) {
        return callback?.({ success: false, error: "Please log in first to place a bet." });
      }
      
      const res = gameEngine.placeBet(currentUserId, currentUsername, data.amount, data.autoCashout);
      callback?.(res);
    });

    // Cashout over WebSockets
    socket.on("game:cashout", (callback) => {
      if (!currentUserId) {
        return callback?.({ success: false, error: "Please log in first to cash out." });
      }

      const res = gameEngine.cashoutUserBet(currentUserId);
      callback?.(res);
    });

    // Sends a chat msg
    socket.on("chat:send", (msgText: string) => {
      const senderName = currentUsername || "Guest";
      
      const refinedText = msgText.trim().substring(0, 150);
      if (!refinedText) return;

      const newMsg: ChatMessage = {
        id: "chat_" + Math.random().toString(36).substring(2, 9),
        username: senderName,
        message: refinedText,
        timestamp: new Date().toISOString()
      };

      chatMessages.push(newMsg);
      if (chatMessages.length > 100) {
        chatMessages.shift();
      }

      // Broadcast message to everyone
      io.emit("chat:message", newMsg);
    });

    socket.on("disconnect", () => {
      console.log(`[SOCKET] Client disconnected: ${socket.id}`);
    });
  });


  // ==========================================
  // --- REST ARCHITECTURE API ENDPOINTS ---
  // ==========================================

  // Register Endpoint
  app.post("/api/auth/register", (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
      res.status(400).json({ error: "Username and password are required." });
      return;
    }

    const trimmed = username.trim();
    if (trimmed.length < 3 || trimmed.length > 20) {
      res.status(400).json({ error: "Username must be between 3 and 20 characters." });
      return;
    }

    if (password.length < 5) {
      res.status(400).json({ error: "Password must be at least 5 characters long." });
      return;
    }

    try {
      const existing = db.getUserByUsername(trimmed);
      if (existing) {
        res.status(400).json({ error: "Username already exists." });
        return;
      }

      const user = db.createUser(trimmed, password);
      const token = generateToken({ id: user.id, username: user.username, role: user.role });

      res.status(201).json({ user, token });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to register user." });
    }
  });

  // Login Endpoint
  app.post("/api/auth/login", (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
      res.status(400).json({ error: "Username and password are required." });
      return;
    }

    const user = db.getUserByUsername(username.trim());
    if (!user) {
      res.status(401).json({ error: "Invalid username or password." });
      return;
    }

    if (user.isBanned) {
      res.status(403).json({ error: "This account has been banned by administrators." });
      return;
    }

    const isPasswordCorrect = db.verifyPassword(user.id, password);
    if (!isPasswordCorrect) {
      res.status(401).json({ error: "Invalid username or password." });
      return;
    }

    const token = generateToken({ id: user.id, username: user.username, role: user.role });
    const { passwordHash: _, ...safeUser } = user as any;

    res.json({ user: safeUser, token });
  });

  // Profile management
  app.get("/api/user/profile", authenticateJWT as any, (req: AuthenticatedRequest, res) => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const user = db.getUserById(req.user.id);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    if (user.isBanned) {
      res.status(403).json({ error: "This account is banned." });
      return;
    }

    res.json({ user });
  });

  // Wallet and User Transaction History
  app.get("/api/user/transactions", authenticateJWT as any, (req: AuthenticatedRequest, res) => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const history = db.getTransactionHistory(req.user.id);
    res.json({ transactions: history });
  });

  // Free Virtual Coins Claim Faucet (to keep user gaming happily)
  app.post("/api/user/faucet", authenticateJWT as any, (req: AuthenticatedRequest, res) => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    try {
      const user = db.getUserById(req.user.id);
      if (!user) return res.status(404).json({ error: "User not found" });

      if (user.balance >= 200) {
        res.status(400).json({ error: "You can only claim free coins when balance is below 200 VC!" });
        return;
      }

      const claimAmount = 1000;
      const newBal = db.updateUserBalance(user.id, claimAmount);
      db.addTransaction(user.id, "deposit", claimAmount, newBal);

      // notify user websocket if active
      io.to(user.id).emit("user:balance_updated", { balance: newBal });

      res.json({ success: true, balance: newBal, claimed: claimAmount });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to claim faucet." });
    }
  });

  // Current Game state
  app.get("/api/game/current", (req, res) => {
    res.json({
      status: gameEngine.status,
      multiplier: gameEngine.multiplier,
      countdown: gameEngine.countdown,
      currentRoundId: gameEngine.currentRoundId,
      bets: gameEngine.bets
    });
  });

  // Game history endpoint
  app.get("/api/game/history", (req, res) => {
    res.json({ history: gameEngine.getGameHistory() });
  });

  // REST Bet placement controller
  app.post("/api/game/bet", authenticateJWT as any, (req: AuthenticatedRequest, res) => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { amount, autoCashout } = req.body;
    if (!amount || amount <= 0) {
      res.status(400).json({ error: "Invalid bet amount." });
      return;
    }

    const result = gameEngine.placeBet(req.user.id, req.user.username, amount, autoCashout || null);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }

    res.json(result);
  });

  // REST Cashout controller
  app.post("/api/game/cashout", authenticateJWT as any, (req: AuthenticatedRequest, res) => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const result = gameEngine.cashoutUserBet(req.user.id);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }

    res.json(result);
  });

  // ==========================================
  // --- ADMIN PANEL API ENDPOINTS ---
  // ==========================================

  // Admin users retrieval
  app.get("/api/admin/users", [authenticateJWT, requireAdmin] as any, (req: AuthenticatedRequest, res) => {
    const users = db.getAllUsers();
    res.json({ users });
  });

  // Admin adjustments balance
  app.post("/api/admin/users/:id/balance", [authenticateJWT, requireAdmin] as any, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { amount } = req.body;

    if (amount === undefined || isNaN(amount)) {
      res.status(400).json({ error: "Invalid amount value." });
      return;
    }

    try {
      const user = db.getUserById(id);
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      const diff = amount - user.balance;
      const newBalance = db.updateUserBalance(id, diff);
      db.addTransaction(id, "admin_adjustment", diff, newBalance);

      // notify changes
      io.to(id).emit("user:balance_updated", { balance: newBalance });

      res.json({ success: true, balance: newBalance });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to adjust balance" });
    }
  });

  // Admin status ban/unban toggles
  app.post("/api/admin/users/:id/ban", [authenticateJWT, requireAdmin] as any, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { isBanned } = req.body;

    if (isBanned === undefined) {
      res.status(400).json({ error: "isBanned status boolean is required." });
      return;
    }

    try {
      const user = db.getUserById(id);
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      if (user.role === "admin") {
        res.status(400).json({ error: "Cannot ban an administrator user." });
        return;
      }

      const updatedUser = db.setUserBanned(id, isBanned);
      res.json({ success: true, user: updatedUser });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to toggle ban status" });
    }
  });

  // Admin view system statistics analytics
  app.get("/api/admin/analytics", [authenticateJWT, requireAdmin] as any, (req: AuthenticatedRequest, res) => {
    const stats = db.getAnalytics();
    res.json({ analytics: stats });
  });

  // Admin audits transactions overview
  app.get("/api/admin/transactions", [authenticateJWT, requireAdmin] as any, (req: AuthenticatedRequest, res) => {
    const transactions = db.getAllTransactions();
    res.json({ transactions });
  });


  // ==========================================
  // --- INTEGRATED FRONTEND MIDDLEWARE ---
  // ==========================================

  if (process.env.NODE_ENV !== "production") {
    // Development Mode
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("[VITE] Connected Vite middleware in development environment.");
  } else {
    // Production Mode
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("[SERVER] Connected static fallback for production environment.");
  }

  // Bind server listener
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`===============================================`);
    console.log(`🚀 Aviation Crash server mounted successfully.`);
    console.log(`🕹️ Play at: http://localhost:${PORT}`);
    console.log(`===============================================`);
  });
}

startServer().catch((err) => {
  console.error("Critical: Failed to boot aviation crash platform server.", err);
});
