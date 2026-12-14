import type { Metadata } from "next";
import PanelAcceso from "./_admin/PanelAcceso";

export const metadata: Metadata = {
  title: "Panel | GUIROSE",
  robots: { index: false, follow: false },
};

export default function PaginaAdmin() {
  return <PanelAcceso />;
}