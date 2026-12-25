import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const onest = Onest({ variable: "--font-onest", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "Daily Updates", template: "%s · Daily Updates" },
  description: "Post today's progress, and see how the team is doing.",
};
export const viewport: Viewport = { themeColor: "#f3f3f6" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${onest.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
