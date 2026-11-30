import React, { useState } from 'react';

const IMPORTER_URL = (import.meta.env.VITE_IMPORTER_URL as string | undefined)?.replace(/\/$/, '');
const IMPORTER_API_KEY = import.meta.env.VITE_IMPORTER_API_KEY as string | undefined;

interface ImportError {
  hoja: string;
  fila: number;
  campo: string;
  mensaje: string;
}

interface ImportSummary {
  aplicado: boolean;
  hojasLeidas: string[];
  productosNuevos: number;
  productosActualizados: number;
  movimientosNuevos: number;
  movimientosDuplicados: number;
  filasConError: number;
  errores: ImportError[];
}

type Step = 'select' | 'preview' | 'done';

const Stat: React.FC<{ label: string; value: number; tone?: string }> = ({ label, value, tone = 'text-slate-900' }) => (
  <div className="bg-slate-50 rounded-xl p-3 text-center">
    <p className={`text-2xl font-black ${tone}`}>{value}</p>
    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{label}</p>
  </div>
);

export const ImportExcelView: React.FC<{ onImported: () => Promise<void> | void }> = ({ onImported }) => {
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<Step>('select');
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const send = async (path: string): Promise<ImportSummary> => {
    if (!IMPORTER_URL || !IMPORTER_API_KEY) {
      throw new Error('Falta configurar VITE_IMPORTER_URL y VITE_IMPORTER_API_KEY.');
    }
    const form = new FormData();
    form.append('archivo', file as File);
    const res = await fetch(`${IMPORTER_URL}${path}`, {
      method: 'POST',
      headers: { 'X-Api-Key': IMPORTER_API_KEY },
      body: form
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(body.error || `El servidor respondió con error ${res.status}.`);
    }
    return body as ImportSummary;
  };

  const run = async (path: string, next: Step) => {
    setError('');
    setLoading(true);
    // Render (plan gratuito) puede tardar ~50 s en despertar la primera vez.
    const timer = window.setTimeout(() => setMessage('Despertando el servidor de importación, puede tardar hasta un minuto...'), 4000);
    try {
      const result = await send(path);
      setSummary(result);
      setStep(next);
      if (next === 'done') await onImported();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo procesar el archivo.');
    } finally {
      window.clearTimeout(timer);
      setMessage('');
      setLoading(false);
    }
  };

  const reset = () => {
    setFile(null);
    setSummary(null);
    setStep('select');
    setError('');
  };

  const hasSomethingToImport = summary !== null &&
    summary.productosNuevos + summary.productosActualizados + summary.movimientosNuevos > 0;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-black text-slate-900">Importar Excel</h2>
        <p className="text-xs text-slate-500">Carga el inventario y su historial desde el archivo de Excel (.xlsx).</p>
      </div>

      {step === 'select' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
          <label className="block border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center cursor-pointer hover:border-indigo-400 transition-colors">
            <i className="fas fa-file-excel text-3xl text-emerald-600 mb-2"></i>
            <p className="text-sm font-bold text-slate-700">{file ? file.name : 'Selecciona un archivo .xlsx'}</p>
            <p className="text-[10px] text-slate-400 mt-1">Hoja de productos (SKU, producto, existencia) y hoja de movimientos (fecha, tipo, cantidad, producto)</p>
            <input
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={e => setFile(e.target.files?.[0] || null)}
            />
          </label>
          <button
            disabled={!file || loading}
            onClick={() => run('/api/importacion/vista-previa', 'preview')}
            className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold text-sm disabled:opacity-40"
          >
            {loading ? 'Revisando archivo...' : 'Revisar archivo (vista previa)'}
          </button>
        </div>
      )}

      {summary && step !== 'select' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-black text-slate-900">
              {step === 'done' ? 'Importación terminada' : 'Vista previa (aún no se guarda nada)'}
            </p>
            {step === 'done' && <i className="fas fa-circle-check text-emerald-500 text-xl"></i>}
          </div>
          {summary.hojasLeidas.length > 0 && (
            <p className="text-[11px] text-slate-500">Hojas leídas: {summary.hojasLeidas.join(', ')}</p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Productos nuevos" value={summary.productosNuevos} />
            <Stat label="Productos actualizados" value={summary.productosActualizados} />
            <Stat label="Movimientos nuevos" value={summary.movimientosNuevos} tone="text-indigo-600" />
            <Stat label="Ya importados" value={summary.movimientosDuplicados} tone="text-slate-400" />
          </div>

          {summary.errores.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-rose-600">
                {summary.filasConError} fila(s) con error — no se importarán:
              </p>
              <div className="max-h-60 overflow-y-auto border border-rose-100 rounded-xl">
                <table className="w-full text-[11px]">
                  <thead className="bg-rose-50 text-rose-700">
                    <tr>
                      <th className="p-2 text-left">Hoja</th>
                      <th className="p-2 text-left">Fila</th>
                      <th className="p-2 text-left">Motivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.errores.map((e, i) => (
                      <tr key={i} className="border-t border-rose-100">
                        <td className="p-2">{e.hoja}</td>
                        <td className="p-2">{e.fila || '—'}</td>
                        <td className="p-2">{e.mensaje}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {step === 'preview' && (
            <div className="flex gap-2">
              <button onClick={reset} disabled={loading} className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold text-sm">
                Cancelar
              </button>
              <button
                onClick={() => {
                  if (window.confirm('¿Importar las filas válidas al inventario?')) {
                    void run('/api/importacion', 'done');
                  }
                }}
                disabled={loading || !hasSomethingToImport}
                className="flex-1 py-3 bg-emerald-600 text-white rounded-xl font-bold text-sm disabled:opacity-40"
              >
                {loading ? 'Importando...' : 'Importar'}
              </button>
            </div>
          )}
          {step === 'done' && (
            <button onClick={reset} className="w-full py-3 bg-slate-900 text-white rounded-xl font-bold text-sm">
              Importar otro archivo
            </button>
          )}
        </div>
      )}

      {message && <p className="text-xs text-indigo-600 text-center">{message}</p>}
      {error && (
        <p className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3 text-center">{error}</p>
      )}
    </div>
  );
};
