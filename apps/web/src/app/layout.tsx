import type { Metadata } from "next";
import "@/styles/tailwind.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "GramSakhi AI | Village Health",
  description: "A secure digital platform for village health services.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
