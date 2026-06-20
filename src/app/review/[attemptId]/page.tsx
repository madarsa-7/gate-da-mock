"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  Target,
  Clock,
  TrendingUp,
  CheckCircle2,
  XCircle,
  Minus,
  Eye,
  Filter,
  ChevronLeft,
  ChevronRight,
  BarChart3,
  Home,
} from "lucide-react";
import { db, getAttempt } from "@/lib/db";
import { formatTime, getSubjectColor, getGradeFromPercentage } from "@/lib/utils";
import { estimateRank } from "@/lib/scoring";
import type { Question, TestAttempt } from "@/types";
import LatexRenderer from "@/components/LatexRenderer";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

type ViewFilter = "all" | "correct" | "wrong" | "unattempted" | "marked";

export default function ReviewPage() {
  const params = useParams();
  const router = useRouter();
  const attemptId = params.attemptId as string;

  const [attempt, setAttempt] = useState<TestAttempt | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"results" | "review">("results");
  const [reviewIndex, setReviewIndex] = useState(0);
  const [filter, setFilter] = useState<ViewFilter>("all");

  useEffect(() => {
    async function load() {
      try {
        const att = await getAttempt(attemptId);
        if (!att) {
          router.push("/history/");
          return;
        }
        setAttempt(att);

        const qIds = Object.keys(att.responses);
        const qs = (await db.questions.bulkGet(qIds)).filter(Boolean) as Question[];
        setQuestions(qs);
      } catch {
        console.error("Failed to load attempt");
      }
      setLoading(false);
    }
    load();
  }, [attemptId, router]);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-screen">
        <div className="w-12 h-12 rounded-full border-4 border-[var(--color-primary)] border-t-transparent animate-spin"></div>
      </div>
    );
  }

  if (!attempt) return null;

  // Compute stats
  const responses = Object.values(attempt.responses);
  const answered = responses.filter(
    (r) => r.selectedAnswer !== null &&
      (!Array.isArray(r.selectedAnswer) || r.selectedAnswer.length > 0)
  );
  const correct = responses.filter((r) => r.isCorrect);
  const wrong = answered.filter((r) => !r.isCorrect);
  const unattempted = responses.filter(
    (r) => r.selectedAnswer === null ||
      (Array.isArray(r.selectedAnswer) && r.selectedAnswer.length === 0)
  );

  const percentage = attempt.totalMarks ? (attempt.score! / attempt.totalMarks) * 100 : 0;
  const grade = getGradeFromPercentage(percentage);
  const rank = attempt.percentile ? estimateRank(attempt.percentile) : 0;

  const timeTaken = attempt.completedAt && attempt.startedAt
    ? Math.round((new Date(attempt.completedAt).getTime() - new Date(attempt.startedAt).getTime()) / 1000)
    : 0;

  // Subject chart data
  const subjectData = attempt.subjectScores
    ? Object.values(attempt.subjectScores).map((ss) => ({
        name: ss.subject.length > 15 ? ss.subject.substring(0, 12) + "..." : ss.subject,
        fullName: ss.subject,
        score: ss.score,
        maxMarks: ss.maxMarks,
        accuracy: Math.round(ss.accuracy),
      }))
    : [];

  // Pie chart data
  const pieData = [
    { name: "Correct", value: correct.length, color: "#22c55e" },
    { name: "Wrong", value: wrong.length, color: "#ef4444" },
    { name: "Unattempted", value: unattempted.length, color: "#6b7280" },
  ];

  // Filtered questions for review
  const filteredQuestions = questions.filter((q) => {
    const r = attempt.responses[q.id];
    if (!r) return false;
    switch (filter) {
      case "correct": return r.isCorrect;
      case "wrong": return r.selectedAnswer !== null && !r.isCorrect;
      case "unattempted": return r.selectedAnswer === null;
      case "marked": return r.status === "marked_for_review" || r.status === "answered_and_marked";
      default: return true;
    }
  });

  const currentReviewQ = filteredQuestions[reviewIndex];
  const currentReviewR = currentReviewQ ? attempt.responses[currentReviewQ.id] : null;

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/history/"
            className="p-2 rounded-lg hover:bg-[var(--color-muted)] transition-colors"
          >
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold">{attempt.testName}</h1>
            <p className="text-sm text-[var(--color-muted-foreground)]">
              Test Results & Review
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab("results")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "results"
                ? "bg-[var(--color-primary)] text-white"
                : "bg-[var(--color-muted)] hover:bg-[var(--color-primary)]/20"
            }`}
          >
            <BarChart3 size={16} className="inline mr-1" /> Results
          </button>
          <button
            onClick={() => setActiveTab("review")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "review"
                ? "bg-[var(--color-primary)] text-white"
                : "bg-[var(--color-muted)] hover:bg-[var(--color-primary)]/20"
            }`}
          >
            <Eye size={16} className="inline mr-1" /> Review
          </button>
        </div>
      </div>

      {/* ===== RESULTS TAB ===== */}
      {activeTab === "results" && (
        <div className="space-y-6">
          {/* Score Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {[
              {
                label: "Score",
                value: `${attempt.score?.toFixed(1)} / ${attempt.totalMarks}`,
                icon: Award,
                color: "text-amber-400",
                bgColor: "bg-amber-500/10",
              },
              {
                label: "Accuracy",
                value: `${attempt.accuracy?.toFixed(1)}%`,
                icon: Target,
                color: "text-emerald-400",
                bgColor: "bg-emerald-500/10",
              },
              {
                label: "Percentile",
                value: `${attempt.percentile?.toFixed(1)}`,
                icon: TrendingUp,
                color: "text-blue-400",
                bgColor: "bg-blue-500/10",
              },
              {
                label: "Rank Est.",
                value: `~${rank}`,
                icon: Award,
                color: "text-purple-400",
                bgColor: "bg-purple-500/10",
              },
              {
                label: "Time Taken",
                value: formatTime(timeTaken),
                icon: Clock,
                color: "text-cyan-400",
                bgColor: "bg-cyan-500/10",
              },
            ].map((card) => (
              <div key={card.label} className="glass-card p-4 rounded-xl count-up">
                <div className={`w-10 h-10 rounded-xl ${card.bgColor} flex items-center justify-center mb-3`}>
                  <card.icon size={20} className={card.color} />
                </div>
                <p className="text-xl font-bold">{card.value}</p>
                <p className="text-sm text-[var(--color-muted-foreground)]">{card.label}</p>
              </div>
            ))}
          </div>

          {/* Grade */}
          <div className="glass-card p-6 rounded-xl text-center glow">
            <p className="text-sm text-[var(--color-muted-foreground)] mb-2">Overall Grade</p>
            <p className="text-6xl font-bold mb-2" style={{ color: grade.color }}>
              {grade.grade}
            </p>
            <p className="text-lg">{percentage.toFixed(1)}%</p>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Pie Chart */}
            <div className="glass-card p-5 rounded-xl">
              <h3 className="font-semibold mb-4">Question Breakdown</h3>
              <div className="h-64 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      dataKey="value"
                      label={({ name, value }) => `${name}: ${value}`}
                    >
                      {pieData.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-4 mt-2">
                {pieData.map((d) => (
                  <div key={d.name} className="flex items-center gap-1.5 text-sm">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }}></div>
                    {d.name}: {d.value}
                  </div>
                ))}
              </div>
            </div>

            {/* Subject Bar Chart */}
            <div className="glass-card p-5 rounded-xl">
              <h3 className="font-semibold mb-4">Subject-wise Score</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={subjectData} layout="vertical">
                    <XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 12 }} />
                    <YAxis dataKey="name" type="category" tick={{ fill: "#94a3b8", fontSize: 11 }} width={100} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: 8 }}
                      labelStyle={{ color: "#f1f5f9" }}
                    />
                    <Bar dataKey="score" fill="#6366f1" radius={[0, 4, 4, 0]} name="Score" />
                    <Bar dataKey="maxMarks" fill="#334155" radius={[0, 4, 4, 0]} name="Max" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Subject Table */}
          {attempt.subjectScores && (
            <div className="glass-card rounded-xl overflow-hidden">
              <div className="p-4 border-b border-[var(--color-border)]">
                <h3 className="font-semibold">Detailed Subject Analysis</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[var(--color-muted)]">
                      <th className="text-left p-3 font-semibold">Subject</th>
                      <th className="p-3 font-semibold">Total</th>
                      <th className="p-3 font-semibold">Attempted</th>
                      <th className="p-3 font-semibold text-emerald-400">Correct</th>
                      <th className="p-3 font-semibold text-red-400">Wrong</th>
                      <th className="p-3 font-semibold">Score</th>
                      <th className="p-3 font-semibold">Accuracy</th>
                      <th className="p-3 font-semibold">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.values(attempt.subjectScores).map((ss) => (
                      <tr key={ss.subject} className="border-t border-[var(--color-border)] hover:bg-[var(--color-muted)]">
                        <td className="p-3 font-medium">{ss.subject}</td>
                        <td className="p-3 text-center">{ss.totalQuestions}</td>
                        <td className="p-3 text-center">{ss.attempted}</td>
                        <td className="p-3 text-center text-emerald-400">{ss.correct}</td>
                        <td className="p-3 text-center text-red-400">{ss.wrong}</td>
                        <td className="p-3 text-center font-semibold">
                          {ss.score.toFixed(1)} / {ss.maxMarks}
                        </td>
                        <td className="p-3 text-center">{ss.accuracy.toFixed(1)}%</td>
                        <td className="p-3 text-center text-[var(--color-muted-foreground)]">
                          {formatTime(ss.timeSpentSeconds)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-center gap-4">
            <Link
              href="/history/"
              className="flex items-center gap-2 px-6 py-3 rounded-xl border border-[var(--color-border)] hover:bg-[var(--color-muted)] transition-all font-medium"
            >
              <Home size={18} /> Test History
            </Link>
            <button
              onClick={() => setActiveTab("review")}
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--color-primary)] text-white hover:opacity-90 transition-all font-medium"
            >
              <Eye size={18} /> Review Solutions
            </button>
          </div>
        </div>
      )}

      {/* ===== REVIEW TAB ===== */}
      {activeTab === "review" && (
        <div className="space-y-4">
          {/* Filter */}
          <div className="glass-card p-4 rounded-xl flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <Filter size={16} className="text-[var(--color-muted-foreground)]" />
              {[
                { value: "all", label: "All", count: questions.length },
                { value: "correct", label: "Correct", count: correct.length },
                { value: "wrong", label: "Wrong", count: wrong.length },
                { value: "unattempted", label: "Unattempted", count: unattempted.length },
              ].map((f) => (
                <button
                  key={f.value}
                  onClick={() => { setFilter(f.value as ViewFilter); setReviewIndex(0); }}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    filter === f.value
                      ? "bg-[var(--color-primary)] text-white"
                      : "bg-[var(--color-muted)] hover:bg-[var(--color-primary)]/20"
                  }`}
                >
                  {f.label} ({f.count})
                </button>
              ))}
            </div>
            <span className="text-sm text-[var(--color-muted-foreground)]">
              {reviewIndex + 1} / {filteredQuestions.length}
            </span>
          </div>

          {/* Question Review */}
          {currentReviewQ && currentReviewR && (
            <div className="glass-card p-6 rounded-xl space-y-6 slide-in">
              {/* Question header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {currentReviewR.isCorrect ? (
                    <CheckCircle2 size={24} className="text-emerald-400" />
                  ) : currentReviewR.selectedAnswer !== null ? (
                    <XCircle size={24} className="text-red-400" />
                  ) : (
                    <Minus size={24} className="text-gray-400" />
                  )}
                  <div>
                    <span className="text-sm text-[var(--color-primary)] font-semibold">
                      {currentReviewQ.type} • {currentReviewQ.marks} Mark{currentReviewQ.marks > 1 ? "s" : ""}
                    </span>
                    <span className="text-sm text-[var(--color-muted-foreground)] ml-2">
                      {currentReviewQ.subject} — {currentReviewQ.topic}
                    </span>
                  </div>
                </div>
                <span className="font-semibold">
                  {currentReviewR.marksObtained !== undefined
                    ? `${currentReviewR.marksObtained > 0 ? "+" : ""}${currentReviewR.marksObtained.toFixed(2)}`
                    : "0"} marks
                </span>
              </div>

              {/* Question */}
              <div className="text-base leading-relaxed">
                <LatexRenderer content={currentReviewQ.question} />
              </div>

              {/* Options with correct/wrong highlighting */}
              {currentReviewQ.options && (
                <div className="space-y-2">
                  {currentReviewQ.options.map((option, oi) => {
                    const isCorrectOption =
                      String(currentReviewQ.answer) === option ||
                      (Array.isArray(currentReviewQ.answer) &&
                        currentReviewQ.answer.includes(option));
                    const isSelected =
                      currentReviewR.selectedAnswer === option ||
                      (Array.isArray(currentReviewR.selectedAnswer) &&
                        currentReviewR.selectedAnswer.includes(option));

                    return (
                      <div
                        key={oi}
                        className={`p-4 rounded-lg border flex items-start gap-3 ${
                          isCorrectOption
                            ? "border-emerald-500/40 bg-emerald-500/10"
                            : isSelected
                            ? "border-red-500/40 bg-red-500/10"
                            : "border-[var(--color-border)]"
                        }`}
                      >
                        <div className="shrink-0 mt-0.5">
                          {isCorrectOption && <CheckCircle2 size={18} className="text-emerald-400" />}
                          {isSelected && !isCorrectOption && <XCircle size={18} className="text-red-400" />}
                          {!isCorrectOption && !isSelected && (
                            <div className="w-[18px] h-[18px] rounded-full border border-[var(--color-border)]"></div>
                          )}
                        </div>
                        <span className="font-semibold text-[var(--color-muted-foreground)] mr-1">
                          {String.fromCharCode(65 + oi)}.
                        </span>
                        <LatexRenderer content={option} />
                      </div>
                    );
                  })}
                </div>
              )}

              {/* NAT answer comparison */}
              {currentReviewQ.type === "NAT" && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-[var(--color-muted)]">
                    <p className="text-xs text-[var(--color-muted-foreground)] mb-1">Your Answer</p>
                    <p className="text-lg font-mono font-semibold">
                      {currentReviewR.selectedAnswer !== null
                        ? String(currentReviewR.selectedAnswer)
                        : "Not attempted"}
                    </p>
                  </div>
                  <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                    <p className="text-xs text-emerald-400 mb-1">Correct Answer</p>
                    <p className="text-lg font-mono font-semibold text-emerald-400">
                      {String(currentReviewQ.answer)}
                    </p>
                  </div>
                </div>
              )}

              {/* Explanation */}
              {currentReviewQ.explanation && (
                <div className="p-4 rounded-lg bg-blue-500/10 border border-blue-500/20">
                  <p className="text-xs font-semibold text-blue-400 mb-2">Explanation</p>
                  <div className="text-sm leading-relaxed">
                    <LatexRenderer content={currentReviewQ.explanation} />
                  </div>
                </div>
              )}

              {/* Navigation */}
              <div className="flex items-center justify-between pt-4 border-t border-[var(--color-border)]">
                <button
                  onClick={() => setReviewIndex(Math.max(0, reviewIndex - 1))}
                  disabled={reviewIndex === 0}
                  className="flex items-center gap-1 px-4 py-2 rounded-lg text-sm font-medium bg-[var(--color-muted)] hover:bg-[var(--color-primary)]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  <ChevronLeft size={16} /> Previous
                </button>
                <span className="text-sm text-[var(--color-muted-foreground)]">
                  Time spent: {formatTime(currentReviewR.timeSpentSeconds)}
                </span>
                <button
                  onClick={() =>
                    setReviewIndex(Math.min(filteredQuestions.length - 1, reviewIndex + 1))
                  }
                  disabled={reviewIndex === filteredQuestions.length - 1}
                  className="flex items-center gap-1 px-4 py-2 rounded-lg text-sm font-medium bg-[var(--color-muted)] hover:bg-[var(--color-primary)]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  Next <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}

          {filteredQuestions.length === 0 && (
            <div className="glass-card p-12 rounded-xl text-center">
              <p className="text-[var(--color-muted-foreground)]">
                No questions match the selected filter.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
