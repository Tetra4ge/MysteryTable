import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Navbar } from "@/components/ui/Navbar";
import { SmoothScrollProvider } from "@/components/ui/SmoothScrollProvider";
import { AuthProvider } from "@/components/auth/AuthProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Swiggy MysteryTable — Opaque Campus Group Dining",
  description:
    "Airline-style opaque yield management for college group dining on Swiggy Dineout and Swiggy Scenes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-[#0B0D12] text-zinc-100">
        <SmoothScrollProvider>
          <AuthProvider>
            <Navbar />
            <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
              {children}
            </main>
          </AuthProvider>
        </SmoothScrollProvider>
      </body>
    </html>
  );
}
