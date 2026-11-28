import type { Metadata } from "next";
import "@/styles/tailwind.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "GramSakhi AI | Gram Vista Verticals",
  description: "Integrated solutions for rural development: health, water, safety and village governance.",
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
