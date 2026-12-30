import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Jonah AI — Supply chain, in conversation",
  description: "A voice-first supply chain assistant prototype.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
