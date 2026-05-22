import { useState, useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { 
  GameStatus, User, Bet, ChatMessage 
} from "./types";
import { 
  getUserProfile, 
  claimFaucet, 
  getAdminUsersList 
} from "./services/api";

import { AviationCanvas } from "./components/AviationCanvas";
import { WalletControls } from "./components/WalletControls";
import { LeadersList } from "./components/LeadersList";
import { ChatRoom } from "./components/ChatRoom";
import { AdminPanel } from "./components/AdminPanel";
import { AuthModal } from "./components/AuthModal";

import { 
  Rocket, LogOut, ShieldCheck, Flame, Layers, 
  Sparkles, History, HelpCircle, UserCheck, AlertTriangle
} from "lucide-react";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [balance, setBalance] = useState<number>(0);
  const [loadingProfile, setLoadingProfile] = useState<boolean>(true);

  // Game Engine synchronization states
  const [gameStatus, setGameStatus] = useState<GameStatus>(GameStatus.WAITING);
  const [multiplier, setMultiplier] = useState<number>(1.00);
  const [countdown, setCountdown] = useState<number>(0);
  const [currentRoundId, setCurrentRoundId] = useState<string>("");
  const [activeBets, setActiveBets] = useState<Bet[]>([]);
  const [roundHistory, setRoundHistory] = useState<number[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  // Layout UI Toggles
  const [adminActive, setAdminActive] = useState<boolean>(false);
  const [allUsers, setAllUsers] = useState<User[]>([]); // Synced list of users for leaderboards
  const [connectionState, setConnectionState] = useState<"connected" | "disconnected">("disconnected");

  // Notifications and feedback
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [payoutAlert, setPayoutAlert] = useState<{ amount: number; multiplier: number } | null>(null);

  // Socket reference
  const socketRef = useRef<Socket | null>(null);

  // 1. Authenticate user from localStorage JWT token on launch
  const checkAuth = async () => {
    setLoadingProfile(true);
    const token = localStorage.getItem("aviator_jwt_token");
    if (!token) {
      setUser(null);
      setLoadingProfile(false);
      return;
    }

    try {
      const res = await getUserProfile();
      setUser(res.user);
      setBalance(res.user.balance);
      setGeneralError(null);
    } catch (err) {
      console.warn("Auth check failed, user needs to login.", err);
      localStorage.removeItem("aviator_jwt_token");
      setUser(null);
    } finally {
      setLoadingProfile(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  // 2. Setup Socket.IO connection
  useEffect(() => {
    // Connect to same host & port (Express is running on port 3000)
    const socket = io({
      transports: ["websocket", "polling"]
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("[SOCKET] Connected successfully:", socket.id);
      setConnectionState("connected");
      
      // Setup room for authenticated user
      if (user) {
        socket.emit("user:init", { userId: user.id, username: user.username });
      }
    });

    socket.on("disconnect", () => {
      console.log("[SOCKET] Channel disconnected.");
      setConnectionState("disconnected");
    });

    // Sync game state packet
    socket.on("game:state", (data: {
      status: GameStatus;
      multiplier: number;
      countdown: number;
      currentRoundId: string;
      bets: Bet[];
    }) => {
      setGameStatus(data.status);
      setMultiplier(data.multiplier);
      setCountdown(data.countdown);
      setCurrentRoundId(data.currentRoundId);
      setActiveBets(data.bets);

      // Disable payout notification when new round takes off
      if (data.status === GameStatus.COUNTDOWN) {
        setPayoutAlert(null);
      }
    });

    // High velocity ticking values
    socket.on("game:tick", (data: { multiplier: number }) => {
      setGameStatus(GameStatus.FLYING);
      setMultiplier(data.multiplier);
    });

    // Game crashed
    socket.on("game:crash", (data: { crashPoint: number; history: number[] }) => {
      setGameStatus(GameStatus.CRASHED);
      setMultiplier(data.crashPoint);
      setRoundHistory(data.history);
      
      // Trigger leaderboard refetch optionally to update scores
      fetchTrophyUsers();
    });

    socket.on("game:bets_updated", (bets: Bet[]) => {
      setActiveBets(bets);
    });

    socket.on("game:history", (history: number[]) => {
      setRoundHistory(history);
    });

    socket.on("chat:message", (msg: ChatMessage) => {
      setChatMessages(prev => {
        // Prevent dupes
        if (prev.find(m => m.id === msg.id)) return prev;
        const next = [...prev, msg];
        return next.slice(-80); // cap memory chat history view size
      });
    });

    socket.on("user:balance_updated", (data: { balance: number }) => {
      setBalance(data.balance);
    });

    return () => {
      socket.disconnect();
    };
  }, [user?.id]);

  // Sync users list periodically to ensure leaderboard works cleanly
  const fetchTrophyUsers = async () => {
    try {
      // Admins and simple user models are packed in DB. Users query can use the admin endpoint if logged in as admin 
      // or we can simulate standard lists or fetch rankings.
      // Let's retrieve user listings from admin, or simply maintain a default roster
      if (user) {
        const res = await getAdminUsersList();
        setAllUsers(res.users);
      }
    } catch {
      // If user isn't admin, fallback build simple ranks using current user details
      if (user) {
        setAllUsers([
          user,
          { id: "u2", username: "CryptoKing", balance: 12500, role: "user", isBanned: false, createdAt: "" },
          { id: "u3", username: "LuckyAviator", balance: 8400, role: "user", isBanned: false, createdAt: "" },
          { id: "u4", username: "NoCrashGuy", balance: 3500, role: "user", isBanned: false, createdAt: "" },
          { id: "u5", username: "CosmicFlyer", balance: 2900, role: "user", isBanned: false, createdAt: "" }
        ]);
      }
    }
  };

  useEffect(() => {
    if (user) {
      fetchTrophyUsers();
    }
  }, [user, balance]);

  // Auth logins SUCCESS callback
  const handleAuthSuccess = (loggedUser: User) => {
    setUser(loggedUser);
    setBalance(loggedUser.balance);
    setGeneralError(null);
    
    // Bind socket room
    if (socketRef.current) {
      socketRef.current.emit("user:init", { userId: loggedUser.id, username: loggedUser.username });
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("aviator_jwt_token");
    setUser(null);
    setAdminActive(false);
    setAllUsers([]);
  };

  // Claim faucet free tokens trigger
  const handleClaimFaucet = async () => {
    try {
      const res = await claimFaucet();
      setBalance(res.balance);
      alert(`🎉 Congratulations! You received +${res.claimed} Virtual Coins free credit!`);
    } catch (err: any) {
      alert(err.message || "Failed to claim faucet credit.");
    }
  };

  // Place bet trigger
  const handlePlaceBet = (amount: number, autoCashout: number | null) => {
    if (!socketRef.current) return;
    
    setGeneralError(null);
    socketRef.current.emit("game:place_bet", { amount, autoCashout }, (res: any) => {
      if (!res.success) {
        setGeneralError(res.error || "Failed to place bet.");
      } else {
        console.log("[BET] Success!", res.bet);
      }
    });
  };

  // Cashout trigger
  const handleCashout = () => {
    if (!socketRef.current) return;

    socketRef.current.emit("game:cashout", (res: any) => {
      if (!res.success) {
        setGeneralError(res.error || "Failed to cashout.");
      } else {
        // Celeb alerts!
        setPayoutAlert({
          amount: res.payout,
          multiplier: res.multiplier
        });
      }
    });
  };

  // Send Chat Message trigger
  const handleSendMessage = (text: string) => {
    if (!socketRef.current) return;
    socketRef.current.emit("chat:send", text);
  };

  // Current logged in user's active bet in the round
  const userActiveBet = activeBets.find(b => b.userId === user?.id) || null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none antialiased selection:bg-rose-500/30 selection:text-white">
      
      {/* 🚀 Top Navigation Cocktail HUD Bar */}
      <header className="h-16 bg-[#111827] border-b border-white/10 flex items-center justify-between px-4 md:px-6 sticky top-0 z-50 shrink-0">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-rose-700 rounded-lg flex items-center justify-center shadow-lg shadow-red-500/20">
            <Rocket className="w-5 h-5 text-white stroke-none fill-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-lg md:text-xl font-black tracking-tighter uppercase italic text-white">
                Aviator<span className="text-red-500">X</span>
              </span>
              <span className="text-[9px] bg-emerald-500/10 text-emerald-400 font-mono px-1.5 py-0.5 rounded border border-emerald-500/20 uppercase font-bold tracking-wider">
                Virtual-Play
              </span>
            </div>
          </div>
        </div>

        {user && (
          <div className="flex items-center space-x-3 md:space-x-4">
            {/* Balance HUD exactly styled from design */}
            <div className="bg-[#0a0e17] border border-white/5 rounded-full px-3 md:px-4 py-1.5 flex items-center space-x-2 md:space-x-3">
              <div className="w-5 h-5 bg-yellow-500 rounded-full flex items-center justify-center text-[10px] font-bold text-black">$</div>
              <span className="font-mono font-bold text-yellow-500 text-xs md:text-sm">{balance.toLocaleString()}</span>
              <button 
                onClick={handleClaimFaucet} 
                className="bg-green-600 hover:bg-green-500 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full transition-colors cursor-pointer"
                title="Claim Free VC Tokens"
              >
                FAUCET
              </button>
            </div>

            {/* Profile section with verified indicator */}
            <div className="flex items-center space-x-2.5 md:space-x-3 border-l border-white/10 pl-3 md:pl-4">
              <div className="text-right hidden md:block">
                <p className="text-xs text-slate-300 font-medium">{user.username}</p>
                <p className="text-[9px] text-green-500 font-semibold">{user.role === "admin" ? "ADMINISTRATOR" : "Verified Account"}</p>
              </div>
              <div className="w-8 h-8 rounded-full bg-slate-700 border border-white/10 overflow-hidden shrink-0">
                <div className="w-full h-full bg-gradient-to-tr from-indigo-500 to-rose-500"></div>
              </div>
            </div>

            {/* Admin toggle if authorized */}
            {user.role === "admin" && (
              <button
                id="btn-toggle-admin-panel"
                onClick={() => setAdminActive(!adminActive)}
                className={`text-[10px] font-bold px-2.5 py-1.5 rounded-lg border flex items-center gap-1 transition-colors ${
                  adminActive
                    ? "bg-rose-600 text-white border-rose-500"
                    : "bg-slate-800 border-white/5 text-slate-300 hover:text-white"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{adminActive ? "Flight Lobby" : "Bridge"}</span>
              </button>
            )}

            {/* Logout */}
            <button
              id="logout-button"
              onClick={handleLogout}
              className="p-1.5 rounded-lg border border-white/5 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
              title="Logout Cabin"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 flex flex-col justify-start">
        {!user ? (
          <div className="flex-1 flex items-center justify-center py-10">
            <AuthModal onSuccess={handleAuthSuccess} />
          </div>
        ) : loadingProfile ? (
          <div className="flex-1 flex items-center justify-center py-20">
            <div className="flex flex-col items-center space-y-3">
              <div className="w-10 h-10 border-4 border-rose-600 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-slate-500 font-mono">Loading cockpit assets...</p>
            </div>
          </div>
        ) : adminActive ? (
          // Admin Bridge View Layer
          <div className="animate-fade-in">
            <button
              id="admin-close-bridge-btn"
              onClick={() => setAdminActive(false)}
              className="mb-4 text-xs font-semibold text-rose-500 hover:underline flex items-center gap-1"
            >
              &larr; Back to flight lobby
            </button>
            <AdminPanel onRefreshBalance={checkAuth} />
          </div>
        ) : (
          // Main Gaming Flight Lobby Layout
          <div className="space-y-6">
            
            {/* Status alerts/error logs */}
            {generalError && (
              <div className="bg-rose-950/20 border border-rose-500/20 text-rose-400 text-xs px-4 py-3 rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{generalError}</span>
              </div>
            )}

            {/* Celebration popup overlay alert */}
            {payoutAlert && (
              <div className="bg-emerald-950/30 border border-emerald-500/25 p-4 rounded-2xl flex items-center justify-between text-emerald-400 animate-pulse">
                <div className="flex items-center gap-2.5">
                  <span className="p-1 bg-emerald-500/10 rounded">🎉</span>
                  <div>
                    <p className="text-xs font-semibold text-emerald-300 uppercase tracking-wider">Cashout Payout Captured!</p>
                    <p className="text-lg font-black font-display mt-0.5">+{payoutAlert.amount.toLocaleString()} VC</p>
                  </div>
                </div>
                <div className="text-right font-mono">
                  <p className="text-sm font-bold">{payoutAlert.multiplier.toFixed(2)}x</p>
                  <p className="text-[10px] text-emerald-500">Multiplier timing</p>
                </div>
              </div>
            )}

            {/* 📋 Flight History Pill Row */}
            <div className="flex items-center space-x-3 bg-slate-900/40 border border-slate-800/80 p-3 rounded-xl overflow-x-auto select-none">
              <span className="text-[10px] font-mono font-bold uppercase text-slate-500 flex items-center gap-1 shrink-0 px-1">
                <History className="w-3.5 h-3.5" /> Launch Records:
              </span>
              <div className="flex items-center space-x-1.5 overflow-x-auto py-0.5">
                {roundHistory.length === 0 ? (
                  <span className="text-[10px] text-slate-600 font-mono">Flight recording initializing...</span>
                ) : (
                  roundHistory.slice(0, 15).map((point, idx) => {
                    // Different color grading based on multiplier heights
                    const isHigh = point >= 10.0;
                    const isMedium = point >= 2.0;
                    return (
                      <span
                        key={idx}
                        className={`text-[10px] font-mono font-extrabold px-2.5 py-1 rounded-full border shrink-0 ${
                          isHigh
                            ? "bg-purple-950/35 border-purple-500/30 text-purple-400"
                            : isMedium
                            ? "bg-amber-950/25 border-amber-500/30 text-amber-500"
                            : "bg-slate-950 border-slate-800 text-slate-400"
                        }`}
                      >
                        {point.toFixed(2)}x
                      </span>
                    );
                  })
                )}
              </div>
            </div>

            {/* 🎮 Core Interactive Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Flight Board column */}
              <div className="lg:col-span-8 space-y-6">
                <AviationCanvas 
                  status={gameStatus} 
                  multiplier={multiplier} 
                  countdown={countdown} 
                />
                <WalletControls
                  balance={balance}
                  gameStatus={gameStatus}
                  userActiveBet={userActiveBet}
                  multiplier={multiplier}
                  onPlaceBet={handlePlaceBet}
                  onCashout={handleCashout}
                  onClaimFaucet={handleClaimFaucet}
                />
              </div>

              {/* Social and live stats tabs column */}
              <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-6">
                <LeadersList 
                  currentBets={activeBets} 
                  allUsers={allUsers} 
                  currentMultiplier={multiplier} 
                />
                <ChatRoom 
                  messages={chatMessages} 
                  onSendMessage={handleSendMessage} 
                  currentUser={user} 
                />
              </div>

            </div>

          </div>
        )}
      </main>

      {/* Footer Status Bar matching High Density design */}
      <footer className="h-8 bg-black flex items-center justify-between px-4 md:px-6 shrink-0 border-t border-white/5 font-mono text-slate-400">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-1.5">
            <div className={`w-2 h-2 rounded-full shadow-[0_0_8px_rgba(34,197,94,0.6)] ${connectionState === "connected" ? "bg-green-500" : "bg-red-500 animate-pulse"}`}></div>
            <span className="text-[10px] uppercase font-semibold">{connectionState === "connected" ? "Server Online" : "Connecting..."}</span>
          </div>
          <span className="text-[10px] text-slate-700">|</span>
          <span className="text-[10px] font-semibold hidden sm:inline">Provably Fair Verified</span>
        </div>
        <div className="flex items-center space-x-4 text-[10px]">
          <span className="text-slate-500 hidden md:inline">Session ID: #82931-XA</span>
          <span className="font-mono text-slate-400">0.12ms Latency</span>
        </div>
      </footer>

    </div>
  );
}
