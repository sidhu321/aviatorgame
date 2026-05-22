import React, { useState, useEffect } from "react";
import { User, Transaction } from "../types";
import { 
  getAdminUsersList, 
  adjustBalanceAdmin, 
  toggleUserBanAdmin, 
  getAdminAnalytics, 
  getAdminTransactions 
} from "../services/api";
import { 
  Users, ShieldAlert, Sparkles, TrendingUp, Cpu, 
  Ban, RefreshCcw, DollarSign, Wallet, Activity, Search
} from "lucide-react";

interface AdminPanelProps {
  onRefreshBalance: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ onRefreshBalance }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // States for adjustments
  const [selectedUserForBalance, setSelectedUserForBalance] = useState<string | null>(null);
  const [balanceAdjustmentAmount, setBalanceAdjustmentAmount] = useState<string>("");

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const usersRes = await getAdminUsersList();
      const anaRes = await getAdminAnalytics();
      const txRes = await getAdminTransactions();
      
      setUsers(usersRes.users);
      setAnalytics(anaRes.analytics);
      setTransactions(txRes.transactions);
    } catch (err: any) {
      setError(err.message || "Failed to load administrative metadata.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAdjustBalance = async (userId: string) => {
    const amt = parseFloat(balanceAdjustmentAmount);
    if (isNaN(amt)) {
      alert("Please specify a valid balance number!");
      return;
    }

    try {
      await adjustBalanceAdmin(userId, amt);
      setSelectedUserForBalance(null);
      setBalanceAdjustmentAmount("");
      
      // Refresh
      await fetchData();
      onRefreshBalance();
    } catch (err: any) {
      alert(err.message || "Failed to adjust balance.");
    }
  };

  const handleToggleBan = async (userId: string, currentBanStatus: boolean) => {
    const confirmation = window.confirm(
      `Are you sure you want to ${currentBanStatus ? "unban" : "ban"} this user?`
    );
    if (!confirmation) return;

    try {
      await toggleUserBanAdmin(userId, !currentBanStatus);
      await fetchData();
    } catch (err: any) {
      alert(err.message || "Failed to adjust ban status.");
    }
  };

  const filteredUsers = users.filter((u) =>
    u.username.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-900/40 border border-slate-800 p-5 rounded-2xl">
        <div>
          <h2 className="text-xl font-display font-black tracking-tight flex items-center gap-2 text-rose-500">
            <Cpu className="w-5 h-5" /> Admin Management Terminal
          </h2>
          <p className="text-xs text-slate-400 mt-1">Audit transactions, tune virtual assets, and toggle account permissions across the platform.</p>
        </div>
        <button
          id="admin-btn-refresh"
          onClick={fetchData}
          disabled={loading}
          className="bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-semibold px-4 py-2 rounded-xl flex items-center justify-center gap-2 transition-colors shrink-0 outline-none"
        >
          <RefreshCcw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh Diagnostic Data
        </button>
      </div>

      {error && (
        <div className="bg-rose-950/20 border border-rose-500/20 text-rose-300 text-xs rounded-xl p-4">
          Error: {error}
        </div>
      )}

      {/* Stats Board */}
      {analytics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl flex flex-col justify-between">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-cyan-400" /> Platform Population
            </span>
            <div className="mt-2.5">
              <p className="text-2xl font-display font-bold text-white">{analytics.totalUsers}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Active user accounts</p>
            </div>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl flex flex-col justify-between">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5 text-amber-500" /> VC In Circulation
            </span>
            <div className="mt-2.5">
              <p className="text-2xl font-display font-bold text-amber-500">
                {analytics.totalVirtualCoinsInCirculation?.toLocaleString()}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">Distributed virtual bankroll</p>
            </div>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl flex flex-col justify-between">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> Volume Traded
            </span>
            <div className="mt-2.5">
              <p className="text-2xl font-display font-bold text-emerald-400">
                {analytics.totalCoinsWagered?.toLocaleString()} <span className="text-[10px] text-slate-400">VC</span>
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">Cumulative wagers placed</p>
            </div>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl flex flex-col justify-between">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-500" /> Banned Roster
            </span>
            <div className="mt-2.5">
              <p className="text-2xl font-display font-bold text-rose-500">{analytics.bannedCount}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Restricted users isolated</p>
            </div>
          </div>
        </div>
      )}

      {/* Content Columns: Left (User list) / Right (Transactional Log ledger) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* User Manager Grid */}
        <div className="lg:col-span-7 bg-slate-900/60 border border-slate-800 rounded-2xl flex flex-col h-[480px]">
          <div className="px-4 py-3.5 border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Users className="w-4 h-4 text-cyan-400" /> User Accounts ({filteredUsers.length})
            </h3>
            
            {/* Search */}
            <div className="relative w-full sm:w-48">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                id="admin-search-users"
                type="text"
                placeholder="Search user..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-950 border border-slate-850 pl-8 pr-3 py-1.5 text-xs rounded-xl focus:outline-none focus:border-cyan-400 text-white"
              />
            </div>
          </div>

          {/* User List scroll */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {filteredUsers.length === 0 ? (
              <p className="text-center text-slate-500 text-xs py-10">No users found matching search criteria.</p>
            ) : (
              filteredUsers.map((user) => (
                <div 
                  key={user.id}
                  className="bg-slate-950 border border-slate-850/60 p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-200 truncate">{user.username}</span>
                      {user.role === "admin" && (
                        <span className="bg-rose-500/10 text-rose-400 text-[9px] px-1 rounded border border-rose-500/20 uppercase font-semibold">Admin</span>
                      )}
                      {user.isBanned && (
                        <span className="bg-rose-500 text-white text-[9px] px-1 rounded uppercase font-bold">Banned</span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-500 font-mono mt-1">ID: {user.id}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">Joined: {new Date(user.createdAt).toLocaleDateString()}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right mr-2 font-mono">
                      <p className="font-extrabold text-amber-500">{user.balance.toLocaleString()} VC</p>
                      <p className="text-[9px] text-slate-500">current balance</p>
                    </div>

                    {user.role !== "admin" && (
                      <div className="flex items-center gap-1">
                        {selectedUserForBalance === user.id ? (
                          <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 p-1.5 rounded-xl">
                            <input
                              id={`input-adj-val-${user.id}`}
                              type="number"
                              placeholder="New Balance..."
                              value={balanceAdjustmentAmount}
                              onChange={(e) => setBalanceAdjustmentAmount(e.target.value)}
                              className="w-24 bg-slate-950 text-white text-xs py-1 px-1.5 rounded focus:outline-none"
                            />
                            <button
                              id={`btn-adj-save-${user.id}`}
                              onClick={() => handleAdjustBalance(user.id)}
                              className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold px-2 py-1 rounded text-[10px]"
                            >
                              Save
                            </button>
                            <button
                              id={`btn-adj-cancel-${user.id}`}
                              onClick={() => setSelectedUserForBalance(null)}
                              className="text-slate-400 hover:text-white px-1.5 text-[10px]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              id={`btn-trigger-adj-${user.id}`}
                              onClick={() => {
                                setSelectedUserForBalance(user.id);
                                setBalanceAdjustmentAmount(user.balance.toString());
                              }}
                              className="bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 px-2 py-1.5 rounded-lg font-semibold flex items-center gap-1 text-[10px] transition-colors"
                            >
                              Edit Balance
                            </button>
                            <button
                              id={`btn-trigger-ban-${user.id}`}
                              onClick={() => handleToggleBan(user.id, user.isBanned)}
                              className={`p-1.5 rounded-lg border transition-colors ${
                                user.isBanned
                                  ? "bg-emerald-950/20 border-emerald-500/20 text-emerald-400 hover:bg-emerald-950/40"
                                  : "bg-rose-950/20 border-rose-500/20 text-rose-400 hover:bg-rose-950/40"
                              }`}
                              title={user.isBanned ? "Unban User" : "Ban User"}
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Transaction Ledger */}
        <div className="lg:col-span-5 bg-slate-900/60 border border-slate-800 rounded-2xl flex flex-col h-[480px]">
          <div className="px-4 py-3.5 border-b border-slate-800/80">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400 animate-pulse" /> Transaction Audit Ledger
            </h3>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2 font-mono">
            {transactions.length === 0 ? (
              <p className="text-center text-slate-500 text-xs py-10">No security audit logs recorded yet.</p>
            ) : (
              transactions.map((tx) => {
                const isDeposit = tx.type === "deposit";
                const isWin = tx.type === "win";
                const isBet = tx.type === "bet";
                const isAdjustment = tx.type === "admin_adjustment";

                return (
                  <div 
                    key={tx.id}
                    className="bg-slate-950 p-2.5 rounded-lg border border-slate-850/50 flex flex-col space-y-0.5 text-[10px]"
                  >
                    <div className="flex items-center justify-between">
                      <span className={`font-bold uppercase ${
                        isWin ? "text-emerald-400" :
                        isBet ? "text-slate-400" :
                        isDeposit ? "text-cyan-400" :
                        "text-amber-500"
                      }`}>
                        {tx.type}
                      </span>
                      <span className="text-[9px] text-slate-500">
                        {new Date(tx.timestamp).toLocaleTimeString()}
                      </span>
                    </div>

                    <div className="flex justify-between text-slate-300">
                      <span>Amount:</span>
                      <span className={`font-bold ${tx.amount > 0 ? "text-emerald-400" : "text-slate-400"}`}>
                        {tx.amount > 0 ? `+${tx.amount}` : tx.amount} VC
                      </span>
                    </div>

                    <div className="flex justify-between text-slate-500 text-[9px]">
                      <span>User ID:</span>
                      <span className="truncate max-w-[120px]">{tx.userId}</span>
                    </div>

                    <div className="flex justify-between text-slate-500 text-[9px]">
                      <span>Post-Balance:</span>
                      <span>{tx.balanceAfter} VC</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
export default AdminPanel;
