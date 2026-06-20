"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  TrendingUp,
  Target,
  Award,
  Clock,
  BookOpen,
  Brain,
  Flame,
  Calendar,
} from "lucide-react";
import { db, getAllAttempts, getAllQuestions, getDailyActivities } from "@/lib/db";
import { getTopicAnalysis } from "@/lib/scoring";
import { getSubjectColor } from "@/lib/utils";
import type { TestAttempt, Question, TopicAnalysis, DailyActivity } from "@/types";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  PieChart,
  Pie,
  Cell,
} from "recharts";

export default function AnalyticsPage() {
  const [attempts, setAttempts] = useState<TestAttempt[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [topicAnalysis, setTopicAnalysis] = useState<TopicAnalysis[]>([]);
  const [dailyActivity, setDailyActivity] = useState<DailyActivity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [atts, qs, daily] = await Promise.all([
          getAllAttempts(),
          getAllQuestions(),
          getDailyActivities(90),
        ]);

        const completed = atts.filter((a) => a.status === "completed");
        setAttempts(completed);
        setQuestions(qs);
        setDailyActivity(daily);
        setTopicAnalysis(getTopicAnalysis(completed, qs));
      } catch {
        // DB not ready
      }
      setLoading(false);
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-screen">
        <div className="w-12 h-12 rounded-full border-4 border-[var(--color-primary)] border-t-transparent animate-spin"></div>
      </div>
    );
  }

  // Stats
  const totalTests = attempts.length;
  const avgScore =
    totalTests > 0
      ? attempts.reduce(
          (sum, a) => sum + (a.totalMarks ? ((a.score || 0) / a.totalMarks) * 100 : 0),
          0
        ) / totalTests
      : 0;
  const bestScore =
    totalTests > 0
      ? Math.max(
          ...attempts.map((a) =>
            a.totalMarks ? ((a.score || 0) / a.totalMarks) * 100 : 0
          )
        )
      : 0;
  const avgAccuracy =
    totalTests > 0
      ? attempts.reduce((sum, a) => sum + (a.accuracy || 0), 0) / totalTests
      : 0;

  // Score trend over time
  const scoreTrend = attempts
    .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime())
    .map((a, i) => ({
      test: `Test ${i + 1}`,
      score: a.totalMarks ? ((a.score || 0) / a.totalMarks) * 100 : 0,
      accuracy: a.accuracy || 0,
    }));

  // Subject radar data
  const subjectAccuracies: Record<string, { total: number; correct: number }> = {};
  attempts.forEach((a) => {
    if (a.subjectScores) {
      Object.values(a.subjectScores).forEach((ss) => {
        if (!subjectAccuracies[ss.subject]) {
          subjectAccuracies[ss.subject] = { total: 0, correct: 0 };
        }
        subjectAccuracies[ss.subject].total += ss.attempted;
        subjectAccuracies[ss.subject].correct += ss.correct;
      });
    }
  });

  const radarData = Object.entries(subjectAccuracies).map(([subject, data]) => ({
    subject: subject.length > 15 ? subject.substring(0, 12) + "..." : subject,
    accuracy: data.total > 0 ? (data.correct / data.total) * 100 : 0,
    fullMark: 100,
  }));

  // Strong vs weak topics
  const sortedTopics = [...topicAnalysis].sort((a, b) => b.accuracy - a.accuracy);
  const strongTopics = sortedTopics.filter((t) => t.accuracy >= 70 && t.totalQuestions >= 2);
  const weakTopics = sortedTopics.filter((t) => t.accuracy < 50 && t.totalQuestions >= 2);

  // Topic accuracy bar chart
  const topicBarData = sortedTopics.slice(0, 15).map((t) => ({
    name: t.topic.length > 12 ? t.topic.substring(0, 10) + "..." : t.topic,
    fullName: `${t.topic} (${t.subject})`,
    accuracy: Math.round(t.accuracy),
    questions: t.totalQuestions,
  }));

  // Subject pie chart
  const subjectDistribution = Object.entries(
    questions.reduce(
      (acc, q) => {
        acc[q.subject] = (acc[q.subject] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    )
  ).map(([name, value]) => ({
    name,
    value,
    color: getSubjectColor(name),
  }));

  // Study streak
  const streak = calculateStreak(dailyActivity);

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 fade-in">
      <div>
        <h1 className="text-2xl font-bold mb-1 flex items-center gap-2">
          <BarChart3 size={24} /> My Progress Dashboard
        </h1>
        <p className="text-[var(--color-muted-foreground)]">
          Track your GATE DA 2027 preparation progress
        </p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: "Tests Taken", value: totalTests, icon: BookOpen, color: "text-blue-400" },
          { label: "Avg Score", value: `${avgScore.toFixed(1)}%`, icon: TrendingUp, color: "text-emerald-400" },
          { label: "Best Score", value: `${bestScore.toFixed(1)}%`, icon: Award, color: "text-amber-400" },
          { label: "Avg Accuracy", value: `${avgAccuracy.toFixed(1)}%`, icon: Target, color: "text-purple-400" },
          { label: "Study Streak", value: `${streak} days`, icon: Flame, color: "text-orange-400" },
        ].map((stat) => (
          <div key={stat.label} className="glass-card p-4 rounded-xl">
            <stat.icon size={20} className={`${stat.color} mb-2`} />
            <p className="text-xl font-bold">{stat.value}</p>
            <p className="text-sm text-[var(--color-muted-foreground)]">{stat.label}</p>
          </div>
        ))}
      </div>

      {totalTests === 0 ? (
        <div className="glass-card p-12 rounded-xl text-center">
          <Brain size={40} className="mx-auto mb-3 text-[var(--color-muted-foreground)]" />
          <h3 className="text-lg font-semibold mb-2">No Data Yet</h3>
          <p className="text-[var(--color-muted-foreground)]">
            Complete some tests to see your analytics here.
          </p>
        </div>
      ) : (
        <>
          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Score Trend */}
            <div className="glass-card p-5 rounded-xl">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <TrendingUp size={18} className="text-emerald-400" /> Score Trend
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={scoreTrend}>
                    <XAxis dataKey="test" tick={{ fill: "#94a3b8", fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1e293b",
                        border: "1px solid #334155",
                        borderRadius: 8,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke="#6366f1"
                      strokeWidth={3}
                      dot={{ fill: "#6366f1", r: 5 }}
                      name="Score %"
                    />
                    <Line
                      type="monotone"
                      dataKey="accuracy"
                      stroke="#22c55e"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      dot={{ fill: "#22c55e", r: 4 }}
                      name="Accuracy %"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Subject Radar */}
            <div className="glass-card p-5 rounded-xl">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Target size={18} className="text-purple-400" /> Subject Strength
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#334155" />
                    <PolarAngleAxis
                      dataKey="subject"
                      tick={{ fill: "#94a3b8", fontSize: 10 }}
                    />
                    <PolarRadiusAxis
                      angle={90}
                      domain={[0, 100]}
                      tick={{ fill: "#94a3b8", fontSize: 10 }}
                    />
                    <Radar
                      name="Accuracy"
                      dataKey="accuracy"
                      stroke="#6366f1"
                      fill="#6366f1"
                      fillOpacity={0.3}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1e293b",
                        border: "1px solid #334155",
                        borderRadius: 8,
                      }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 2 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Topic Accuracy */}
            <div className="glass-card p-5 rounded-xl">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <BarChart3 size={18} className="text-blue-400" /> Topic-wise Accuracy
              </h3>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topicBarData} layout="vertical">
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tick={{ fill: "#94a3b8", fontSize: 12 }}
                    />
                    <YAxis
                      dataKey="name"
                      type="category"
                      tick={{ fill: "#94a3b8", fontSize: 11 }}
                      width={90}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1e293b",
                        border: "1px solid #334155",
                        borderRadius: 8,
                      }}
                      formatter={(value) => [`${value}%`, "Accuracy"]}
                    />
                    <Bar dataKey="accuracy" radius={[0, 4, 4, 0]}>
                      {topicBarData.map((entry, i) => (
                        <Cell
                          key={i}
                          fill={
                            entry.accuracy >= 70
                              ? "#22c55e"
                              : entry.accuracy >= 50
                              ? "#f59e0b"
                              : "#ef4444"
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Question Distribution */}
            <div className="glass-card p-5 rounded-xl">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <BookOpen size={18} className="text-amber-400" /> Question Bank Distribution
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={subjectDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      dataKey="value"
                      label={({ name, value }) =>
                        `${(name || "").length > 10 ? (name || "").substring(0, 8) + "..." : name}: ${value}`
                      }
                    >
                      {subjectDistribution.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Strong & Weak Topics */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass-card p-5 rounded-xl">
              <h3 className="font-semibold mb-4 text-emerald-400 flex items-center gap-2">
                💪 Strong Topics
              </h3>
              {strongTopics.length > 0 ? (
                <div className="space-y-2">
                  {strongTopics.slice(0, 8).map((t) => (
                    <div
                      key={`${t.subject}|${t.topic}`}
                      className="flex items-center justify-between p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/10"
                    >
                      <div>
                        <p className="font-medium text-sm">{t.topic}</p>
                        <p className="text-xs text-[var(--color-muted-foreground)]">{t.subject}</p>
                      </div>
                      <span className="text-emerald-400 font-semibold text-sm">
                        {t.accuracy.toFixed(0)}%
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[var(--color-muted-foreground)]">
                  Complete more tests to identify strong topics
                </p>
              )}
            </div>

            <div className="glass-card p-5 rounded-xl">
              <h3 className="font-semibold mb-4 text-red-400 flex items-center gap-2">
                ⚠️ Weak Topics
              </h3>
              {weakTopics.length > 0 ? (
                <div className="space-y-2">
                  {weakTopics.slice(0, 8).map((t) => (
                    <div
                      key={`${t.subject}|${t.topic}`}
                      className="flex items-center justify-between p-3 rounded-lg bg-red-500/5 border border-red-500/10"
                    >
                      <div>
                        <p className="font-medium text-sm">{t.topic}</p>
                        <p className="text-xs text-[var(--color-muted-foreground)]">{t.subject}</p>
                      </div>
                      <span className="text-red-400 font-semibold text-sm">
                        {t.accuracy.toFixed(0)}%
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[var(--color-muted-foreground)]">
                  Complete more tests to identify weak topics
                </p>
              )}
            </div>
          </div>

          {/* Study Streak Heatmap */}
          <div className="glass-card p-5 rounded-xl">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <Calendar size={18} className="text-orange-400" /> Study Activity (Last 90 Days)
            </h3>
            <div className="flex flex-wrap gap-1">
              {getLast90Days().map((date) => {
                const activity = dailyActivity.find((d) => d.date === date);
                const intensity = activity
                  ? Math.min(activity.testsCompleted + activity.questionsAttempted / 10, 4)
                  : 0;
                const colors = [
                  "bg-[#1e293b]",
                  "bg-emerald-900",
                  "bg-emerald-700",
                  "bg-emerald-500",
                  "bg-emerald-400",
                ];
                return (
                  <div
                    key={date}
                    className={`w-3 h-3 rounded-sm ${colors[Math.round(intensity)]} transition-colors`}
                    title={`${date}: ${
                      activity ? `${activity.testsCompleted} tests, ${activity.questionsAttempted} questions` : "No activity"
                    }`}
                  />
                );
              })}
            </div>
            <div className="flex items-center gap-2 mt-2 text-xs text-[var(--color-muted-foreground)]">
              <span>Less</span>
              <div className="w-3 h-3 rounded-sm bg-[#1e293b]"></div>
              <div className="w-3 h-3 rounded-sm bg-emerald-900"></div>
              <div className="w-3 h-3 rounded-sm bg-emerald-700"></div>
              <div className="w-3 h-3 rounded-sm bg-emerald-500"></div>
              <div className="w-3 h-3 rounded-sm bg-emerald-400"></div>
              <span>More</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function calculateStreak(activities: DailyActivity[]): number {
  const activityDates = new Set(activities.map((a) => a.date));
  let streak = 0;
  const today = new Date();
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    if (activityDates.has(dateStr)) {
      streak++;
    } else if (i > 0) {
      break;
    }
  }
  return streak;
}

function getLast90Days(): string[] {
  const days: string[] = [];
  const today = new Date();
  for (let i = 89; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().split("T")[0]);
  }
  return days;
}
