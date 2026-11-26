// BuscadorSepultura.tsx
"use client";

import { useState } from "react";
import { buscarSepultura } from "@/app/dashboard/sepulturas/busqueda";
import  { SepulturaIndex }  from "@/app/dashboard/sepulturas/busqueda";

interface BuscadorProps {
  index: SepulturaIndex;
  onEncontrarSepultura: (coords: [number, number]) => void;
}

export default function BuscadorSepultura({ 
  index, 
  onEncontrarSepultura 
}: BuscadorProps) {
  const [calle, setCalle] = useState("");
  const [numero, setNumero] = useState("");
  const [error, setError] = useState("");

  const handleBuscar = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const coords = buscarSepultura(index, calle, numero);
    if (coords) {
      onEncontrarSepultura(coords);
    } else {
      setError("No se encontró la sepultura");
    }
  };

  return (
    <div className="buscador-sepultura">
      <form onSubmit={handleBuscar}>
        <input
          value={calle}
          onChange={(e) => setCalle(e.target.value)}
          placeholder="Calle"
        />
        <input
          value={numero}
          onChange={(e) => setNumero(e.target.value)}
          placeholder="Número"
        />
        <button type="submit">Buscar</button>
      </form>
      {error && <div className="error">{error}</div>}

      <style jsx>{`
        .buscador-sepultura {
          position: absolute;
          top: 20px;
          left: 20px;
          z-index: 1000;
          background: white;
          padding: 10px;
          border-radius: 4px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        }
        .error { color: red; margin-top: 5px; }
      `}</style>
    </div>
  );
}