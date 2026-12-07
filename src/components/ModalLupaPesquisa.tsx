import React, { useState, useEffect, useMemo } from 'react';
import { Policial } from '../types';
import { Search, X, Check, UserX } from 'lucide-react';

interface ModalLupaPesquisaProps {
  isOpen: boolean;
  targetFieldTitle?: string;
  efetivoPM: Policial[];
  onClose: () => void;
  onSelectPM: (re: string) => void;
}

export const ModalLupaPesquisa: React.FC<ModalLupaPesquisaProps> = ({
  isOpen,
  targetFieldTitle = 'Vaga / Campo Selecionado',
  efetivoPM,
  onClose,
  onSelectPM,
}) => {
  const [termo, setTermo] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTermo('');
    }
  }, [isOpen]);

  const resultados = useMemo(() => {
    const t = termo.toLowerCase().trim();
    if (!t) return efetivoPM;
    return efetivoPM.filter((pm) => {
      const full = `${pm.posto} ${pm.re} ${pm.nome} ${pm.pelotao}`.toLowerCase();
      return full.includes(t);
    });
  }, [termo, efetivoPM]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 no-print">
      <div className="bg-[#1b203a] border border-[#2e3559] text-slate-100 rounded-lg w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#2e3559] bg-[#15192d]">
          <div>
            <h3 className="text-sm font-bold text-amber-400 flex items-center gap-2">
              <Search className="w-4 h-4 text-amber-400" />
              Localizar e Selecionar Policial Militar
            </h3>
            <p className="text-[11px] text-slate-400">{targetFieldTitle}</p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-700/50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 border-b border-[#2e3559] bg-[#15192d]/60">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
              placeholder="Digite o Nome, RE, Graduação ou Pelotão..."
              className="w-full pl-9 pr-3 py-1.5 bg-[#101426] border border-[#2e3559] rounded text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-amber-400"
            />
          </div>
          <div className="flex justify-between items-center mt-2 px-1 text-[11px] text-slate-400">
            <span>Encontrados: <strong className="text-white">{resultados.length}</strong> policiais</span>
            <button
              onClick={() => {
                onSelectPM('');
                onClose();
              }}
              className="text-amber-400 hover:text-amber-300 font-medium hover:underline flex items-center gap-1"
            >
              <UserX className="w-3 h-3" /> Deixar Vaga Livre
            </button>
          </div>
        </div>

        <div className="p-3 overflow-y-auto space-y-1.5 flex-1 divide-y divide-[#2e3559]/30">
          {resultados.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              Nenhum policial militar localizado para esta pesquisa.
            </div>
          ) : (
            resultados.map((pm) => {
              const isSemCep = pm.cep === 'nao';
              return (
                <div
                  key={pm.re}
                  onClick={() => {
                    onSelectPM(pm.re);
                    onClose();
                  }}
                  className={`pt-1.5 first:pt-0 p-2 rounded cursor-pointer transition-all flex items-center justify-between group ${
                    isSemCep
                      ? 'hover:bg-red-950/40 border border-transparent hover:border-red-600/50'
                      : 'hover:bg-[#252b48] border border-transparent hover:border-amber-500/50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-white group-hover:text-amber-300">
                      {pm.posto} {pm.re} {pm.nome}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                      {pm.pelotao}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isSemCep ? (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-900/60 text-red-200 border border-red-700/60">
                        Sem CEP
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-800/50">
                        Com CEP
                      </span>
                    )}
                    <span className="text-xs text-slate-500 group-hover:text-amber-400 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Selecionar
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
