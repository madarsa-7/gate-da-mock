import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

export function formatTime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${hrs.toString().padStart(2, "0")}:${mins
    .toString()
    .padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(dateString: string): string {
  return new Date(dateString).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function downloadFile(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function getSubjectColor(subject: string): string {
  const colors: Record<string, string> = {
    "Engineering Mathematics": "#6366f1",
    "Programming & Data Structures": "#8b5cf6",
    "Database Management": "#ec4899",
    "Machine Learning": "#14b8a6",
    "Artificial Intelligence": "#f59e0b",
    "Data Science": "#3b82f6",
    "Python Programming": "#22c55e",
    Aptitude: "#ef4444",
  };
  return colors[subject] || "#6b7280";
}

export function getGradeFromPercentage(pct: number): { grade: string; color: string } {
  if (pct >= 90) return { grade: "A+", color: "#22c55e" };
  if (pct >= 80) return { grade: "A", color: "#10b981" };
  if (pct >= 70) return { grade: "B+", color: "#3b82f6" };
  if (pct >= 60) return { grade: "B", color: "#6366f1" };
  if (pct >= 50) return { grade: "C", color: "#f59e0b" };
  if (pct >= 40) return { grade: "D", color: "#ef4444" };
  return { grade: "F", color: "#dc2626" };
}
