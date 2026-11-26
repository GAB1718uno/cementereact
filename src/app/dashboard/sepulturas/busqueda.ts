// SepulturaUtils.ts
import { Feature } from "geojson";

// Tipo para el índice de sepulturas
export type SepulturaIndex = Record<string, Record<string, [number, number]>>;

// Función para crear el índice
export function crearIndiceSepulturas(features: Feature[]): SepulturaIndex {
  const index: SepulturaIndex = {};


  features.forEach(feature => {
    if (feature.properties?.calle && feature.properties?.numero) {
      const calle = normalizarTexto(feature.properties.calle);
      const numero = normalizarTexto(feature.properties.numero.toString());
      const centroide = calcularCentroide(feature.geometry);

      // console.log(`Calle: ${calle}, Número: ${numero}, Coordenadas: ${centroide}`);

      if (!index[calle]) index[calle] = {};
      index[calle][numero] = centroide;
    }
  });

  return index;
}

// Función para buscar una sepultura
export function buscarSepultura(
  index: SepulturaIndex,
  calle: string,
  numero: string
): [number, number] | null {
  const calleNorm = normalizarTexto(calle);
  const numeroNorm = normalizarTexto(numero);

  return index[calleNorm]?.[numeroNorm] || null;
}

// Funciones auxiliares
function normalizarTexto(texto: string): string {
  return texto.toLowerCase().trim();
}

function calcularCentroide(geometry: any): [number, number] {
  if (geometry.type === 'LineString') {
    const coords = geometry.coordinates;
    const sum = coords.reduce((acc, [x, y]) => [acc[0] + x, acc[1] + y], [0, 0]);
    return [sum[0] / coords.length, sum[1] / coords.length];
  }
  // Implementar otros tipos de geometría si es necesario
  return [0, 0];
}