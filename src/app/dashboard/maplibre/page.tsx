// "use client"

// import React, { useEffect, useRef, useState } from "react";
// import maplibregl from "maplibre-gl";
// import { FallecidoGrid, SimpleFallecido } from "@/components";
// import { debounce } from "lodash";
// import { obtenerFallecidosPorSepultura } from "@/app/services/sepulturaService";

// export default function Mapa() {
//   const map = useRef<maplibregl.Map | null>(null);
//   const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);
//   const [hoverFeature, setHoverFeature] = useState<any | null>(null);
//   const [hoveredFid, setHoveredFid] = useState<any | null>(null);
//   const [selectedFeature, setSelectedFeature] = useState<any | null>(null);
//   const [selectedPos, setSelectedPos] = useState<{ x: number; y: number } | null>(null);
//   const [fallecidos, setFallecidos] = useState<SimpleFallecido[]>([]);
//   const [calle, setCalle] = useState('');
//   const [numero, setNumero] = useState('');
//   const [fallecidosError, setFallecidosError] = useState<string | null>(null);

//   const lastHoveredFid = useRef<string | null>(null);
//   const MAPTILER_API_KEY = "pz50rOVRHY7RT3hm73sF";

//   useEffect(() => {
//     if (!map.current) {
//       const mapInstance = new maplibregl.Map({
//         container: "map",
//         style: `https://api.maptiler.com/maps/streets/style.json?key=${MAPTILER_API_KEY}`,
//         center: [-0.776180, 38.335971],
//         zoom: 17,
//       });
//       map.current = mapInstance;

//       mapInstance.on("load", async () => {
//         try {
//           const [sepulturasData, caminosData] = await Promise.all([
//             fetch("/cementerio_geojson.geojson").then(res => res.json()),
//             fetch("/caminos_geojson.geojson").then(res => res.json()),
//           ]);

//           console.log("Sepulturas data:", sepulturasData);
//           console.log("Caminos data:", caminosData);

//           mapInstance.addSource("sepulturas", { type: "geojson", data: sepulturasData });
//           mapInstance.addSource("caminos", { type: "geojson", data: caminosData });

//           mapInstance.addLayer({
//             id: "sepulturas-layer",
//             type: "fill",
//             source: "sepulturas",
//             paint: {
//               "fill-color": "#888888",
//               "fill-opacity": 0.4,
//               "fill-outline-color": "#444444",
//             },
//           });

//           mapInstance.addLayer({
//             id: "sepulturas-selected",
//             type: "fill",
//             source: "sepulturas",
//             paint: {
//               "fill-color": "#ff7f50",
//               "fill-opacity": 0.7,
//             },
//             filter: ["==", ["get", "fid"], ""],
//           });

//           mapInstance.addLayer({
//             id: "caminos-layer",
//             type: "line",
//             source: "caminos",
//             paint: {
//               "line-color": "#555555",
//               "line-width": 2,
//             },
//           });



//           // Eventos

//           // Hover solo si NO hay selección
//           map.current!.on("mousemove", "sepulturas-layer", async (e) => {

//             if (selectedFeature) return; // ignorar hover si hay selección
//             if (e.features && e.features.length > 0) {
//               const feature = e.features[0];
//               // Cargar datos de calles y números
//               console.log("Hovered feature:", feature);
//               console.log("Hovered feature properties:", feature.properties.fid, feature.properties.calle, feature.properties.numero);

//               setHoveredFid(feature.properties.fid);
//               if (feature?.properties?.calle || feature?.properties?.numero) {
//                 setCalle(feature.properties.calle);
//                 setNumero(feature.properties.numero);

//                 if (feature.properties.calle && feature.properties.numero) {
//                   try {
//                     const data = await obtenerFallecidosPorSepultura(feature.properties.calle, feature.properties.numero);
//                     setFallecidos(data);

//                     console.log("Fallecidos data:", data);
//                     setFallecidosError(null);
//                   } catch (error) {
//                     setFallecidos([]);
//                     setFallecidosError(error instanceof Error ? error.message : 'Error desconocido');
//                   }

//                 }
//               } else {
//                 setCalle('');
//                 setNumero('');
//               }

//               setHoverFeature(feature);
//               setTooltipPos({ x: e.point.x, y: e.point.y });
//             }
//           });

//           // cargar datos de fallecidos

//           // Cuando se mueve fuera de sepulturas, borrar tooltip hover si no hay selección
//           map.current!.on("mouseleave", "sepulturas-layer", () => {
//             if (selectedFeature) return;
//             setHoverFeature(null);
//             setTooltipPos(null);
//           });

//           // Click para seleccionar sepultura
//           map.current!.on("click", (e) => {
//             if (!map.current) return;
//             const features = map.current.queryRenderedFeatures(e.point, { layers: ["sepulturas-layer"] });
//             if (features.length > 0) {
//               const feature = features[0];
//               setSelectedFeature(feature);
//               setSelectedPos({ x: e.point.x, y: e.point.y });
//               setHoverFeature(null);
//               setTooltipPos(null);

//               // Actualizar filtro para pintar selección
//               map.current.setFilter("sepulturas-selected", ["==", ["get", "fid"], feature.properties.fid]);
//             } else {
//               // Click fuera: deseleccionar
//               setSelectedFeature(null);
//               setSelectedPos(null);
//               setHoverFeature(null);
//               setTooltipPos(null);

//               map.current.setFilter("sepulturas-selected", ["==", ["get", "fid"], ""]); // sin filtro
//             }
//           });
//         } catch (error) {
//           console.error("Error al cargar los archivos GeoJSON:", error);
//         }
//       });
//     }
//   }, []);

//   function handleToggleFavorite(id: number, newFavorite: boolean): void {
//     throw new Error('Function not implemented.');
//   }

//   return (
//     <div style={{ position: "relative", height: "100vh" }}>
//       <div id="map" style={{ width: "100%", height: "100%" }}></div>

//       {/* Tooltip hover */}
//       {!selectedFeature && hoverFeature && tooltipPos && (
//         <div
//           style={{
//             position: "absolute",
//             pointerEvents: "none",
//             left: tooltipPos.x + 10,
//             top: tooltipPos.y + 10,
//             backgroundColor: "white",
//             padding: "6px 10px",
//             borderRadius: 6,
//             boxShadow: "0 0 5px rgba(0,0,0,0.3)",
//             fontSize: 12,
//             maxWidth: 200,
//             zIndex: 1000,
//           }}
//         >
//           <div>
//             <b>FID:</b> {hoverFeature.properties.fid}
//             <br></br>
//             {calle && <div><strong>Calle:</strong> {calle}</div>}
//             {numero && <div><strong>Número:</strong> {numero}</div>}
//             {fallecidos.length > 0 && fallecidos[0] && (
//               <div style={{ marginBottom: '16px' }}>
//                 <FallecidoGrid
//                   fallecidos={[fallecidos[0]]}
//                   onToggleFavorite={handleToggleFavorite}
//                   setFallecidos={setFallecidos}
//                 />
//               </div>
//             )}

//           </div>
//           {/* Más propiedades aquí si quieres */}
//         </div>
//       )}

//       {/* Tooltip seleccionado */}
//       {selectedFeature && selectedPos && (
//         <div
//           style={{
//             position: "absolute",
//             left: selectedPos.x + 10,
//             top: selectedPos.y + 10,
//             backgroundColor: "white",
//             padding: "8px 12px",
//             borderRadius: 8,
//             boxShadow: "0 0 7px rgba(0,0,0,0.4)",
//             maxWidth: 250,
//             zIndex: 1100,
//           }}
//         >
//           <div>
//             <b>FID seleccionado:</b> {selectedFeature.properties.fid}
//           </div>
//           <button
//             style={{
//               marginTop: 8,
//               cursor: "pointer",
//               padding: "4px 8px",
//               borderRadius: 4,
//               border: "1px solid #ccc",
//               background: "#f0f0f0",
//             }}
//             onClick={() => {
//               if (map.current) {
//                 map.current.setFilter("sepulturas-selected", ["==", ["get", "fid"], ""]);
//               }
//               setSelectedFeature(null);
//               setSelectedPos(null);
//             }}
//           >
//             Cerrar
//           </button>
//         </div>
//       )}
//     </div>
//   );
// }
