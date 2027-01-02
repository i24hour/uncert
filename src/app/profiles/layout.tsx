import type { Metadata } from "next";
import "./profiles.css";

export const metadata: Metadata = {
  title: "Wallet profiles | Uncertainty",
  robots: { index: false, follow: false },
};

export default function ProfilesLayout({ children }: { children: React.ReactNode }) {
  return <main id="main" className="profiles">{children}</main>;
}
