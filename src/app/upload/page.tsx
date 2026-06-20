"use client";

import { useState, useCallback } from "react";
import {
  Upload,
  FileJson,
  FileSpreadsheet,
  FileText,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  X,
  Download,
  Eye,
  Loader2,
} from "lucide-react";
import { parseFile } from "@/lib/file-parser";
import { validateQuestions } from "@/lib/validators";
import { db, addQuestions } from "@/lib/db";
import { generateId } from "@/lib/utils";
import type { Question, ValidationError } from "@/types";
import LatexRenderer from "@/components/LatexRenderer";

export default function UploadPage() {
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [parsedQuestions, setParsedQuestions] = useState<Question[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [importSuccess, setImportSuccess] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const [previewQuestion, setPreviewQuestion] = useState<number | null>(null);

  const handleFile = useCallback(async (file: File) => {
    setUploading(true);
    setImportSuccess(false);
    setParsedQuestions([]);
    setParseErrors([]);
    setValidationErrors([]);

    try {
      const { questions, errors } = await parseFile(file);
      setParseErrors(errors);

      if (questions.length > 0) {
        // Ensure unique IDs
        const withIds = questions.map((q) => ({
          ...q,
          id: q.id || generateId(),
        }));
        setParsedQuestions(withIds);

        // Validate
        const validation = validateQuestions(withIds);
        setValidationErrors(validation.errors);
      }
    } catch {
      setParseErrors(["Failed to parse file. Please check the format."]);
    }

    setUploading(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleImport = useCallback(async () => {
    if (parsedQuestions.length === 0) return;

    try {
      // Filter out questions with critical errors
      const errorIndices = new Set(
        validationErrors
          .filter((e) => e.severity === "error")
          .map((e) => e.questionIndex)
      );
      const validQuestions = parsedQuestions.filter(
        (_, idx) => !errorIndices.has(idx)
      );

      await addQuestions(validQuestions);
      setImportedCount(validQuestions.length);
      setImportSuccess(true);
      setParsedQuestions([]);

      // Record upload
      await db.uploads.put({
        id: generateId(),
        fileName: "Uploaded file",
        fileType: "json",
        uploadedAt: new Date().toISOString(),
        questionCount: validQuestions.length,
        status: errorIndices.size > 0 ? "partial" : "success",
        errors: validationErrors,
      });
    } catch {
      setParseErrors(["Failed to save questions to database."]);
    }
  }, [parsedQuestions, validationErrors]);

  const errorCount = validationErrors.filter((e) => e.severity === "error").length;
  const warningCount = validationErrors.filter((e) => e.severity === "warning").length;

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-6 fade-in">
      <div>
        <h1 className="text-2xl font-bold mb-1">Upload Questions</h1>
        <p className="text-[var(--color-muted-foreground)]">
          Import question banks from JSON, CSV, Excel, or Markdown files
        </p>
      </div>

      {/* Success message */}
      {importSuccess && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 slide-in">
          <CheckCircle2 size={20} />
          <p className="font-medium">
            Successfully imported {importedCount} questions!
          </p>
          <button
            onClick={() => setImportSuccess(false)}
            className="ml-auto hover:opacity-70"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Drop Zone */}
      <div
        className={`drop-zone ${dragOver ? "dragover" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => document.getElementById("file-input")?.click()}
      >
        <input
          id="file-input"
          type="file"
          className="hidden"
          accept=".json,.csv,.xlsx,.xls,.md,.markdown"
          onChange={handleFileInput}
        />
        {uploading ? (
          <div className="py-8">
            <Loader2 size={40} className="mx-auto mb-3 animate-spin text-[var(--color-primary)]" />
            <p className="font-medium">Processing file...</p>
          </div>
        ) : (
          <div className="py-8">
            <Upload
              size={40}
              className="mx-auto mb-3 text-[var(--color-muted-foreground)]"
            />
            <p className="font-medium mb-2">
              Drop your question file here or click to browse
            </p>
            <div className="flex items-center justify-center gap-4 text-sm text-[var(--color-muted-foreground)]">
              <span className="flex items-center gap-1">
                <FileJson size={14} /> JSON
              </span>
              <span className="flex items-center gap-1">
                <FileSpreadsheet size={14} /> CSV / Excel
              </span>
              <span className="flex items-center gap-1">
                <FileText size={14} /> Markdown
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Parse Errors */}
      {parseErrors.length > 0 && (
        <div className="glass-card p-4 rounded-xl border-red-500/30 space-y-2">
          <h3 className="font-semibold text-red-400 flex items-center gap-2">
            <AlertCircle size={18} /> Parse Errors
          </h3>
          {parseErrors.map((err, i) => (
            <p key={i} className="text-sm text-red-400/80 ml-6">
              {err}
            </p>
          ))}
        </div>
      )}

      {/* Parsed Questions Summary */}
      {parsedQuestions.length > 0 && (
        <div className="space-y-4 slide-in">
          {/* Summary */}
          <div className="glass-card p-6 rounded-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg">
                Parsed {parsedQuestions.length} Questions
              </h3>
              <div className="flex gap-3 text-sm">
                {errorCount > 0 && (
                  <span className="flex items-center gap-1 text-red-400">
                    <AlertCircle size={14} /> {errorCount} errors
                  </span>
                )}
                {warningCount > 0 && (
                  <span className="flex items-center gap-1 text-amber-400">
                    <AlertTriangle size={14} /> {warningCount} warnings
                  </span>
                )}
                {errorCount === 0 && warningCount === 0 && (
                  <span className="flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 size={14} /> All valid
                  </span>
                )}
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              {Object.entries(
                parsedQuestions.reduce(
                  (acc, q) => {
                    acc[q.type] = (acc[q.type] || 0) + 1;
                    return acc;
                  },
                  {} as Record<string, number>
                )
              ).map(([type, count]) => (
                <div
                  key={type}
                  className="p-3 rounded-lg bg-[var(--color-muted)]"
                >
                  <p className="text-xs text-[var(--color-muted-foreground)]">
                    {type}
                  </p>
                  <p className="text-lg font-bold">{count}</p>
                </div>
              ))}
            </div>

            {/* Import Button */}
            <button
              onClick={handleImport}
              className="w-full py-3 rounded-xl bg-[var(--color-primary)] text-white font-semibold hover:opacity-90 transition-all flex items-center justify-center gap-2"
            >
              <CheckCircle2 size={18} />
              Import {parsedQuestions.length - errorCount} Questions
              {errorCount > 0 &&
                ` (${errorCount} will be skipped due to errors)`}
            </button>
          </div>

          {/* Validation Errors */}
          {validationErrors.length > 0 && (
            <div className="glass-card p-4 rounded-xl max-h-60 overflow-y-auto space-y-2">
              <h3 className="font-semibold mb-2">Validation Issues</h3>
              {validationErrors.map((err, i) => (
                <div
                  key={i}
                  className={`text-sm flex items-start gap-2 ${
                    err.severity === "error"
                      ? "text-red-400"
                      : "text-amber-400"
                  }`}
                >
                  {err.severity === "error" ? (
                    <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  ) : (
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                  )}
                  <span>
                    Q{err.questionIndex + 1} — {err.field}: {err.message}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Question Preview */}
          <div className="glass-card rounded-xl overflow-hidden">
            <div className="p-4 border-b border-[var(--color-border)] flex items-center justify-between">
              <h3 className="font-semibold">Question Preview</h3>
              <span className="text-sm text-[var(--color-muted-foreground)]">
                Click a question to preview
              </span>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {parsedQuestions.slice(0, 50).map((q, idx) => (
                <div
                  key={q.id}
                  className={`flex items-center gap-3 p-3 border-b border-[var(--color-border)] cursor-pointer hover:bg-[var(--color-muted)] transition-colors ${
                    previewQuestion === idx ? "bg-[var(--color-muted)]" : ""
                  }`}
                  onClick={() =>
                    setPreviewQuestion(previewQuestion === idx ? null : idx)
                  }
                >
                  <span className="w-8 h-8 rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center text-sm font-semibold shrink-0">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate">{q.question}</p>
                    <div className="flex gap-2 mt-1">
                      <span className="text-xs px-2 py-0.5 rounded bg-[var(--color-muted)] text-[var(--color-muted-foreground)]">
                        {q.type}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-[var(--color-muted)] text-[var(--color-muted-foreground)]">
                        {q.subject}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-[var(--color-muted)] text-[var(--color-muted-foreground)]">
                        {q.marks}M
                      </span>
                    </div>
                  </div>
                  <Eye size={16} className="text-[var(--color-muted-foreground)] shrink-0" />
                </div>
              ))}
            </div>

            {/* Preview Detail */}
            {previewQuestion !== null && parsedQuestions[previewQuestion] && (
              <div className="p-6 bg-[var(--color-muted)] border-t border-[var(--color-border)] slide-in">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-sm font-semibold text-[var(--color-primary)]">
                    {parsedQuestions[previewQuestion].type}
                  </span>
                  <span className="text-sm text-[var(--color-muted-foreground)]">•</span>
                  <span className="text-sm">{parsedQuestions[previewQuestion].subject}</span>
                  <span className="text-sm text-[var(--color-muted-foreground)]">•</span>
                  <span className="text-sm">{parsedQuestions[previewQuestion].topic}</span>
                  <span className="text-sm text-[var(--color-muted-foreground)]">•</span>
                  <span className="text-sm font-semibold">{parsedQuestions[previewQuestion].marks} Mark{parsedQuestions[previewQuestion].marks > 1 ? 's' : ''}</span>
                </div>
                <div className="mb-4">
                  <LatexRenderer content={parsedQuestions[previewQuestion].question} className="text-base" />
                </div>
                {parsedQuestions[previewQuestion].options && (
                  <div className="space-y-2 mb-4">
                    {parsedQuestions[previewQuestion].options!.map((opt, oi) => (
                      <div
                        key={oi}
                        className={`p-3 rounded-lg border ${
                          String(parsedQuestions[previewQuestion].answer) === opt ||
                          (Array.isArray(parsedQuestions[previewQuestion].answer) &&
                            (parsedQuestions[previewQuestion].answer as string[]).includes(opt))
                            ? "border-emerald-500/30 bg-emerald-500/10"
                            : "border-[var(--color-border)]"
                        }`}
                      >
                        <LatexRenderer content={`${String.fromCharCode(65 + oi)}. ${opt}`} className="text-sm" />
                      </div>
                    ))}
                  </div>
                )}
                {parsedQuestions[previewQuestion].explanation && (
                  <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                    <p className="text-xs font-semibold text-blue-400 mb-1">Explanation</p>
                    <LatexRenderer content={parsedQuestions[previewQuestion].explanation!} className="text-sm" />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Supported Formats */}
      <div className="glass-card p-6 rounded-xl">
        <h3 className="font-semibold mb-4">Supported Formats</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            {
              icon: FileJson,
              name: "JSON",
              ext: ".json",
              desc: 'Array of question objects or {"questions": [...]}',
            },
            {
              icon: FileSpreadsheet,
              name: "CSV",
              ext: ".csv",
              desc: "Columns: question, type, subject, topic, marks, options, answer",
            },
            {
              icon: FileSpreadsheet,
              name: "Excel",
              ext: ".xlsx",
              desc: "Same column format as CSV",
            },
            {
              icon: FileText,
              name: "Markdown",
              ext: ".md",
              desc: "Structured format with ## headers and [x] answers",
            },
          ].map((fmt) => (
            <div
              key={fmt.name}
              className="flex items-start gap-3 p-3 rounded-lg bg-[var(--color-muted)]"
            >
              <fmt.icon size={20} className="text-[var(--color-primary)] mt-0.5" />
              <div>
                <p className="font-medium text-sm">
                  {fmt.name}{" "}
                  <span className="text-[var(--color-muted-foreground)]">
                    ({fmt.ext})
                  </span>
                </p>
                <p className="text-xs text-[var(--color-muted-foreground)]">
                  {fmt.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
