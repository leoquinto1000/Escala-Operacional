import React, { useState } from 'react';
import { X, PlusCircle } from 'lucide-react';

interface ModalCriarPostoProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (turno: 'diurno' | 'noturno' | 'ambos', nome: string, horario: string) => void;
}

export const ModalCriarPosto: React.FC<ModalCriarPostoProps> = ({ isOpen, onClose, onSave }) => {
  const [turno, setTurno] = useState<'diurno' | 'noturno' | 'ambos'>('diurno');
  const [nome, setNome] = useState('');
  const [horario, setHorario] = useState('08h00 às 18h00');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !horario.trim()) return;
    onSave(turno, nome.trim().toUpperCase(), horario.trim());
    setNome('');
    setHorario('08h00 às 18h00');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 no-print">
      <div className="bg-[#1b203a] border border-[#2e3559] text-slate-100 rounded-lg w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#2e3559] bg-[#15192d]">
          <h3 className="text-sm font-bold text-amber-400 flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-amber-400" />
            Nova Função / Posto de Serviço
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
            <label className="block text-xs text-slate-400 mb-1">Turno de Alocação</label>
            <select
              value={turno}
              onChange={(e) => setTurno(e.target.value as 'diurno' | 'noturno' | 'ambos')}
              className="w-full bg-[#15192d] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400"
            >
              <option value="diurno">Turno Diurno</option>
              <option value="noturno">Turno Noturno</option>
              <option value="ambos">Ambos os Turnos</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Nome da Função / Posto (Ex: SUBSETOR IV, APOIO TÁTICO)
            </label>
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Digite o nome da nova função..."
              className="w-full bg-[#15192d] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400 uppercase"
              required
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Horário Padrão (Ex: 08h00 às 18h00 ou 17h45 às 06h00)
            </label>
            <input
              type="text"
              value={horario}
              onChange={(e) => setHorario(e.target.value)}
              placeholder="Ex: 08h00 às 18h00"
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
              <PlusCircle className="w-3.5 h-3.5" />
              Criar Posto
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
