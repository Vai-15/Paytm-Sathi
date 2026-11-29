import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Paytm Saathi | Merchant Growth", description: "A proactive growth dashboard for small merchants." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
