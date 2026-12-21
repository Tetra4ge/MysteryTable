import type { Metadata } from "next";
import { DM_Sans, Newsreader } from "next/font/google";
import { Navbar } from "@/components/ui/Navbar";
import { MainShell } from "@/components/ui/MainShell";
import { SmoothScrollProvider } from "@/components/ui/SmoothScrollProvider";
import { AuthProvider } from "@/components/auth/AuthProvider";
import "./globals.css";

const newsreaderDisplay = Newsreader({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
});

const dmSans = DM_Sans({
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
      className={`${newsreaderDisplay.variable} ${dmSans.variable} dark h-full antialiased`}
    >
      <body className="flex min-h-full flex-col overflow-x-hidden bg-[#0A0A0C] text-[#F3F1EC] selection:bg-[#E86A28]/30 selection:text-[#F3F1EC]">
        <SmoothScrollProvider>
          <AuthProvider>
            <Navbar />
            <MainShell>{children}</MainShell>
          </AuthProvider>
        </SmoothScrollProvider>
      </body>
    </html>
  );
}
