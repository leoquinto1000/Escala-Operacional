import React, { useState, useEffect } from 'react';
import { Policial } from '../types';
import { X, Save } from 'lucide-react';

interface ModalEditarPMProps {
  isOpen: boolean;
  pm: Policial | null;
  efetivoPM: Policial[];
  pelotoesDisponiveis: string[];
  onClose: () => void;
  onSave: (pmAtualizado: Policial, reAntigo: string) => void;
}

export const ModalEditarPM: React.FC<ModalEditarPMProps> = ({
  isOpen,
  pm,
  efetivoPM,
  pelotoesDisponiveis,
  onClose,
  onSave,
}) => {
  const [posto, setPosto] = useState('Sd PM');
  const [re, setRe] = useState('');
  const [nome, setNome] = useState('');
  const [cep, setCep] = useState<'sim' | 'nao'>('sim');
  const [pelotao, setPelotao] = useState('1º Pelotão');
  const [erroRE, setErroRE] = useState('');

  useEffect(() => {
    if (pm) {
      setPosto(pm.posto);
      setRe(pm.re);
      setNome(pm.nome);
      setCep(pm.cep || 'sim');
      setPelotao(pm.pelotao || '1º Pelotão');
      setErroRE('');
    }
  }, [pm]);

  if (!isOpen || !pm) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const reLimpo = re.trim().toUpperCase();
    const nomeLimpo = nome.trim();
    if (!reLimpo || !nomeLimpo) return;

    const reDuplicado =
      reLimpo !== pm.re.trim().toUpperCase() &&
      efetivoPM.some((p) => p.re.trim().toUpperCase() === reLimpo);

    if (reDuplicado) {
      setErroRE(`Já existe outro policial cadastrado com o RE ${reLimpo}.`);
      return;
    }

    setErroRE('');
    onSave(
      {
        posto,
        re: reLimpo,
        nome: nomeLimpo,
        cep,
        pelotao,
      },
      pm.re
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 no-print">
      <div className="bg-[#1b203a] border border-[#2e3559] text-slate-100 rounded-lg w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#2e3559] bg-[#15192d]">
          <h3 className="text-sm font-bold text-amber-400 flex items-center gap-2">
            Editar Cadastro do Policial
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
            <label className="block text-xs text-slate-400 mb-1">Posto / Graduação</label>
            <select
              value={posto}
              onChange={(e) => setPosto(e.target.value)}
              className="w-full bg-[#15192d] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400"
              required
            >
              <option value="Sd PM">Sd PM</option>
              <option value="Cb PM">Cb PM</option>
              <option value="3º Sgt PM">3º Sgt PM</option>
              <option value="2º Sgt PM">2º Sgt PM</option>
              <option value="1º Sgt PM">1º Sgt PM</option>
              <option value="Subten PM">Subten PM</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">RE (Número e Dígito)</label>
            <input
              type="text"
              value={re}
              onChange={(e) => {
                setRe(e.target.value);
                setErroRE('');
              }}
              className="w-full bg-[#15192d] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400 font-mono"
              required
            />
            {erroRE && (
              <div className="mt-1.5 text-[11px] text-red-300 bg-red-950/60 border border-red-700/60 rounded px-2 py-1">
                {erroRE}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Nome de Guerra</label>
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full bg-[#15192d] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Condição CEP</label>
              <select
                value={cep}
                onChange={(e) => setCep(e.target.value as 'sim' | 'nao')}
                className="w-full bg-[#15192d] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400"
              >
                <option value="sim">Com CEP</option>
                <option value="nao">Sem CEP</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Pelotão / Unidade</label>
              <select
                value={pelotao}
                onChange={(e) => setPelotao(e.target.value)}
                className="w-full bg-[#15192d] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400"
              >
                {pelotoesDisponiveis.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
                {pelotao && !pelotoesDisponiveis.includes(pelotao) && (
                  <option value={pelotao}>{pelotao}</option>
                )}
              </select>
            </div>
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
