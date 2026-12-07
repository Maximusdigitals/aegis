import type { Metadata, Viewport } from "next";
import { Cinzel, Inter } from "next/font/google";
import "./globals.css";
import Helmet from "../components/Helmet";

// Roman display type: Cinzel is a Trajan-style Roman serif, the
// carved-stone lettering of the app. Inter stays for body and
// numbers, readable at small sizes on a phone.
const display = Cinzel({
  subsets: ["latin"],
  weight: ["700", "800", "900"],
  variable: "--font-display",
  display: "swap",
});

const body = Inter({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Aegis. Paste a coin. See the risky wallets inside it.",
  description:
    "Paste a pump.fun coin address. Aegis watches its pool live, lists every wallet inside it, and ranks each one by dump risk from its own onchain history, with the proof next to every score. No server, no real money.",
  // Relative icon path (no leading slash): under the /aegis base
  // path on GitHub Pages this resolves to /aegis/favicon.png.
  // The favicon is the real helmet photo in a gold ring.
  icons: { icon: "favicon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="dark" className={`${display.variable} ${body.variable}`}>
      <body>
        {/*
          Theme before first paint. The saved choice wins; with no
          saved choice the first load is dark, the night temple.
          The system preference does not decide it: the app is a
          dark temple first. This runs before the boot screen
          paints, so the page never flashes the wrong sky. React
          reads the same value back on mount and keeps it in sync.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('aegis-theme')||'dark';document.documentElement.setAttribute('data-theme',t);}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();`,
          }}
        />
        {/*
          First-paint loading state. The app shell is a client
          component that does not render on the server, so without
          this the static export paints a blank screen until the
          JavaScript loads. This block is plain server HTML: it
          paints at once, and the app removes it when it mounts.
          Its colours are the theme tokens, so the boot screen
          matches the theme the script just set.
        */}
        <div
          id="aegis-boot"
          style={{
            minHeight: "100dvh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            background: "var(--aegis-bg)",
            color: "var(--aegis-ivory)",
            fontFamily:
              "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', sans-serif",
          }}
        >
          <Helmet size={64} testId="helmet-boot" />
          <div
            style={{
              fontSize: 26,
              fontWeight: 800,
              letterSpacing: "0.18em",
              color: "var(--aegis-gold-bright)",
              fontFamily: "Georgia, 'Times New Roman', serif",
            }}
          >
            AEGIS
          </div>
          <div style={{ fontSize: 14, color: "var(--aegis-muted)" }}>Loading...</div>
        </div>
        {children}
      </body>
    </html>
  );
}
