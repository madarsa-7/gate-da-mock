"use client";

import { useEffect, useState, useMemo } from "react";
import {
  Settings,
  Search,
  Trash2,
  Edit3,
  Save,
  X,
  Download,
  Upload,
  Plus,
  BookOpen,
  Filter,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { db, getAllQuestions, deleteQuestion, exportAllData, importAllData } from "@/lib/db";
import { generateId, downloadFile } from "@/lib/utils";
import type { Question } from "@/types";
import { GATE_DA_SUBJECTS } from "@/types";
import LatexRenderer from "@/components/LatexRenderer";

export default function AdminPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterType, setFilterType] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<Partial<Question>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    loadQuestions();
  }, []);

  async function loadQuestions() {
    try {
      const qs = await getAllQuestions();
      setQuestions(qs);
    } catch { /* DB not ready */ }
    setLoading(false);
  }

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (filterSubject && q.subject !== filterSubject) return false;
      if (filterType && q.type !== filterType) return false;
      if (search) {
        const s = search.toLowerCase();
        return (
          q.question.toLowerCase().includes(s) ||
          q.topic.toLowerCase().includes(s) ||
          q.subject.toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [questions, search, filterSubject, filterType]);

  async function handleDelete(id: string) {
    if (confirm("Delete this question?")) {
      await deleteQuestion(id);
      loadQuestions();
      showToast("Question deleted");
    }
  }

  async function handleBulkDelete() {
    if (!confirm(`Delete all ${filteredQuestions.length} filtered questions?`)) return;
    for (const q of filteredQuestions) {
      await deleteQuestion(q.id);
    }
    loadQuestions();
    showToast(`Deleted ${filteredQuestions.length} questions`);
  }

  function startEdit(q: Question) {
    setEditingId(q.id);
    setEditData({ ...q });
  }

  async function saveEdit() {
    if (!editingId || !editData) return;
    await db.questions.update(editingId, editData);
    setEditingId(null);
    setEditData({});
    loadQuestions();
    showToast("Question updated");
  }

  async function handleAddQuestion() {
    const newQ: Question = {
      id: generateId(),
      type: (editData.type as Question["type"]) || "MCQ",
      subject: editData.subject || "General",
      topic: editData.topic || "General",
      marks: editData.marks || 1,
      negativeMarks: editData.negativeMarks || 0.33,
      question: editData.question || "",
      options: editData.options || ["", "", "", ""],
      answer: editData.answer || "",
      explanation: editData.explanation || "",
    };
    await db.questions.put(newQ);
    setShowAdd(false);
    setEditData({});
    loadQuestions();
    showToast("Question added");
  }

  async function handleExport() {
    const data = await exportAllData();
    downloadFile(data, "gate-da-backup.json", "application/json");
    showToast("Backup exported");
  }

  async function handleImport() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const text = await file.text();
      try {
        await importAllData(text);
        loadQuestions();
        showToast("Backup imported successfully");
      } catch {
        showToast("Failed to import backup");
      }
    };
    input.click();
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  // Stats
  const subjectCounts = questions.reduce(
    (acc, q) => {
      acc[q.subject] = (acc[q.subject] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const typeCounts = questions.reduce(
    (acc, q) => {
      acc[q.type] = (acc[q.type] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold mb-1 flex items-center gap-2">
            <Settings size={24} /> Admin Panel
          </h1>
          <p className="text-[var(--color-muted-foreground)]">
            {questions.length} questions in database
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleImport}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-muted)] hover:bg-[var(--color-primary)] hover:text-white transition-all text-sm font-medium"
          >
            <Upload size={16} /> Import Backup
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-muted)] hover:bg-[var(--color-primary)] hover:text-white transition-all text-sm font-medium"
          >
            <Download size={16} /> Export Backup
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="glass-card p-4 rounded-xl">
          <p className="text-sm text-[var(--color-muted-foreground)]">Total Questions</p>
          <p className="text-2xl font-bold">{questions.length}</p>
        </div>
        {Object.entries(typeCounts).map(([type, count]) => (
          <div key={type} className="glass-card p-4 rounded-xl">
            <p className="text-sm text-[var(--color-muted-foreground)]">{type}</p>
            <p className="text-2xl font-bold">{count}</p>
          </div>
        ))}
      </div>

      {/* Subject breakdown */}
      <div className="glass-card p-4 rounded-xl">
        <h3 className="font-semibold mb-3">Questions by Subject</h3>
        <div className="flex flex-wrap gap-2">
          {Object.entries(subjectCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([subject, count]) => (
              <button
                key={subject}
                onClick={() => setFilterSubject(filterSubject === subject ? "" : subject)}
                className={`px-3 py-1.5 rounded-lg text-sm transition-all ${
                  filterSubject === subject
                    ? "bg-[var(--color-primary)] text-white"
                    : "bg-[var(--color-muted)] hover:bg-[var(--color-primary)]/20"
                }`}
              >
                {subject} ({count})
              </button>
            ))}
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex-1 min-w-[200px] relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-muted-foreground)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:border-[var(--color-primary)] focus:outline-none transition-colors"
          />
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="px-4 py-2.5 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:border-[var(--color-primary)] focus:outline-none transition-colors"
        >
          <option value="">All Types</option>
          <option value="MCQ">MCQ</option>
          <option value="MSQ">MSQ</option>
          <option value="NAT">NAT</option>
          <option value="ASSERTION_REASON">Assertion-Reason</option>
        </select>
        <button
          onClick={() => {
            setShowAdd(true);
            setEditData({
              type: "MCQ",
              marks: 1,
              negativeMarks: 0.33,
              options: ["", "", "", ""],
            });
          }}
          className="flex items-center gap-2 px-4 py-2.5 bg-[var(--color-primary)] text-white rounded-lg font-medium hover:opacity-90 transition-all"
        >
          <Plus size={16} /> Add Question
        </button>
        {filteredQuestions.length > 0 && filteredQuestions.length < questions.length && (
          <button
            onClick={handleBulkDelete}
            className="flex items-center gap-2 px-4 py-2.5 bg-red-500/20 text-red-400 rounded-lg text-sm hover:bg-red-500/30 transition-all"
          >
            <Trash2 size={16} /> Delete Filtered ({filteredQuestions.length})
          </button>
        )}
      </div>

      {/* Add/Edit Form */}
      {(showAdd || editingId) && (
        <div className="glass-card p-6 rounded-xl slide-in space-y-4">
          <h3 className="font-semibold text-lg">
            {showAdd ? "Add New Question" : "Edit Question"}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Type</label>
              <select
                value={editData.type || "MCQ"}
                onChange={(e) => setEditData({ ...editData, type: e.target.value as Question["type"] })}
                className="w-full px-4 py-2 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:outline-none"
              >
                <option value="MCQ">MCQ</option>
                <option value="MSQ">MSQ</option>
                <option value="NAT">NAT</option>
                <option value="ASSERTION_REASON">Assertion-Reason</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Subject</label>
              <select
                value={editData.subject || ""}
                onChange={(e) => setEditData({ ...editData, subject: e.target.value })}
                className="w-full px-4 py-2 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:outline-none"
              >
                {Object.keys(GATE_DA_SUBJECTS).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Topic</label>
              <input
                type="text"
                value={editData.topic || ""}
                onChange={(e) => setEditData({ ...editData, topic: e.target.value })}
                className="w-full px-4 py-2 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Marks</label>
              <select
                value={editData.marks || 1}
                onChange={(e) => {
                  const m = parseInt(e.target.value);
                  setEditData({
                    ...editData,
                    marks: m,
                    negativeMarks: editData.type === "MCQ" ? (m === 1 ? 0.33 : 0.66) : 0,
                  });
                }}
                className="w-full px-4 py-2 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:outline-none"
              >
                <option value={1}>1 Mark</option>
                <option value={2}>2 Marks</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Question (supports LaTeX with $ delimiters)</label>
            <textarea
              value={editData.question || ""}
              onChange={(e) => setEditData({ ...editData, question: e.target.value })}
              rows={3}
              className="w-full px-4 py-2 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:outline-none resize-y"
            />
          </div>
          {(editData.type === "MCQ" || editData.type === "MSQ" || editData.type === "ASSERTION_REASON") && (
            <div>
              <label className="text-sm font-medium mb-1 block">Options</label>
              <div className="space-y-2">
                {(editData.options || []).map((opt, i) => (
                  <input
                    key={i}
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const newOpts = [...(editData.options || [])];
                      newOpts[i] = e.target.value;
                      setEditData({ ...editData, options: newOpts });
                    }}
                    placeholder={`Option ${String.fromCharCode(65 + i)}`}
                    className="w-full px-4 py-2 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:outline-none"
                  />
                ))}
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Answer</label>
              <input
                type="text"
                value={Array.isArray(editData.answer) ? editData.answer.join("|") : editData.answer || ""}
                onChange={(e) => {
                  const val = e.target.value;
                  setEditData({
                    ...editData,
                    answer: editData.type === "MSQ" ? val.split("|") : val,
                  });
                }}
                placeholder={editData.type === "MSQ" ? "Option1|Option2" : "Correct answer"}
                className="w-full px-4 py-2 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Explanation</label>
              <input
                type="text"
                value={editData.explanation || ""}
                onChange={(e) => setEditData({ ...editData, explanation: e.target.value })}
                className="w-full px-4 py-2 rounded-lg bg-[var(--color-muted)] border border-[var(--color-border)] focus:outline-none"
              />
            </div>
          </div>
          <div className="flex gap-3 justify-end">
            <button
              onClick={() => {
                setShowAdd(false);
                setEditingId(null);
                setEditData({});
              }}
              className="px-4 py-2 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-muted)] transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={showAdd ? handleAddQuestion : saveEdit}
              className="px-6 py-2 rounded-lg bg-[var(--color-primary)] text-white font-medium hover:opacity-90 transition-all flex items-center gap-2"
            >
              <Save size={16} /> {showAdd ? "Add Question" : "Save Changes"}
            </button>
          </div>
        </div>
      )}

      {/* Questions List */}
      <div className="glass-card rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[var(--color-border)] flex items-center justify-between">
          <h3 className="font-semibold">
            Showing {filteredQuestions.length} of {questions.length} questions
          </h3>
        </div>
        <div className="max-h-[600px] overflow-y-auto">
          {filteredQuestions.length === 0 ? (
            <div className="p-12 text-center text-[var(--color-muted-foreground)]">
              {questions.length === 0
                ? "No questions in database. Upload some questions to get started."
                : "No questions match the current filters."}
            </div>
          ) : (
            filteredQuestions.slice(0, 100).map((q, idx) => (
              <div
                key={q.id}
                className="p-4 border-b border-[var(--color-border)] hover:bg-[var(--color-muted)] transition-colors group"
              >
                <div className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center text-sm font-semibold shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm leading-relaxed mb-2">
                      <LatexRenderer content={q.question} />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="text-xs px-2 py-0.5 rounded bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                        {q.type}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-[var(--color-muted)]">
                        {q.subject}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-[var(--color-muted)]">
                        {q.topic}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-[var(--color-muted)]">
                        {q.marks}M / -{q.negativeMarks}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400">
                        Ans: {Array.isArray(q.answer) ? q.answer.join(", ") : String(q.answer)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      onClick={() => startEdit(q)}
                      className="p-2 rounded-lg hover:bg-[var(--color-primary)]/20 text-[var(--color-primary)] transition-all"
                      title="Edit"
                    >
                      <Edit3 size={16} />
                    </button>
                    <button
                      onClick={() => handleDelete(q.id)}
                      className="p-2 rounded-lg hover:bg-red-500/20 text-red-400 transition-all"
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 px-6 py-3 rounded-xl bg-[var(--color-primary)] text-white shadow-2xl flex items-center gap-2 slide-in z-50">
          <CheckCircle2 size={18} /> {toast}
        </div>
      )}
    </div>
  );
}
