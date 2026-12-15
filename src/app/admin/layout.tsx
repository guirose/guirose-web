import type { Metadata } from "next";
import type { ReactNode } from "react";
import PuertaPanel from "./_admin/PuertaPanel";

export const metadata: Metadata = {
  title: "Panel | GUIROSE",
  robots: { index: false, follow: false },
};

export default function LayoutPanel({ children }: {children: ReactNode }) {
  return <PuertaPanel>{children}</PuertaPanel>;
}