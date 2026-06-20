// ============================================================
// GATE DA 2027 — File Parsers (JSON, CSV, XLSX, Markdown)
// ============================================================
import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { Question } from "@/types";
import { generateId } from "./utils";
import { validateQuestions } from "./validators";
import type { ImportResult } from "@/types";

/**
 * Parse JSON file content into questions
 */
export function parseJSON(content: string): { questions: Question[]; errors: string[] } {
  const errors: string[] = [];
  try {
    const parsed = JSON.parse(content);
    let rawQuestions: Record<string, unknown>[];

    if (Array.isArray(parsed)) {
      rawQuestions = parsed;
    } else if (parsed.questions && Array.isArray(parsed.questions)) {
      rawQuestions = parsed.questions;
    } else {
      return { questions: [], errors: ["Invalid JSON format. Expected an array or object with 'questions' array."] };
    }

    const questions: Question[] = rawQuestions.map((q: Record<string, unknown>, idx: number) => {
      try {
        return normalizeQuestion(q, idx);
      } catch (e) {
        errors.push(`Question ${idx + 1}: ${(e as Error).message}`);
        return null;
      }
    }).filter(Boolean) as Question[];

    return { questions, errors };
  } catch {
    return { questions: [], errors: ["Failed to parse JSON. Please check the file format."] };
  }
}

/**
 * Parse CSV file content into questions
 */
export function parseCSV(content: string): { questions: Question[]; errors: string[] } {
  const errors: string[] = [];
  const result = Papa.parse(content, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h: string) => h.trim().toLowerCase(),
  });

  if (result.errors.length > 0) {
    errors.push(...result.errors.map((e) => `Row ${e.row}: ${e.message}`));
  }

  const questions: Question[] = result.data.map((row: unknown, idx: number) => {
    try {
      return normalizeQuestionFromCSV(row as Record<string, string>, idx);
    } catch (e) {
      errors.push(`Row ${idx + 2}: ${(e as Error).message}`);
      return null;
    }
  }).filter(Boolean) as Question[];

  return { questions, errors };
}

/**
 * Parse XLSX file into questions
 */
export function parseXLSX(buffer: ArrayBuffer): { questions: Question[]; errors: string[] } {
  const errors: string[] = [];
  try {
    const workbook = XLSX.read(buffer, { type: "array" });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json<Record<string, string>>(sheet);

    const questions: Question[] = data.map((row, idx) => {
      try {
        return normalizeQuestionFromCSV(row, idx);
      } catch (e) {
        errors.push(`Row ${idx + 2}: ${(e as Error).message}`);
        return null;
      }
    }).filter(Boolean) as Question[];

    return { questions, errors };
  } catch {
    return { questions: [], errors: ["Failed to parse XLSX file."] };
  }
}

/**
 * Parse Markdown question bank
 * Format:
 * ## Question 1
 * **Type:** MCQ
 * **Subject:** Machine Learning
 * **Topic:** Regression
 * **Marks:** 1
 * 
 * Which algorithm is used for regression?
 * 
 * - [x] Linear Regression
 * - [ ] KNN
 * - [ ] K-Means
 * - [ ] Apriori
 * 
 * **Explanation:** Linear Regression predicts continuous values.
 */
export function parseMarkdown(content: string): { questions: Question[]; errors: string[] } {
  const errors: string[] = [];
  const questions: Question[] = [];
  const blocks = content.split(/^## /m).filter(Boolean);

  blocks.forEach((block, idx) => {
    try {
      const lines = block.trim().split("\n");
      const meta: Record<string, string> = {};
      const optionLines: string[] = [];
      const questionLines: string[] = [];
      let explanation = "";
      let section: "meta" | "question" | "options" | "explanation" = "meta";

      for (const line of lines.slice(1)) {
        const trimmed = line.trim();
        const metaMatch = trimmed.match(/^\*\*(\w[\w\s]*?):\*\*\s*(.+)$/);
        if (metaMatch) {
          if (metaMatch[1].toLowerCase() === "explanation") {
            explanation = metaMatch[2];
            section = "explanation";
          } else {
            meta[metaMatch[1].toLowerCase()] = metaMatch[2];
          }
          continue;
        }

        if (trimmed.startsWith("- [")) {
          section = "options";
          optionLines.push(trimmed);
          continue;
        }

        if (section === "meta" && trimmed) {
          section = "question";
        }
        if (section === "question") {
          questionLines.push(trimmed);
        }
      }

      const options = optionLines.map((o) => o.replace(/^-\s*\[.\]\s*/, "").trim());
      const correctOptions = optionLines
        .filter((o) => o.includes("[x]"))
        .map((o) => o.replace(/^-\s*\[x\]\s*/, "").trim());

      const type = (meta.type?.toUpperCase() as Question["type"]) || "MCQ";
      const marks = parseInt(meta.marks || "1");
      const negativeMarks = type === "MCQ" ? (marks === 1 ? 0.33 : 0.66) : 0;

      questions.push({
        id: generateId(),
        type,
        subject: meta.subject || "General",
        topic: meta.topic || "General",
        marks,
        negativeMarks,
        question: questionLines.join("\n").trim(),
        options: options.length > 0 ? options : undefined,
        answer: correctOptions.length === 1 ? correctOptions[0] : correctOptions,
        explanation: explanation || undefined,
        difficulty: (meta.difficulty as Question["difficulty"]) || undefined,
      });
    } catch (e) {
      errors.push(`Block ${idx + 1}: ${(e as Error).message}`);
    }
  });

  return { questions, errors };
}

/**
 * Normalize a raw JSON question object
 */
function normalizeQuestion(raw: Record<string, unknown>, idx: number): Question {
  const type = String(raw.type || "MCQ").toUpperCase() as Question["type"];
  const marks = Number(raw.marks || 1);

  let negativeMarks = Number(raw.negative_marks ?? raw.negativeMarks ?? -1);
  if (negativeMarks < 0) {
    if (type === "MCQ" || type === "ASSERTION_REASON") {
      negativeMarks = marks === 1 ? 0.33 : 0.66;
    } else {
      negativeMarks = 0;
    }
  }

  const question = String(raw.question || "");
  if (!question) throw new Error("Question text is required");

  const answer = raw.answer;
  if (answer === undefined || answer === null || answer === "") {
    throw new Error("Answer is required");
  }

  return {
    id: String(raw.id || generateId()),
    type,
    subject: String(raw.subject || "General"),
    topic: String(raw.topic || "General"),
    marks,
    negativeMarks,
    question,
    options: Array.isArray(raw.options) ? raw.options.map(String) : undefined,
    answer: Array.isArray(answer) ? answer.map(String) : String(answer),
    explanation: raw.explanation ? String(raw.explanation) : undefined,
    imageUrl: raw.imageUrl ? String(raw.imageUrl) : raw.image_url ? String(raw.image_url) : undefined,
    difficulty: raw.difficulty ? String(raw.difficulty) as Question["difficulty"] : undefined,
    assertion: raw.assertion ? String(raw.assertion) : undefined,
    reason: raw.reason ? String(raw.reason) : undefined,
  };
}

/**
 * Normalize from CSV/XLSX row
 */
function normalizeQuestionFromCSV(row: Record<string, string>, idx: number): Question {
  const type = String(row.type || "MCQ").toUpperCase() as Question["type"];
  const marks = parseInt(row.marks || "1");

  let negativeMarks = parseFloat(row.negative_marks || row.negativemarks || "-1");
  if (negativeMarks < 0) {
    negativeMarks = type === "MCQ" ? (marks === 1 ? 0.33 : 0.66) : 0;
  }

  const question = row.question;
  if (!question) throw new Error("Question text is required");

  // Options: comma-separated or individual columns
  let options: string[] | undefined;
  if (row.options) {
    options = row.options.split("|").map((o) => o.trim());
  } else if (row.option_a || row.option1) {
    options = [];
    for (let i = 1; i <= 6; i++) {
      const opt = row[`option_${String.fromCharCode(96 + i)}`] || row[`option${i}`];
      if (opt) options.push(opt);
    }
  }

  const answer = row.answer;
  if (!answer) throw new Error("Answer is required");

  return {
    id: row.id || generateId(),
    type,
    subject: row.subject || "General",
    topic: row.topic || "General",
    marks,
    negativeMarks,
    question,
    options,
    answer: type === "MSQ" ? answer.split("|").map((a) => a.trim()) : answer,
    explanation: row.explanation || undefined,
    difficulty: (row.difficulty as Question["difficulty"]) || undefined,
  };
}

/**
 * Auto-detect file type and parse
 */
export async function parseFile(
  file: File
): Promise<{ questions: Question[]; errors: string[] }> {
  const extension = file.name.split(".").pop()?.toLowerCase();

  switch (extension) {
    case "json": {
      const text = await file.text();
      return parseJSON(text);
    }
    case "csv": {
      const text = await file.text();
      return parseCSV(text);
    }
    case "xlsx":
    case "xls": {
      const buffer = await file.arrayBuffer();
      return parseXLSX(buffer);
    }
    case "md":
    case "markdown": {
      const text = await file.text();
      return parseMarkdown(text);
    }
    default:
      return { questions: [], errors: [`Unsupported file format: .${extension}`] };
  }
}

/**
 * Process and import questions with full validation
 */
export async function processImport(
  questions: Question[]
): Promise<ImportResult> {
  const validation = validateQuestions(questions);
  return {
    totalParsed: questions.length,
    totalImported: questions.length - validation.errors.filter((e) => e.severity === "error").length,
    totalSkipped: validation.errors.filter((e) => e.severity === "error").length,
    errors: validation.errors,
    duplicates: validation.duplicateCount,
  };
}
