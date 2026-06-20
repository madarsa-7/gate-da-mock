"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  History as HistoryIcon,
  Clock,
  Target,
  Award,
  Eye,
  RefreshCw,
  Trash2,
  Download,
  ArrowUpDown,
} from "lucide-react";
import { getAllAttempts, db } from "@/lib/db";
import { formatDate, formatTime, downloadFile } from "@/lib/utils";
import type { TestAttempt } from "@/types";

type SortField = "date" | "score" | "accuracy" | "time";

export default function HistoryPage() {
  const [attempts, setAttempts] = useState<TestAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortAsc, setSortAsc] = useState(false);

  useEffect(() => {
    loadAttempts();
  }, []);

  async function loadAttempts() {
    try {
      const all = await getAllAttempts();
      setAttempts(all.filter((a) => a.status === "completed"));
    } catch {
      // DB not ready
    }
    setLoading(false);
  }

  async function handleDelete(id: string) {
    if (confirm("Delete this attempt? This cannot be undone.")) {
      await db.attempts.delete(id);
      loadAttempts();
    }
  }

  function handleExport() {
    const csv = [
      ["Test Name", "Date", "Score", "Total Marks", "Accuracy", "Percentile", "Time Taken"].join(","),
      ...sortedAttempts.map((a) =>
        [
          `"${a.testName}"`,
          a.completedAt ? new Date(a.completedAt).toLocaleDateString() : "",
          a.score?.toFixed(2) || "0",
          a.totalMarks || "0",
          `${a.accuracy?.toFixed(1) || 0}%`,
          a.percentile?.toFixed(1) || "0",
          a.startedAt && a.completedAt
            ? formatTime(Math.round((new Date(a.completedAt).getTime() - new Date(a.startedAt).getTime()) / 1000))
            : "",
        ].join(",")
      ),
    ].join("\n");
    downloadFile(csv, "gate-da-test-history.csv", "text/csv");
  }

  const sortedAttempts = [...attempts].sort((a, b) => {
    let va: number, vb: number;
    switch (sortField) {
      case "score":
        va = a.score || 0;
        vb = b.score || 0;
        break;
      case "accuracy":
        va = a.accuracy || 0;
        vb = b.accuracy || 0;
        break;
      case "time":
        va = a.completedAt
          ? new Date(a.completedAt).getTime() - new Date(a.startedAt).getTime()
          : 0;
        vb = b.completedAt
          ? new Date(b.completedAt).getTime() - new Date(b.startedAt).getTime()
          : 0;
        break;
      default:
        va = new Date(a.startedAt).getTime();
        vb = new Date(b.startedAt).getTime();
    }
    return sortAsc ? va - vb : vb - va;
  });

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortAsc(!sortAsc);
    else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="w-12 h-12 rounded-full border-4 border-[var(--color-primary)] border-t-transparent animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold mb-1 flex items-center gap-2">
            <HistoryIcon size={24} /> My Test History
          </h1>
          <p className="text-[var(--color-muted-foreground)]">
            {attempts.length} tests completed
          </p>
        </div>
        {attempts.length > 0 && (
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-muted)] hover:bg-[var(--color-primary)] hover:text-white transition-all text-sm font-medium"
          >
            <Download size={16} /> Export CSV
          </button>
        )}
      </div>

      {attempts.length === 0 ? (
        <div className="glass-card p-12 rounded-xl text-center">
          <HistoryIcon size={40} className="mx-auto mb-3 text-[var(--color-muted-foreground)]" />
          <h3 className="text-lg font-semibold mb-2">No Tests Completed Yet</h3>
          <p className="text-[var(--color-muted-foreground)] mb-4">
            Take your first mock test to see your history here.
          </p>
          <Link
            href="/tests/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-[var(--color-primary)] text-white rounded-xl font-semibold hover:opacity-90 transition-all"
          >
            Take a Test
          </Link>
        </div>
      ) : (
        <div className="glass-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[var(--color-muted)]">
                  <th className="text-left p-3 font-semibold">Test Name</th>
                  <th
                    className="p-3 font-semibold cursor-pointer hover:text-[var(--color-primary)] transition-colors"
                    onClick={() => toggleSort("date")}
                  >
                    <div className="flex items-center justify-center gap-1">
                      Date <ArrowUpDown size={12} />
                    </div>
                  </th>
                  <th
                    className="p-3 font-semibold cursor-pointer hover:text-[var(--color-primary)] transition-colors"
                    onClick={() => toggleSort("score")}
                  >
                    <div className="flex items-center justify-center gap-1">
                      Score <ArrowUpDown size={12} />
                    </div>
                  </th>
                  <th className="p-3 font-semibold">Percentile</th>
                  <th
                    className="p-3 font-semibold cursor-pointer hover:text-[var(--color-primary)] transition-colors"
                    onClick={() => toggleSort("accuracy")}
                  >
                    <div className="flex items-center justify-center gap-1">
                      Accuracy <ArrowUpDown size={12} />
                    </div>
                  </th>
                  <th
                    className="p-3 font-semibold cursor-pointer hover:text-[var(--color-primary)] transition-colors"
                    onClick={() => toggleSort("time")}
                  >
                    <div className="flex items-center justify-center gap-1">
                      Time <ArrowUpDown size={12} />
                    </div>
                  </th>
                  <th className="p-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedAttempts.map((att) => {
                  const timeTaken = att.completedAt
                    ? Math.round(
                        (new Date(att.completedAt).getTime() -
                          new Date(att.startedAt).getTime()) /
                          1000
                      )
                    : 0;
                  const pct = att.totalMarks
                    ? ((att.score || 0) / att.totalMarks) * 100
                    : 0;

                  return (
                    <tr
                      key={att.id}
                      className="border-t border-[var(--color-border)] hover:bg-[var(--color-muted)] transition-colors"
                    >
                      <td className="p-3 font-medium">{att.testName}</td>
                      <td className="p-3 text-center text-[var(--color-muted-foreground)]">
                        {formatDate(att.startedAt)}
                      </td>
                      <td className="p-3 text-center">
                        <span className="font-semibold">{att.score?.toFixed(1)}</span>
                        <span className="text-[var(--color-muted-foreground)]"> / {att.totalMarks}</span>
                      </td>
                      <td className="p-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            (att.percentile || 0) >= 90
                              ? "bg-emerald-500/20 text-emerald-400"
                              : (att.percentile || 0) >= 70
                              ? "bg-blue-500/20 text-blue-400"
                              : "bg-amber-500/20 text-amber-400"
                          }`}
                        >
                          {att.percentile?.toFixed(1)}
                        </span>
                      </td>
                      <td className="p-3 text-center">{att.accuracy?.toFixed(1)}%</td>
                      <td className="p-3 text-center text-[var(--color-muted-foreground)] font-mono text-xs">
                        {formatTime(timeTaken)}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-center gap-1">
                          <Link
                            href={`/review/${att.id}/`}
                            className="p-2 rounded-lg hover:bg-[var(--color-primary)]/20 text-[var(--color-primary)] transition-all"
                            title="Review"
                          >
                            <Eye size={16} />
                          </Link>
                          <Link
                            href={`/exam/${att.testId}/`}
                            className="p-2 rounded-lg hover:bg-emerald-500/20 text-emerald-400 transition-all"
                            title="Reattempt"
                          >
                            <RefreshCw size={16} />
                          </Link>
                          <button
                            onClick={() => handleDelete(att.id)}
                            className="p-2 rounded-lg hover:bg-red-500/20 text-red-400 transition-all"
                            title="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
