"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { lineString, length } from "@turf/turf";
import * as dijkstra from "dijkstrajs";
import { crearIndiceSepulturas, SepulturaIndex } from "../sepulturas/busqueda";
import BuscadorSepultura from "@/components/sepulturas/sepulturaBuscador";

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

// Función para encontrar el nodo más cercano con tolerancia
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
  // Coordenadas iniciales
  const POSICION_USUARIO: [number, number] = [-0.776187, 38.335973];
  const [posicionSepultura, setPosicionSepultura] = useState<[number, number]>([-0.776869, 38.336375]);

  // Hooks deben estar dentro del componente
  const [sepulturaIndex, setSepulturaIndex] = useState<SepulturaIndex>({});
  const mapRef = useRef<maplibregl.Map | null>(null);
  const MAPTILER_API_KEY = "pz50rOVRHY7RT3hm73sF";

  // Cargar el índice al montar el componente
  useEffect(() => {
    async function cargarDatos() {
      const res = await fetch("/cementerio_geojson.geojson");
      const data = await res.json();
      setSepulturaIndex(crearIndiceSepulturas(data.features));
    }
    cargarDatos();
  }, []);

  // Cuando se encuentre una sepultura
  const manejarSepulturaEncontrada = (coords: [number, number]) => {
    setPosicionSepultura(coords);
    // Centrar el mapa en la nueva posición
    if (mapRef.current) {
      mapRef.current.flyTo({
        center: coords,
        zoom: 18,
        speed: 0.5
      });
    }
  };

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
            // Validar coordenadas de entrada
            if (!isValidCoordinate(POSICION_USUARIO) || !isValidCoordinate(posicionSepultura)) {
              throw new Error("Coordenadas de usuario o sepultura inválidas.");
            }

            // Cargar GeoJSON de caminos
            const res = await fetch("/caminos_geojson.geojson");
            if (!res.ok) throw new Error("No se pudo cargar el GeoJSON");
            const caminosData = await res.json();

            // Construir grafo y metadata de aristas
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
                  edgesMetadata[edgeKey] = {
                    nombre,
                    distancia: dist,
                    geometry: [start, end],
                  };
                  edgesMetadata[`${endKey}->${startKey}`] = {
                    nombre,
                    distancia: dist,
                    geometry: [end, start],
                  };
                }
              });
            });

            // Validar grafo y calcular ruta
            if (Object.keys(graph).length === 0) {
              throw new Error("El grafo de caminos está vacío. Verifica el GeoJSON.");
            }

            const userKey = findNearestNode(POSICION_USUARIO, graph) || coordToKey(POSICION_USUARIO);
            const sepKey = findNearestNode(posicionSepultura, graph) || coordToKey(posicionSepultura);

            if (!graph[userKey] || !graph[sepKey]) {
              throw new Error("Los puntos de inicio/fin no están conectados a la red de caminos.");
            }

            let ruta: string[];
            try {
              ruta = dijkstra.find_path(graph, userKey, sepKey);
              if (!ruta || ruta.length < 2) throw new Error("Ruta vacía o insuficiente");
            } catch (error) {
              throw new Error(`No se pudo encontrar ruta. Verifica la conectividad del grafo.`);
            }

            // Reconstruir geometría del camino
            const caminoCoords: [number, number][] = [];
            for (let i = 0; i < ruta.length - 1; i++) {
              const from = ruta[i];
              const to = ruta[i + 1];
              const edge = edgesMetadata[`${from}->${to}`] || edgesMetadata[`${to}->${from}`];
              if (edge) caminoCoords.push(...edge.geometry);
            }

            if (caminoCoords.length === 0) {
              throw new Error("No se pudo reconstruir la geometría del camino.");
            }

            // Dibujar ruta en el mapa
            map.addSource("ruta", { 
              type: "geojson", 
              data: {
                type: "FeatureCollection",
                features: [{
                  type: "Feature",
                  geometry: { type: "LineString", coordinates: caminoCoords },
                  properties: {}
                }]
              }
            });
            
            // Marcador de usuario
            const userMarker = new maplibregl.Marker({ color: "#FF0000" })
              .setLngLat(POSICION_USUARIO)
              .setPopup(new maplibregl.Popup().setText("Tu posición actual"))
              .addTo(map);

            // Marcador de sepultura
            const sepMarker = new maplibregl.Marker({ color: "#FFA500" })
              .setLngLat(posicionSepultura)
              .setPopup(new maplibregl.Popup().setText("Sepultura destino"))
              .addTo(map);

            map.addLayer({
              id: "ruta-layer",
              type: "line",
              source: "ruta",
              paint: { "line-color": "#007AFF", "line-width": 5 },
            });

            

          } catch (error) {
            console.error("Error al procesar la ruta:", error);
            new maplibregl.Popup()
              .setLngLat(POSICION_USUARIO)
              .setHTML(`<strong>Error:</strong> ${error instanceof Error ? error.message : String(error)}`)
              .addTo(map);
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
  }, [posicionSepultura]); // Se ejecuta cuando cambia la posición de la sepultura

  return (
    <div style={{ position: "relative", height: "100vh", width: "100%" }}>
      <div id="mapaRuta" style={{ height: "100%", width: "100%" }} />
      
      {Object.keys(sepulturaIndex).length > 0 && (
        <BuscadorSepultura 
          index={sepulturaIndex} 
          onEncontrarSepultura={manejarSepulturaEncontrada} 
        />
      )}
    </div>
  );
}