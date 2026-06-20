"use client";

import { usePathname } from "next/navigation";
import { ThemeProvider } from "@/components/ThemeProvider";
import Sidebar from "@/components/Sidebar";

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  // Hide sidebar when in exam mode
  const isExamMode = pathname?.startsWith("/exam");

  return (
    <ThemeProvider>
      {!isExamMode && <Sidebar />}
      <main className={isExamMode ? "" : "md:ml-[260px] min-h-screen"}>
        {children}
      </main>
    </ThemeProvider>
  );
}
