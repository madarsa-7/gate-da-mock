"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ClipboardList,
  Clock,
  BookOpen,
  Play,
  Plus,
  Trash2,
  AlertCircle,
  RefreshCw,
  Zap,
} from "lucide-react";
import { db, getAllTests, getAllQuestions, createTest, deleteTest, getInProgressAttempt } from "@/lib/db";
import { generateId } from "@/lib/utils";
import type { Test, Question } from "@/types";
import { GATE_DA_SUBJECTS } from "@/types";

export default function TestsPage() {
  const [tests, setTests] = useState<Test[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [resumeAttempt, setResumeAttempt] = useState<string | null>(null);

  // Create test form
  const [testName, setTestName] = useState("");
  const [testType, setTestType] = useState<"full_length" | "subject_wise" | "topic_wise">("full_length");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedTopic, setSelectedTopic] = useState("");
  const [duration, setDuration] = useState(180);
  const [questionCount, setQuestionCount] = useState(65);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const [t, q] = await Promise.all([getAllTests(), getAllQuestions()]);
      setTests(t);
      setQuestions(q);

      // Check for in-progress attempt
      const inProgress = await getInProgressAttempt();
      if (inProgress) setResumeAttempt(inProgress.id);
    } catch {
      // DB not ready
    }
    setLoading(false);
  }

  async function handleCreateTest() {
    let filteredQuestions = [...questions];

    if (testType === "subject_wise" && selectedSubject) {
      filteredQuestions = filteredQuestions.filter(
        (q) => q.subject === selectedSubject
      );
    } else if (testType === "topic_wise" && selectedTopic) {
      filteredQuestions = filteredQuestions.filter(
        (q) => q.topic === selectedTopic
      );
    }

    if (filteredQuestions.length === 0) {
      alert("No questions available for the selected criteria.");
      return;
    }

    // Shuffle and select
    const shuffled = filteredQuestions.sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, Math.min(questionCount, shuffled.length));
    const totalMarks = selected.reduce((sum, q) => sum + q.marks, 0);

    const test: Test = {
      id: generateId(),
      name: testName || `${testType === "full_length" ? "Full Length" : testType === "subject_wise" ? selectedSubject : selectedTopic} Mock Test`,
      type: testType,
      durationMinutes: duration,
      totalMarks,
      questionIds: selected.map((q) => q.id),
      subjects: [...new Set(selected.map((q) => q.subject))],
      createdAt: new Date().toISOString(),
    };

    await createTest(test);
    setShowCreate(false);
    setTestName("");
    loadData();
  }

  async function handleDeleteTest(id: string) {
    if (confirm("Delete this test? This cannot be undone.")) {
      await deleteTest(id);
      loadData();
    }
  }

  async function handleQuickTest(type: "full" | "subject", subject?: string) {
    let filtered = [...questions];
    if (type === "subject" && subject) {
      filtered = filtered.filter((q) => q.subject === subject);
    }
    
    if (filtered.length === 0) return;

    const shuffled = filtered.sort(() => Math.random() - 0.5);
    const count = type === "full" ? Math.min(65, shuffled.length) : Math.min(20, shuffled.length);
    const selected = shuffled.slice(0, count);
    const totalMarks = selected.reduce((sum, q) => sum + q.marks, 0);

    const test: Test = {
      id: generateId(),
      name: type === "full" ? `Full Length Mock Test` : `${subject} Practice`,
      type: type === "full" ? "full_length" : "subject_wise",
      durationMinutes: type === "full" ? 180 : 60,
      totalMarks,
      questionIds: selected.map((q) => q.id),
      subjects: [...new Set(selected.map((q) => q.subject))],
      createdAt: new Date().toISOString(),
    };

    await createTest(test);
    loadData();
  }

  const availableTopics = selectedSubject
    ? GATE_DA_SUBJECTS[selectedSubject] || []
    : [];

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold mb-1">Available Tests</h1>
          <p className="text-[var(--color-muted-foreground)]">
            {questions.length} questions in bank • {tests.length} tests created
          </p>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-2 px-4 py-2.5 bg-[var(--color-primary)] text-white rounded-xl font-medium hover:opacity-90 transition-all"
        >
          <Plus size={18} /> Create Test
        </button>
      </div>

      {/* Resume in-progress test */}
      {resumeAttempt && (
        <Link
          href={`/exam/${resumeAttempt}/`}
          className="flex items-center gap-3 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 hover:bg-amber-500/20 transition-all slide-in"
        >
          <RefreshCw size={20} />
          <div className="flex-1">
            <p className="font-semibold">Resume Interrupted Test</p>
            <p className="text-sm opacity-80">
              You have an incomplete test. Click to continue.
            </p>
          </div>
          <Play size={20} />
        </Link>
      )}

      {/* Quick Generate */}
      {questions.length > 0 && (
        <div className="glass-card p-4 rounded-xl">
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <Zap size={18} className="text-amber-400" /> Quick Generate
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleQuickTest("full")}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-gradient-to-r from-[#6366f1] to-[#a855f7] text-white hover:opacity-90 transition-all"
            >
              Full Mock Test (65 Q, 3 hrs)
            </button>
            {Object.keys(GATE_DA_SUBJECTS).map((subject) => {
              const count = questions.filter((q) => q.subject === subject).length;
              if (count === 0) return null;
              return (
                <button
                  key={subject}
                  onClick={() => handleQuickTest("subject", subject)}
                  className="px-3 py-2 rounded-lg text-sm font-medium bg-[var(--color-muted)] hover:bg-[var(--color-primary)] hover:text-white transition-all"
                >
                  {subject} ({count})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Create Test Form */}
      {showCreate && (
        <div className="glass-card p-6 rounded-xl slide-in space-y-4">
          <h3 className="font-semibold text-lg">Create New Test</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Test Name</label>
              <input
                type="text"
                value={testName}
                onChange={(e) => setTestName(e.target.value)}
                placeholder="e.g., GATE DA Mock Test 01"
                className="w-full px-4 py-2.5 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:border-[var(--color-primary)] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Test Type</label>
              <select
                value={testType}
                onChange={(e) => setTestType(e.target.value as typeof testType)}
                className="w-full px-4 py-2.5 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:border-[var(--color-primary)] focus:outline-none transition-colors"
              >
                <option value="full_length">Full Length Mock Test</option>
                <option value="subject_wise">Subject Wise</option>
                <option value="topic_wise">Topic Wise</option>
              </select>
            </div>
            {testType === "subject_wise" && (
              <div>
                <label className="text-sm font-medium mb-1 block">Subject</label>
                <select
                  value={selectedSubject}
                  onChange={(e) => {
                    setSelectedSubject(e.target.value);
                    setSelectedTopic("");
                  }}
                  className="w-full px-4 py-2.5 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:border-[var(--color-primary)] focus:outline-none transition-colors"
                >
                  <option value="">Select Subject</option>
                  {Object.keys(GATE_DA_SUBJECTS).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            )}
            {testType === "topic_wise" && (
              <>
                <div>
                  <label className="text-sm font-medium mb-1 block">Subject</label>
                  <select
                    value={selectedSubject}
                    onChange={(e) => {
                      setSelectedSubject(e.target.value);
                      setSelectedTopic("");
                    }}
                    className="w-full px-4 py-2.5 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:border-[var(--color-primary)] focus:outline-none transition-colors"
                  >
                    <option value="">Select Subject</option>
                    {Object.keys(GATE_DA_SUBJECTS).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Topic</label>
                  <select
                    value={selectedTopic}
                    onChange={(e) => setSelectedTopic(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:border-[var(--color-primary)] focus:outline-none transition-colors"
                  >
                    <option value="">Select Topic</option>
                    {availableTopics.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </>
            )}
            <div>
              <label className="text-sm font-medium mb-1 block">Duration (minutes)</label>
              <input
                type="number"
                value={duration}
                onChange={(e) => setDuration(parseInt(e.target.value) || 180)}
                className="w-full px-4 py-2.5 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:border-[var(--color-primary)] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Number of Questions</label>
              <input
                type="number"
                value={questionCount}
                onChange={(e) => setQuestionCount(parseInt(e.target.value) || 65)}
                className="w-full px-4 py-2.5 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:border-[var(--color-primary)] focus:outline-none transition-colors"
              />
            </div>
          </div>
          <div className="flex gap-3 justify-end">
            <button
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg text-sm border border-[var(--color-border)] hover:bg-[var(--color-muted)] transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleCreateTest}
              className="px-6 py-2 rounded-lg text-sm bg-[var(--color-primary)] text-white font-medium hover:opacity-90 transition-all"
            >
              Create Test
            </button>
          </div>
        </div>
      )}

      {/* No questions */}
      {!loading && questions.length === 0 && (
        <div className="glass-card p-12 rounded-xl text-center">
          <AlertCircle size={40} className="mx-auto mb-3 text-[var(--color-muted-foreground)]" />
          <h3 className="text-lg font-semibold mb-2">No Questions Available</h3>
          <p className="text-[var(--color-muted-foreground)] mb-4">
            Upload questions first to create and take tests.
          </p>
          <Link
            href="/upload/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-[var(--color-primary)] text-white rounded-xl font-semibold hover:opacity-90 transition-all"
          >
            Upload Questions
          </Link>
        </div>
      )}

      {/* Test List */}
      {tests.length > 0 && (
        <div className="space-y-3">
          {tests.map((test) => (
            <div
              key={test.id}
              className="glass-card p-5 rounded-xl flex items-center gap-4 hover:shadow-lg transition-all group"
            >
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#6366f1] to-[#a855f7] flex items-center justify-center shrink-0">
                <ClipboardList size={22} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold">{test.name}</h3>
                <div className="flex flex-wrap gap-3 mt-1 text-sm text-[var(--color-muted-foreground)]">
                  <span className="flex items-center gap-1">
                    <BookOpen size={14} /> {test.questionIds.length} questions
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock size={14} /> {test.durationMinutes} min
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[var(--color-muted)] text-xs">
                    {test.totalMarks} marks
                  </span>
                  {test.subjects.slice(0, 3).map((s) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 rounded bg-[var(--color-muted)] text-xs"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleDeleteTest(test.id)}
                  className="p-2 rounded-lg hover:bg-red-500/10 text-[var(--color-muted-foreground)] hover:text-red-400 transition-all opacity-0 group-hover:opacity-100"
                >
                  <Trash2 size={16} />
                </button>
                <Link
                  href={`/exam/${test.id}/`}
                  className="flex items-center gap-2 px-5 py-2.5 bg-[var(--color-primary)] text-white rounded-lg font-medium hover:opacity-90 transition-all"
                >
                  <Play size={16} /> Start
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
