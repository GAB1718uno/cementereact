// "use client";

// import React, { useEffect, useRef, useState } from "react";
// import maplibregl from "maplibre-gl";
// import "maplibre-gl/dist/maplibre-gl.css";

// const MAPTILER_API_KEY = "pz50rOVRHY7RT3hm73sF";

// export default function CementerioMap() {
//   const mapContainer = useRef<HTMLDivElement | null>(null);
//   const map = useRef<maplibregl.Map | null>(null);

//   const tooltipRef = useRef<HTMLDivElement | null>(null);

//   const [cementerioData, setCementerioData] = useState<any | null>(null);
//   const [caminosData, setCaminosData] = useState<any | null>(null);
//   const [tooltipInfo, setTooltipInfo] = useState<any | null>(null);
//   const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
//   const [hoverFeature, setHoverFeature] = useState<any | null>(null);


//   const [calle, setCalle] = useState("");
//   const [numero, setNumero] = useState("");

//   useEffect(() => {
//     if (map.current || !mapContainer.current) return;

//     map.current = new maplibregl.Map({
//       container: mapContainer.current,
//       style: `https://api.maptiler.com/maps/streets/style.json?key=${MAPTILER_API_KEY}`,
//       center: [-0.7765, 38.3355],
//       zoom: 16,
//     });

//     map.current.addControl(new maplibregl.NavigationControl(), "top-left");

//     map.current.on("load", async () => {
//       try {
//         const resCementerio = await fetch("/cementerio_nuevo.geojson");
//         const cementerioJson = await resCementerio.json();
//         setCementerioData(cementerioJson);

//         const resCaminos = await fetch("/caminos_geojson.geojson");
//         const caminosJson = await resCaminos.json();
//         setCaminosData(caminosJson);

//         if (!map.current) return;

//         // Cementerio - fuente
//         map.current.addSource("cementerio", {
//           type: "geojson",
//           data: cementerioJson,
//         });

//         // Cementerio - capa de relleno
//         map.current.addLayer({
//           id: "sepulturas-fill",
//           type: "fill",
//           source: "cementerio",
//           paint: {
//             "fill-color": "#cccccc",
//             "fill-opacity": 0.4,
//           },
//         });

//         // Cementerio - capa de contorno
//         map.current.addLayer({
//           id: "sepulturas-outline",
//           type: "line",
//           source: "cementerio",
//           paint: {
//             "line-color": "#8B0000",
//             "line-width": 2,
//           },
//         });

//         // Capa de resaltado al seleccionar
//         map.current.addSource("highlight", {
//           type: "geojson",
//           data: { type: "FeatureCollection", features: [] },
//         });

//         map.current.addLayer({
//           id: "highlight-fill",
//           type: "fill",
//           source: "highlight",
//           paint: {
//             "fill-color": "#FF0000",
//             "fill-opacity": 0.6,
//           },
//         });

//         // Caminos
//         map.current.addSource("caminos", {
//           type: "geojson",
//           data: caminosJson,
//         });

//         map.current.addLayer({
//           id: "caminos-layer",
//           type: "line",
//           source: "caminos",
//           paint: {
//             "line-color": "#006400",
//             "line-width": 2,
//             "line-dasharray": [2, 4],
//           },
//         });

//         // Evento hover para resaltar
//         // Al pasar el ratón por encima
// map.current.on("mouseenter", "sepulturas-fill", () => {
//   map.current!.getCanvas().style.cursor = "pointer";
// });

// // Al salir del área
// map.current.on("mouseleave", "sepulturas-fill", () => {
//   map.current!.getCanvas().style.cursor = "";

//   if (!tooltipInfo) {
//     setHoverFeature(null);
//   }

// });

// // Al mover el ratón
// map.current.on("mousemove", "sepulturas-fill", (e) => {
//   const feature = e.features?.[0];
//   if (!feature || tooltipInfo) return; // No sobrescribas si ya hay selección

//   setHoverFeature(feature);

//   const coords = e.lngLat;
//   const canvasCoords = map.current!.project(coords);
//   setTooltipPosition({ x: canvasCoords.x, y: canvasCoords.y });
// });


//         // Evento click
//        map.current.on("click", "sepulturas-fill", (e) => {
//   const feature = e.features?.[0];
//   if (!feature || !map.current) return;

//   const coords = e.lngLat;
//   const canvasCoords = map.current.project(coords);

//   setTooltipPosition({ x: canvasCoords.x, y: canvasCoords.y });
//   setTooltipInfo(feature);
//   setCalle(feature.properties?.calle || "");
//   setNumero(feature.properties?.numero || "");
//   setHoverFeature(null); // Limpia el hover al seleccionar

//   // Relleno rojo de selección
//   const highlightSource = map.current.getSource("highlight") as maplibregl.GeoJSONSource;
//   highlightSource.setData({
//     type: "FeatureCollection",
//     features: [feature],
//   });
// });


//         // Cambiar cursor al pasar por encima
//         /* map.current.on("mouseenter", "sepulturas-fill", () => {
//           map.current!.getCanvas().style.cursor = "pointer";
//         });
//         map.current.on("mouseleave", "sepulturas-fill", () => {
//           map.current!.getCanvas().style.cursor = "";
//         }); */

//       } catch (error) {
//         console.error("Error al cargar los datos:", error);
//       }
//     });

//     return () => {
//       map.current?.remove();
//       map.current = null;
//     };
//   }, []);

//   return (
//     <>
//       <div ref={mapContainer} style={{ width: "100vw", height: "100vh" }} />

//       {/* {tooltipInfo && (
//         <div
//           ref={tooltipRef}
//           style={{
//             position: "absolute",
//             left: `${tooltipPosition.x}px`,
//             top: `${tooltipPosition.y}px`,
//             transform: "translate(-50%, -100%)",
//             background: "white",
//             padding: "16px",
//             borderRadius: "8px",
//             boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
//             width: "280px",
//             zIndex: 1000,
//             pointerEvents: "auto",
//           }}
//         >
//           <button
//             onClick={() => setTooltipInfo(null)}
//             style={{
//               position: "absolute",
//               top: "8px",
//               right: "8px",
//               background: "transparent",
//               border: "none",
//               fontSize: "16px",
//               cursor: "pointer",
//               color: "#666",
//             }}
//           >
//             X
//           </button>

//           <div style={{ marginBottom: "12px" }}>
//             <div><strong>FID:</strong> {tooltipInfo.properties?.fid}</div>
//             <div><strong>Calle:</strong> {tooltipInfo.properties?.calle}</div>
//             <div><strong>Número:</strong> {tooltipInfo.properties?.numero}</div>
//           </div>

//           <div style={{ marginBottom: "12px" }}>
//             <label>Calle:</label>
//             <input
//               type="text"
//               value={calle}
//               onChange={(e) => setCalle(e.target.value)}
//               style={{
//                 width: "100%",
//                 padding: "8px",
//                 border: "1px solid #ccc",
//                 borderRadius: "4px",
//               }}
//             />
//           </div>

//           <div style={{ marginBottom: "12px" }}>
//             <label>Número:</label>
//             <input
//               type="text"
//               value={numero}
//               onChange={(e) => setNumero(e.target.value)}
//               style={{
//                 width: "100%",
//                 padding: "8px",
//                 border: "1px solid #ccc",
//                 borderRadius: "4px",
//               }}
//             />
//           </div>

//           <button
//             onClick={() => {
//               if (!tooltipInfo || !cementerioData) return;

//               const updatedFeatures = cementerioData.features.map((feature: any) => {
//                 if (feature.properties?.fid === tooltipInfo.properties?.fid) {
//                   feature.properties.calle = calle;
//                   feature.properties.numero = numero;
//                 }
//                 return feature;
//               });

//               const newData = { ...cementerioData, features: updatedFeatures };
//               setCementerioData(newData);

//               const cementerioSource = map.current?.getSource("cementerio") as maplibregl.GeoJSONSource;
//               cementerioSource.setData(newData);

//               setTooltipInfo(null);
//             }}
//             style={{
//               width: "100%",
//               padding: "10px",
//               background: "#007AFF",
//               color: "white",
//               border: "none",
//               borderRadius: "4px",
//               cursor: "pointer",
//               fontWeight: "600",
//               fontSize: "14px",
//             }}
//           >
//             Guardar cambios
//           </button>
//         </div>
//       )} */}
//       {(tooltipInfo || hoverFeature) && (
//   <div
//     ref={tooltipRef}
//     style={{
//       position: "absolute",
//       left: `${tooltipPosition.x}px`,
//       top: `${tooltipPosition.y}px`,
//       transform: "translate(-50%, -100%)",
//       background: "white",
//       padding: "16px",
//       borderRadius: "8px",
//       boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
//       width: "280px",
//       zIndex: 1000,
//       pointerEvents: "auto",
//     }}
//   >
//     {/* Botón cerrar solo si es tooltip persistente */}
//     {tooltipInfo && (
//       <button
//         onClick={() => {
//           setTooltipInfo(null);
//           const highlightSource = map.current?.getSource("highlight") as maplibregl.GeoJSONSource;
//           highlightSource.setData({ type: "FeatureCollection", features: [] });
//         }}
//         style={{
//           position: "absolute",
//           top: "8px",
//           right: "8px",
//           background: "transparent",
//           border: "none",
//           fontSize: "16px",
//           cursor: "pointer",
//           color: "#666",
//         }}
//       >
//         ×
//       </button>
//     )}

//     <div style={{ marginBottom: "12px" }}>
//       <div><strong>FID:</strong> {(tooltipInfo || hoverFeature).properties?.fid}</div>
//       <div><strong>Calle:</strong> {(tooltipInfo || hoverFeature).properties?.calle}</div>
//       <div><strong>Número:</strong> {(tooltipInfo || hoverFeature).properties?.numero}</div>
//     </div>

//     {/* Campos editables solo si es selección */}
//     {tooltipInfo && (
//       <>
//         <div style={{ marginBottom: "12px" }}>
//           <label>Calle:</label>
//           <input
//             type="text"
//             value={calle}
//             onChange={(e) => setCalle(e.target.value)}
//             style={{
//               width: "100%",
//               padding: "8px",
//               border: "1px solid #ccc",
//               borderRadius: "4px",
//             }}
//           />
//         </div>

//         <div style={{ marginBottom: "12px" }}>
//           <label>Número:</label>
//           <input
//             type="text"
//             value={numero}
//             onChange={(e) => setNumero(e.target.value)}
//             style={{
//               width: "100%",
//               padding: "8px",
//               border: "1px solid #ccc",
//               borderRadius: "4px",
//             }}
//           />
//         </div>

//         <button
//           onClick={() => {
//             if (!tooltipInfo || !cementerioData) return;

//             const updatedFeatures = cementerioData.features.map((feature: any) => {
//               if (feature.properties?.fid === tooltipInfo.properties?.fid) {
//                 feature.properties.calle = calle;
//                 feature.properties.numero = numero;
//               }
//               return feature;
//             });

//             const newData = { ...cementerioData, features: updatedFeatures };
//             setCementerioData(newData);

//             const cementerioSource = map.current?.getSource("cementerio") as maplibregl.GeoJSONSource;
//             cementerioSource.setData(newData);

//             setTooltipInfo(null);
//             const highlightSource = map.current?.getSource("highlight") as maplibregl.GeoJSONSource;
//             highlightSource.setData({ type: "FeatureCollection", features: [] });
//           }}
//           style={{
//             width: "100%",
//             padding: "10px",
//             background: "#007AFF",
//             color: "white",
//             border: "none",
//             borderRadius: "4px",
//             cursor: "pointer",
//             fontWeight: "600",
//             fontSize: "14px",
//           }}
//         >
//           Guardar cambios
//         </button>
//       </>
//     )}
//   </div>
// )}

//     </>
//   );
// }

"use client"

import React, { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { FallecidoGrid, SimpleFallecido } from "@/components";
import { debounce } from "lodash";
import { obtenerFallecidosPorSepultura } from "@/app/services/sepulturaService";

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

  // Cache para almacenar los fallecidos por sepultura
  const fallecidosCache = useRef<Record<string, SimpleFallecido[]>>({});
  const lastRequestId = useRef<number>(0);
  const MAPTILER_API_KEY = "pz50rOVRHY7RT3hm73sF";

  // Función debounce para obtener fallecidos
  const fetchFallecidosDebounced = useRef(
    debounce(async (calle: string, numero: string) => {
      const cacheKey = `${calle}-${numero}`;
      
      // Verificar si ya tenemos los datos en caché
      if (fallecidosCache.current[cacheKey]) {
        setFallecidos(fallecidosCache.current[cacheKey]);
        return;
      }

      const requestId = ++lastRequestId.current;
      setLoading(true);
      
      try {
        const data = await obtenerFallecidosPorSepultura(calle, numero);
        
        // Solo actualizar si esta es la última solicitud
        if (requestId === lastRequestId.current) {
          setFallecidos(data);
          setFallecidosError(null);
          // Almacenar en caché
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
    }, 300) // 300ms de retraso
  ).current;

  useEffect(() => {
    // Limpiar el debounce al desmontar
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

          // Evento mousemove con debounce
          map.current!.on("mousemove", "sepulturas-layer", (e) => {
            if (selectedFeature) return;
            if (e.features && e.features.length > 0) {
              const feature = e.features[0];
              
              setCalle(feature.properties.calle || '');
              setNumero(feature.properties.numero || '');
              
              // Solo hacer la llamada si tenemos calle y número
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

          map.current!.on("click", (e) => {
            if (!map.current) return;
            const features = map.current.queryRenderedFeatures(e.point, { layers: ["sepulturas-layer"] });
            
            if (features.length > 0) {
              const feature = features[0];
              setSelectedFeature(feature);
              setSelectedPos({ x: e.point.x, y: e.point.y });
              setHoverFeature(null);
              setTooltipPos(null);
              map.current.setFilter("sepulturas-selected", ["==", ["get", "fid"], feature.properties.fid]);
            } else {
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
  }, [fetchFallecidosDebounced, selectedFeature]);

  function handleToggleFavorite(id: number, newFavorite: boolean): void {
    throw new Error('Function not implemented.');
  }

  return (
    <div style={{ position: "relative", height: "100vh" }}>
      <div id="map" style={{ width: "100%", height: "100%" }}></div>

      {/* Tooltip hover */}
      {!selectedFeature && hoverFeature && tooltipPos && (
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

      {/* Tooltip seleccionado */}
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
            maxWidth: 250,
            zIndex: 1100,
          }}
        >
          <div>
            <b>FID seleccionado:</b> {selectedFeature.properties.fid}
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
    </div>
  );
}
