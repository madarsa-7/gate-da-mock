"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Upload,
  ClipboardList,
  BarChart3,
  History,
  Sparkles,
  TrendingUp,
  Target,
  Clock,
  Award,
  ArrowRight,
  Zap,
  Brain,
  Database,
  Code,
  Calculator,
  ChevronRight,
} from "lucide-react";
import { db } from "@/lib/db";
import { GATE_DA_SUBJECTS } from "@/types";

interface DashboardStats {
  totalQuestions: number;
  totalTests: number;
  totalAttempts: number;
  averageScore: number;
  bestScore: number;
  studyStreak: number;
}

export default function HomePage() {
  const [stats, setStats] = useState<DashboardStats>({
    totalQuestions: 0,
    totalTests: 0,
    totalAttempts: 0,
    averageScore: 0,
    bestScore: 0,
    studyStreak: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStats() {
      try {
        const [questions, tests, attempts] = await Promise.all([
          db.questions.count(),
          db.tests.count(),
          db.attempts.where("status").equals("completed").toArray(),
        ]);

        const scores = attempts
          .map((a) => (a.score && a.totalMarks ? (a.score / a.totalMarks) * 100 : 0))
          .filter((s) => s > 0);

        setStats({
          totalQuestions: questions,
          totalTests: tests,
          totalAttempts: attempts.length,
          averageScore: scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0,
          bestScore: scores.length > 0 ? Math.max(...scores) : 0,
          studyStreak: 0,
        });
      } catch {
        // DB not ready
      }
      setLoading(false);
    }
    loadStats();
  }, []);

  const quickActions = [
    {
      title: "Upload Questions",
      description: "Import JSON, CSV, Excel, or Markdown files",
      icon: Upload,
      href: "/upload/",
      color: "from-blue-500 to-cyan-500",
    },
    {
      title: "AI Import",
      description: "Generate questions with AI models",
      icon: Sparkles,
      href: "/ai-import/",
      color: "from-purple-500 to-pink-500",
    },
    {
      title: "Take a Test",
      description: "Start a mock test or practice session",
      icon: ClipboardList,
      href: "/tests/",
      color: "from-emerald-500 to-teal-500",
    },
    {
      title: "View Analytics",
      description: "Track your progress and performance",
      icon: BarChart3,
      href: "/analytics/",
      color: "from-orange-500 to-amber-500",
    },
  ];

  const subjects = Object.entries(GATE_DA_SUBJECTS);
  const subjectIcons: Record<string, React.ReactNode> = {
    "Engineering Mathematics": <Calculator size={20} />,
    "Programming & Data Structures": <Code size={20} />,
    "Database Management": <Database size={20} />,
    "Machine Learning": <Brain size={20} />,
    "Artificial Intelligence": <Zap size={20} />,
    "Data Science": <BarChart3 size={20} />,
    "Python Programming": <Code size={20} />,
    Aptitude: <Target size={20} />,
  };

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8 fade-in">
      {/* Hero Section */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#6366f1] via-[#8b5cf6] to-[#a855f7] p-8 md:p-12 text-white">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDI0di0yaDEyem0wLTRWMjhIMjR2LTJoMTJ6bTAtNFYyNEgyNHYtMmgxMnoiLz48L2c+PC9nPjwvc3ZnPg==')] opacity-30"></div>
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-3">
            <BookOpen size={28} />
            <span className="text-sm font-medium bg-white/20 px-3 py-1 rounded-full">
              GATE DA 2027
            </span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold mb-3">
            Mock Test Platform
          </h1>
          <p className="text-white/80 text-lg max-w-2xl mb-6">
            Practice with AI-generated questions, simulate the real GATE CBT
            experience, and track your preparation progress for Data Science &
            Artificial Intelligence.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/tests/"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white text-[#6366f1] rounded-xl font-semibold hover:bg-white/90 transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5"
            >
              Start Practice <ArrowRight size={18} />
            </Link>
            <Link
              href="/upload/"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white/15 text-white rounded-xl font-semibold hover:bg-white/25 transition-all border border-white/20"
            >
              Upload Questions <Upload size={18} />
            </Link>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: "Questions",
            value: stats.totalQuestions,
            icon: BookOpen,
            color: "text-blue-500",
          },
          {
            label: "Tests Taken",
            value: stats.totalAttempts,
            icon: ClipboardList,
            color: "text-emerald-500",
          },
          {
            label: "Avg Score",
            value: `${stats.averageScore.toFixed(1)}%`,
            icon: TrendingUp,
            color: "text-purple-500",
          },
          {
            label: "Best Score",
            value: `${stats.bestScore.toFixed(1)}%`,
            icon: Award,
            color: "text-amber-500",
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="glass-card glow p-5 rounded-xl slide-in"
          >
            <div className="flex items-center justify-between mb-2">
              <stat.icon size={20} className={stat.color} />
            </div>
            <p className="text-2xl font-bold">{loading ? "—" : stat.value}</p>
            <p className="text-sm text-[var(--color-muted-foreground)]">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-xl font-bold mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickActions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="group glass-card p-5 rounded-xl hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
            >
              <div
                className={`w-12 h-12 rounded-xl bg-gradient-to-br ${action.color} flex items-center justify-center mb-4 shadow-lg group-hover:scale-110 transition-transform`}
              >
                <action.icon size={22} className="text-white" />
              </div>
              <h3 className="font-semibold mb-1">{action.title}</h3>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                {action.description}
              </p>
            </Link>
          ))}
        </div>
      </div>

      {/* GATE DA Subjects */}
      <div>
        <h2 className="text-xl font-bold mb-4">GATE DA Subjects</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {subjects.map(([subject, topics]) => (
            <div
              key={subject}
              className="glass-card p-4 rounded-xl hover:border-[var(--color-primary)]/30 transition-all group"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded-lg bg-[var(--color-primary)]/10 flex items-center justify-center text-[var(--color-primary)] group-hover:bg-[var(--color-primary)] group-hover:text-white transition-all">
                  {subjectIcons[subject] || <BookOpen size={16} />}
                </div>
                <h3 className="font-semibold text-sm">{subject}</h3>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {topics.slice(0, 4).map((topic) => (
                  <span
                    key={topic}
                    className="text-xs px-2 py-1 rounded-md bg-[var(--color-muted)] text-[var(--color-muted-foreground)]"
                  >
                    {topic}
                  </span>
                ))}
                {topics.length > 4 && (
                  <span className="text-xs px-2 py-1 rounded-md bg-[var(--color-muted)] text-[var(--color-muted-foreground)]">
                    +{topics.length - 4} more
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Activity / Getting Started */}
      {stats.totalQuestions === 0 && !loading && (
        <div className="glass-card p-8 rounded-2xl text-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#6366f1] to-[#a855f7] flex items-center justify-center mx-auto mb-4">
            <Sparkles size={28} className="text-white" />
          </div>
          <h3 className="text-xl font-bold mb-2">Get Started</h3>
          <p className="text-[var(--color-muted-foreground)] mb-6 max-w-lg mx-auto">
            Upload your first question bank to start practicing. You can import
            JSON files generated by AI models, CSV spreadsheets, or Excel files.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/upload/"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[var(--color-primary)] text-white rounded-xl font-semibold hover:opacity-90 transition-all"
            >
              Upload Questions <ChevronRight size={18} />
            </Link>
            <Link
              href="/ai-import/"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 border border-[var(--color-border)] rounded-xl font-semibold hover:bg-[var(--color-muted)] transition-all"
            >
              AI Import Guide <Sparkles size={18} />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
