// ============================================================
// GATE DA 2027 Mock Test Platform — Type Definitions
// ============================================================

// ---- Question Types ----
export type QuestionType = "MCQ" | "MSQ" | "NAT" | "ASSERTION_REASON";

export type QuestionStatus =
  | "not_visited"
  | "not_answered"
  | "answered"
  | "marked_for_review"
  | "answered_and_marked";

export interface Question {
  id: string;
  type: QuestionType;
  subject: string;
  topic: string;
  marks: number;
  negativeMarks: number;
  question: string; // Supports LaTeX with $ delimiters
  options?: string[];
  answer: string | string[]; // string for MCQ/NAT, string[] for MSQ
  explanation?: string;
  imageUrl?: string;
  difficulty?: "easy" | "medium" | "hard";
  // For Assertion-Reason
  assertion?: string;
  reason?: string;
}

// ---- Test Types ----
export type TestType = "full_length" | "subject_wise" | "topic_wise" | "custom";

export interface Test {
  id: string;
  name: string;
  type: TestType;
  durationMinutes: number;
  totalMarks: number;
  questionIds: string[];
  subjects: string[];
  createdAt: string;
  description?: string;
}

// ---- Attempt Types ----
export type AttemptStatus = "in_progress" | "completed" | "abandoned";

export interface QuestionResponse {
  questionId: string;
  selectedAnswer: string | string[] | null;
  status: QuestionStatus;
  timeSpentSeconds: number;
  isCorrect?: boolean;
  marksObtained?: number;
}

export interface TestAttempt {
  id: string;
  testId: string;
  testName: string;
  status: AttemptStatus;
  startedAt: string;
  completedAt?: string;
  responses: Record<string, QuestionResponse>; // keyed by questionId
  currentQuestionIndex: number;
  remainingTimeSeconds: number;
  score?: number;
  totalMarks?: number;
  accuracy?: number;
  percentile?: number;
  subjectScores?: Record<string, SubjectScore>;
}

export interface SubjectScore {
  subject: string;
  totalQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  score: number;
  maxMarks: number;
  accuracy: number;
  timeSpentSeconds: number;
}

// ---- Analytics Types ----
export interface TopicAnalysis {
  topic: string;
  subject: string;
  totalQuestions: number;
  correct: number;
  wrong: number;
  unattempted: number;
  accuracy: number;
  averageTimeSeconds: number;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  testsCompleted: number;
  questionsAttempted: number;
  totalTimeMinutes: number;
}

// ---- User Settings ----
export interface UserProfile {
  id: string;
  name: string;
  targetYear: number;
  createdAt: string;
}

export interface AppSettings {
  id: string;
  theme: "light" | "dark" | "system";
  fontSize: "small" | "medium" | "large";
  autoSaveInterval: number; // seconds
  showTimer: boolean;
  soundEffects: boolean;
  keyboardShortcuts: boolean;
  profile?: UserProfile;
}

// ---- Upload/Import Types ----
export interface UploadedFile {
  id: string;
  fileName: string;
  fileType: string;
  uploadedAt: string;
  questionCount: number;
  status: "success" | "partial" | "failed";
  errors?: ValidationError[];
}

export interface ValidationError {
  questionIndex: number;
  field: string;
  message: string;
  severity: "error" | "warning";
}

export interface ImportResult {
  totalParsed: number;
  totalImported: number;
  totalSkipped: number;
  errors: ValidationError[];
  duplicates: number;
}

// ---- GATE DA Subject Configuration ----
export const GATE_DA_SUBJECTS: Record<string, string[]> = {
  "Engineering Mathematics": [
    "Linear Algebra",
    "Calculus",
    "Probability",
    "Statistics",
    "Optimization",
  ],
  "Programming & Data Structures": [
    "Arrays",
    "Linked Lists",
    "Trees",
    "Graphs",
    "Complexity Analysis",
    "Algorithms",
  ],
  "Database Management": [
    "SQL",
    "Relational Model",
    "Normalization",
    "Transactions",
    "Indexing",
  ],
  "Machine Learning": [
    "Regression",
    "Classification",
    "Clustering",
    "Dimensionality Reduction",
    "Ensemble Methods",
    "Neural Networks",
    "Model Evaluation",
  ],
  "Artificial Intelligence": [
    "Search Algorithms",
    "Knowledge Representation",
    "Logic",
    "Planning",
    "NLP",
    "Computer Vision",
  ],
  "Data Science": [
    "Data Preprocessing",
    "Feature Engineering",
    "Data Visualization",
    "Big Data",
    "Time Series",
  ],
  "Python Programming": [
    "Syntax & Basics",
    "Data Structures",
    "Libraries (NumPy, Pandas)",
    "OOP",
    "File Handling",
  ],
  Aptitude: [
    "Quantitative Aptitude",
    "Verbal Ability",
    "Logical Reasoning",
    "Data Interpretation",
  ],
};

export const QUESTION_STATUS_COLORS: Record<QuestionStatus, string> = {
  not_visited: "#6b7280",       // Gray
  not_answered: "#ef4444",      // Red
  answered: "#22c55e",          // Green
  marked_for_review: "#a855f7", // Purple
  answered_and_marked: "#3b82f6", // Blue
};
