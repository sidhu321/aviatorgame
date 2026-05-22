import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { User, Transaction } from "../src/types";

const DATA_DIR = path.join(process.cwd(), "data");

// Ensure data folder exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

interface DBState {
  users: Record<string, User & { passwordHash: string }>;
  transactions: Transaction[];
  gameHistory: number[];
}

class Database {
  private state: DBState = {
    users: {},
    transactions: [],
    gameHistory: [1.45, 2.10, 1.05, 5.40, 1.22, 12.80, 1.15, 3.50, 1.82, 1.02, 2.75, 1.55, 6.20, 1.12, 1.95]
  };

  constructor() {
    this.loadData();
    this.seedDefaultAccounts();
  }

  private getFilePath(filename: string): string {
    return path.join(DATA_DIR, filename);
  }

  private loadData() {
    try {
      const usersPath = this.getFilePath("users.json");
      if (fs.existsSync(usersPath)) {
        this.state.users = JSON.parse(fs.readFileSync(usersPath, "utf-8"));
      }

      const txPath = this.getFilePath("transactions.json");
      if (fs.existsSync(txPath)) {
        this.state.transactions = JSON.parse(fs.readFileSync(txPath, "utf-8"));
      }

      const historyPath = this.getFilePath("history.json");
      if (fs.existsSync(historyPath)) {
        this.state.gameHistory = JSON.parse(fs.readFileSync(historyPath, "utf-8"));
      }
    } catch (err) {
      console.error("Failed to load database files. Starting with empty database.", err);
    }
  }

  private saveData(type: "users" | "transactions" | "history") {
    try {
      if (type === "users") {
        fs.writeFileSync(this.getFilePath("users.json"), JSON.stringify(this.state.users, null, 2));
      } else if (type === "transactions") {
        fs.writeFileSync(this.getFilePath("transactions.json"), JSON.stringify(this.state.transactions, null, 2));
      } else if (type === "history") {
        fs.writeFileSync(this.getFilePath("history.json"), JSON.stringify(this.state.gameHistory, null, 2));
      }
    } catch (err) {
      console.error(`Failed to save database type: ${type}`, err);
    }
  }

  private seedDefaultAccounts() {
    // Check if demo user exists
    const demoUser = Object.values(this.state.users).find(u => u.username.toLowerCase() === "demo");
    if (!demoUser) {
      const salt = bcrypt.genSaltSync(10);
      const hash = bcrypt.hashSync("demo123", salt);
      const id = "user_demo_" + Math.random().toString(36).substring(2, 9);
      this.state.users[id] = {
        id,
        username: "demo",
        passwordHash: hash,
        balance: 5000,
        role: "user",
        isBanned: false,
        createdAt: new Date().toISOString()
      };
      
      this.addTransaction(id, "deposit", 5000, 5000);
      this.saveData("users");
    }

    // Check if admin exists
    const adminUser = Object.values(this.state.users).find(u => u.username.toLowerCase() === "admin");
    if (!adminUser) {
      const salt = bcrypt.genSaltSync(10);
      const hash = bcrypt.hashSync("admin123", salt);
      const id = "user_admin_" + Math.random().toString(36).substring(2, 9);
      this.state.users[id] = {
        id,
        username: "admin",
        passwordHash: hash,
        balance: 1000000,
        role: "admin",
        isBanned: false,
        createdAt: new Date().toISOString()
      };
      this.saveData("users");
    }
  }

  // --- Users API ---
  public getUserByUsername(username: string) {
    return Object.values(this.state.users).find(
      u => u.username.toLowerCase() === username.toLowerCase()
    );
  }

  public getUserById(id: string) {
    return this.state.users[id] || null;
  }

  public createUser(username: string, passwordPlainText: string): User {
    const existing = this.getUserByUsername(username);
    if (existing) {
      throw new Error("Username already taken");
    }

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(passwordPlainText, salt);
    const id = "user_" + Math.random().toString(36).substring(2, 11);

    const user: User & { passwordHash: string } = {
      id,
      username,
      passwordHash,
      balance: 1000, // Starts with 1000 free virtual coins
      role: "user",
      isBanned: false,
      createdAt: new Date().toISOString()
    };

    this.state.users[id] = user;
    this.addTransaction(id, "deposit", 1000, 1000);
    this.saveData("users");

    const { passwordHash: _, ...userSafe } = user;
    return userSafe;
  }

  public verifyPassword(userId: string, passwordPlainText: string): boolean {
    const user = this.state.users[userId];
    if (!user) return false;
    return bcrypt.compareSync(passwordPlainText, user.passwordHash);
  }

  public updateUserBalance(userId: string, amount: number): number {
    const user = this.state.users[userId];
    if (!user) throw new Error("User not found");
    if (user.balance + amount < 0) {
      throw new Error("Insufficient balance");
    }
    user.balance += amount;
    this.saveData("users");
    return user.balance;
  }

  public setUserBanned(userId: string, isBanned: boolean): User {
    const user = this.state.users[userId];
    if (!user) throw new Error("User not found");
    user.isBanned = isBanned;
    this.saveData("users");
    const { passwordHash: _, ...userSafe } = user;
    return userSafe;
  }

  public updateUserRole(userId: string, role: "user" | "admin"): User {
    const user = this.state.users[userId];
    if (!user) throw new Error("User not found");
    user.role = role;
    this.saveData("users");
    const { passwordHash: _, ...userSafe } = user;
    return userSafe;
  }

  public getAllUsers(): User[] {
    return Object.values(this.state.users).map(({ passwordHash: _, ...userSafe }) => userSafe);
  }

  // --- Transactions API ---
  public addTransaction(
    userId: string,
    type: "bet" | "win" | "deposit" | "admin_adjustment",
    amount: number,
    balanceAfter: number
  ): Transaction {
    const transaction: Transaction = {
      id: "tx_" + Math.random().toString(36).substring(2, 11),
      userId,
      type,
      amount,
      balanceAfter,
      timestamp: new Date().toISOString()
    };
    this.state.transactions.unshift(transaction); // standard newest-first list
    // Limit transaction file size to last 2000 transactions
    if (this.state.transactions.length > 2000) {
      this.state.transactions = this.state.transactions.slice(0, 2000);
    }
    this.saveData("transactions");
    return transaction;
  }

  public getTransactionHistory(userId: string): Transaction[] {
    return this.state.transactions.filter(tx => tx.userId === userId);
  }

  public getAllTransactions(): Transaction[] {
    return this.state.transactions;
  }

  // --- Game History API ---
  public getGameHistory(): number[] {
    return this.state.gameHistory;
  }

  public addGameCrash(crashMultiplier: number) {
    this.state.gameHistory.unshift(crashMultiplier);
    if (this.state.gameHistory.length > 50) {
      this.state.gameHistory = this.state.gameHistory.slice(0, 50);
    }
    this.saveData("history");
  }

  // --- Analytics & Admin Stats ---
  public getAnalytics() {
    const users = Object.values(this.state.users);
    const transactions = this.state.transactions;

    const totalUsers = users.length;
    let totalVirtualCoinsInCirculation = 0;
    let bannedCount = 0;

    users.forEach(u => {
      totalVirtualCoinsInCirculation += u.balance;
      if (u.isBanned) bannedCount++;
    });

    const activeBetsCount = transactions.filter(t => t.type === "bet").length;
    const activeWinsCount = transactions.filter(t => t.type === "win").length;

    // Total coins played and paid out
    let totalCoinsWagered = 0;
    let totalCoinsWon = 0;

    transactions.forEach(t => {
      if (t.type === "bet") totalCoinsWagered += Math.abs(t.amount);
      if (t.type === "win") totalCoinsWon += t.amount;
    });

    return {
      totalUsers,
      totalVirtualCoinsInCirculation,
      bannedCount,
      totalCoinsWagered,
      totalCoinsWon,
      netOperatorRevenue: totalCoinsWagered - totalCoinsWon,
      totalBetsPlaced: activeBetsCount,
      totalWinsRecorded: activeWinsCount
    };
  }
}

export const db = new Database();
export default db;
