import { obtenerFallecidoPorId } from "@/app/services/fallecidoService";
import FallecidoDetalle from "@/components/fallecidos/FallecidoDetalle";
import { Metadata } from "next";

interface Props {
  params: {
    id: string;
    sepult: string;
    sepulturaId: string;
    favorito: number;
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const fallecido = await obtenerFallecidoPorId(params.id);

  try {
    return {
      title: `${fallecido.name} ${fallecido.apellidos}`,
      description: `Esta página está dedicada en memoria de ${fallecido.name} ${fallecido.apellidos}`,
    };
  } catch (error) {
    return {
      title: "Fallecido no encontrado",
      description: "No se encuentra fallecido con las especificaciones dadas",
    };
  }
}





export default async function FallecidoPage({ params }: Props) {

  return (
  
   <FallecidoDetalle params={params}/>
   
  );
}