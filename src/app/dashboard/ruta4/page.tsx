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

// Validar formato de coordenadas mejorado
function isValidCoordinate(coord: any): coord is [number, number] {
  return (
    Array.isArray(coord) &&
    coord.length === 2 &&
    typeof coord[0] === "number" &&
    typeof coord[1] === "number" &&
    isFinite(coord[0]) &&
    isFinite(coord[1]) &&
    Math.abs(coord[0]) <= 180 &&
    Math.abs(coord[1]) <= 90
  );
}

export default function RutaCementerio() {
  // Coordenadas iniciales
  const POSICION_USUARIO: [number, number] = [-0.776187, 38.335973];
  const [posicionSepultura, setPosicionSepultura] = useState<[number, number]>([-0.776869, 38.336375]);
  const [rutaCoords, setRutaCoords] = useState<[number, number][]>([]);

  // Hooks
  const [sepulturaIndex, setSepulturaIndex] = useState<SepulturaIndex>({});
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<{
    user?: maplibregl.Marker;
    sepultura?: maplibregl.Marker;
  }>({});
  const rutaSourceRef = useRef<maplibregl.GeoJSONSource | null>(null);
  const MAPTILER_API_KEY = "pz50rOVRHY7RT3hm73sF";

  // Cargar el índice al montar el componente
  useEffect(() => {
    async function cargarDatos() {
      try {
        const res = await fetch("/cementerio_geojson.geojson");
        if (!res.ok) throw new Error("Error cargando datos de sepulturas");
        const data = await res.json();
        setSepulturaIndex(crearIndiceSepulturas(data.features));
      } catch (error) {
        console.error("Error cargando índice de sepulturas:", error);
      }
    }
    cargarDatos();
  }, []);

  // Función para crear marcadores con posicionamiento preciso
  const createMarker = (color: string, lngLat: [number, number], popupText: string) => {
    const element = document.createElement('div');
    element.style.width = '20px';
    element.style.height = '20px';
    element.style.backgroundColor = color;
    element.style.borderRadius = '50%';
    element.style.border = '2px solid white';
    element.style.boxShadow = '0 0 5px rgba(0,0,0,0.5)';
    
    return new maplibregl.Marker({
      element,
      anchor: 'center'
    })
      .setLngLat(lngLat)
      .setPopup(new maplibregl.Popup().setText(popupText));
  };

  // Calcular ruta entre dos puntos
  const calcularRuta = async (inicio: [number, number], fin: [number, number]) => {
    if (!mapRef.current) return;

    try {
      // Cargar GeoJSON de caminos
      const res = await fetch("/caminos_geojson.geojson");
      if (!res.ok) throw new Error("No se pudo cargar el GeoJSON de caminos");
      const caminosData = await res.json();

      // Construir grafo
      const graph: Record<string, Record<string, number>> = {};
      const nodeCoords: Record<string, [number, number]> = {};

      caminosData.features.forEach((feature: any) => {
        if (feature.geometry.type === "LineString") {
          const coords = feature.geometry.coordinates;
          for (let i = 0; i < coords.length - 1; i++) {
            const from = coords[i];
            const to = coords[i+1];
            
            if (!isValidCoordinate(from) || !isValidCoordinate(to)) continue;
            
            const fromKey = coordToKey(from);
            const toKey = coordToKey(to);
            
            nodeCoords[fromKey] = from;
            nodeCoords[toKey] = to;
            
            const dist = length(lineString([from, to]), {units: 'meters'});
            
            graph[fromKey] = graph[fromKey] || {};
            graph[toKey] = graph[toKey] || {};
            graph[fromKey][toKey] = dist;
            graph[toKey][fromKey] = dist;
          }
        }
      });

      // Encontrar nodos más cercanos
      const findNearestNode = (coord: [number, number]) => {
        let minDist = Infinity;
        let nearestKey = "";
        
        for (const key in nodeCoords) {
          const nodeCoord = nodeCoords[key];
          const d = Math.sqrt(
            Math.pow(coord[0] - nodeCoord[0], 2) + 
            Math.pow(coord[1] - nodeCoord[1], 2)
          );
          if (d < minDist) {
            minDist = d;
            nearestKey = key;
          }
        }
        return nearestKey;
      };

      const startKey = findNearestNode(inicio);
      const endKey = findNearestNode(fin);

      if (!startKey || !endKey) {
        throw new Error("No se encontraron nodos cercanos para la ruta");
      }

      // Calcular ruta
      const pathKeys = dijkstra.find_path(graph, startKey, endKey);
      const caminoCoords = pathKeys.map((key: string) => nodeCoords[key]);

      setRutaCoords(caminoCoords);
      return caminoCoords;
    } catch (error) {
      console.error("Error calculando ruta:", error);
      throw error;
    }
  };

  // Actualizar la ruta en el mapa
  const actualizarRutaEnMapa = (coords: [number, number][]) => {
    if (!mapRef.current || !rutaSourceRef.current) return;
    
    rutaSourceRef.current.setData({
      type: "FeatureCollection",
      features: [{
        type: "Feature",
        geometry: {
          type: "LineString",
          coordinates: coords
        },
        properties: {}
      }]
    });
  };

  // Cuando se encuentre una sepultura
  const manejarSepulturaEncontrada = async (coords: [number, number]) => {
    setPosicionSepultura(coords);
    
    try {
      const ruta = await calcularRuta(POSICION_USUARIO, coords);
      if (ruta) {
        actualizarRutaEnMapa(ruta);
      }
      
      if (mapRef.current) {
        mapRef.current.flyTo({
          center: coords,
          zoom: 18,
          speed: 0.5
        });
      }
      
      if (markersRef.current.sepultura) {
        markersRef.current.sepultura.setLngLat(coords);
      }
    } catch (error) {
      console.error("Error al actualizar ruta:", error);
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
          renderWorldCopies: false
        });
        mapRef.current = map;

        // Crear marcadores
        markersRef.current.user = createMarker('#FF0000', POSICION_USUARIO, "Tu posición actual");
        markersRef.current.sepultura = createMarker('#FFA500', posicionSepultura, "Sepultura destino");
        
        markersRef.current.user.addTo(map);
        markersRef.current.sepultura.addTo(map);

        map.on("load", async () => {
          try {
            // Añadir fuente para la ruta
            map.addSource('ruta', {
              type: 'geojson',
              data: {
                type: 'FeatureCollection',
                features: []
              }
            });
            
            rutaSourceRef.current = map.getSource('ruta') as maplibregl.GeoJSONSource;

            // Añadir capa de ruta
            map.addLayer({
              id: 'ruta-layer',
              type: 'line',
              source: 'ruta',
              paint: {
                'line-color': '#007AFF',
                'line-width': 5,
                'line-opacity': 0.8
              }
            });
            const rutaInicial = await calcularRuta(POSICION_USUARIO, posicionSepultura);
        if (rutaInicial) {
          actualizarRutaEnMapa(rutaInicial);
        }

      } catch (error) {
        console.error("Error al inicializar mapa:", error);
      }
    });

  } catch (error) {
    console.error("Error al crear mapa:", error);
  }
};

    initMap();

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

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