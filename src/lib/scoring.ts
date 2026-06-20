// ============================================================
// GATE DA 2027 — Scoring Engine
// Official GATE Marking Scheme Implementation
// ============================================================
import type {
  Question,
  TestAttempt,
  QuestionResponse,
  SubjectScore,
  TopicAnalysis,
} from "@/types";

/**
 * Calculate marks for a single question response
 * GATE Marking Rules:
 * MCQ 1-mark: +1 correct, -1/3 wrong
 * MCQ 2-mark: +2 correct, -2/3 wrong
 * MSQ: Full marks or 0 (no negative)
 * NAT: Full marks or 0 (no negative)
 */
export function calculateQuestionScore(
  question: Question,
  response: QuestionResponse
): number {
  if (!response.selectedAnswer || 
      (Array.isArray(response.selectedAnswer) && response.selectedAnswer.length === 0)) {
    return 0; // Not attempted
  }

  const isCorrect = checkAnswer(question, response);

  if (isCorrect) {
    return question.marks;
  }

  // Negative marking only for MCQ
  if (question.type === "MCQ" || question.type === "ASSERTION_REASON") {
    return -question.negativeMarks;
  }

  // MSQ and NAT: no negative marking
  return 0;
}

/**
 * Check if an answer is correct
 */
export function checkAnswer(
  question: Question,
  response: QuestionResponse
): boolean {
  if (!response.selectedAnswer) return false;

  switch (question.type) {
    case "MCQ":
    case "ASSERTION_REASON": {
      return (
        String(response.selectedAnswer).trim().toLowerCase() ===
        String(question.answer).trim().toLowerCase()
      );
    }

    case "MSQ": {
      const selected = Array.isArray(response.selectedAnswer)
        ? response.selectedAnswer.map((a) => String(a).trim().toLowerCase()).sort()
        : [String(response.selectedAnswer).trim().toLowerCase()];
      const correct = Array.isArray(question.answer)
        ? question.answer.map((a) => String(a).trim().toLowerCase()).sort()
        : [String(question.answer).trim().toLowerCase()];
      return (
        selected.length === correct.length &&
        selected.every((val, idx) => val === correct[idx])
      );
    }

    case "NAT": {
      const userAnswer = parseFloat(String(response.selectedAnswer));
      const correctAnswer = parseFloat(String(question.answer));
      if (isNaN(userAnswer) || isNaN(correctAnswer)) return false;
      // Allow 1% tolerance for NAT answers (as per GATE rules)
      const tolerance = Math.max(Math.abs(correctAnswer * 0.01), 0.01);
      return Math.abs(userAnswer - correctAnswer) <= tolerance;
    }

    default:
      return false;
  }
}

/**
 * Evaluate entire test attempt
 */
export function evaluateAttempt(
  attempt: TestAttempt,
  questions: Question[]
): TestAttempt {
  const questionMap = new Map(questions.map((q) => [q.id, q]));
  let totalScore = 0;
  let totalMaxMarks = 0;
  let totalCorrect = 0;
  let totalWrong = 0;
  let totalAttempted = 0;

  const subjectScoresMap: Record<string, SubjectScore> = {};
  const updatedResponses: Record<string, QuestionResponse> = {};

  for (const [qId, response] of Object.entries(attempt.responses)) {
    const question = questionMap.get(qId);
    if (!question) continue;

    totalMaxMarks += question.marks;
    const isCorrect = checkAnswer(question, response);
    const marksObtained = calculateQuestionScore(question, response);

    updatedResponses[qId] = {
      ...response,
      isCorrect,
      marksObtained,
    };

    totalScore += marksObtained;

    const hasAnswer =
      response.selectedAnswer !== null &&
      (!Array.isArray(response.selectedAnswer) || response.selectedAnswer.length > 0);

    if (hasAnswer) {
      totalAttempted++;
      if (isCorrect) totalCorrect++;
      else totalWrong++;
    }

    // Subject-wise scores
    const subject = question.subject;
    if (!subjectScoresMap[subject]) {
      subjectScoresMap[subject] = {
        subject,
        totalQuestions: 0,
        attempted: 0,
        correct: 0,
        wrong: 0,
        score: 0,
        maxMarks: 0,
        accuracy: 0,
        timeSpentSeconds: 0,
      };
    }
    const ss = subjectScoresMap[subject];
    ss.totalQuestions++;
    ss.maxMarks += question.marks;
    ss.score += marksObtained;
    ss.timeSpentSeconds += response.timeSpentSeconds;
    if (hasAnswer) {
      ss.attempted++;
      if (isCorrect) ss.correct++;
      else ss.wrong++;
    }
  }

  // Calculate accuracies
  for (const ss of Object.values(subjectScoresMap)) {
    ss.accuracy = ss.attempted > 0 ? (ss.correct / ss.attempted) * 100 : 0;
  }

  const accuracy = totalAttempted > 0 ? (totalCorrect / totalAttempted) * 100 : 0;
  const percentile = estimatePercentile(totalScore, totalMaxMarks);

  return {
    ...attempt,
    responses: updatedResponses,
    status: "completed",
    completedAt: new Date().toISOString(),
    score: Math.round(totalScore * 100) / 100,
    totalMarks: totalMaxMarks,
    accuracy: Math.round(accuracy * 100) / 100,
    percentile,
    subjectScores: subjectScoresMap,
  };
}

/**
 * Estimate percentile based on GATE DA historical trends
 * This is a rough estimation based on typical GATE score distributions
 */
export function estimatePercentile(score: number, maxMarks: number): number {
  if (maxMarks === 0) return 0;
  const percentage = (score / maxMarks) * 100;

  // Approximate GATE DA percentile mapping
  if (percentage >= 70) return 99 + (percentage - 70) * 0.03;
  if (percentage >= 60) return 97 + (percentage - 60) * 0.2;
  if (percentage >= 50) return 93 + (percentage - 50) * 0.4;
  if (percentage >= 40) return 85 + (percentage - 40) * 0.8;
  if (percentage >= 30) return 70 + (percentage - 30) * 1.5;
  if (percentage >= 20) return 45 + (percentage - 20) * 2.5;
  if (percentage >= 10) return 15 + (percentage - 10) * 3;
  return percentage * 1.5;

}

/**
 * Estimate GATE rank from percentile
 */
export function estimateRank(percentile: number, totalCandidates: number = 25000): number {
  return Math.max(1, Math.round(totalCandidates * (1 - percentile / 100)));
}

/**
 * Get topic-wise analysis from multiple attempts
 */
export function getTopicAnalysis(
  attempts: TestAttempt[],
  questions: Question[]
): TopicAnalysis[] {
  const questionMap = new Map(questions.map((q) => [q.id, q]));
  const topicMap: Record<string, TopicAnalysis> = {};

  for (const attempt of attempts) {
    if (attempt.status !== "completed") continue;

    for (const [qId, response] of Object.entries(attempt.responses)) {
      const question = questionMap.get(qId);
      if (!question) continue;

      const key = `${question.subject}|${question.topic}`;
      if (!topicMap[key]) {
        topicMap[key] = {
          topic: question.topic,
          subject: question.subject,
          totalQuestions: 0,
          correct: 0,
          wrong: 0,
          unattempted: 0,
          accuracy: 0,
          averageTimeSeconds: 0,
        };
      }

      const ta = topicMap[key];
      ta.totalQuestions++;
      ta.averageTimeSeconds += response.timeSpentSeconds;

      const hasAnswer =
        response.selectedAnswer !== null &&
        (!Array.isArray(response.selectedAnswer) || response.selectedAnswer.length > 0);

      if (!hasAnswer) {
        ta.unattempted++;
      } else if (response.isCorrect) {
        ta.correct++;
      } else {
        ta.wrong++;
      }
    }
  }

  // Calculate final metrics
  return Object.values(topicMap).map((ta) => ({
    ...ta,
    accuracy: ta.correct + ta.wrong > 0 ? (ta.correct / (ta.correct + ta.wrong)) * 100 : 0,
    averageTimeSeconds: ta.totalQuestions > 0 ? ta.averageTimeSeconds / ta.totalQuestions : 0,
  }));
}
