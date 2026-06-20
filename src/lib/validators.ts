// ============================================================
// GATE DA 2027 — Question Validators
// ============================================================
import type { Question, ValidationError } from "@/types";
import { GATE_DA_SUBJECTS } from "@/types";

interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  duplicateCount: number;
}

/**
 * Validate an array of questions
 */
export function validateQuestions(questions: Question[]): ValidationResult {
  const errors: ValidationError[] = [];
  const seen = new Set<string>();
  let duplicateCount = 0;

  questions.forEach((q, idx) => {
    // Check required fields
    if (!q.question || q.question.trim().length === 0) {
      errors.push({
        questionIndex: idx,
        field: "question",
        message: "Question text is required",
        severity: "error",
      });
    }

    if (q.answer === undefined || q.answer === null || q.answer === "") {
      errors.push({
        questionIndex: idx,
        field: "answer",
        message: "Answer is required",
        severity: "error",
      });
    }

    // Validate question type
    if (!["MCQ", "MSQ", "NAT", "ASSERTION_REASON"].includes(q.type)) {
      errors.push({
        questionIndex: idx,
        field: "type",
        message: `Invalid question type: ${q.type}. Must be MCQ, MSQ, NAT, or ASSERTION_REASON`,
        severity: "error",
      });
    }

    // Validate marks
    if (![1, 2].includes(q.marks)) {
      errors.push({
        questionIndex: idx,
        field: "marks",
        message: `Invalid marks: ${q.marks}. GATE questions are either 1 or 2 marks`,
        severity: "warning",
      });
    }

    // Validate MCQ/MSQ options
    if ((q.type === "MCQ" || q.type === "MSQ") && (!q.options || q.options.length < 2)) {
      errors.push({
        questionIndex: idx,
        field: "options",
        message: "MCQ/MSQ questions must have at least 2 options",
        severity: "error",
      });
    }

    // Validate MCQ answer is in options
    if (q.type === "MCQ" && q.options && typeof q.answer === "string") {
      if (!q.options.map(o => o.toLowerCase().trim()).includes(q.answer.toLowerCase().trim())) {
        errors.push({
          questionIndex: idx,
          field: "answer",
          message: `Answer "${q.answer}" not found in options`,
          severity: "warning",
        });
      }
    }

    // Validate MSQ answers are in options
    if (q.type === "MSQ" && q.options && Array.isArray(q.answer)) {
      const optionsLower = q.options.map(o => o.toLowerCase().trim());
      for (const ans of q.answer) {
        if (!optionsLower.includes(ans.toLowerCase().trim())) {
          errors.push({
            questionIndex: idx,
            field: "answer",
            message: `Answer "${ans}" not found in options`,
            severity: "warning",
          });
        }
      }
    }

    // Validate NAT answer is numeric
    if (q.type === "NAT" && isNaN(parseFloat(String(q.answer)))) {
      errors.push({
        questionIndex: idx,
        field: "answer",
        message: "NAT answer must be a number",
        severity: "error",
      });
    }

    // Validate subject
    const validSubjects = Object.keys(GATE_DA_SUBJECTS);
    if (q.subject && !validSubjects.includes(q.subject)) {
      errors.push({
        questionIndex: idx,
        field: "subject",
        message: `Unknown subject: "${q.subject}". Known subjects: ${validSubjects.join(", ")}`,
        severity: "warning",
      });
    }

    // Validate negative marks consistency
    if (q.type === "MCQ" || q.type === "ASSERTION_REASON") {
      const expectedNeg = q.marks === 1 ? 0.33 : 0.66;
      if (Math.abs(q.negativeMarks - expectedNeg) > 0.01) {
        errors.push({
          questionIndex: idx,
          field: "negativeMarks",
          message: `Negative marks (${q.negativeMarks}) don't match GATE rules. Expected ${expectedNeg} for ${q.marks}-mark MCQ`,
          severity: "warning",
        });
      }
    }

    // Check for duplicates (based on question text similarity)
    const fingerprint = q.question.toLowerCase().replace(/\s+/g, " ").trim().substring(0, 100);
    if (seen.has(fingerprint)) {
      duplicateCount++;
      errors.push({
        questionIndex: idx,
        field: "question",
        message: "Possible duplicate question detected",
        severity: "warning",
      });
    }
    seen.add(fingerprint);
  });

  return {
    isValid: errors.filter((e) => e.severity === "error").length === 0,
    errors,
    duplicateCount,
  };
}

/**
 * Validate a single question for quick inline validation
 */
export function validateSingleQuestion(q: Partial<Question>): string[] {
  const errors: string[] = [];
  if (!q.question) errors.push("Question text is required");
  if (!q.answer) errors.push("Answer is required");
  if (!q.type) errors.push("Question type is required");
  if (!q.subject) errors.push("Subject is required");
  if ((q.type === "MCQ" || q.type === "MSQ") && (!q.options || q.options.length < 2)) {
    errors.push("At least 2 options required for MCQ/MSQ");
  }
  return errors;
}
