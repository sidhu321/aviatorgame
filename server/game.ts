import { Server as SocketIOServer } from "socket.io";
import { db } from "./db";
import { GameStatus, Bet, GameRound, ChatMessage } from "../src/types";

// Dynamic names for interactive simulated bot gamblers
const BOT_NAMES = [
  "CosmicFlyer", "LuckyAviator", "CryptoKing", "VortexBet", 
  "NoCrashGuy", "CloudRider", "RocketJack", "HighRollAir", 
  "TurboBettor", "PropellerPro", "JetStream", "AltitudeAdjuster"
];

class GameEngine {
  private io: SocketIOServer | null = null;
  
  // Authoritative server state
  public status: GameStatus = GameStatus.WAITING;
  public multiplier: number = 1.00;
  public countdown: number = 8; // countdown before flight
  public currentRoundId: string = "";
  public crashPoint: number = 1.00;
  public bets: Bet[] = [];
  
  private intervalId: NodeJS.Timeout | null = null;
  private startTime: number = 0;
  private history: number[] = [];

  constructor() {
    this.history = db.getGameHistory();
    this.generateNewRound();
  }

  public getGameHistory(): number[] {
    return this.history;
  }

  public setSocketServer(io: SocketIOServer) {
    this.io = io;
    this.startGameLoop();
  }

  private generateNewRound() {
    this.currentRoundId = "round_" + Math.random().toString(36).substring(2, 11);
    this.multiplier = 1.00;
    this.bets = [];
    this.countdown = 8;
    this.status = GameStatus.COUNTDOWN;
    
    // Realistic crash curve: 3% house edge instant crash, 
    // otherwise 0.97 scaling mapped exponentially
    const rand = Math.random();
    if (rand < 0.03) {
      this.crashPoint = 1.00;
    } else {
      // Scale from 1.01 to 1000x
      const rawCrash = parseFloat((0.97 / (1.0 - rand)).toFixed(2));
      this.crashPoint = Math.min(1000, Math.max(1.01, rawCrash));
    }

    console.log(`[GAME] Generated new round ${this.currentRoundId}. Crash Point: ${this.crashPoint}x`);
  }

  private startGameLoop() {
    if (this.intervalId) clearInterval(this.intervalId);
    
    // Ticks every 100ms
    this.intervalId = setInterval(() => {
      this.tick();
    }, 100);
  }

  private tick() {
    if (this.status === GameStatus.COUNTDOWN) {
      this.countdown -= 0.1;
      
      // Auto-populate bot bets once during betting countdown
      if (Math.abs(this.countdown - 5.0) < 0.05) {
        this.simulateBotBets();
      }

      if (this.countdown <= 0) {
        this.status = GameStatus.FLYING;
        this.startTime = Date.now();
        this.multiplier = 1.00;
        console.log(`[GAME] Takeoff! Round: ${this.currentRoundId}`);
      }
      this.broadcastState();
    } 
    else if (this.status === GameStatus.FLYING) {
      const elapsedSeconds = (Date.now() - this.startTime) / 1000;
      
      // Calculate multiplier curve.
      // Starts slower and accelerates exponentially.
      // e.g. e^(0.06 * seconds) matches dynamic high flight curve
      const calculatedVal = parseFloat(Math.exp(0.065 * elapsedSeconds).toFixed(2));
      this.multiplier = Math.min(calculatedVal, 1000.0);

      // Check auto-cashouts
      this.checkAutoCashouts();
      this.simulateBotCashouts();

      if (this.multiplier >= this.crashPoint) {
        this.crash();
      } else {
        this.broadcastTick();
      }
    }
  }

  private crash() {
    this.status = GameStatus.CRASHED;
    this.multiplier = this.crashPoint; // stop exactly at crash
    
    console.log(`[GAME] CRASHED at ${this.multiplier}x.`);
    
    // Record lost bets
    this.bets.forEach(bet => {
      if (bet.status === "active") {
        bet.status = "lost";
      }
    });

    // Save history
    db.addGameCrash(this.multiplier);
    this.history = db.getGameHistory();

    // Broadcast crash event
    if (this.io) {
      this.io.emit("game:crash", {
        crashPoint: this.multiplier,
        history: this.history
      });
    }

    this.broadcastState();

    // Reset round after 3.5 seconds cool-down
    setTimeout(() => {
      this.generateNewRound();
    }, 3500);
  }

  private checkAutoCashouts() {
    this.bets.forEach(bet => {
      // If user bet is still active and has an auto-cashout multiplier
      if (bet.status === "active" && !bet.isBot && bet.autoCashout) {
        if (this.multiplier >= bet.autoCashout) {
          // Cash out!
          this.cashoutUserBet(bet.userId, bet.autoCashout);
        }
      }
    });
  }

  private simulateBotBets() {
    // Generate 2-5 simulated bot bets
    const numBots = Math.floor(Math.random() * 4) + 2;
    const shuffledBots = [...BOT_NAMES].sort(() => 0.5 - Math.random());
    
    for (let i = 0; i < numBots; i++) {
      const name = shuffledBots[i];
      const botAmount = Math.floor(Math.random() * 4) * 50 + 50; // 50, 100, 150, 200, or larger
      const wantsAuto = Math.random() < 0.4;
      const autoVal = wantsAuto ? parseFloat((Math.random() * 3 + 1.2).toFixed(2)) : null;

      const botBet: Bet = {
        id: "bot_bet_" + Math.random().toString(36).substring(2, 7),
        userId: "bot_" + name,
        username: name,
        amount: botAmount,
        autoCashout: autoVal,
        cashoutMultiplier: null,
        cashoutAmount: null,
        status: "active",
        isBot: true
      };

      this.bets.push(botBet);
    }
    
    this.broadcastBets();
  }

  private simulateBotCashouts() {
    this.bets.forEach(bet => {
      if (bet.isBot && bet.status === "active") {
        // If bot set auto-cashout, let it wait for it
        if (bet.autoCashout) {
          if (this.multiplier >= bet.autoCashout) {
            bet.cashoutMultiplier = bet.autoCashout;
            bet.cashoutAmount = Math.floor(bet.amount * bet.autoCashout);
            bet.status = "won";
            this.broadcastSystemMessage(`${bet.username} cashed out ${bet.cashoutAmount} VC at ${bet.autoCashout}x!`);
            this.broadcastBets();
          }
        } else {
          // Bots without auto cashout have random targets
          const cashRatio = Math.random();
          // Cashout target depends on multiplier
          if (this.multiplier > 1.15 && cashRatio < 0.05) {
            this.cashoutBot(bet.id);
          } else if (this.multiplier > 1.8 && cashRatio < 0.12) {
            this.cashoutBot(bet.id);
          } else if (this.multiplier > 3.0 && cashRatio < 0.25) {
            this.cashoutBot(bet.id);
          } else if (this.multiplier > 6.0 && cashRatio < 0.5) {
            this.cashoutBot(bet.id);
          }
        }
      }
    });
  }

  private cashoutBot(betId: string) {
    const bet = this.bets.find(b => b.id === betId);
    if (bet && bet.status === "active") {
      bet.cashoutMultiplier = this.multiplier;
      bet.cashoutAmount = Math.floor(bet.amount * this.multiplier);
      bet.status = "won";
      this.broadcastSystemMessage(`${bet.username} cashed out ${bet.cashoutAmount} VC at ${this.multiplier}x!`);
      this.broadcastBets();
    }
  }

  private broadcastSystemMessage(msg: string) {
    if (this.io && Math.random() < 0.2) { // don't spam chat, only send occasionally
      const chatMsg: ChatMessage = {
        id: "sys_" + Math.random().toString(36).substring(2, 7),
        username: "System",
        message: msg,
        timestamp: new Date().toISOString(),
        isSystem: true
      };
      this.io.emit("chat:message", chatMsg);
    }
  }

  public placeBet(userId: string, username: string, amount: number, autoCashout: number | null): { success: boolean; error?: string; bet?: Bet } {
    if (this.status !== GameStatus.COUNTDOWN && this.status !== GameStatus.WAITING) {
      return { success: false, error: "Round already started. Wait for next round." };
    }

    // Check if user already has a pending/active bet
    const existing = this.bets.find(b => b.userId === userId);
    if (existing) {
      return { success: false, error: "You already placed a bet on this round." };
    }

    try {
      const user = db.getUserById(userId);
      if (!user) return { success: false, error: "User not found" };
      if (user.isBanned) return { success: false, error: "Your account is temporarily banned." };
      if (user.balance < amount) return { success: false, error: "Insufficient balance." };

      // Deduct balance
      const newBalance = db.updateUserBalance(userId, -amount);
      db.addTransaction(userId, "bet", -amount, newBalance);

      const userBet: Bet = {
        id: "bet_" + Math.random().toString(36).substring(2, 11),
        userId,
        username,
        amount,
        autoCashout: autoCashout ? parseFloat(autoCashout.toFixed(2)) : null,
        cashoutMultiplier: null,
        cashoutAmount: null,
        status: "active"
      };

      this.bets.push(userBet);
      
      // Update balance on user socket
      if (this.io) {
        this.io.to(userId).emit("user:balance_updated", { balance: newBalance });
      }

      this.broadcastBets();
      return { success: true, bet: userBet };
    } catch (err: any) {
      return { success: false, error: err.message || "Failed to place bet" };
    }
  }

  public cashoutUserBet(userId: string, customMultiplier?: number): { success: boolean; error?: string; payout?: number; multiplier?: number } {
    if (this.status !== GameStatus.FLYING) {
      return { success: false, error: "Flight is not active." };
    }

    const bet = this.bets.find(b => b.userId === userId && b.status === "active");
    if (!bet) {
      return { success: false, error: "No active bet found for this round." };
    }

    try {
      const activeMult = customMultiplier || this.multiplier;
      bet.cashoutMultiplier = activeMult;
      const payout = parseFloat((bet.amount * activeMult).toFixed(2));
      bet.cashoutAmount = Math.floor(payout);
      bet.status = "won";

      // Credit balance
      const user = db.getUserById(userId);
      if (user) {
        const newBalance = db.updateUserBalance(userId, bet.cashoutAmount);
        db.addTransaction(userId, "win", bet.cashoutAmount, newBalance);
        
        if (this.io) {
          this.io.to(userId).emit("user:balance_updated", { balance: newBalance });
        }
      }

      this.broadcastBets();
      return { 
        success: true, 
        payout: bet.cashoutAmount, 
        multiplier: activeMult 
      };
    } catch (err: any) {
      return { success: false, error: err.message || "Failed to cashout" };
    }
  }

  private broadcastState() {
    if (this.io) {
      this.io.emit("game:state", {
        status: this.status,
        multiplier: parseFloat(this.multiplier.toFixed(2)),
        countdown: Math.max(0, parseFloat(this.countdown.toFixed(1))),
        currentRoundId: this.currentRoundId,
        bets: this.bets
      });
    }
  }

  private broadcastTick() {
    if (this.io) {
      this.io.emit("game:tick", {
        multiplier: parseFloat(this.multiplier.toFixed(2))
      });
    }
  }

  private broadcastBets() {
    if (this.io) {
      this.io.emit("game:bets_updated", this.bets);
    }
  }
}

export const gameEngine = new GameEngine();
export default gameEngine;
