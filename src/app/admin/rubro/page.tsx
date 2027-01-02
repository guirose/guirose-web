import { Suspense } from "react";
import PantallaRubro from "../_admin/rubros/PantallaRubro";

export default function PaginaRubro() {
  return (
    <Suspense
      fallback={
        <p role="status" className="text-guirose-texto">
          Cargando rubro…
        </p>
      }
    >
      <PantallaRubro />
    </Suspense>
  );
}