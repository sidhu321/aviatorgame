import React, { useState, useMemo } from "react";
import { Bet, User } from "../types";
import { Users, Trophy, Award, TrendingUp, Sparkles, CheckCircle2 } from "lucide-react";

interface LeadersListProps {
  currentBets: Bet[];
  allUsers: User[];
  currentMultiplier: number;
}

export const LeadersList: React.FC<LeadersListProps> = ({ currentBets, allUsers, currentMultiplier }) => {
  const [activeTab, setActiveTab] = useState<"active" | "leaders">("active");

  // Compile leaderboard players sorted by highest virtual coin balances
  const highEarners = useMemo(() => {
    return [...allUsers]
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 10);
  }, [allUsers]);

  // Compute stats
  const totalWageredThisFlight = useMemo(() => {
    return currentBets.reduce((acc, bet) => acc + bet.amount, 0);
  }, [currentBets]);

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-2xl flex flex-col h-[340px] overflow-hidden backdrop-blur-md">
      {/* Tab select headers */}
      <div className="flex border-b border-slate-800/80 shrink-0">
        <button
          id="tab-active-bets"
          onClick={() => setActiveTab("active")}
          className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 border-b-2 transition-all ${
            activeTab === "active"
              ? "border-rose-500 text-rose-500 bg-slate-950/20"
              : "border-transparent text-slate-400 hover:text-white"
          }`}
        >
          <Users className="w-4 h-4" /> Active Bets ({currentBets.length})
        </button>
        <button
          id="tab-leaders"
          onClick={() => setActiveTab("leaders")}
          className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 border-b-2 transition-all ${
            activeTab === "leaders"
              ? "border-rose-500 text-rose-500 bg-slate-950/20"
              : "border-transparent text-slate-400 hover:text-white"
          }`}
        >
          <Trophy className="w-4 h-4" /> Top Wealth ({highEarners.length})
        </button>
      </div>

      {/* Main List Container */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col justify-start">
        {activeTab === "active" ? (
          <div className="space-y-3.5">
            {/* Round Wager Summary */}
            <div className="flex justify-between items-center text-xs bg-slate-950/50 p-2.5 rounded-lg border border-slate-800/50 font-mono">
              <span className="text-slate-500">Wagered Total:</span>
              <span className="text-amber-500 font-bold">{totalWageredThisFlight.toLocaleString()} VC</span>
            </div>

            {currentBets.length === 0 ? (
              <div className="text-center py-8 flex flex-col items-center justify-center text-slate-500 space-y-1">
                <Users className="w-8 h-8 text-slate-700 stroke-[1.5]" />
                <p className="text-xs font-medium">No bets placed yet</p>
                <p className="text-[10px] text-slate-600">Place wager during countdown!</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {currentBets.map((bet) => {
                  const isWon = bet.status === "won";
                  const isLost = bet.status === "lost";
                  
                  // Live valuation if flying
                  const currentEstimatedPayout = isWon 
                    ? bet.cashoutAmount 
                    : Math.floor(bet.amount * currentMultiplier);

                  return (
                    <div
                      key={bet.id}
                      className={`flex items-center justify-between text-xs px-3 py-2.5 rounded-lg border transition-all ${
                        isWon
                          ? "bg-emerald-950/20 border-emerald-500/20 text-emerald-300"
                          : isLost
                          ? "bg-slate-950/40 border-slate-900 text-slate-500"
                          : "bg-slate-950 border-slate-800/80 text-white"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {bet.isBot && (
                          <span className="text-[10px] bg-indigo-500/10 text-indigo-400 px-1 py-0.5 rounded border border-indigo-500/25 uppercase font-mono font-semibold shrink-0">
                            Bot
                          </span>
                        )}
                        <span className="font-semibold truncate text-slate-200">
                          {bet.username}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 font-mono shrink-0">
                        <div className="text-right">
                          <p className="text-[11px] font-bold text-slate-400">
                            {bet.amount} <span className="text-[9px] opacity-75">VC</span>
                          </p>
                          {bet.autoCashout && !isWon && !isLost && (
                            <p className="text-[9px] text-slate-500">
                              Auto: {bet.autoCashout}x
                            </p>
                          )}
                        </div>

                        <div className="w-20 text-right">
                          {isWon ? (
                            <div className="flex flex-col items-end">
                              <span className="text-emerald-400 font-bold font-mono">
                                +{bet.cashoutAmount} VC
                              </span>
                              <span className="text-[9px] text-emerald-500">
                                {bet.cashoutMultiplier}x
                              </span>
                            </div>
                          ) : isLost ? (
                            <span className="text-rose-500 opacity-60 line-through">
                              -{bet.amount} VC
                            </span>
                          ) : (
                            <div className="flex flex-col items-end">
                              <span className="text-amber-500 font-bold animate-pulse">
                                {currentEstimatedPayout} VC
                              </span>
                              <span className="text-[9px] text-slate-500">
                                {currentMultiplier.toFixed(2)}x
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            {highEarners.map((user, idx) => {
              const placeTrophies = [
                <Trophy className="w-4 h-4 text-amber-500" />,
                <Award className="w-4 h-4 text-slate-300" />,
                <Award className="w-4 h-4 text-amber-700" />
              ];

              return (
                <div
                  key={user.id}
                  className="flex items-center justify-between text-xs px-3 py-2.5 rounded-lg bg-slate-950/80 border border-slate-800/60"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-5 flex justify-center shrink-0">
                      {idx < 3 ? (
                        placeTrophies[idx]
                      ) : (
                        <span className="text-slate-500 font-mono font-bold text-[10px]">{idx + 1}</span>
                      )}
                    </div>
                    <span className="font-semibold truncate text-slate-200">
                      {user.username}
                    </span>
                    {user.role === "admin" && (
                      <span className="text-[9px] bg-rose-500/10 text-rose-400 px-1 py-0.5 rounded border border-rose-500/10 uppercase">
                        Admin
                      </span>
                    )}
                  </div>

                  <div className="text-right shrink-0 font-mono">
                    <p className="font-bold text-amber-500">
                      {user.balance.toLocaleString()}
                    </p>
                    <p className="text-[9px] text-slate-500">VC Wealth</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
export default LeadersList;
