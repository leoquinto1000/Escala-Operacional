import React, { useState, useEffect } from 'react';
import { Justificativa, RegraJustificativa } from '../types';
import { X, Save } from 'lucide-react';

interface ModalEditarJustificativaProps {
  isOpen: boolean;
  justificativa: Justificativa | null;
  onClose: () => void;
  onSave: (justAtualizada: Justificativa) => void;
}

export const ModalEditarJustificativa: React.FC<ModalEditarJustificativaProps> = ({
  isOpen,
  justificativa,
  onClose,
  onSave,
}) => {
  const [tipo, setTipo] = useState('');
  const [inicio, setInicio] = useState('');
  const [regra, setRegra] = useState<RegraJustificativa>('troca');

  useEffect(() => {
    if (justificativa) {
      setTipo(justificativa.tipo || '');
      setInicio(justificativa.inicio || '');
      setRegra(justificativa.regra || 'troca');
    }
  }, [justificativa]);

  if (!isOpen || !justificativa) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tipo.trim() || !inicio.trim()) return;
    onSave({
      ...justificativa,
      tipo: tipo.trim(),
      inicio: inicio.trim(),
      regra,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 no-print">
      <div className="bg-[#1b203a] border border-[#2e3559] text-slate-100 rounded-lg w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#2e3559] bg-[#15192d]">
          <h3 className="text-sm font-bold text-amber-400">
            Editar Justificativa de Alteração
          </h3>
          <button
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
              value={justificativa.pm}
              className="w-full bg-[#101426] border border-[#2e3559] text-slate-300 rounded px-2.5 py-1.5 text-xs cursor-not-allowed opacity-80"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Regra / Classificação</label>
            <select
              value={regra}
              onChange={(e) => setRegra(e.target.value as RegraJustificativa)}
              className="w-full bg-[#15192d] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400"
            >
              <option value="troca">Troca de Serviço (Azul)</option>
              <option value="nocep">Policiais sem CEP (Vermelho)</option>
              <option value="outros">Outras Alterações (Verde)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Detalhamento / Tipo</label>
            <input
              type="text"
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
              className="w-full bg-[#15192d] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400"
              required
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Data / Período</label>
            <input
              type="text"
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
              className="w-full bg-[#15192d] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400 font-mono"
              required
            />
          </div>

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
