import React from 'react';
import { Pelotao } from '../types';
import { EscudoRodoviario } from './EscudoRodoviario';
import { Calendar, Send, Printer, MapPin } from 'lucide-react';

interface HeaderProps {
  pelotoes: Pelotao[];
  pelotaoAtivoId: string;
  dataInicioSemana: string;
  subtituloPeriodo: string;
  onTrocarPelotao: (id: string) => void;
  onCadastrarNovoPelotao: () => void;
  onAtualizarDataSemana: (data: string) => void;
  onPublicarEscala: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  pelotoes,
  pelotaoAtivoId,
  dataInicioSemana,
  subtituloPeriodo,
  onTrocarPelotao,
  onCadastrarNovoPelotao,
  onAtualizarDataSemana,
  onPublicarEscala,
}) => {
  return (
    <header className="bg-[#1b203a] border-b-2 border-[#2e3559] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-slate-100 shadow-md">
      <div className="flex items-center gap-3">
        <EscudoRodoviario className="w-11 h-13 shrink-0" />
        <div>
          <div className="flex items-center flex-wrap gap-2">
            <h1 className="font-bold text-base text-white tracking-tight">
              Escala Operacional — 4º BPRv / 1ª Cia
            </h1>

            <div className="flex items-center gap-1.5 bg-[#15192d] border border-[#3b4675] px-2 py-0.5 rounded-md">
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <select
                value={pelotaoAtivoId}
                onChange={(e) => {
                  if (e.target.value === '__novo__') {
                    onCadastrarNovoPelotao();
                  } else {
                    onTrocarPelotao(e.target.value);
                  }
                }}
                className="bg-transparent text-amber-400 font-bold text-xs border-none focus:outline-hidden cursor-pointer"
              >
                {pelotoes.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#15192d] text-white">
                    {p.nome}
                  </option>
                ))}
                <option value="__novo__" className="bg-[#15192d] text-amber-400">
                  + Cadastrar Novo Pelotão / Local...
                </option>
              </select>
            </div>
          </div>

          <div className="text-[11px] text-[#8c97bf] mt-0.5">{subtituloPeriodo}</div>
        </div>
      </div>

      <div className="flex items-center flex-wrap gap-2.5">
        <div className="flex items-center gap-1.5 bg-[#15192d] border border-[#2e3559] px-2 py-1 rounded text-xs">
          <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="text-slate-400 text-[11px]">Início (Dom):</span>
          <input
            type="date"
            value={dataInicioSemana}
            onChange={(e) => onAtualizarDataSemana(e.target.value)}
            className="bg-transparent text-white font-mono text-xs focus:outline-hidden cursor-pointer w-28"
          />
        </div>

        <button
          onClick={onPublicarEscala}
          className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-3.5 py-1.5 rounded flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          Publicar Escala
        </button>

        <button
          onClick={() => window.print()}
          className="bg-[#222744] hover:bg-[#2e3559] border border-[#3b4675] text-slate-200 font-semibold text-xs px-3 py-1.5 rounded flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          Imprimir / PDF
        </button>
      </div>
    </header>
  );
};
