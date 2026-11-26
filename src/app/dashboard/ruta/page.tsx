// archivo: components/RutaCementerio.tsx

"use client";

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import { lineString, length, point, nearestPointOnLine } from "@turf/turf";
import * as dijkstra from "dijkstrajs";

// Coordenadas proporcionadas
const POSICION_USUARIO: [number, number] = [-0.776187, 38.335973];
const POSICION_SEPULTURA: [number, number] = [-0.776869, 38.336375];

// Utilidad para serializar coordenadas como nodos
const coordToKey = (coord: [number, number]) => coord.join(",");
const keyToCoord = (key: string): [number, number] => key.split(",").map(Number) as [number, number];

export default function RutaCementerio() {
  const mapRef = useRef<maplibregl.Map | null>(null);
  const MAPTILER_API_KEY = "pz50rOVRHY7RT3hm73sF";

  useEffect(() => {
    const initMap = async () => {
      const map = new maplibregl.Map({
        container: "mapaRuta",
        style: `https://api.maptiler.com/maps/streets/style.json?key=${MAPTILER_API_KEY}`,
        center: POSICION_USUARIO,
        zoom: 18,
      });
      mapRef.current = map;

      map.on("load", async () => {
        const caminosData = await fetch("/caminos_geojson.geojson").then(res => res.json());

        const graph: Record<string, Record<string, number>> = {}; // Para dijkstrajs
        const edgesMetadata: Record<string, { nombre: string; distancia: number; geometry: [number, number][] }> = {};

        caminosData.features.forEach((feature: any) => {
          const nombre = feature.properties.nombre_cal;
          const geometries = feature.geometry.type === "MultiLineString"
            ? feature.geometry.coordinates
            : [feature.geometry.coordinates];

          geometries.forEach((line: any) => {
            const start = line[0];
            const end = line[line.length - 1];
            const startKey = coordToKey(start);
            const endKey = coordToKey(end);

            const dist = length(lineString(line), { units: "kilometers" });

            if (!graph[startKey]) graph[startKey] = {};
            if (!graph[endKey]) graph[endKey] = {};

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

        const lineaCompleta = caminosData.features.flatMap((f: any) =>
          f.geometry.coordinates.flat()
        );

        const userNode = nearestPointOnLine(lineString(lineaCompleta), point(POSICION_USUARIO)).geometry.coordinates as [number, number];
        const sepNode = nearestPointOnLine(lineString(lineaCompleta), point(POSICION_SEPULTURA)).geometry.coordinates as [number, number];

        const userKey = coordToKey(userNode);
        const sepKey = coordToKey(sepNode);

        const ruta = dijkstra.find_path(graph, userKey, sepKey);

        // Reconstruir camino
        const caminoCoords: [number, number][] = [];
        for (let i = 0; i < ruta.length - 1; i++) {
          const from = ruta[i];
          const to = ruta[i + 1];
          const edge = edgesMetadata[`${from}->${to}`];
          caminoCoords.push(...edge.geometry);
        }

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

        new maplibregl.Marker({ color: "blue" })
          .setLngLat(userNode)
          .setPopup(new maplibregl.Popup().setText("Tú estás aquí"))
          .addTo(map);

        new maplibregl.Marker({ color: "red" })
          .setLngLat(sepNode)
          .setPopup(new maplibregl.Popup().setText("Sepultura destino"))
          .addTo(map);

        // Instrucciones básicas por calle
        const instrucciones: string[] = [];
        for (let i = 0; i < ruta.length - 1; i++) {
          const from = ruta[i];
          const to = ruta[i + 1];
          const edge = edgesMetadata[`${from}->${to}`];
          instrucciones.push(`Siga por ${edge.nombre} durante ${(edge.distancia * 1000).toFixed(0)} metros.`);
        }

        console.log("🧭 Instrucciones:", instrucciones);
      });
    };

    initMap();
  }, []);

  return <div id="mapaRuta" style={{ height: "100vh", width: "100%" }} />;
}
