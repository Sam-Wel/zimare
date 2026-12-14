import type { Metadata, Viewport } from "next";
import { Inter, Noto_Serif_Ethiopic } from "next/font/google";
import { AudioProvider } from "@/components/audio/audio-provider";
import { THEME_SCRIPT } from "@/lib/theme-script";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const notoSerifEthiopic = Noto_Serif_Ethiopic({
  variable: "--font-heading",
  subsets: ["ethiopic", "latin"],
  weight: ["400", "600", "700"],
});

export const metadata: Metadata = {
  title: "ዝማሬ · Zimare",
  description:
    "Orthodox mezmur from three hymn books, your own song lists, a tuner, key detector and krar.",
};

export const viewport: Viewport = {
  themeColor: "#6e1b27", // --canopy
  viewportFit: "cover", // so the bars at the foot know how far to stay off the home indicator
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning // the script below may have made it dark
      className={`${inter.variable} ${notoSerifEthiopic.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-background pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-foreground">
        <AudioProvider>{children}</AudioProvider>
      </body>
    </html>
  );
}
