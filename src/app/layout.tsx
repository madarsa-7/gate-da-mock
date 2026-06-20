import type { Metadata } from "next";
import "./globals.css";
import ClientLayout from "./ClientLayout";

export const metadata: Metadata = {
  title: "GATE DA 2027 Mock Test Platform",
  description:
    "Professional mock test platform for GATE Data Science & Artificial Intelligence 2027 preparation. Practice with MCQ, MSQ, NAT questions and track your progress.",
  keywords: [
    "GATE DA",
    "GATE 2027",
    "Data Science",
    "Artificial Intelligence",
    "Mock Test",
    "Practice",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-full">
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  );
}
