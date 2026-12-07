import React from 'react';
import { EscalaArquivada, Policial, PostoServico } from '../types';
import { X, Printer } from 'lucide-react';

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

  const getPMExibicao = (re: string) => {
    const pm = efetivoPM.find((p) => p.re === re);
    if (!pm) return re;
    return `${pm.posto} ${pm.re} ${pm.nome}`;
  };

  const renderTableTurno = (
    titulo: string,
    turnoPrefix: 'diurno' | 'noturno',
    postosList: PostoServico[]
  ) => {
    return (
      <div className="mb-6">
        <h4 className="font-bold text-xs uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1 mb-2">
          {titulo}
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-400 text-[11px] text-slate-900">
            <thead>
              <tr className="bg-slate-200">
                <th className="border border-slate-400 p-1.5 text-left font-bold w-48">
                  FUNÇÃO / POSTO
                </th>
                {escala.diasEscala.map((dia) => (
                  <th
                    key={dia.id}
                    className="border border-slate-400 p-1.5 text-center font-bold min-w-[130px]"
                  >
                    {dia.label}
                    <div className="text-[10px] font-normal text-slate-700">{dia.date}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {postosList.map((p) => (
                <tr key={p.id} className="odd:bg-white even:bg-slate-50">
                  <td className="border border-slate-400 p-1.5 font-bold align-top">
                    <div>{p.name}</div>
                    <div className="text-[10px] font-normal text-slate-600">{p.horario}</div>
                  </td>
                  {escala.diasEscala.map((dia) => {
                    const eqSigla = escala.selecaoEquipeDias[`${turnoPrefix}_${dia.id}_equipe`] || '';
                    const modeloEquipe =
                      eqSigla && escala.equipesCadastradas ? escala.equipesCadastradas[eqSigla] || {} : {};

                    return (
                      <td
                        key={dia.id}
                        className="border border-slate-400 p-1.5 text-center align-top"
                      >
                        {[1, 2, 3].map((slot) => {
                          const keyOcultar = `${turnoPrefix}_${p.id}_${dia.id}_p${slot}`;
                          if (escala.postosOcultados?.includes(keyOcultar)) return null;

                          const fieldKey = `${turnoPrefix}_${p.id}_${dia.id}_p${slot}`;
                          const keyModelo = `${turnoPrefix}_${p.id}_p${slot}`;
                          const valRE = escala.escalaData[fieldKey] || '';
                          const valModeloRE = modeloEquipe[keyModelo] || '';

                          if (!valRE) return null;

                          const pm = efetivoPM.find((item) => item.re === valRE);
                          const nomeExibicao = pm ? `${pm.posto} ${pm.re} ${pm.nome}` : valRE;
                          const foiAlterado = eqSigla !== '' && valRE !== valModeloRE;

                          let className = 'text-slate-900 mb-1';
                          if (foiAlterado) {
                            className = 'text-blue-700 font-bold mb-1';
                          } else if (pm && pm.cep === 'nao') {
                            className = 'text-red-700 font-bold mb-1';
                          }

                          return (
                            <div key={slot} className={className}>
                              {nomeExibicao}
                              {foiAlterado && ' *'}
                              {pm && pm.cep === 'nao' && ' (s/ CEP)'}
                            </div>
                          );
                        })}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3">
      <div className="bg-white text-slate-900 rounded-lg w-full max-w-6xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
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
              onClick={handlePrint}
              className="px-3 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 text-white font-bold rounded flex items-center gap-1.5 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir / Salvar PDF
            </button>
            <button
              onClick={onClose}
              className="text-slate-500 hover:text-slate-800 p-1.5 rounded hover:bg-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex-1 bg-white">
          <div className="border-b-2 border-slate-900 pb-3 mb-4 flex justify-between items-center">
            <div>
              <h2 className="text-lg font-black tracking-tight text-slate-900">{escala.titulo}</h2>
              <div className="text-xs text-slate-700 font-medium">
                Período: {escala.periodo} | Publicação: {escala.dataPublicacao}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs font-bold text-slate-900">4º BPRv / 1ª Cia</div>
              <div className="text-xs text-slate-600">{escala.pelotaoNome}</div>
            </div>
          </div>

          {renderTableTurno('Turno Diurno', 'diurno', postosDiurno)}
          {renderTableTurno('Turno Noturno', 'noturno', postosNoturno)}

          <div className="mt-8 border border-slate-400 p-4 rounded bg-slate-50 break-inside-avoid">
            <h4 className="text-xs font-black uppercase text-slate-900 border-b border-slate-300 pb-1 mb-2">
              Justificativas de Alterações e Regras de Escala (Verso da Escala)
            </h4>
            {escala.alteracoesJustificadas && escala.alteracoesJustificadas.length > 0 ? (
              <ul className="list-disc pl-5 space-y-1 text-xs">
                {escala.alteracoesJustificadas.map((item, idx) => {
                  let colorClass = 'text-blue-700';
                  let rotulo = 'Troca de Serviço';
                  if (item.regra === 'nocep') {
                    colorClass = 'text-red-700';
                    rotulo = 'Sem CEP';
                  } else if (item.regra === 'outros') {
                    colorClass = 'text-emerald-700';
                    rotulo = 'Outra Alteração';
                  }

                  return (
                    <li key={idx} className={colorClass}>
                      <strong>{item.pm}</strong> [{rotulo}] — {item.tipo} ({item.inicio})
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-slate-500 italic">
                Sem alterações ou justificativas registradas nesta escala.
              </p>
            )}

            <div className="mt-4 pt-2 border-t border-dashed border-slate-300 text-[10px] text-slate-500 text-center">
              Legenda: Azul (Troca de Serviço) | Vermelho (Policial sem CEP) | Verde (Outras Alterações)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
