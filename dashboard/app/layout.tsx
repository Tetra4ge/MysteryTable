import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import { Navbar } from "@/components/ui/Navbar";
import { SmoothScrollProvider } from "@/components/ui/SmoothScrollProvider";
import { AuthProvider } from "@/components/auth/AuthProvider";
import "./globals.css";

const cormorantDisplay = Cormorant_Garamond({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
});

const jakartaSans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "MysteryTable - Opaque Campus Group Dining",
  description:
    "Blind-booked off-peak squad dining for verified college students. Curated neighborhood cafés unveiled forty-five minutes before seating.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${cormorantDisplay.variable} ${jakartaSans.variable} dark h-full antialiased`}
    >
      <body className="flex min-h-full flex-col overflow-x-hidden bg-[#080709] text-[#F5EFE6] selection:bg-[#FC8019]/30 selection:text-[#F5EFE6]">
        <SmoothScrollProvider>
          <AuthProvider>
            <Navbar />
            <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 [&:has([data-landing-root])]:max-w-none [&:has([data-landing-root])]:px-0 [&:has([data-landing-root])]:py-0">
              {children}
            </main>
          </AuthProvider>
        </SmoothScrollProvider>
      </body>
    </html>
  );
}
