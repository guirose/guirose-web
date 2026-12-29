import { ACTIVIDADES } from "@/contenido/actividades";
import { enlaceAsesor } from "@/contenido/navegacion";
import Actividades from "./_portada/Actividades";
import Entregas from "./_portada/Entregas";
import Inicio from "./_portada/Inicio";
import Mar from "./_portada/Mar";
import Nosotros from "./_portada/Nosotros";
import Pasos from "./_portada/Pasos";
import "./_portada/portada.css";
import "./_portada/entregas.css";

const actividades = ACTIVIDADES.map((a) => ({
  ...a,
  asesor: enlaceAsesor(
    `Hola, quiero que me recomienden un motor para ${a.para}.`,
  ),
}));

export default function Portada() {
  return (
    <main>
      <Mar>
        <div className="agua">
          <Inicio />
          <Actividades actividades={actividades} />
          <Pasos />
        </div>
        <Entregas />
        <Nosotros />
      </Mar>
    </main>
  );
}