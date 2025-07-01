// "use client"

// import React, { useEffect, useRef, useState } from "react";
// import maplibregl from "maplibre-gl";
// import "maplibre-gl/dist/maplibre-gl.css";

// const MAPTILER_API_KEY = "pz50rOVRHY7RT3hm73sF";

// export default function CementerioMap() {
//   const mapContainer = useRef<HTMLDivElement | null>(null);
//   const map = useRef<maplibregl.Map | null>(null);
//   const tooltipRef = useRef<HTMLDivElement | null>(null);

//   type GeoJSONFeatureCollection = {
//     type: "FeatureCollection";
//     features: any[];
//   };

//   const [cementerioData, setCementerioData] = useState<GeoJSONFeatureCollection | null>(null);
//   const [caminosData, setCaminosData] = useState<GeoJSONFeatureCollection | null>(null);

//   const [tooltipInfo, setTooltipInfo] = useState<any | null>(null);
//   const [tooltipPosition, setTooltipPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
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

//         map.current.addSource("cementerio", {
//           type: "geojson",
//           data: cementerioJson,
//         });

//         map.current.addLayer({
//           id: "sepulturas-layer",
//           type: "line",
//           source: "cementerio",
//           paint: {
//             "line-color": "#8B0000",
//             "line-width": 3,
//           },
//         });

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

//         // 👇 Listener para clic en sepulturas
//         map.current.on("click", "sepulturas-layer", (e) => {
//           const feature = e.features?.[0];
//           if (!feature || !map.current) return;

//           const coords = e.lngLat;
//           const screenCoords = map.current.project(coords);

//           setTooltipInfo(feature);
//           setCalle(feature.properties?.calle || "");
//           setNumero(feature.properties?.numero || "");
//           setTooltipPosition({ x: screenCoords.x, y: screenCoords.y });
//         });

//         // Cambia el cursor al pasar por encima
//         map.current.on("mouseenter", "sepulturas-layer", () => {
//           map.current!.getCanvas().style.cursor = "pointer";
//         });
//         map.current.on("mouseleave", "sepulturas-layer", () => {
//           map.current!.getCanvas().style.cursor = "";
//         });
//       } catch (error) {
//         console.error("Error cargando datos GeoJSON:", error);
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

//       {tooltipInfo && (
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
//             maxHeight: "80vh",
//             overflowY: "auto",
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
//             ×
//           </button>

//           <div style={{ marginBottom: "12px" }}>
//             <div><strong>FID:</strong> {tooltipInfo.properties.fid}</div>
//             <div><strong>Layer:</strong> {tooltipInfo.layer.id}</div>
//             <div><strong>Calle:</strong> {tooltipInfo.properties.calle}</div>
//             <div><strong>Número:</strong> {tooltipInfo.properties.numero}</div>
//           </div>

//           <div style={{ marginTop: "12px" }}>
//             <div style={{ marginBottom: "12px" }}>
//               <label>Calle:</label>
//               <input
//                 type="text"
//                 value={calle}
//                 onChange={(e) => setCalle(e.target.value)}
//                 style={{ width: "100%", padding: "8px", marginTop: "4px" }}
//               />
//             </div>
//             <div style={{ marginBottom: "16px" }}>
//               <label>Número:</label>
//               <input
//                 type="text"
//                 value={numero}
//                 onChange={(e) => setNumero(e.target.value)}
//                 style={{ width: "100%", padding: "8px", marginTop: "4px" }}
//               />
//             </div>
//             <button
//               onClick={() => {
//                 const updatedFeatures = cementerioData?.features.map((f) => {
//                   if (f.properties?.fid === tooltipInfo.properties.fid) {
//                     f.properties.calle = calle;
//                     f.properties.numero = numero;
//                   }
//                   return f;
//                 });

//                 if (map.current && updatedFeatures) {
//                   const updatedData = {
//                     ...cementerioData!,
//                     features: updatedFeatures,
//                   };
//                   const cementerioSource = map.current.getSource("cementerio");
//                   if (cementerioSource && "setData" in cementerioSource) {
//                     (cementerioSource as maplibregl.GeoJSONSource).setData(updatedData);
//                   }
//                   setCementerioData(updatedData);
//                   setTooltipInfo(null);
//                 }
//               }}
//               style={{
//                 width: "100%",
//                 padding: "10px",
//                 background: "#007AFF",
//                 color: "white",
//                 border: "none",
//                 borderRadius: "4px",
//                 cursor: "pointer",
//                 fontWeight: "600",
//                 fontSize: "14px",
//               }}
//             >
//               Guardar cambios
//             </button>
//           </div>
//         </div>
//       )}

//       <div
//         style={{
//           position: "fixed",
//           bottom: 20,
//           left: 20,
//           background: "white",
//           padding: 8,
//           borderRadius: 4,
//         }}
//       >
//         <strong>Depuración GeoJSON</strong>
//         <pre style={{ maxHeight: 200, overflow: "auto", fontSize: 12 }}>
//           Cementerio: {cementerioData ? cementerioData.features.length : "Cargando..."} features{"\n"}
//           Caminos: {caminosData ? caminosData.features.length : "Cargando..."} features
//         </pre>
//       </div>
//     </>
//   );
// }
