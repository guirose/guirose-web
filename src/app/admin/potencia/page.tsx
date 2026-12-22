import { Suspense } from "react";
import PantallaPotencia from "../_admin/potencia/PantallaPotencia";

export default function PaginaPotencia() {
  return (
    <Suspense
      fallback={
        <p role="status" className="text-guirose-texto">
          Cargando potencia…
        </p>
      }
    >
      <PantallaPotencia />
    </Suspense>
  );
}