"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

export function MainShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (pathname === "/") {
    return <main className="w-full flex-1">{children}</main>;
  }

  const widthClass = pathname?.startsWith("/squad/")
    ? "max-w-6xl [&:has([data-trace-open])]:max-w-7xl"
    : "max-w-6xl";

  return (
    <main className={`mx-auto w-full flex-1 px-4 py-8 sm:px-6 ${widthClass}`}>
      {children}
    </main>
  );
}
