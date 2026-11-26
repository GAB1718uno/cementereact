"use client";

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import { lineString, length } from "@turf/turf";
import * as dijkstra from "dijkstrajs";

const POSICION_USUARIO: [number, number] = [-0.776187, 38.335973];
const POSICION_SEPULTURA: [number, number] = [-0.776869, 38.336375];

const coordToKey = (coord: [number, number]) => coord.join(",");
const keyToCoord = (key: string): [number, number] =>
  key.split(",").map(Number) as [number, number];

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

export default function RutaCementerio() {
  const mapRef = useRef<maplibregl.Map | null>(null);
  const MAPTILER_API_KEY = "pz50rOVRHY7RT3hm73sF";

  useEffect(() => {
    const initMap = async () => {
      try {
        const map = new maplibregl.Map({
          container: "mapaRuta",
          style: `https://api.maptiler.com/maps/streets/style.json?key=${MAPTILER_API_KEY}`,
          center: POSICION_USUARIO,
          zoom: 18,
        });
        mapRef.current = map;

        map.on("load", async () => {
          try {
            if (
              !isValidCoordinate(POSICION_USUARIO) ||
              !isValidCoordinate(POSICION_SEPULTURA)
            ) {
              throw new Error("Coordenadas inválidas.");
            }

            const res = await fetch("/caminos_geojson.geojson");
            if (!res.ok) throw new Error("No se pudo cargar el GeoJSON");
            const caminosData = await res.json();

            const graph: Record<string, Record<string, number>> = {};
            const edgesMetadata: Record<
              string,
              { nombre: string; distancia: number; geometry: [number, number][] }
            > = {};

            caminosData.features.forEach((feature: any) => {
              const nombre = feature.properties?.nombre_cal || "camino sin nombre";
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

                  graph[startKey] ||= {};
                  graph[endKey] ||= {};
                  graph[startKey][endKey] = dist;
                  graph[endKey][startKey] = dist;

                  const edgeKey = `${startKey}->${endKey}`;
                  edgesMetadata[edgeKey] = { nombre, distancia: dist, geometry: [start, end] };
                  edgesMetadata[`${endKey}->${startKey}`] = { nombre, distancia: dist, geometry: [end, start] };
                }
              });
            });

            if (Object.keys(graph).length === 0) throw new Error("Grafo vacío.");

            const userKey = findNearestNode(POSICION_USUARIO, graph) || coordToKey(POSICION_USUARIO);
            const sepKey = findNearestNode(POSICION_SEPULTURA, graph) || coordToKey(POSICION_SEPULTURA);
            if (!graph[userKey] || !graph[sepKey]) throw new Error("No se encontraron nodos conectados.");

            let ruta: string[];
            try {
              ruta = dijkstra.find_path(graph, userKey, sepKey);
              if (!ruta || ruta.length < 2) throw new Error("Ruta insuficiente");
            } catch (error) {
              throw new Error(`No se pudo calcular ruta entre ${userKey} y ${sepKey}`);
            }

            const caminoCoords: [number, number][] = [];
            for (let i = 0; i < ruta.length - 1; i++) {
              const from = ruta[i];
              const to = ruta[i + 1];
              const edge = edgesMetadata[`${from}->${to}`];
              if (edge) caminoCoords.push(...edge.geometry);
            }
            if (caminoCoords.length === 0) throw new Error("No se pudo reconstruir la geometría.");

            const rutaGeoJSON: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
              type: "FeatureCollection",
              features: [
                { type: "Feature", geometry: { type: "LineString", coordinates: caminoCoords }, properties: {} },
              ],
            };

            map.addSource("ruta", { type: "geojson", data: rutaGeoJSON });
            map.addLayer({
              id: "ruta-layer",
              type: "line",
              source: "ruta",
              paint: { "line-color": "#007AFF", "line-width": 5 },
            });

            // Marcador Usuario
            const userMarker = new maplibregl.Marker({ color: "red" })
              .setLngLat(POSICION_USUARIO)
              .setPopup(new maplibregl.Popup().setText("Tú estás aquí"))
              .addTo(map);

            // Marcador Sepultura
            const sepMarker = new maplibregl.Marker({ color: "yellow" })
              .setLngLat(POSICION_SEPULTURA)
              .setPopup(new maplibregl.Popup().setText("Sepultura destino"))
              .addTo(map);

            // FlyTo inicial
            map.flyTo({ center: POSICION_USUARIO, zoom: 18, speed: 0.5 });

            // Instrucciones de navegación
            const instrucciones: string[] = [];
            let distanciaTotal = 0;
            for (let i = 0; i < ruta.length - 1; i++) {
              const edge = edgesMetadata[`${ruta[i]}->${ruta[i + 1]}`];
              if (edge) {
                distanciaTotal += edge.distancia;
                instrucciones.push(`Siga por ${edge.nombre} durante ${(edge.distancia * 1000).toFixed(0)} metros.`);
              }
            }

            console.log("🧭 Instrucciones:", instrucciones);
            console.log(`📏 Distancia total: ${(distanciaTotal * 1000).toFixed(0)} metros`);
          } catch (error) {
            console.error("Error al procesar la ruta:", error);
            new maplibregl.Popup()
              .setLngLat(POSICION_USUARIO)
              .setHTML(`<strong>Error:</strong> ${error instanceof Error ? error.message : "Desconocido"}`)
              .addTo(map);
          }
        });
      } catch (error) {
        console.error("Error al inicializar el mapa:", error);
      }
    };

    initMap();
  }, []);

  return <div id="mapaRuta" style={{ width: "100%", height: "100vh" }} />;
}
