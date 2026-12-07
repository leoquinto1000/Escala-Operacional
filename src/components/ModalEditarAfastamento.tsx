import React, { useState, useEffect } from 'react';
import { Afastamento } from '../types';
import { X, Save } from 'lucide-react';

interface ModalEditarAfastamentoProps {
  isOpen: boolean;
  categoria: 'ferias' | 'cursos' | 'folgas' | null;
  afastamento: Afastamento | null;
  onClose: () => void;
  onSave: (afastamentoAtualizado: Afastamento) => void;
}

export const ModalEditarAfastamento: React.FC<ModalEditarAfastamentoProps> = ({
  isOpen,
  afastamento,
  onClose,
  onSave,
}) => {
  const [tipo, setTipo] = useState('');
  const [inicio, setInicio] = useState('');
  const [termino, setTermino] = useState('');
  const [erroData, setErroData] = useState('');

  useEffect(() => {
    if (afastamento) {
      setTipo(afastamento.tipo || afastamento.curso || '');
      setInicio(afastamento.inicio || '');
      setTermino(afastamento.termino || '');
      setErroData('');
    }
  }, [afastamento]);

  if (!isOpen || !afastamento) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tipo.trim() || !inicio || !termino) return;
    if (termino < inicio) {
      setErroData('A Data de Término não pode ser anterior à Data de Início.');
      return;
    }
    setErroData('');
    onSave({
      pm: afastamento.pm,
      tipo: tipo.trim(),
      curso: tipo.trim(),
      inicio,
      termino,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 no-print">
      <div className="bg-[#1b203a] border border-[#2e3559] text-slate-100 rounded-lg w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#2e3559] bg-[#15192d]">
          <h3 className="text-sm font-bold text-amber-400">
            Editar Afastamento / Férias / Curso
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-700/50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Policial</label>
            <input
              type="text"
              readOnly
              value={afastamento.pm}
              className="w-full bg-[#101426] border border-[#2e3559] text-slate-300 rounded px-2.5 py-1.5 text-xs cursor-not-allowed opacity-80"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Tipo / Motivo</label>
            <input
              type="text"
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
              className="w-full bg-[#15192d] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Data Início</label>
              <input
                type="date"
                value={inicio}
                onChange={(e) => {
                  setInicio(e.target.value);
                  setErroData('');
                }}
                className="w-full bg-[#15192d] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400 font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Data Término</label>
              <input
                type="date"
                value={termino}
                onChange={(e) => {
                  setTermino(e.target.value);
                  setErroData('');
                }}
                className="w-full bg-[#15192d] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400 font-mono"
                required
              />
            </div>
          </div>

          {erroData && (
            <div className="text-[11px] text-red-300 bg-red-950/60 border border-red-700/60 rounded px-2.5 py-1.5">
              {erroData}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[#2e3559]">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs text-slate-300 hover:text-white rounded hover:bg-slate-700/50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-xs bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded flex items-center gap-1.5 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
