"use client";

import { useEffect, useState } from "react";
import maplibregl from "maplibre-gl";
import { lineString, length } from "@turf/turf";
import * as dijkstra from "dijkstrajs";
import BuscadorSepultura from "@/components/sepulturas/sepulturaBuscador";
import { crearIndiceSepulturas, SepulturaIndex } from "@/app/dashboard/sepulturas/busqueda";

// ===== Utilidades =====
const coordToKey = (coord: [number, number]) => coord.join(",");
const keyToCoord = (key: string): [number, number] => key.split(",").map(Number) as [number, number];

function isValidCoordinate(coord: any): coord is [number, number] {
  return (
    Array.isArray(coord) &&
    coord.length === 2 &&
    typeof coord[0] === "number" &&
    typeof coord[1] === "number" &&
    !isNaN(coord[0]) &&
    !isNaN(coord[1])
  );
}

function findNearestNode(
  coord: [number, number],
  graph: Record<string, any>,
  tolerance = 0.0001
): string | null {
  const [x, y] = coord;
  let minDist = Infinity;
  let nearestKey: string | null = null;

  for (const key of Object.keys(graph)) {
    const [nx, ny] = keyToCoord(key);
    const dist = Math.sqrt(Math.pow(nx - x, 2) + Math.pow(ny - y, 2));
    if (dist < minDist && dist < tolerance) {
      minDist = dist;
      nearestKey = key;
    }
  }
  return nearestKey;
}

// ===== Componente principal =====
export default function RutaCementerio({ map }: { map: maplibregl.Map | null }) {
  const POSICION_USUARIO: [number, number] = [-0.776187, 38.335973];
  const [posicionSepultura, setPosicionSepultura] = useState<[number, number] | null>(null);
  const [sepulturaIndex, setSepulturaIndex] = useState<SepulturaIndex>({});
  const [graph, setGraph] = useState<Record<string, Record<string, number>>>({});
  const [edgesMetadata, setEdgesMetadata] = useState<Record<string, any>>({});
  const [markers, setMarkers] = useState<maplibregl.Marker[]>([]);

  // ===== Cargar índice de sepulturas =====
  useEffect(() => {
    async function cargarDatos() {
      try {
        const res = await fetch("/cementerio_geojson.geojson");
        const data = await res.json();
        setSepulturaIndex(crearIndiceSepulturas(data.features));
      } catch (error) {
        console.error("Error cargando cementerio_geojson:", error);
      }
    }
    cargarDatos();
  }, []);

  // ===== Cargar caminos (una sola vez) =====
  useEffect(() => {
    async function cargarCaminos() {
      try {
        const res = await fetch("/caminos_geojson.geojson");
        const caminosData = await res.json();

        const graphTemp: Record<string, Record<string, number>> = {};
        const edgesTemp: Record<string, any> = {};

        caminosData.features.forEach((feature: any) => {
          const nombre = feature.properties?.nombre_cal || "Camino sin nombre";
          const geometries =
            feature.geometry.type === "MultiLineString"
              ? feature.geometry.coordinates
              : [feature.geometry.coordinates];

          geometries.forEach((line: any) => {
            if (!Array.isArray(line) || line.length < 2) return;

            for (let i = 0; i < line.length - 1; i++) {
              const start = line[i];
              const end = line[i + 1];
              if (!isValidCoordinate(start) || !isValidCoordinate(end)) continue;

              const startKey = coordToKey(start);
              const endKey = coordToKey(end);
              const dist = length(lineString([start, end]), { units: "kilometers" });

              graphTemp[startKey] ||= {};
              graphTemp[endKey] ||= {};
              graphTemp[startKey][endKey] = dist;
              graphTemp[endKey][startKey] = dist;

              edgesTemp[`${startKey}->${endKey}`] = { nombre, distancia: dist, geometry: [start, end] };
              edgesTemp[`${endKey}->${startKey}`] = { nombre, distancia: dist, geometry: [end, start] };
            }
          });
        });

        setGraph(graphTemp);
        setEdgesMetadata(edgesTemp);
      } catch (error) {
        console.error("Error cargando caminos:", error);
      }
    }
    cargarCaminos();
  }, []);

  // ===== Al seleccionar una sepultura desde el buscador =====
  const manejarSepulturaEncontrada = (coords: [number, number]) => {
    setPosicionSepultura(coords);
  };

  // ===== Dibujar ruta en el mapa existente =====
  useEffect(() => {
    if (!map || !posicionSepultura || Object.keys(graph).length === 0) return;

    const userKey = findNearestNode(POSICION_USUARIO, graph) || coordToKey(POSICION_USUARIO);
    const sepKey = findNearestNode(posicionSepultura, graph) || coordToKey(posicionSepultura);

    if (!graph[userKey] || !graph[sepKey]) {
      console.warn("Los puntos de inicio o destino no están conectados a la red de caminos.");
      return;
    }

    let ruta: string[];
    try {
      ruta = dijkstra.find_path(graph, userKey, sepKey);
      if (!ruta || ruta.length < 2) throw new Error("Ruta vacía o insuficiente.");
    } catch (error) {
      console.error("No se pudo calcular la ruta:", error);
      return;
    }

    const caminoCoords: [number, number][] = [];
    for (let i = 0; i < ruta.length - 1; i++) {
      const from = ruta[i];
      const to = ruta[i + 1];
      const edge = edgesMetadata[`${from}->${to}`] || edgesMetadata[`${to}->${from}`];
      if (edge) caminoCoords.push(...edge.geometry);
    }

    // ===== Eliminar capas/markers anteriores =====
    if (map.getLayer("ruta-layer")) map.removeLayer("ruta-layer");
    if (map.getSource("ruta")) map.removeSource("ruta");
    markers.forEach(m => m.remove());

    // ===== Dibujar la nueva ruta =====
    map.addSource("ruta", {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            geometry: {
              type: "LineString",
              coordinates: caminoCoords,
            },
            properties: {},
          },
        ],
      },
    });

    map.addLayer({
      id: "ruta-layer",
      type: "line",
      source: "ruta",
      paint: {
        "line-color": "#007AFF",
        "line-width": 5,
      },
    });

    // ===== Agregar marcadores en el mismo mapa =====
    const markerUser = new maplibregl.Marker({ color: "#FF0000" })
      .setLngLat(POSICION_USUARIO)
      .setPopup(new maplibregl.Popup().setText("Tu posición actual"))
      .addTo(map);

    const markerSep = new maplibregl.Marker({ color: "#FFA500" })
      .setLngLat(posicionSepultura)
      .setPopup(new maplibregl.Popup().setText("Sepultura destino"))
      .addTo(map);

    setMarkers([markerUser, markerSep]);

    map.flyTo({ center: posicionSepultura, zoom: 18, speed: 0.6 });

    return () => {
      if (map.getLayer("ruta-layer")) map.removeLayer("ruta-layer");
      if (map.getSource("ruta")) map.removeSource("ruta");
      markerUser.remove();
      markerSep.remove();
    };
  }, [map, posicionSepultura, graph, edgesMetadata]);

  // ===== Render =====
  return (
    <div style={{ position: "absolute", top: 10, left: 10, zIndex: 1500 }}>
      {Object.keys(sepulturaIndex).length > 0 && (
        <BuscadorSepultura index={sepulturaIndex} onEncontrarSepultura={manejarSepulturaEncontrada} />
      )}
    </div>
  );
}
