import React from 'react';
import { EscalaArquivada } from '../types';
import { Archive, ExternalLink, Trash2, Calendar, MapPin } from 'lucide-react';

interface EscalasArquivadasTabProps {
  escalasArquivadas: EscalaArquivada[];
  onVisualizarEscala: (escala: EscalaArquivada) => void;
  onRemoverEscala: (index: number) => void;
}

export const EscalasArquivadasTab: React.FC<EscalasArquivadasTabProps> = ({
  escalasArquivadas,
  onVisualizarEscala,
  onRemoverEscala,
}) => {
  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#2e3559]">
        <div className="flex items-center gap-2">
          <Archive className="w-4 h-4 text-amber-400" />
          <h2 className="text-xs font-bold text-white uppercase tracking-wider">
            Histórico de Escalas Publicadas e Arquivadas
          </h2>
        </div>
        <span className="text-xs text-slate-400">
          Total de Escalas no Histórico: <strong className="text-white">{escalasArquivadas.length}</strong>
        </span>
      </div>

      <div className="flex-1 overflow-auto border border-[#2e3559] rounded-md bg-[#15192d]">
        {escalasArquivadas.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs italic">
            Nenhuma escala foi publicada ou arquivada neste pelotão até o momento.
            <div className="mt-1 text-[11px] text-slate-600">
              Clique em "Publicar Escala" no cabeçalho superior para salvar e arquivar a escala ativa.
            </div>
          </div>
        ) : (
          <table className="w-full border-collapse text-xs text-slate-200">
            <thead>
              <tr className="bg-[#1a2242] border-b border-[#2e3a67] text-left text-slate-400">
                <th className="p-2.5">Título / Identificação da Escala</th>
                <th className="p-2.5">Pelotão / Unidade</th>
                <th className="p-2.5">Período de Vigência</th>
                <th className="p-2.5 font-mono text-[11px]">Data / Hora Publicação</th>
                <th className="p-2.5 text-center w-32">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#273154]">
              {escalasArquivadas.map((esc, idx) => (
                <tr key={esc.id || idx} className="hover:bg-[#1b203a] transition-colors">
                  <td className="p-2.5 font-bold text-amber-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-400/70" />
                    {esc.titulo}
                  </td>
                  <td className="p-2.5 text-slate-300">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-sky-400" />
                      {esc.pelotaoNome}
                    </span>
                  </td>
                  <td className="p-2.5 font-mono text-[11px] text-slate-300">{esc.periodo}</td>
                  <td className="p-2.5 font-mono text-[11px] text-slate-400">{esc.dataPublicacao}</td>
                  <td className="p-2.5 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onVisualizarEscala(esc)}
                        className="bg-sky-600 hover:bg-sky-500 text-white font-semibold text-[11px] px-2 py-1 rounded flex items-center gap-1 transition-colors cursor-pointer shadow-xs"
                      >
                        <ExternalLink className="w-3 h-3" /> Visualizar
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoverEscala(idx)}
                        title="Remover do Histórico"
                        className="text-red-400 hover:text-red-300 p-1 hover:bg-red-950/40 rounded transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
