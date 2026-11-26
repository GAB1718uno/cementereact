"use client"

import React, { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { FallecidoGrid, SimpleFallecido } from "@/components";
import { debounce } from "lodash";
import { obtenerFallecidosPorSepultura } from "@/app/services/sepulturaService";
import RutaCementerio from "@/components/navegacion/rutacementerio";

export default function Mapa() {
  const map = useRef<maplibregl.Map | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);
  const [hoverFeature, setHoverFeature] = useState<any | null>(null);
  const [selectedFeature, setSelectedFeature] = useState<any | null>(null);
  const [selectedPos, setSelectedPos] = useState<{ x: number; y: number } | null>(null);
  const [fallecidos, setFallecidos] = useState<SimpleFallecido[]>([]);
  const [calle, setCalle] = useState('');
  const [numero, setNumero] = useState('');
  const [fallecidosError, setFallecidosError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Cache para almacenar los fallecidos por sepultura
  const fallecidosCache = useRef<Record<string, SimpleFallecido[]>>({});
  const lastRequestId = useRef<number>(0);
  const MAPTILER_API_KEY = "pz50rOVRHY7RT3hm73sF";

  // Detectar si es móvil al montar el componente
  useEffect(() => {
    const checkIfMobile = () => {
      return window.matchMedia("(max-width: 768px)").matches || 
             /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    };
    setIsMobile(checkIfMobile());
  }, []);

  // Función para obtener fallecidos con debounce y caché
  const fetchFallecidosDebounced = useRef(
    debounce(async (calle: string, numero: string) => {
      const cacheKey = `${calle}-${numero}`;
      
      if (fallecidosCache.current[cacheKey]) {
        setFallecidos(fallecidosCache.current[cacheKey]);
        return;
      }

      const requestId = ++lastRequestId.current;
      setLoading(true);
      
      try {
        const data = await obtenerFallecidosPorSepultura(calle, numero);
        
        if (requestId === lastRequestId.current) {
          setFallecidos(data);
          setFallecidosError(null);
          fallecidosCache.current[cacheKey] = data;
        }
      } catch (error) {
        if (requestId === lastRequestId.current) {
          setFallecidos([]);
          setFallecidosError(error instanceof Error ? error.message : 'Error desconocido');
        }
      } finally {
        if (requestId === lastRequestId.current) {
          setLoading(false);
        }
      }
    }, 300)
  ).current;

  useEffect(() => {
    return () => {
      fetchFallecidosDebounced.cancel();
    };
  }, [fetchFallecidosDebounced]);

  useEffect(() => {
    if (!map.current) {
      const mapInstance = new maplibregl.Map({
        container: "map",
        style: `https://api.maptiler.com/maps/streets/style.json?key=${MAPTILER_API_KEY}`,
        center: [-0.776180, 38.335971],
        zoom: 17,
      });
      map.current = mapInstance;

      mapInstance.on("load", async () => {
        try {
          const [sepulturasData, caminosData] = await Promise.all([
            fetch("/cementerio_geojson.geojson").then(res => res.json()),
            fetch("/caminos_geojson.geojson").then(res => res.json()),
          ]);

          mapInstance.addSource("sepulturas", { type: "geojson", data: sepulturasData });
          mapInstance.addSource("caminos", { type: "geojson", data: caminosData });

          mapInstance.addLayer({
            id: "sepulturas-layer",
            type: "fill",
            source: "sepulturas",
            paint: {
              "fill-color": "#888888",
              "fill-opacity": 0.4,
              "fill-outline-color": "#444444",
            },
          });

          mapInstance.addLayer({
            id: "sepulturas-selected",
            type: "fill",
            source: "sepulturas",
            paint: {
              "fill-color": "#ff7f50",
              "fill-opacity": 0.7,
            },
            filter: ["==", ["get", "fid"], ""],
          });

          mapInstance.addLayer({
            id: "caminos-layer",
            type: "line",
            source: "caminos",
            paint: {
              "line-color": "#555555",
              "line-width": 2,
            },
          });

          // Comportamiento diferente para móvil y desktop
          if (!isMobile) {
            // Desktop: comportamiento con hover
            map.current!.on("mousemove", "sepulturas-layer", (e) => {
              if (selectedFeature) return;
              if (e.features && e.features.length > 0) {
                const feature = e.features[0];
                setCalle(feature.properties.calle || '');
                setNumero(feature.properties.numero || '');
                
                if (feature.properties.calle && feature.properties.numero) {
                  fetchFallecidosDebounced(feature.properties.calle, feature.properties.numero);
                } else {
                  setFallecidos([]);
                }

                setHoverFeature(feature);
                setTooltipPos({ x: e.point.x, y: e.point.y });
              }
            });

            map.current!.on("mouseleave", "sepulturas-layer", () => {
              if (selectedFeature) return;
              setHoverFeature(null);
              setTooltipPos(null);
            });
          }

          // Comportamiento común para click/touch
          map.current!.on("click", "sepulturas-layer", (e) => {
            if (!map.current) return;
            
            if (e.features && e.features.length > 0) {
              const feature = e.features[0];
              
              // En móvil, mostramos directamente la información al tocar
              if (isMobile) {
                setCalle(feature.properties.calle || '');
                setNumero(feature.properties.numero || '');
                
                if (feature.properties.calle && feature.properties.numero) {
                  fetchFallecidosDebounced(feature.properties.calle, feature.properties.numero);
                } else {
                  setFallecidos([]);
                }
              }

              setSelectedFeature(feature);
              setSelectedPos({ x: e.point.x, y: e.point.y });
              setHoverFeature(null);
              setTooltipPos(null);
              map.current.setFilter("sepulturas-selected", ["==", ["get", "fid"], feature.properties.fid]);
            }
          });

          // Click fuera de las sepulturas
          map.current!.on("click", (e) => {
            if (!map.current) return;
            const features = map.current.queryRenderedFeatures(e.point, { layers: ["sepulturas-layer"] });
            
            if (features.length === 0) {
              setSelectedFeature(null);
              setSelectedPos(null);
              setHoverFeature(null);
              setTooltipPos(null);
              map.current.setFilter("sepulturas-selected", ["==", ["get", "fid"], ""]);
            }
          });

        } catch (error) {
          console.error("Error al cargar los archivos GeoJSON:", error);
        }
      });
    }
  }, [fetchFallecidosDebounced, isMobile, selectedFeature]);

  function handleToggleFavorite(id: number, newFavorite: boolean): void {
    throw new Error('Function not implemented.');
  }

  return (
    <div style={{ position: "relative", height: "100vh" }}>
      <div id="map" style={{ width: "100%", height: "100%" }}></div>

      {/* Tooltip hover (solo en desktop) */}
      {!isMobile && !selectedFeature && hoverFeature && tooltipPos && (
        <div
          style={{
            position: "absolute",
            pointerEvents: "none",
            left: tooltipPos.x + 10,
            top: tooltipPos.y + 10,
            backgroundColor: "white",
            padding: "6px 10px",
            borderRadius: 6,
            boxShadow: "0 0 5px rgba(0,0,0,0.3)",
            fontSize: 12,
            maxWidth: 200,
            zIndex: 1000,
          }}
        >
          <div>
            <b>FID:</b> {hoverFeature.properties.fid}
            <br />
            {calle && <div><strong>Calle:</strong> {calle}</div>}
            {numero && <div><strong>Número:</strong> {numero}</div>}
            
            {loading ? (
              <div>Cargando...</div>
            ) : fallecidosError ? (
              <div>Error: {fallecidosError}</div>
            ) : fallecidos.length > 0 ? (
              <div style={{ marginBottom: '16px' }}>
                <FallecidoGrid
                  fallecidos={[fallecidos[0]]}
                  onToggleFavorite={handleToggleFavorite}
                  setFallecidos={setFallecidos}
                />
              </div>
            ) : (
              <div>No hay datos</div>
            )}
          </div>
        </div>
      )}

      {/* Tooltip seleccionado (común para móvil y desktop) */}
      {selectedFeature && selectedPos && (
        <div
          style={{
            position: "absolute",
            left: selectedPos.x + 10,
            top: selectedPos.y + 10,
            backgroundColor: "white",
            padding: "8px 12px",
            borderRadius: 8,
            boxShadow: "0 0 7px rgba(0,0,0,0.4)",
            maxWidth: isMobile ? "80%" : 250,
            zIndex: 1100,
          }}
        >
          <div>
            <b>FID seleccionado:</b> {selectedFeature.properties.fid}
            <br />
            {calle && <div><strong>Calle:</strong> {calle}</div>}
            {numero && <div><strong>Número:</strong> {numero}</div>}
            
            {loading ? (
              <div>Cargando...</div>
            ) : fallecidosError ? (
              <div>Error: {fallecidosError}</div>
            ) : fallecidos.length > 0 ? (
              <div style={{ marginBottom: '16px' }}>
                <FallecidoGrid
                  fallecidos={[fallecidos[0]]}
                  onToggleFavorite={handleToggleFavorite}
                  setFallecidos={setFallecidos}
                />
              </div>
            ) : (
              <div>No hay datos</div>
            )}
          </div>
          <button
            style={{
              marginTop: 8,
              cursor: "pointer",
              padding: "4px 8px",
              borderRadius: 4,
              border: "1px solid #ccc",
              background: "#f0f0f0",
            }}
            onClick={() => {
              if (map.current) {
                map.current.setFilter("sepulturas-selected", ["==", ["get", "fid"], ""]);
              }
              setSelectedFeature(null);
              setSelectedPos(null);
            }}
          >
            Cerrar
          </button>
        </div>
      )}
          <div>
            <RutaCementerio map={map.current} />
            </div>
    </div>
  );
}