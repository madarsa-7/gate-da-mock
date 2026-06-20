"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Flag,
  Save,
  X,
  Maximize,
  Minimize,
  Calculator as CalcIcon,
  StickyNote,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Send,
} from "lucide-react";
import { db, getTest, saveAttempt, getAttempt, recordDailyActivity } from "@/lib/db";
import { generateId, formatTime } from "@/lib/utils";
import { evaluateAttempt } from "@/lib/scoring";
import type { Question, Test, TestAttempt, QuestionResponse, QuestionStatus } from "@/types";
import LatexRenderer from "@/components/LatexRenderer";
import ExamCalculator from "@/components/exam/Calculator";
import RoughSheet from "@/components/exam/RoughSheet";

export default function ExamPage() {
  const params = useParams();
  const router = useRouter();
  const testId = params.testId as string;

  const [test, setTest] = useState<Test | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [attempt, setAttempt] = useState<TestAttempt | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [showRoughSheet, setShowRoughSheet] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showPalette, setShowPalette] = useState(true);
  const [timeOnQuestion, setTimeOnQuestion] = useState(0);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoSaveRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const questionTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const attemptRef = useRef<TestAttempt | null>(null);

  // Keep ref in sync
  useEffect(() => {
    attemptRef.current = attempt;
  }, [attempt]);

  // Load test and initialize attempt
  useEffect(() => {
    async function init() {
      try {
        // Check if this is an attempt ID (resume)
        let existingAttempt = await getAttempt(testId);
        if (existingAttempt && existingAttempt.status === "in_progress") {
          // Resume
          const t = await getTest(existingAttempt.testId);
          if (!t) return;
          const qs = await db.questions.bulkGet(t.questionIds);
          const validQs = qs.filter(Boolean) as Question[];
          setTest(t);
          setQuestions(validQs);
          setAttempt(existingAttempt);
          setCurrentIndex(existingAttempt.currentQuestionIndex);
          setLoading(false);
          return;
        }

        // Load test
        const t = await getTest(testId);
        if (!t) {
          alert("Test not found!");
          router.push("/tests/");
          return;
        }

        // Load questions
        const qs = await db.questions.bulkGet(t.questionIds);
        const validQs = qs.filter(Boolean) as Question[];

        if (validQs.length === 0) {
          alert("No questions found for this test!");
          router.push("/tests/");
          return;
        }

        setTest(t);
        setQuestions(validQs);

        // Create new attempt
        const responses: Record<string, QuestionResponse> = {};
        validQs.forEach((q) => {
          responses[q.id] = {
            questionId: q.id,
            selectedAnswer: null,
            status: "not_visited",
            timeSpentSeconds: 0,
          };
        });

        // Mark first question as visited
        if (validQs.length > 0) {
          responses[validQs[0].id].status = "not_answered";
        }

        const newAttempt: TestAttempt = {
          id: generateId(),
          testId: t.id,
          testName: t.name,
          status: "in_progress",
          startedAt: new Date().toISOString(),
          responses,
          currentQuestionIndex: 0,
          remainingTimeSeconds: t.durationMinutes * 60,
        };

        await saveAttempt(newAttempt);
        setAttempt(newAttempt);
      } catch (e) {
        console.error("Failed to initialize exam:", e);
      }
      setLoading(false);
    }
    init();
  }, [testId, router]);

  // Timer countdown
  useEffect(() => {
    if (!attempt || attempt.status !== "in_progress") return;

    timerRef.current = setInterval(() => {
      setAttempt((prev) => {
        if (!prev) return prev;
        const remaining = prev.remainingTimeSeconds - 1;
        if (remaining <= 0) {
          handleSubmit();
          return prev;
        }
        return { ...prev, remainingTimeSeconds: remaining };
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [attempt?.status]);

  // Question timer
  useEffect(() => {
    setTimeOnQuestion(0);
    questionTimerRef.current = setInterval(() => {
      setTimeOnQuestion((prev) => prev + 1);
    }, 1000);
    return () => {
      if (questionTimerRef.current) clearInterval(questionTimerRef.current);
    };
  }, [currentIndex]);

  // Auto-save every 10 seconds
  useEffect(() => {
    autoSaveRef.current = setInterval(() => {
      if (attemptRef.current && attemptRef.current.status === "in_progress") {
        saveAttempt(attemptRef.current);
      }
    }, 10000);
    return () => {
      if (autoSaveRef.current) clearInterval(autoSaveRef.current);
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      switch (e.key) {
        case "ArrowRight":
        case "n":
          e.preventDefault();
          handleSaveNext();
          break;
        case "ArrowLeft":
        case "p":
          e.preventDefault();
          handlePrevious();
          break;
        case "m":
          e.preventDefault();
          handleMarkForReview();
          break;
        case "c":
          e.preventDefault();
          handleClearResponse();
          break;
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentIndex, attempt]);

  const currentQuestion = questions[currentIndex];

  const updateResponse = useCallback(
    (answer: string | string[]) => {
      if (!attempt || !currentQuestion) return;
      setAttempt((prev) => {
        if (!prev) return prev;
        const response = prev.responses[currentQuestion.id];
        return {
          ...prev,
          responses: {
            ...prev.responses,
            [currentQuestion.id]: {
              ...response,
              selectedAnswer: answer,
              status:
                response.status === "marked_for_review"
                  ? "answered_and_marked"
                  : "answered",
            },
          },
        };
      });
    },
    [attempt, currentQuestion]
  );

  const saveTimeForCurrentQuestion = useCallback(() => {
    if (!attempt || !currentQuestion) return;
    setAttempt((prev) => {
      if (!prev) return prev;
      const response = prev.responses[currentQuestion.id];
      return {
        ...prev,
        responses: {
          ...prev.responses,
          [currentQuestion.id]: {
            ...response,
            timeSpentSeconds: response.timeSpentSeconds + timeOnQuestion,
          },
        },
        currentQuestionIndex: currentIndex,
      };
    });
  }, [attempt, currentQuestion, timeOnQuestion, currentIndex]);

  const navigateToQuestion = useCallback(
    (index: number) => {
      if (index < 0 || index >= questions.length) return;
      saveTimeForCurrentQuestion();

      // Mark new question as visited
      const nextQ = questions[index];
      setAttempt((prev) => {
        if (!prev) return prev;
        const response = prev.responses[nextQ.id];
        if (response.status === "not_visited") {
          return {
            ...prev,
            currentQuestionIndex: index,
            responses: {
              ...prev.responses,
              [nextQ.id]: { ...response, status: "not_answered" },
            },
          };
        }
        return { ...prev, currentQuestionIndex: index };
      });

      setCurrentIndex(index);
      setTimeOnQuestion(0);
    },
    [questions, saveTimeForCurrentQuestion]
  );

  const handleSaveNext = useCallback(() => {
    navigateToQuestion(currentIndex + 1 < questions.length ? currentIndex + 1 : currentIndex);
  }, [currentIndex, questions.length, navigateToQuestion]);

  const handlePrevious = useCallback(() => {
    navigateToQuestion(currentIndex - 1 >= 0 ? currentIndex - 1 : currentIndex);
  }, [currentIndex, navigateToQuestion]);

  const handleMarkForReview = useCallback(() => {
    if (!attempt || !currentQuestion) return;
    setAttempt((prev) => {
      if (!prev) return prev;
      const response = prev.responses[currentQuestion.id];
      const newStatus: QuestionStatus =
        response.selectedAnswer !== null &&
        (!Array.isArray(response.selectedAnswer) || response.selectedAnswer.length > 0)
          ? "answered_and_marked"
          : "marked_for_review";
      return {
        ...prev,
        responses: {
          ...prev.responses,
          [currentQuestion.id]: { ...response, status: newStatus },
        },
      };
    });
    handleSaveNext();
  }, [attempt, currentQuestion, handleSaveNext]);

  const handleClearResponse = useCallback(() => {
    if (!attempt || !currentQuestion) return;
    setAttempt((prev) => {
      if (!prev) return prev;
      const response = prev.responses[currentQuestion.id];
      return {
        ...prev,
        responses: {
          ...prev.responses,
          [currentQuestion.id]: {
            ...response,
            selectedAnswer: null,
            status:
              response.status === "answered_and_marked"
                ? "marked_for_review"
                : "not_answered",
          },
        },
      };
    });
  }, [attempt, currentQuestion]);

  const handleSubmit = useCallback(async () => {
    if (!attempt || !test) return;
    saveTimeForCurrentQuestion();

    // Clear timers
    if (timerRef.current) clearInterval(timerRef.current);
    if (autoSaveRef.current) clearInterval(autoSaveRef.current);
    if (questionTimerRef.current) clearInterval(questionTimerRef.current);

    // Evaluate
    const evaluated = evaluateAttempt(
      { ...attempt, currentQuestionIndex: currentIndex },
      questions
    );
    await saveAttempt(evaluated);

    // Record daily activity
    const today = new Date().toISOString().split("T")[0];
    const totalAttempted = Object.values(evaluated.responses).filter(
      (r) => r.selectedAnswer !== null
    ).length;
    await recordDailyActivity({
      date: today,
      testsCompleted: 1,
      questionsAttempted: totalAttempted,
      totalTimeMinutes: Math.round(
        (test.durationMinutes * 60 - attempt.remainingTimeSeconds) / 60
      ),
    });

    // Navigate to review
    router.push(`/review/${evaluated.id}/`);
  }, [attempt, test, questions, currentIndex, saveTimeForCurrentQuestion, router]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="exam-container items-center justify-center bg-[var(--color-background)]">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full border-4 border-[var(--color-primary)] border-t-transparent animate-spin mx-auto mb-4"></div>
          <p className="font-medium">Loading exam...</p>
        </div>
      </div>
    );
  }

  if (!test || !attempt || questions.length === 0) {
    return (
      <div className="exam-container items-center justify-center bg-[var(--color-background)]">
        <p>Test not found.</p>
      </div>
    );
  }

  // Status counts
  const statusCounts = Object.values(attempt.responses).reduce(
    (acc, r) => {
      acc[r.status] = (acc[r.status] || 0) + 1;
      return acc;
    },
    {} as Record<QuestionStatus, number>
  );

  const isTimeLow = attempt.remainingTimeSeconds <= 300;
  const isTimeWarning = attempt.remainingTimeSeconds <= 900 && !isTimeLow;

  return (
    <div className="exam-container bg-[#0f172a] text-white">
      {/* ===== TOP BAR ===== */}
      <div className="bg-gradient-to-r from-[#1e293b] to-[#0f172a] border-b border-[#334155] px-4 py-2.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#6366f1] to-[#a855f7] flex items-center justify-center text-sm font-bold">
              G
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight">{test.name}</p>
              <p className="text-xs text-gray-400">GATE DA 2027</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Timer */}
          <div
            className={`flex items-center gap-2 px-4 py-1.5 rounded-lg font-mono text-lg font-bold ${
              isTimeLow
                ? "bg-red-500/20 text-red-400 pulse-warning"
                : isTimeWarning
                ? "bg-amber-500/20 text-amber-400"
                : "bg-[#1e293b] text-emerald-400"
            }`}
          >
            <Clock size={18} />
            {formatTime(attempt.remainingTimeSeconds)}
          </div>

          {/* Tools */}
          <button
            onClick={() => setShowCalculator(!showCalculator)}
            className={`p-2 rounded-lg transition-all ${
              showCalculator
                ? "bg-[var(--color-primary)] text-white"
                : "bg-[#1e293b] text-gray-400 hover:text-white"
            }`}
            title="Calculator (C)"
          >
            <CalcIcon size={18} />
          </button>
          <button
            onClick={() => setShowRoughSheet(!showRoughSheet)}
            className={`p-2 rounded-lg transition-all ${
              showRoughSheet
                ? "bg-[var(--color-primary)] text-white"
                : "bg-[#1e293b] text-gray-400 hover:text-white"
            }`}
            title="Rough Sheet"
          >
            <StickyNote size={18} />
          </button>
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-lg bg-[#1e293b] text-gray-400 hover:text-white transition-all"
            title="Fullscreen"
          >
            {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
        </div>
      </div>

      {/* ===== MAIN CONTENT ===== */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT: Question Panel */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Question header */}
          <div className="px-6 py-3 bg-[#1e293b]/50 border-b border-[#334155] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-[var(--color-primary)]">
                Question {currentIndex + 1} of {questions.length}
              </span>
              <span className="px-2 py-0.5 rounded text-xs bg-[#334155]">
                {currentQuestion.type}
              </span>
              <span className="px-2 py-0.5 rounded text-xs bg-[#334155]">
                {currentQuestion.marks} Mark{currentQuestion.marks > 1 ? "s" : ""}
              </span>
              {currentQuestion.negativeMarks > 0 && (
                <span className="px-2 py-0.5 rounded text-xs bg-red-500/20 text-red-400">
                  -{currentQuestion.negativeMarks}
                </span>
              )}
            </div>
            <span className="text-xs text-gray-400">{currentQuestion.subject} — {currentQuestion.topic}</span>
          </div>

          {/* Question content */}
          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-3xl mx-auto space-y-6">
              {/* Question text */}
              <div className="text-base leading-relaxed">
                <LatexRenderer content={currentQuestion.question} />
              </div>

              {/* Image */}
              {currentQuestion.imageUrl && (
                <div className="rounded-lg overflow-hidden border border-[#334155] max-w-md">
                  <img src={currentQuestion.imageUrl} alt="Question diagram" className="w-full" />
                </div>
              )}

              {/* Assertion-Reason */}
              {currentQuestion.type === "ASSERTION_REASON" && (
                <div className="space-y-3">
                  {currentQuestion.assertion && (
                    <div className="p-4 rounded-lg bg-[#1e293b] border border-[#334155]">
                      <p className="text-xs font-semibold text-[var(--color-primary)] mb-2">Assertion (A)</p>
                      <LatexRenderer content={currentQuestion.assertion} />
                    </div>
                  )}
                  {currentQuestion.reason && (
                    <div className="p-4 rounded-lg bg-[#1e293b] border border-[#334155]">
                      <p className="text-xs font-semibold text-amber-400 mb-2">Reason (R)</p>
                      <LatexRenderer content={currentQuestion.reason} />
                    </div>
                  )}
                </div>
              )}

              {/* Options — MCQ (Radio) */}
              {currentQuestion.type === "MCQ" &&
                currentQuestion.options && (
                  <div className="space-y-2">
                    {currentQuestion.options.map((option, oi) => {
                      const isSelected =
                        attempt.responses[currentQuestion.id]?.selectedAnswer === option;
                      return (
                        <label
                          key={oi}
                          className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-all ${
                            isSelected
                              ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10"
                              : "border-[#334155] hover:border-[#475569] hover:bg-[#1e293b]"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${currentQuestion.id}`}
                            checked={isSelected}
                            onChange={() => updateResponse(option)}
                            className="mt-1 accent-[var(--color-primary)]"
                          />
                          <span className="font-semibold text-gray-400 mr-1 shrink-0">
                            {String.fromCharCode(65 + oi)}.
                          </span>
                          <LatexRenderer content={option} />
                        </label>
                      );
                    })}
                  </div>
                )}

              {/* Options — ASSERTION_REASON (Radio) */}
              {currentQuestion.type === "ASSERTION_REASON" &&
                currentQuestion.options && (
                  <div className="space-y-2">
                    {currentQuestion.options.map((option, oi) => {
                      const isSelected =
                        attempt.responses[currentQuestion.id]?.selectedAnswer === option;
                      return (
                        <label
                          key={oi}
                          className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-all ${
                            isSelected
                              ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10"
                              : "border-[#334155] hover:border-[#475569] hover:bg-[#1e293b]"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${currentQuestion.id}`}
                            checked={isSelected}
                            onChange={() => updateResponse(option)}
                            className="mt-1 accent-[var(--color-primary)]"
                          />
                          <LatexRenderer content={option} />
                        </label>
                      );
                    })}
                  </div>
                )}

              {/* Options — MSQ (Checkbox) */}
              {currentQuestion.type === "MSQ" &&
                currentQuestion.options && (
                  <div className="space-y-2">
                    <p className="text-sm text-amber-400 flex items-center gap-1">
                      <AlertTriangle size={14} /> Select ALL correct options
                    </p>
                    {currentQuestion.options.map((option, oi) => {
                      const currentAnswers = Array.isArray(
                        attempt.responses[currentQuestion.id]?.selectedAnswer
                      )
                        ? (attempt.responses[currentQuestion.id]
                            .selectedAnswer as string[])
                        : [];
                      const isSelected = currentAnswers.includes(option);
                      return (
                        <label
                          key={oi}
                          className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-all ${
                            isSelected
                              ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10"
                              : "border-[#334155] hover:border-[#475569] hover:bg-[#1e293b]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {
                              const newAnswers = isSelected
                                ? currentAnswers.filter((a) => a !== option)
                                : [...currentAnswers, option];
                              updateResponse(
                                newAnswers.length > 0 ? newAnswers : []
                              );
                            }}
                            className="mt-1 accent-[var(--color-primary)]"
                          />
                          <span className="font-semibold text-gray-400 mr-1 shrink-0">
                            {String.fromCharCode(65 + oi)}.
                          </span>
                          <LatexRenderer content={option} />
                        </label>
                      );
                    })}
                  </div>
                )}

              {/* NAT Input */}
              {currentQuestion.type === "NAT" && (
                <div className="space-y-3">
                  <p className="text-sm text-blue-400">
                    Enter a numerical answer (use decimal point if needed)
                  </p>
                  <input
                    type="number"
                    step="any"
                    value={
                      attempt.responses[currentQuestion.id]?.selectedAnswer !== null
                        ? String(attempt.responses[currentQuestion.id].selectedAnswer)
                        : ""
                    }
                    onChange={(e) => {
                      if (e.target.value === "") {
                        // Clear
                        setAttempt((prev) => {
                          if (!prev) return prev;
                          const response = prev.responses[currentQuestion.id];
                          return {
                            ...prev,
                            responses: {
                              ...prev.responses,
                              [currentQuestion.id]: {
                                ...response,
                                selectedAnswer: null,
                                status: "not_answered",
                              },
                            },
                          };
                        });
                      } else {
                        updateResponse(e.target.value);
                      }
                    }}
                    placeholder="Enter your answer"
                    className="w-full max-w-sm px-4 py-3 rounded-lg bg-[#1e293b] border border-[#334155] text-lg font-mono focus:border-[var(--color-primary)] focus:outline-none transition-colors"
                  />
                </div>
              )}
            </div>
          </div>

          {/* ===== BOTTOM BAR ===== */}
          <div className="bg-[#1e293b] border-t border-[#334155] px-6 py-3 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrevious}
                disabled={currentIndex === 0}
                className="flex items-center gap-1 px-4 py-2 rounded-lg text-sm font-medium bg-[#334155] hover:bg-[#475569] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                <ChevronLeft size={16} /> Previous
              </button>
              <button
                onClick={handleClearResponse}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-[#334155] hover:bg-[#475569] transition-all"
              >
                <X size={16} className="inline mr-1" /> Clear
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleMarkForReview}
                className="flex items-center gap-1 px-4 py-2 rounded-lg text-sm font-medium bg-purple-600 hover:bg-purple-700 transition-all"
              >
                <Flag size={16} /> Mark & Next
              </button>
              <button
                onClick={handleSaveNext}
                className="flex items-center gap-1 px-4 py-2 rounded-lg text-sm font-medium bg-emerald-600 hover:bg-emerald-700 transition-all"
              >
                <Save size={16} /> Save & Next
              </button>
              <button
                onClick={() => setShowSubmitConfirm(true)}
                className="flex items-center gap-1 px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 hover:bg-blue-700 transition-all"
              >
                <Send size={16} /> Submit
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT: Question Palette */}
        {showPalette && (
          <div className="w-[280px] bg-[#0f172a] border-l border-[#334155] flex flex-col shrink-0 hidden lg:flex">
            {/* Palette header */}
            <div className="p-3 border-b border-[#334155]">
              <h3 className="text-sm font-semibold mb-2">Question Palette</h3>
              {/* Legend */}
              <div className="grid grid-cols-2 gap-1 text-xs">
                {[
                  { label: "Not Visited", cls: "not-visited", count: statusCounts.not_visited || 0 },
                  { label: "Not Answered", cls: "not-answered", count: statusCounts.not_answered || 0 },
                  { label: "Answered", cls: "answered", count: statusCounts.answered || 0 },
                  { label: "Marked", cls: "marked-for-review", count: statusCounts.marked_for_review || 0 },
                  { label: "Ans & Marked", cls: "answered-and-marked", count: statusCounts.answered_and_marked || 0 },
                ].map((item) => (
                  <div key={item.cls} className="flex items-center gap-1.5">
                    <div className={`q-status ${item.cls}`} style={{ width: 16, height: 16, fontSize: "0.6rem", borderRadius: 4 }}></div>
                    <span className="text-gray-400">{item.count} {item.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Question grid */}
            <div className="flex-1 overflow-y-auto p-3">
              {/* Group by subject */}
              {test &&
                [...new Set(questions.map((q) => q.subject))].map((subject) => (
                  <div key={subject} className="mb-4">
                    <p className="text-xs font-semibold text-gray-400 mb-2 uppercase tracking-wider">
                      {subject}
                    </p>
                    <div className="grid grid-cols-5 gap-1.5">
                      {questions.map((q, idx) => {
                        if (q.subject !== subject) return null;
                        const response = attempt.responses[q.id];
                        const statusClass = response
                          ? response.status.replace(/_/g, "-")
                          : "not-visited";
                        return (
                          <button
                            key={q.id}
                            onClick={() => navigateToQuestion(idx)}
                            className={`q-status ${statusClass} ${
                              idx === currentIndex ? "ring-2 ring-white" : ""
                            }`}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Calculator */}
      {showCalculator && (
        <ExamCalculator onClose={() => setShowCalculator(false)} />
      )}

      {/* Rough Sheet */}
      {showRoughSheet && (
        <RoughSheet onClose={() => setShowRoughSheet(false)} />
      )}

      {/* Submit Confirmation Modal */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 fade-in">
          <div className="bg-[#1e293b] rounded-2xl p-6 max-w-md w-full mx-4 shadow-2xl scale-in">
            <h3 className="text-xl font-bold mb-4">Submit Test?</h3>
            <div className="space-y-2 mb-6 text-sm">
              <div className="flex justify-between p-2 rounded bg-[#0f172a]">
                <span className="text-gray-400">Total Questions</span>
                <span className="font-semibold">{questions.length}</span>
              </div>
              <div className="flex justify-between p-2 rounded bg-[#0f172a]">
                <span className="text-emerald-400">Answered</span>
                <span className="font-semibold">
                  {(statusCounts.answered || 0) + (statusCounts.answered_and_marked || 0)}
                </span>
              </div>
              <div className="flex justify-between p-2 rounded bg-[#0f172a]">
                <span className="text-red-400">Not Answered</span>
                <span className="font-semibold">
                  {(statusCounts.not_answered || 0) + (statusCounts.not_visited || 0)}
                </span>
              </div>
              <div className="flex justify-between p-2 rounded bg-[#0f172a]">
                <span className="text-purple-400">Marked for Review</span>
                <span className="font-semibold">
                  {(statusCounts.marked_for_review || 0) + (statusCounts.answered_and_marked || 0)}
                </span>
              </div>
              <div className="flex justify-between p-2 rounded bg-[#0f172a]">
                <span className="text-gray-400">Time Remaining</span>
                <span className="font-semibold font-mono">
                  {formatTime(attempt.remainingTimeSeconds)}
                </span>
              </div>
            </div>
            {(statusCounts.not_answered || 0) + (statusCounts.not_visited || 0) > 0 && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 text-sm mb-4">
                <AlertTriangle size={16} />
                You have unanswered questions!
              </div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => setShowSubmitConfirm(false)}
                className="flex-1 py-2.5 rounded-lg border border-[#334155] hover:bg-[#334155] transition-colors font-medium"
              >
                Continue Exam
              </button>
              <button
                onClick={() => {
                  setShowSubmitConfirm(false);
                  handleSubmit();
                }}
                className="flex-1 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 transition-colors font-medium flex items-center justify-center gap-2"
              >
                <CheckCircle2 size={16} /> Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
