import React from 'react';
import { EscalaArquivada, Policial, PostoServico } from '../types';
import { X, Printer } from 'lucide-react';
import { DocumentoEscalaImpressao } from './DocumentoEscalaImpressao';

interface ModalVisualizarEscalaProps {
  isOpen: boolean;
  escala: EscalaArquivada | null;
  efetivoPM: Policial[];
  postosDiurno: PostoServico[];
  postosNoturno: PostoServico[];
  onClose: () => void;
}

export const ModalVisualizarEscala: React.FC<ModalVisualizarEscalaProps> = ({
  isOpen,
  escala,
  efetivoPM,
  postosDiurno,
  postosNoturno,
  onClose,
}) => {
  if (!isOpen || !escala) return null;

  const handlePrint = () => {
    window.print();
  };

  const postosDiurnoFinal =
    escala.postosDiurno && escala.postosDiurno.length > 0 ? escala.postosDiurno : postosDiurno;
  const postosNoturnoFinal =
    escala.postosNoturno && escala.postosNoturno.length > 0 ? escala.postosNoturno : postosNoturno;

  const efetivoParaExibicao: Policial[] = (() => {
    if (!escala.efetivoSnapshot || escala.efetivoSnapshot.length === 0) {
      return efetivoPM;
    }
    const porRe = new Map<string, Policial>();
    escala.efetivoSnapshot.forEach((p) => porRe.set(p.re, p));
    efetivoPM.forEach((p) => {
      if (!porRe.has(p.re)) {
        porRe.set(p.re, p);
      }
    });
    return Array.from(porRe.values());
  })();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 print-modal-root">
      <div className="bg-white text-slate-900 rounded-lg w-full max-w-6xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] print-modal-card">
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-300 bg-slate-100 no-print">
          <div>
            <h3 className="text-base font-bold text-slate-800">
              {escala.titulo} — Consulta da Escala Arquivada
            </h3>
            <p className="text-xs text-slate-600">
              Pelotão: {escala.pelotaoNome} | Período: {escala.periodo} | Publicada em: {escala.dataPublicacao}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 text-white font-bold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir / Salvar PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-500 hover:text-slate-800 p-1.5 rounded hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex-1 bg-white print-modal-body">
          <DocumentoEscalaImpressao
            titulo={escala.titulo}
            pelotaoNome={escala.pelotaoNome}
            periodo={escala.periodo}
            dataPublicacao={escala.dataPublicacao}
            diasEscala={escala.diasEscala}
            postosDiurno={postosDiurnoFinal}
            postosNoturno={postosNoturnoFinal}
            efetivoPM={efetivoParaExibicao}
            escalaData={escala.escalaData}
            selecaoEquipeDias={escala.selecaoEquipeDias}
            equipesCadastradas={escala.equipesCadastradas}
            alteracoesJustificadas={escala.alteracoesJustificadas}
            postosOcultados={escala.postosOcultados}
            slotsOcultados={escala.slotsOcultados}
            manualCorOverrides={escala.manualCorOverrides}
          />
        </div>
      </div>
    </div>
  );
};
