import React, { useState } from "react";
import { registerUser, loginUser } from "../services/api";
import { ShieldCheck, Rocket, Lock, User as UserIcon, AlertCircle } from "lucide-react";

interface AuthModalProps {
  onSuccess: (user: any) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onSuccess }) => {
  const [isLogin, setIsLogin] = useState<boolean>(true);
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Please fill in all details!");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      if (isLogin) {
        const res = await loginUser(username, password);
        onSuccess(res.user);
      } else {
        const res = await registerUser(username, password);
        onSuccess(res.user);
      }
    } catch (err: any) {
      setError(err.message || "Authentication attempt failed. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickLogin = (userType: "demo" | "admin") => {
    setUsername(userType);
    setPassword(userType === "demo" ? "demo123" : "admin123");
    setIsLogin(true);
    setError(null);
  };

  return (
    <div className="max-w-md w-full mx-auto bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl backdrop-blur-md relative overflow-hidden">
      {/* Visual background splash */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-rose-500/10 rounded-full blur-2xl pointer-events-none" />
      <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

      {/* Title */}
      <div className="text-center space-y-2 relative">
        <div className="mx-auto w-12 h-12 bg-rose-500/10 border border-rose-500/20 rounded-2xl flex items-center justify-center text-rose-500 shadow-inner">
          <Rocket className="w-5 h-5 animate-plane" />
        </div>
        <h2 className="text-2xl font-display font-black tracking-tight text-white mt-1.5">
          {isLogin ? "Welcome Fly-Captain" : "Enlist As Aviator"}
        </h2>
        <p className="text-xs text-slate-400">
          {isLogin ? "Access your virtual cockpit & balances" : "Register and claim 1,000 free coins instantly!"}
        </p>
      </div>

      {error && (
        <div className="mt-4 bg-rose-950/20 border border-rose-500/25 text-rose-400 text-xs px-3.5 py-3 rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Form */}
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {/* Username */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
            Username ID
          </label>
          <div className="relative">
            <UserIcon className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" />
            <input
              id="auth-username"
              type="text"
              placeholder="e.g. CaptainPro"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-rose-500 text-white text-xs rounded-xl pl-10 pr-4 py-3.5 outline-none font-medium transition-colors"
            />
          </div>
        </div>

        {/* Password */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
            Secret Password Key
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" />
            <input
              id="auth-password"
              type="password"
              placeholder="••••••••"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-rose-500 text-white text-xs rounded-xl pl-10 pr-4 py-3.5 outline-none transition-colors"
            />
          </div>
        </div>

        {/* Submit */}
        <button
          id="auth-submit-button"
          type="submit"
          disabled={submitting}
          className="w-full bg-rose-600 hover:bg-rose-500 text-white font-display font-black text-sm uppercase py-3.5 rounded-xl transition-all shadow-lg shadow-rose-600/10 cursor-pointer disabled:opacity-50"
        >
          {submitting ? "VERIFYING ENLISTMENT..." : isLogin ? "LOG IN & TAKE OFF" : "REGISTER & CLAIM 1,000"}
        </button>
      </form>

      {/* Switch Toggle */}
      <div className="mt-4 pt-4 border-t border-slate-800/80 text-center">
        <button
          id="auth-switch-mode"
          onClick={() => {
            setIsLogin(!isLogin);
            setError(null);
          }}
          className="text-xs text-rose-400 hover:text-rose-300 transition-colors font-medium outline-none"
        >
          {isLogin 
            ? "New around here? Create an Enlisted Aviator file" 
            : "Already in flight? Step into user cabin log"}
        </button>
      </div>

      {/* Super Simple Click Quick access boxes */}
      <div className="mt-5 bg-slate-950 p-4 rounded-2xl border border-slate-800/60 text-center">
        <p className="text-[10px] uppercase tracking-wider font-extrabold text-slate-500 flex items-center justify-center gap-1.5 mb-2.5">
          <ShieldCheck className="w-3.5 h-3.5 text-amber-500" /> Cockpit Quick Access Simulators
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            id="quick-demo-login"
            onClick={() => handleQuickLogin("demo")}
            className="bg-slate-900 border border-slate-800 hover:border-slate-700 hover:bg-slate-850 p-2.5 rounded-xl text-left outline-none"
          >
            <p className="text-[10px] font-bold text-white">Guest Cabin</p>
            <p className="text-[9px] text-slate-500 font-mono mt-0.5">demo / demo123</p>
          </button>
          
          <button
            id="quick-admin-login"
            onClick={() => handleQuickLogin("admin")}
            className="bg-slate-900 border border-slate-800 hover:border-slate-700 hover:bg-slate-850 p-2.5 rounded-xl text-left outline-none"
          >
            <p className="text-[10px] font-bold text-rose-400">Director Bridge</p>
            <p className="text-[9px] text-slate-500 font-mono mt-0.5">admin / admin123</p>
          </button>
        </div>
      </div>
    </div>
  );
};
export default AuthModal;
