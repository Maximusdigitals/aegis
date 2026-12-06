import type { Metadata, Viewport } from "next";
import { Cinzel, Inter } from "next/font/google";
import "./globals.css";
import Shield from "../components/Shield";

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
  // path on GitHub Pages this resolves to /aegis/favicon.svg.
  icons: { icon: "favicon.svg" },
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
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        {/*
          First-paint loading state. The app shell is a client
          component behind a wallet provider that does not render
          on the server, so without this the static export paints
          a blank screen until the JavaScript loads. This block is
          plain server HTML: it paints at once, and the app removes
          it when it mounts. Dark marble, gold shield, Roman type.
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
            background: "#0d0b09",
            color: "#f2ead8",
            fontFamily:
              "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', sans-serif",
          }}
        >
          <Shield size={64} withLaurel />
          <div
            style={{
              fontSize: 26,
              fontWeight: 800,
              letterSpacing: "0.18em",
              color: "#e3c565",
              fontFamily: "Georgia, 'Times New Roman', serif",
            }}
          >
            AEGIS
          </div>
          <div style={{ fontSize: 14, color: "#a89f8a" }}>Loading...</div>
        </div>
        {children}
      </body>
    </html>
  );
}
