import type { Metadata } from "next";
import Header from "@/app/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: "Templateer — describe it, download it",
  description: "Turn a plain-language description into a finished resume, invoice, or PM document.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Header />
        {children}
      </body>
    </html>
  );
}
