import { ACTIVIDADES } from "@/contenido/actividades";
import { enlaceAsesor } from "@/contenido/navegacion";
import Actividades from "./_portada/Actividades";
import Inicio from "./_portada/Inicio";
import Mar from "./_portada/Mar";
import Pasos from "./_portada/Pasos";
import "./_portada/portada.css";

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
        <Inicio />
        <Actividades actividades={actividades} />
        <Pasos />
      </Mar>
    </main>
  );
}