import React, { useState } from "react";
import { GameStatus, Bet } from "../types";
import { Coins, Flame, Pocket, ArrowRight, ShieldCheck, HelpCircle } from "lucide-react";

interface WalletControlsProps {
  balance: number;
  gameStatus: GameStatus;
  userActiveBet: Bet | null;
  multiplier: number;
  onPlaceBet: (amount: number, autoCashout: number | null) => void;
  onCashout: () => void;
  onClaimFaucet: () => void;
}

export const WalletControls: React.FC<WalletControlsProps> = ({
  balance,
  gameStatus,
  userActiveBet,
  multiplier,
  onPlaceBet,
  onCashout,
  onClaimFaucet
}) => {
  const [betAmount, setBetAmount] = useState<number>(100);
  const [autoCashoutEnabled, setAutoCashoutEnabled] = useState<boolean>(false);
  const [autoCashoutValue, setAutoCashoutValue] = useState<string>("2.0");

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value);
    if (!isNaN(val)) {
      setBetAmount(val);
    } else {
      setBetAmount(0);
    }
  };

  const adjustBet = (modifier: string) => {
    if (userActiveBet) return; // ignore when bet is active

    if (modifier === "/2") {
      setBetAmount(Math.max(10, Math.floor(betAmount / 2)));
    } else if (modifier === "x2") {
      setBetAmount(Math.min(balance, betAmount * 2));
    } else if (modifier === "min") {
      setBetAmount(10);
    } else if (modifier === "max") {
      setBetAmount(Math.min(2500, balance));
    } else if (modifier === "+100") {
      setBetAmount(Math.min(balance, betAmount + 100));
    } else if (modifier === "+500") {
      setBetAmount(Math.min(balance, betAmount + 500));
    }
  };

  const handlePlaceBetClick = () => {
    if (betAmount <= 0) return;
    const finalAuto = autoCashoutEnabled ? parseFloat(autoCashoutValue) : null;
    onPlaceBet(betAmount, finalAuto);
  };

  // Check if button is disabled
  const isBetFormDisabled = 
    userActiveBet !== null || 
    (gameStatus !== GameStatus.COUNTDOWN && gameStatus !== GameStatus.WAITING);

  // Dynamic visual cashout valuation
  const estimatedPayout = userActiveBet 
    ? Math.floor(userActiveBet.amount * multiplier) 
    : 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-900/60 border border-slate-800 p-5 rounded-2xl backdrop-blur-md">
      {/* 1. Wallet Status & Control Preset Panel */}
      <div className="flex flex-col justify-between space-y-4">
        <div>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="p-1 px-2.5 bg-rose-500/10 border border-rose-500/20 rounded-full text-xs font-semibold text-rose-500 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> Virtual Coins
              </span>
            </div>
            {balance < 200 && (
              <button
                id="faucet-button"
                onClick={onClaimFaucet}
                className="text-xs bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-3 py-1.5 rounded-lg shadow-lg flex items-center gap-1.5 transition-all outline-none"
              >
                <Coins className="w-3.5 h-3.5 animate-bounce" /> Claim 1,000 Free
              </button>
            )}
          </div>

          <div className="mt-2.5 flex items-baseline space-x-2">
            <span className="text-3xl font-display font-black tracking-tight text-white">
              {balance.toLocaleString()}
            </span>
            <span className="text-slate-400 font-mono text-sm">VC</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">Play responsibly using virtual coin balances.</p>
        </div>

        {/* Bet presets keyboard */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
            Set Bet Wager:
          </label>
          <div className="flex gap-2">
            <input
              id="bet-amount"
              type="number"
              min="10"
              max="2500"
              value={betAmount === 0 ? "" : betAmount}
              onChange={handleInputChange}
              disabled={!!userActiveBet}
              className="w-full bg-slate-950 border border-slate-800 disabled:opacity-50 text-white rounded-xl px-4 py-2.5 font-mono font-bold focus:border-rose-500 focus:ring-1 focus:ring-rose-500 outline-none text-md"
            />
            {userActiveBet && (
              <div className="bg-slate-950 border border-rose-500/20 text-rose-400 font-bold px-3 py-2.5 rounded-xl flex items-center gap-1 text-sm shrink-0 font-mono">
                <Flame className="w-4 h-4 fill-rose-600 stroke-none" /> PLACED
              </div>
            )}
          </div>

          <div className="grid grid-cols-4 gap-1.5 pt-1.5">
            {["min", "/2", "x2", "max"].map((action) => (
              <button
                key={action}
                id={`btn-preset-${action}`}
                onClick={() => adjustBet(action)}
                disabled={!!userActiveBet}
                className="bg-slate-950 hover:bg-slate-800 disabled:opacity-30 text-xs font-mono font-bold uppercase rounded-lg py-2.5 text-slate-300 transition-colors border border-slate-800/85"
              >
                {action}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {["+100", "+500"].map((action) => (
              <button
                key={action}
                id={`btn-preset-${action}`}
                onClick={() => adjustBet(action)}
                disabled={!!userActiveBet}
                className="bg-slate-950 hover:bg-slate-800 disabled:opacity-30 text-xs font-mono font-bold rounded-lg py-2 text-slate-300 transition-colors border border-slate-800/85"
              >
                {action}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Action Trigger Panel (Place bet / Cashout / Auto triggers) */}
      <div className="flex flex-col justify-between space-y-4 border-t md:border-t-0 md:border-l border-slate-800/80 pt-4 md:pt-0 md:pl-5">
        
        {/* Auto Cashout Fields */}
        <div className="space-y-2.5 bg-slate-950/80 p-3.5 rounded-xl border border-slate-800/50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">Auto Cashout Switch</span>
            <input
              id="auto-cashout-checkbox"
              type="checkbox"
              checked={autoCashoutEnabled}
              disabled={!!userActiveBet}
              onChange={(e) => setAutoCashoutEnabled(e.target.checked)}
              className="w-4 h-4 rounded text-rose-600 bg-slate-950 border-slate-800 focus:ring-rose-500 outline-none cursor-pointer"
            />
          </div>
          {autoCashoutEnabled && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-400">Target Multiplier:</span>
              <div className="flex items-center gap-1.5 w-2/3">
                <input
                  id="auto-cashout-multiplier"
                  type="number"
                  step="0.1"
                  min="1.01"
                  max="100.0"
                  value={autoCashoutValue}
                  disabled={!!userActiveBet}
                  onChange={(e) => setAutoCashoutValue(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 text-right font-mono font-bold text-sm rounded-lg px-2.5 py-1.5 text-white focus:border-rose-500 outline-none"
                />
                <span className="text-xs text-slate-500 font-mono font-semibold">x</span>
              </div>
            </div>
          )}
        </div>

        {/* Big Bet Button with High Density tactile look */}
        <div className="h-full flex items-end">
          {!userActiveBet ? (
            <button
              id="place-bet-button"
              onClick={handlePlaceBetClick}
              disabled={isBetFormDisabled}
              className={`w-full h-24 text-lg font-display font-black tracking-wider uppercase rounded-2xl flex flex-col items-center justify-center gap-1 transition-all transform hover:scale-[1.01] active:scale-95 duration-100 border-b-4 select-none ${
                isBetFormDisabled
                  ? "bg-slate-800 text-slate-500 cursor-not-allowed border-slate-700 border-b-slate-900"
                  : "bg-green-600 hover:bg-green-500 text-white shadow-lg shadow-green-500/10 cursor-pointer border-green-400 border-b-green-800"
              }`}
            >
              <span>{isBetFormDisabled && gameStatus === GameStatus.FLYING ? "WAIT FOR NEXT FLIGHT" : "PLACE BET"}</span>
              <span className="font-mono text-sm opacity-90 font-bold lowercase">
                wager: {betAmount} VC
              </span>
            </button>
          ) : (
            // Cashout state details with High Density tactile look
            <div className="w-full flex flex-col space-y-1.5">
              {userActiveBet.status === "active" && gameStatus === GameStatus.FLYING ? (
                <button
                  id="cashout-button"
                  onClick={onCashout}
                  className="w-full h-24 bg-yellow-500 hover:bg-yellow-400 text-black text-xl font-display font-black tracking-widest uppercase rounded-2xl flex flex-col items-center justify-center gap-1 transition-all transform hover:scale-[1.01] active:scale-95 duration-100 shadow-xl shadow-yellow-500/20 cursor-pointer border-t border-yellow-300/40 border-b-4 border-yellow-700"
                >
                  <span className="flex items-center gap-1.5"><Pocket className="w-5 h-5 animate-pulse" /> CASHOUT</span>
                  <span className="font-mono text-base font-bold">
                    {estimatedPayout} VC ({multiplier.toFixed(2)}x)
                  </span>
                </button>
              ) : (
                <div className="w-full h-24 bg-slate-950 border border-slate-800 rounded-2xl flex flex-col items-center justify-center text-slate-500 font-semibold text-sm">
                  {userActiveBet.status === "won" ? (
                    <span className="text-emerald-500 font-display font-black tracking-wider flex items-center gap-1 uppercase">
                      🎉 CASHOUT WON: {userActiveBet.cashoutAmount} VC @ {userActiveBet.cashoutMultiplier}x
                    </span>
                  ) : userActiveBet.status === "lost" ? (
                    <span className="text-rose-500 font-semibold tracking-wider uppercase">
                      💥 CRASHED! LOST {userActiveBet.amount} VC
                    </span>
                  ) : (
                    <span className="animate-pulse flex items-center gap-2">
                       WATING FOR TAKEOFF...
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default WalletControls;
