// ============================================================
// GATE DA 2027 — Dexie.js Database Layer
// ============================================================
import Dexie, { type EntityTable } from "dexie";
import type {
  Question,
  Test,
  TestAttempt,
  AppSettings,
  UploadedFile,
  DailyActivity,
} from "@/types";

// Database class
class GateDADatabase extends Dexie {
  questions!: EntityTable<Question, "id">;
  tests!: EntityTable<Test, "id">;
  attempts!: EntityTable<TestAttempt, "id">;
  settings!: EntityTable<AppSettings, "id">;
  uploads!: EntityTable<UploadedFile, "id">;
  dailyActivity!: EntityTable<DailyActivity, "date">;

  constructor() {
    super("GateDA2027");

    this.version(1).stores({
      questions: "id, type, subject, topic, marks, difficulty",
      tests: "id, type, name, createdAt",
      attempts: "id, testId, status, startedAt, completedAt",
      settings: "id",
      uploads: "id, uploadedAt, status",
      dailyActivity: "date",
    });
  }
}

// Singleton instance
export const db = new GateDADatabase();

// ---- Helper Functions ----

export async function getSettings(): Promise<AppSettings> {
  let settings = await db.settings.get("default");
  if (!settings) {
    settings = {
      id: "default",
      theme: "dark",
      fontSize: "medium",
      autoSaveInterval: 10,
      showTimer: true,
      soundEffects: true,
      keyboardShortcuts: true,
    };
    await db.settings.put(settings);
  }
  return settings;
}

export async function updateSettings(
  updates: Partial<AppSettings>
): Promise<void> {
  await db.settings.update("default", updates);
}

export async function addQuestions(questions: Question[]): Promise<void> {
  await db.questions.bulkPut(questions);
}

export async function getQuestionsBySubject(
  subject: string
): Promise<Question[]> {
  return db.questions.where("subject").equals(subject).toArray();
}

export async function getQuestionsByTopic(
  topic: string
): Promise<Question[]> {
  return db.questions.where("topic").equals(topic).toArray();
}

export async function getAllQuestions(): Promise<Question[]> {
  return db.questions.toArray();
}

export async function deleteQuestion(id: string): Promise<void> {
  await db.questions.delete(id);
}

export async function createTest(test: Test): Promise<string> {
  await db.tests.put(test);
  return test.id;
}

export async function getAllTests(): Promise<Test[]> {
  return db.tests.orderBy("createdAt").reverse().toArray();
}

export async function getTest(id: string): Promise<Test | undefined> {
  return db.tests.get(id);
}

export async function deleteTest(id: string): Promise<void> {
  await db.tests.delete(id);
}

export async function saveAttempt(attempt: TestAttempt): Promise<void> {
  await db.attempts.put(attempt);
}

export async function getAttempt(
  id: string
): Promise<TestAttempt | undefined> {
  return db.attempts.get(id);
}

export async function getAttemptsByTest(
  testId: string
): Promise<TestAttempt[]> {
  return db.attempts.where("testId").equals(testId).toArray();
}

export async function getAllAttempts(): Promise<TestAttempt[]> {
  return db.attempts.orderBy("startedAt").reverse().toArray();
}

export async function getInProgressAttempt(): Promise<
  TestAttempt | undefined
> {
  const attempts = await db.attempts
    .where("status")
    .equals("in_progress")
    .toArray();
  return attempts[0];
}

export async function recordDailyActivity(
  activity: DailyActivity
): Promise<void> {
  const existing = await db.dailyActivity.get(activity.date);
  if (existing) {
    await db.dailyActivity.update(activity.date, {
      testsCompleted: existing.testsCompleted + activity.testsCompleted,
      questionsAttempted:
        existing.questionsAttempted + activity.questionsAttempted,
      totalTimeMinutes: existing.totalTimeMinutes + activity.totalTimeMinutes,
    });
  } else {
    await db.dailyActivity.put(activity);
  }
}

export async function getDailyActivities(
  days: number = 90
): Promise<DailyActivity[]> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = cutoff.toISOString().split("T")[0];
  return db.dailyActivity
    .where("date")
    .aboveOrEqual(cutoffStr)
    .toArray();
}

// Export all data for backup
export async function exportAllData(): Promise<string> {
  const data = {
    questions: await db.questions.toArray(),
    tests: await db.tests.toArray(),
    attempts: await db.attempts.toArray(),
    settings: await db.settings.toArray(),
    dailyActivity: await db.dailyActivity.toArray(),
    exportedAt: new Date().toISOString(),
  };
  return JSON.stringify(data, null, 2);
}

// Import backup data
export async function importAllData(jsonString: string): Promise<void> {
  const data = JSON.parse(jsonString);
  await db.transaction(
    "rw",
    [db.questions, db.tests, db.attempts, db.settings, db.dailyActivity],
    async () => {
      if (data.questions) await db.questions.bulkPut(data.questions);
      if (data.tests) await db.tests.bulkPut(data.tests);
      if (data.attempts) await db.attempts.bulkPut(data.attempts);
      if (data.settings) await db.settings.bulkPut(data.settings);
      if (data.dailyActivity)
        await db.dailyActivity.bulkPut(data.dailyActivity);
    }
  );
}
