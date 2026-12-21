import { Suspense } from "react";
import PantallaAccesorio from "../_admin/accesorio/PantallaAccesorio";

export default function PaginaAccesorio() {
  return (
    <Suspense
      fallback={
        <p role="status" className="text-guirose-texto">
          Cargando accesorio…
        </p>
      }
    >
      <PantallaAccesorio />
    </Suspense>
  );
}