import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FIND TEAM FN — Find your next teammate",
  description: "Find Fortnite teammates and competitive squads by region, tournament and PR.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
