import type { Metadata } from "next";
import "./style.css";

export const metadata: Metadata = {
  title: "Baby Cup | LEGO Star Wars: The Video Game",
  description: "A fall-to-spring tournament series for LEGO Star Wars: The Video Game speedrunners.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
