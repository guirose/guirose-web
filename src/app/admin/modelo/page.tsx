import { Suspense } from "react";
import PantallaModelo from "../_admin/editar/PantallaModelo";

export default function PaginaModelo() {
  return (
    <Suspense
      fallback={
        <p role="status" className="text-guirose-texto">
          Cargando modelo…
        </p>
      }
    >
      <PantallaModelo />
    </Suspense>
  );
}