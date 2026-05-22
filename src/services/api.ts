import { User, Transaction } from "../types";

const API_BASE = "/api";

function getHeaders(): HeadersInit {
  const token = localStorage.getItem("aviator_jwt_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

export async function registerUser(username: string, passwordPlainText: string) {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: passwordPlainText })
  });
  
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to register account.");
  }
  
  localStorage.setItem("aviator_jwt_token", data.token);
  return data;
}

export async function loginUser(username: string, passwordPlainText: string) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: passwordPlainText })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to log in.");
  }

  localStorage.setItem("aviator_jwt_token", data.token);
  return data;
}

export async function getUserProfile(): Promise<{ user: User }> {
  const res = await fetch(`${API_BASE}/user/profile`, {
    headers: getHeaders()
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to fetch profile.");
  }
  return data;
}

export async function claimFaucet(): Promise<{ success: boolean; balance: number; claimed: number }> {
  const res = await fetch(`${API_BASE}/user/faucet`, {
    method: "POST",
    headers: getHeaders()
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to claim free coins.");
  }
  return data;
}

export async function getTransactionHistory(): Promise<{ transactions: Transaction[] }> {
  const res = await fetch(`${API_BASE}/user/transactions`, {
    headers: getHeaders()
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to fetch transactions.");
  }
  return data;
}

// --- Admin Endpoints ---
export async function getAdminUsersList(): Promise<{ users: User[] }> {
  const res = await fetch(`${API_BASE}/admin/users`, {
    headers: getHeaders()
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Unauthorized Admin access.");
  }
  return data;
}

export async function adjustBalanceAdmin(userId: string, amount: number): Promise<{ success: boolean; balance: number }> {
  const res = await fetch(`${API_BASE}/admin/users/${userId}/balance`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ amount })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to adjust balance.");
  }
  return data;
}

export async function toggleUserBanAdmin(userId: string, isBanned: boolean): Promise<{ success: boolean; user: User }> {
  const res = await fetch(`${API_BASE}/admin/users/${userId}/ban`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ isBanned })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to update ban status.");
  }
  return data;
}

export async function getAdminAnalytics(): Promise<{ analytics: any }> {
  const res = await fetch(`${API_BASE}/admin/analytics`, {
    headers: getHeaders()
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to retrieve analytics.");
  }
  return data;
}

export async function getAdminTransactions(): Promise<{ transactions: Transaction[] }> {
  const res = await fetch(`${API_BASE}/admin/transactions`, {
    headers: getHeaders()
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to retrieve logs.");
  }
  return data;
}
