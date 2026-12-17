import { useSyncExternalStore } from "react";
import { Employee } from "./types";

const SESSION_KEY = "crystal_people_session_v1";
const SESSION_EVENT = "crystal-session-change";
let cachedRawSession: string | null | undefined = undefined;
let cachedParsedSession: Employee | null = null;

/**
 * Fallback roster matching supabase/schema.sql so the login screen
 * remains inspectable even before Supabase env vars are populated.
 */
export const HARDCODED_ROSTER: Employee[] = [
  { id: "mgr-01", name: "Vikram Mehta", email: "vikram.mehta@crystalgroup.in", role: "manager", department: "Leadership", title: "Team Manager", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-01", name: "Aarav Sharma", email: "aarav.sharma@crystalgroup.in", role: "employee", department: "Engineering", title: "Frontend Engineer", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-02", name: "Priya Nair", email: "priya.nair@crystalgroup.in", role: "employee", department: "Engineering", title: "Backend Engineer", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-03", name: "Rohan Verma", email: "rohan.verma@crystalgroup.in", role: "employee", department: "Engineering", title: "Full Stack Engineer", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-04", name: "Ananya Iyer", email: "ananya.iyer@crystalgroup.in", role: "employee", department: "Product", title: "Product Analyst", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-05", name: "Kabir Malhotra", email: "kabir.malhotra@crystalgroup.in", role: "employee", department: "Design", title: "UI/UX Designer", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-06", name: "Sneha Kulkarni", email: "sneha.kulkarni@crystalgroup.in", role: "employee", department: "Engineering", title: "QA Engineer", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-07", name: "Devansh Patel", email: "devansh.patel@crystalgroup.in", role: "employee", department: "Operations", title: "Operations Specialist", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-08", name: "Meera Krishnan", email: "meera.krishnan@crystalgroup.in", role: "employee", department: "Product", title: "Associate PM", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-09", name: "Arjun Reddy", email: "arjun.reddy@crystalgroup.in", role: "employee", department: "Engineering", title: "DevOps Engineer", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-10", name: "Ishita Chatterjee", email: "ishita.chatterjee@crystalgroup.in", role: "employee", department: "Design", title: "Brand Designer", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-11", name: "Siddharth Joshi", email: "siddharth.joshi@crystalgroup.in", role: "employee", department: "Sales", title: "Account Executive", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-12", name: "Neha Kapoor", email: "neha.kapoor@crystalgroup.in", role: "employee", department: "Sales", title: "Customer Success Lead", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-13", name: "Karan Singhania", email: "karan.singhania@crystalgroup.in", role: "employee", department: "Operations", title: "Supply Coordinator", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-14", name: "Divya Menon", email: "divya.menon@crystalgroup.in", role: "employee", department: "Engineering", title: "Mobile Engineer", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-15", name: "Rahul Deshmukh", email: "rahul.deshmukh@crystalgroup.in", role: "employee", department: "Engineering", title: "Data Engineer", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-16", name: "Tanvi Bansal", email: "tanvi.bansal@crystalgroup.in", role: "employee", department: "Product", title: "Growth Analyst", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-17", name: "Nikhil Agarwal", email: "nikhil.agarwal@crystalgroup.in", role: "employee", department: "Operations", title: "Finance Associate", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-18", name: "Pooja Bhatt", email: "pooja.bhatt@crystalgroup.in", role: "employee", department: "Design", title: "Motion Designer", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-19", name: "Aditya Saxena", email: "aditya.saxena@crystalgroup.in", role: "employee", department: "Sales", title: "Business Development", created_at: "2026-09-01T00:00:00Z" },
  { id: "emp-20", name: "Riya Ghosh", email: "riya.ghosh@crystalgroup.in", role: "employee", department: "Engineering", title: "Platform Engineer", created_at: "2026-09-01T00:00:00Z" },
];

export function getStoredUser(): Employee | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Employee;
  } catch {
    return null;
  }
}

export function setStoredUser(user: Employee): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(user);
  cachedRawSession = serialized;
  cachedParsedSession = user;
  window.localStorage.setItem(SESSION_KEY, serialized);
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function clearStoredUser(): void {
  if (typeof window === "undefined") return;
  cachedRawSession = null;
  cachedParsedSession = null;
  window.localStorage.removeItem(SESSION_KEY);
  window.dispatchEvent(new Event(SESSION_EVENT));
}

function subscribeToSession(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(SESSION_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(SESSION_EVENT, handler);
  };
}

function getClientSessionSnapshot(): Employee | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(SESSION_KEY);
  if (raw === cachedRawSession) {
    return cachedParsedSession;
  }
  cachedRawSession = raw;
  if (!raw) {
    cachedParsedSession = null;
    return null;
  }
  try {
    cachedParsedSession = JSON.parse(raw) as Employee;
  } catch {
    cachedParsedSession = null;
  }
  return cachedParsedSession;
}

/**
 * Returns undefined on SSR/before hydration, null if unauthenticated,
 * or the stored Employee once hydrated on the client.
 */
export function useSessionUser(): Employee | null | undefined {
  return useSyncExternalStore(
    subscribeToSession,
    getClientSessionSnapshot,
    () => undefined
  );
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatMonthLabel(ym: string): string {
  const [yearStr, monthStr] = ym.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return ym;
  const date = new Date(Date.UTC(year, month - 1, 1));
  return date.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function getAvailableMonths(): string[] {
  const now = new Date();
  const months: string[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    months.push(ym);
  }
  return months;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}
