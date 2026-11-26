"use client";

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import { lineString, length, point, nearestPointOnLine } from "@turf/turf";
import * as dijkstra from "dijkstrajs";

// Coordenadas proporcionadas
const POSICION_USUARIO: [number, number] = [-0.776187, 38.335973];
const POSICION_SEPULTURA: [number, number] = [-0.776869, 38.336375];

// Utilidades para manejar coordenadas como claves de nodo
const coordToKey = (coord: [number, number]) => coord.join(",");
const keyToCoord = (key: string): [number, number] =>
  key.split(",").map(Number) as [number, number];

// Validar formato de coordenadas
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
            // 1. Validar coordenadas de entrada
            if (
              !isValidCoordinate(POSICION_USUARIO) ||
              !isValidCoordinate(POSICION_SEPULTURA)
            ) {
              throw new Error("Coordenadas de usuario o sepultura inválidas.");
            }

            // 2. Cargar GeoJSON de caminos
            const res = await fetch("/caminos_geojson.geojson");
            if (!res.ok) throw new Error("No se pudo cargar el GeoJSON");
            const caminosData = await res.json();

            // 3. Construir grafo y metadata de aristas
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
                if (!Array.isArray(line) || line.length === 0) return;
                const start = line[0];
                const end = line[line.length - 1];

                if (!isValidCoordinate(start) || !isValidCoordinate(end)) return;

                const startKey = coordToKey(start);
                const endKey = coordToKey(end);
                const dist = length(lineString(line), { units: "kilometers" });

                graph[startKey] ||= {};
                graph[endKey] ||= {};
                graph[startKey][endKey] = dist;
                graph[endKey][startKey] = dist;

                edgesMetadata[`${startKey}->${endKey}`] = {
                  nombre,
                  distancia: dist,
                  geometry: line,
                };
                edgesMetadata[`${endKey}->${startKey}`] = {
                  nombre,
                  distancia: dist,
                  geometry: [...line].reverse(),
                };
              });
            });

            // 4. Extraer nodos del grafo como coordenadas
            const nodosGrafo = Object.keys(graph).map(keyToCoord);
            if (nodosGrafo.length < 2) {
              throw new Error("No hay suficientes nodos en el grafo.");
            }

            // 5. Crear línea base con todos los nodos del grafo
            /* const lineaBase = lineString(nodosGrafo);
            const userPoint = point(POSICION_USUARIO);
            const sepPoint = point(POSICION_SEPULTURA);

            const userNearest = nearestPointOnLine(lineaBase, userPoint);
            const sepNearest = nearestPointOnLine(lineaBase, sepPoint); */
            /* if (!userNearest || !sepNearest) {
              throw new Error("No se encontraron puntos cercanos en la red de caminos.");
            }

            const userNode = userNearest.geometry.coordinates as [number, number];
            const sepNode = sepNearest.geometry.coordinates as [number, number]; */
            /* const userKey = coordToKey(userNode);
            const sepKey = coordToKey(sepNode); */
            const findNearestNode = (target: [number, number], nodes: [number, number][]) => {
  let minDist = Infinity;
  let nearest: [number, number] = nodes[0];
  for (const node of nodes) {
    const dist = length(lineString([target, node]), { units: "kilometers" });
    if (dist < minDist) {
      minDist = dist;
      nearest = node;
    }
  }
  return nearest;
};

const userNode = findNearestNode(POSICION_USUARIO, nodosGrafo);
const sepNode = findNearestNode(POSICION_SEPULTURA, nodosGrafo);

const userKey = coordToKey(userNode);
const sepKey = coordToKey(sepNode);




            // 6. Calcular ruta con Dijkstra
            const ruta = dijkstra.find_path(graph, userKey, sepKey);
            if (!ruta || ruta.length < 2) {
              throw new Error("No se pudo calcular una ruta válida.");
            }

            // 7. Reconstruir geometría del camino
            const caminoCoords: [number, number][] = [];
            for (let i = 0; i < ruta.length - 1; i++) {
              const from = ruta[i];
              const to = ruta[i + 1];
              const edge = edgesMetadata[`${from}->${to}`];
              if (edge) {
                caminoCoords.push(...edge.geometry);
              }
            }

            if (caminoCoords.length === 0) {
              throw new Error("No se pudo reconstruir la geometría del camino.");
            }

            // 8. Dibujar ruta en el mapa
            const rutaGeoJSON: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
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
            };

            map.addSource("ruta", { type: "geojson", data: rutaGeoJSON });
            map.addLayer({
              id: "ruta-layer",
              type: "line",
              source: "ruta",
              paint: {
                "line-color": "#007AFF",
                "line-width": 5,
              },
            });

            // 9. Añadir marcadores
            new maplibregl.Marker({ color: "blue" })
              .setLngLat(userNode)
              .setPopup(new maplibregl.Popup().setText("Tú estás aquí"))
              .addTo(map);

            new maplibregl.Marker({ color: "red" })
              .setLngLat(sepNode)
              .setPopup(new maplibregl.Popup().setText("Sepultura destino"))
              .addTo(map);

            // 10. Generar instrucciones
            const instrucciones: string[] = [];
            for (let i = 0; i < ruta.length - 1; i++) {
              const from = ruta[i];
              const to = ruta[i + 1];
              const edge = edgesMetadata[`${from}->${to}`];
              if (edge) {
                instrucciones.push(
                  `Siga por ${edge.nombre} durante ${(edge.distancia * 1000).toFixed(0)} metros.`
                );
              }
            }

            console.log("🧭 Instrucciones de navegación:", instrucciones);
          } catch (error) {
            console.error("Error al procesar la ruta:", error);
          }
        });
      } catch (error) {
        console.error("Error al inicializar el mapa:", error);
      }
    };

    initMap();

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  return <div id="mapaRuta" style={{ height: "100vh", width: "100%" }} />;
}
