'use client';

import React, { useState } from 'react';
import Tesseract from 'tesseract.js';

interface DatosLápida {
    calle?: string;
    numero?: string;
    url2?: string;
  nombre?: string;
  apellidos?: string;
  fechaNacimiento?: string;
  fechaDefuncion?: string;
  edad?: string;
  recordatorio?: string;
}

const LapidaOCR: React.FC = () => {
  const [imagen, setImagen] = useState<string | null>(null);
  const [textoOCR, setTextoOCR] = useState('');
  const [cargando, setCargando] = useState(false);
  const [datos, setDatos] = useState<DatosLápida>({});

  const handleImagen = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        setImagen(reader.result as string);
      };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const procesarOCR = async () => {
    if (!imagen) return;
    setCargando(true);

    const { data } = await Tesseract.recognize(imagen, 'spa', {
      logger: m => console.log(m),
    });

    const texto = data.text;
    setTextoOCR(texto);
    setDatos(extraerDatos(texto));
    setCargando(false);
  };

  const extraerDatos = (texto: string): DatosLápida => {
    const lineas = texto.split('\n').map(l => l.trim()).filter(l => l);

    let nombre = '';
    let apellidos = '';
    let fechaNacimiento = '';
    let fechaDefuncion = '';
    let edad = '';
    let recordatorio = '';

    for (const linea of lineas) {
      const fechaNacMatch = linea.match(/(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})\s*(nac|nacimiento)/i);
      const fechaDefMatch = linea.match(/(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})\s*(def|fallecimiento|fall)/i);
      const edadMatch = linea.match(/(\d{1,3})\s*(años|a\.?)/i);

      if (!fechaNacimiento && fechaNacMatch) fechaNacimiento = fechaNacMatch[1];
      if (!fechaDefuncion && fechaDefMatch) fechaDefuncion = fechaDefMatch[1];
      if (!edad && edadMatch) edad = edadMatch[1];

      if (!nombre && /^[A-ZÁÉÍÓÚÑ ]+$/.test(linea)) {
        const partes = linea.split(' ');
        if (partes.length >= 2) {
          nombre = partes[0];
          apellidos = partes.slice(1).join(' ');
        }
      }

      if (!recordatorio && linea.length > 20) {
        recordatorio = linea;
      }
    }

    return { nombre, apellidos, fechaNacimiento, fechaDefuncion, edad, recordatorio };
  };

  return (
    <div className="p-4 max-w-xl mx-auto">
      <h2 className="text-xl font-bold mb-4">Reconocimiento de texto en lápida</h2>
      <input type="file" accept="image/*" capture="environment" onChange={handleImagen} />
      {imagen && <img src={imagen} alt="Lápida" className="mt-4 w-full rounded" />}
      <button
        onClick={procesarOCR}
        disabled={!imagen || cargando}
        className="mt-4 px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-50"
      >
        {cargando ? 'Procesando...' : 'Extraer texto'}
      </button>

      {textoOCR && (
        <div className="mt-4">
          <h3 className="font-semibold">Texto Reconocido:</h3>
          <pre className="bg-gray-100 p-2 rounded text-sm">{textoOCR}</pre>
        </div>
      )}

      {datos.nombre && (
        <div className="mt-4">
          <h3 className="font-semibold">Datos extraídos:</h3>
          <ul className="list-disc pl-4 text-sm">
            <li><strong>Nombre:</strong> {datos.nombre}</li>
            <li><strong>Apellidos:</strong> {datos.apellidos}</li>
            <li><strong>Fecha Nacimiento:</strong> {datos.fechaNacimiento}</li>
            <li><strong>Fecha Defunción:</strong> {datos.fechaDefuncion}</li>
            <li><strong>Edad:</strong> {datos.edad}</li>
            <li><strong>Recordatorio:</strong> {datos.recordatorio}</li>
          </ul>
        </div>
      )}
    </div>
  );
};

export default LapidaOCR;
