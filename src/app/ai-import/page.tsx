"use client";

import { useState } from "react";
import {
  Sparkles,
  Download,
  Copy,
  CheckCircle2,
  FileJson,
  MessageSquare,
  Lightbulb,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import Link from "next/link";

const JSON_TEMPLATE = `{
  "test_name": "GATE DA Mock Test 01",
  "duration_minutes": 180,
  "total_marks": 100,
  "questions": [
    {
      "id": 1,
      "type": "MCQ",
      "subject": "Machine Learning",
      "topic": "Regression",
      "marks": 1,
      "negative_marks": 0.33,
      "question": "Which algorithm is used for regression?",
      "options": [
        "Linear Regression",
        "KNN",
        "K-Means",
        "Apriori"
      ],
      "answer": "Linear Regression",
      "explanation": "Linear Regression predicts continuous values."
    },
    {
      "id": 2,
      "type": "MSQ",
      "subject": "Machine Learning",
      "topic": "Classification",
      "marks": 2,
      "negative_marks": 0,
      "question": "Which of the following are supervised learning algorithms?",
      "options": [
        "Random Forest",
        "K-Means",
        "SVM",
        "DBSCAN"
      ],
      "answer": ["Random Forest", "SVM"],
      "explanation": "Random Forest and SVM are supervised. K-Means and DBSCAN are unsupervised."
    },
    {
      "id": 3,
      "type": "NAT",
      "subject": "Engineering Mathematics",
      "topic": "Linear Algebra",
      "marks": 2,
      "negative_marks": 0,
      "question": "Find the determinant of the matrix $$\\\\begin{bmatrix} 1 & 2 \\\\\\\\ 3 & 4 \\\\end{bmatrix}$$",
      "answer": "-2",
      "explanation": "det = (1)(4) - (2)(3) = 4 - 6 = -2"
    }
  ]
}`;

const AI_PROMPTS: { model: string; prompt: string }[] = [
  {
    model: "ChatGPT / GPT-4",
    prompt: `Generate 10 GATE Data Science and AI (GATE DA) exam questions in JSON format. Include a mix of MCQ (single correct, 4 options), MSQ (multiple correct), and NAT (numerical answer) questions.

Cover these subjects: Machine Learning, Engineering Mathematics, Programming & Data Structures, Database Management.

Use this exact JSON structure for each question:
{
  "id": <number>,
  "type": "MCQ" | "MSQ" | "NAT",
  "subject": "<subject name>",
  "topic": "<specific topic>",
  "marks": 1 or 2,
  "negative_marks": 0.33 for 1-mark MCQ, 0.66 for 2-mark MCQ, 0 for MSQ/NAT,
  "question": "<question text, use LaTeX with $ delimiters for math>",
  "options": ["A", "B", "C", "D"] (omit for NAT),
  "answer": "<correct option text>" or ["opt1", "opt2"] for MSQ or "<number>" for NAT,
  "explanation": "<detailed explanation>"
}

Return ONLY valid JSON array wrapped in: {"questions": [...]}`,
  },
  {
    model: "Claude",
    prompt: `I'm preparing for GATE DA (Data Science & AI) 2027. Please generate 10 practice questions following the official GATE exam format.

Requirements:
- Mix of 1-mark and 2-mark questions
- Question types: MCQ (single correct), MSQ (multiple correct), NAT (numerical)
- Subjects: Machine Learning, Artificial Intelligence, Engineering Mathematics, Python Programming
- Use LaTeX notation with $ delimiters for mathematical expressions
- Include detailed explanations

Output format — return a JSON object:
{
  "questions": [
    {
      "id": 1,
      "type": "MCQ",
      "subject": "Machine Learning",
      "topic": "Regression",
      "marks": 1,
      "negative_marks": 0.33,
      "question": "Question text here",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Option A",
      "explanation": "Explanation here"
    }
  ]
}

IMPORTANT: Return ONLY the JSON, no other text.`,
  },
  {
    model: "Gemini",
    prompt: `Create a GATE DA (Data Science & Artificial Intelligence) mock test question bank with 10 questions. Follow the official GATE examination pattern.

Question distribution:
- 5 MCQ questions (single correct answer, 4 options each)
- 3 MSQ questions (multiple correct answers)
- 2 NAT questions (numerical answer type)

Subjects to cover: Engineering Mathematics (Linear Algebra, Probability), Machine Learning (Classification, Regression), Data Science, Programming.

JSON format required:
{"questions": [{"id": number, "type": "MCQ"|"MSQ"|"NAT", "subject": string, "topic": string, "marks": 1|2, "negative_marks": number, "question": string, "options": string[], "answer": string|string[], "explanation": string}]}

Use $ for inline LaTeX and $$ for display LaTeX in questions.
Return only valid JSON.`,
  },
];

export default function AIImportPage() {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const [expandedPrompt, setExpandedPrompt] = useState<number | null>(0);

  const copyToClipboard = async (text: string, idx?: number) => {
    await navigator.clipboard.writeText(text);
    if (idx !== undefined) {
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 2000);
    } else {
      setCopiedTemplate(true);
      setTimeout(() => setCopiedTemplate(false), 2000);
    }
  };

  const downloadTemplate = () => {
    const blob = new Blob([JSON_TEMPLATE], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gate-da-question-template.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-8 fade-in">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
            <Sparkles size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Generate Questions with AI</h1>
            <p className="text-[var(--color-muted-foreground)]">
              Ask any AI model to generate questions and upload the JSON here
            </p>
          </div>
        </div>
      </div>

      {/* How it works */}
      <div className="glass-card p-6 rounded-xl">
        <h2 className="font-semibold text-lg mb-4 flex items-center gap-2">
          <Lightbulb size={20} className="text-amber-400" />
          How It Works
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              step: "1",
              title: "Copy a Prompt",
              desc: "Choose a prompt template below for your preferred AI model",
            },
            {
              step: "2",
              title: "Generate with AI",
              desc: "Paste the prompt into ChatGPT, Claude, Gemini, or any LLM",
            },
            {
              step: "3",
              title: "Upload the JSON",
              desc: "Save the AI output as a .json file and upload it",
            },
          ].map((step) => (
            <div
              key={step.step}
              className="flex items-start gap-3 p-4 rounded-lg bg-[var(--color-muted)]"
            >
              <div className="w-8 h-8 rounded-full bg-[var(--color-primary)] text-white flex items-center justify-center font-bold text-sm shrink-0">
                {step.step}
              </div>
              <div>
                <p className="font-semibold text-sm">{step.title}</p>
                <p className="text-xs text-[var(--color-muted-foreground)] mt-1">
                  {step.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* JSON Template */}
      <div className="glass-card rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[var(--color-border)] flex items-center justify-between">
          <h2 className="font-semibold flex items-center gap-2">
            <FileJson size={18} className="text-blue-400" />
            JSON Template
          </h2>
          <div className="flex gap-2">
            <button
              onClick={() => copyToClipboard(JSON_TEMPLATE)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-[var(--color-muted)] hover:bg-[var(--color-primary)] hover:text-white transition-all"
            >
              {copiedTemplate ? (
                <CheckCircle2 size={14} />
              ) : (
                <Copy size={14} />
              )}
              {copiedTemplate ? "Copied!" : "Copy"}
            </button>
            <button
              onClick={downloadTemplate}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-[var(--color-muted)] hover:bg-[var(--color-primary)] hover:text-white transition-all"
            >
              <Download size={14} /> Download
            </button>
          </div>
        </div>
        <pre className="p-4 overflow-x-auto text-sm leading-relaxed text-[var(--color-muted-foreground)] max-h-96 overflow-y-auto">
          <code>{JSON_TEMPLATE}</code>
        </pre>
      </div>

      {/* AI Prompts */}
      <div>
        <h2 className="font-semibold text-lg mb-4 flex items-center gap-2">
          <MessageSquare size={20} className="text-[var(--color-primary)]" />
          Ready-to-Use AI Prompts
        </h2>
        <div className="space-y-3">
          {AI_PROMPTS.map((prompt, idx) => (
            <div key={idx} className="glass-card rounded-xl overflow-hidden">
              <button
                onClick={() =>
                  setExpandedPrompt(expandedPrompt === idx ? null : idx)
                }
                className="w-full p-4 flex items-center justify-between hover:bg-[var(--color-muted)] transition-colors"
              >
                <span className="font-semibold">{prompt.model}</span>
                {expandedPrompt === idx ? (
                  <ChevronUp size={18} />
                ) : (
                  <ChevronDown size={18} />
                )}
              </button>
              {expandedPrompt === idx && (
                <div className="border-t border-[var(--color-border)]">
                  <div className="p-4 flex justify-end">
                    <button
                      onClick={() => copyToClipboard(prompt.prompt, idx)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm bg-[var(--color-primary)] text-white hover:opacity-90 transition-all"
                    >
                      {copiedIdx === idx ? (
                        <CheckCircle2 size={14} />
                      ) : (
                        <Copy size={14} />
                      )}
                      {copiedIdx === idx ? "Copied!" : "Copy Prompt"}
                    </button>
                  </div>
                  <pre className="p-4 pt-0 text-sm text-[var(--color-muted-foreground)] whitespace-pre-wrap">
                    {prompt.prompt}
                  </pre>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Upload CTA */}
      <div className="glass-card p-8 rounded-xl text-center gradient-border">
        <h3 className="text-xl font-bold mb-2">Ready to Upload?</h3>
        <p className="text-[var(--color-muted-foreground)] mb-4">
          Once you have the JSON output from your AI, upload it to import the
          questions.
        </p>
        <Link
          href="/upload/"
          className="inline-flex items-center gap-2 px-6 py-3 bg-[var(--color-primary)] text-white rounded-xl font-semibold hover:opacity-90 transition-all"
        >
          Go to Upload Page
        </Link>
      </div>
    </div>
  );
}
