import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Digital Brolly CRM",
  description:
    "Manage leads, customer relationships, deals and follow-ups in a private sales workspace.",
  icons: {
    icon: [
      { url: "/favicon.png", sizes: "32x32", type: "image/png" },
      { url: "/digital-brolly-icon.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/digital-brolly-icon.png",
  },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
