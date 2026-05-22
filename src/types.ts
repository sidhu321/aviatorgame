export enum GameStatus {
  WAITING = "WAITING",       // Waiting for bets
  COUNTDOWN = "COUNTDOWN",   // Countdown to takeoff
  FLYING = "FLYING",         // Airplane is flying, multiplier is increasing
  CRASHED = "CRASHED"        // Airplane crashed
}

export interface User {
  id: string;
  username: string;
  balance: number;
  role: "user" | "admin";
  isBanned: boolean;
  createdAt: string;
}

export interface Bet {
  id: string;
  userId: string;
  username: string;
  amount: number;
  autoCashout: number | null; // null means manual cashout
  cashoutMultiplier: number | null; // null if crashed or still flying
  cashoutAmount: number | null; // null if crashed or still flying
  status: "pending" | "won" | "lost" | "active";
  isBot?: boolean;
}

export interface GameRound {
  id: string;
  crashPoint: number;
  status: GameStatus;
  startTime: number;
  duration: number; // in ms
  multiplier: number;
  bets: Bet[];
}

export interface LeaderboardEntry {
  username: string;
  totalWon: number;
  biggestWin: number;
  winsCount: number;
}

export interface ChatMessage {
  id: string;
  username: string;
  message: string;
  timestamp: string;
  isSystem?: boolean;
  role?: "user" | "admin";
}

export interface Transaction {
  id: string;
  userId: string;
  type: "bet" | "win" | "deposit" | "admin_adjustment";
  amount: number;
  balanceAfter: number;
  timestamp: string;
}

// Socket communication event payloads
export interface ServerToClientEvents {
  "game:state": (data: {
    status: GameStatus;
    multiplier: number;
    countdown: number; // in seconds
    currentRoundId: string;
    bets: Bet[];
  }) => void;
  "game:crash": (data: { crashPoint: number; history: number[] }) => void;
  "game:tick": (data: { multiplier: number }) => void;
  "game:bets_updated": (bets: Bet[]) => void;
  "game:history": (history: number[]) => void;
  "chat:message": (message: ChatMessage) => void;
  "user:balance_updated": (data: { balance: number }) => void;
}

export interface ClientToServerEvents {
  "game:place_bet": (data: { amount: number; autoCashout: number | null }, callback: (res: { success: boolean; error?: string; bet?: Bet }) => void) => void;
  "game:cashout": (callback: (res: { success: boolean; error?: string; payout?: number; multiplier?: number }) => void) => void;
  "chat:send": (message: string) => void;
}
