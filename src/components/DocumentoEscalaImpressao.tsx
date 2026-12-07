import React from 'react';
import { DiaEscala, Justificativa, Policial, PostoServico } from '../types';

interface DocumentoEscalaImpressaoProps {
  titulo: string;
  pelotaoNome: string;
  periodo: string;
  dataPublicacao?: string;
  diasEscala: DiaEscala[];
  postosDiurno: PostoServico[];
  postosNoturno: PostoServico[];
  efetivoPM: Policial[];
  escalaData: Record<string, string>;
  selecaoEquipeDias: Record<string, string>;
  equipesCadastradas: Record<string, Record<string, string>>;
  alteracoesJustificadas: Justificativa[];
  postosOcultados: string[];
  slotsOcultados?: string[];
  manualCorOverrides?: Record<string, string>;
}

export const DocumentoEscalaImpressao: React.FC<DocumentoEscalaImpressaoProps> = ({
  titulo,
  pelotaoNome,
  periodo,
  dataPublicacao,
  diasEscala,
  postosDiurno,
  postosNoturno,
  efetivoPM,
  escalaData,
  selecaoEquipeDias,
  equipesCadastradas,
  alteracoesJustificadas,
  postosOcultados,
  slotsOcultados = [],
  manualCorOverrides = {},
}) => {
  const renderTableTurno = (
    tituloTurno: string,
    turnoPrefix: 'diurno' | 'noturno',
    postosList: PostoServico[]
  ) => {
    return (
      <div className="mb-5">
        <h4 className="font-bold text-xs uppercase tracking-wider text-slate-900 border-b border-slate-400 pb-1 mb-2">
          {tituloTurno}
        </h4>
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full border-collapse border border-slate-400 text-[10px] text-slate-900 table-print">
            <thead>
              <tr className="bg-slate-200">
                <th className="border border-slate-400 p-1.5 text-left font-bold w-44">
                  FUNÇÃO / POSTO
                </th>
                {diasEscala.map((dia) => {
                  const eqSigla = selecaoEquipeDias[`${turnoPrefix}_${dia.id}_equipe`] || '';
                  return (
                    <th
                      key={dia.id}
                      className="border border-slate-400 p-1.5 text-center font-bold min-w-[115px]"
                    >
                      <div>{dia.label}</div>
                      <div className="text-[9px] font-normal text-slate-700">{dia.date}</div>
                      {eqSigla && (
                        <div className="text-[9px] font-bold text-slate-900 mt-0.5">
                          EQUIPE {eqSigla}
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {postosList.map((p) => (
                <tr key={p.id} className="odd:bg-white even:bg-slate-50">
                  <td className="border border-slate-400 p-1.5 font-bold align-top">
                    <div>{p.name}</div>
                    <div className="text-[9px] font-normal text-slate-600">{p.horario}</div>
                  </td>
                  {diasEscala.map((dia) => {
                    const eqSigla = selecaoEquipeDias[`${turnoPrefix}_${dia.id}_equipe`] || '';
                    const modeloEquipe =
                      eqSigla && equipesCadastradas ? equipesCadastradas[eqSigla] || {} : {};

                    return (
                      <td
                        key={dia.id}
                        className="border border-slate-400 p-1.5 text-center align-top"
                      >
                        {[1, 2, 3].map((slot) => {
                          if (slotsOcultados.includes(`${turnoPrefix}_${p.id}_s${slot}`)) return null;

                          const fieldKey = `${turnoPrefix}_${p.id}_${dia.id}_p${slot}`;
                          if (postosOcultados?.includes(fieldKey)) return null;

                          const keyModelo = `${turnoPrefix}_${p.id}_p${slot}`;
                          const valRE = escalaData[fieldKey] || '';
                          const valModeloRE = modeloEquipe[keyModelo] || '';

                          if (!valRE) return null;

                          const pm = efetivoPM.find((item) => item.re === valRE);
                          const nomeExibicao = pm ? `${pm.posto} ${pm.re} ${pm.nome}` : valRE;
                          const foiAlterado = eqSigla !== '' && valRE !== valModeloRE;
                          const corManual = manualCorOverrides[fieldKey] || '';

                          let className = 'text-slate-900 mb-1 leading-tight';
                          if (corManual === 'pm-troca' || (!corManual && foiAlterado)) {
                            className = 'text-blue-700 font-bold mb-1 leading-tight';
                          } else if (corManual === 'pm-nocep' || (!corManual && pm && pm.cep === 'nao')) {
                            className = 'text-red-700 font-bold mb-1 leading-tight';
                          } else if (corManual === 'pm-outros') {
                            className = 'text-emerald-700 font-bold mb-1 leading-tight';
                          } else if (corManual === 'pm-conflito-afastamento') {
                            className = 'text-amber-700 font-bold mb-1 leading-tight';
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
    <div className="bg-white text-slate-900">
      <div className="border-b-2 border-slate-900 pb-2.5 mb-4 flex justify-between items-center">
        <div>
          <h2 className="text-base font-black tracking-tight text-slate-900">{titulo}</h2>
          <div className="text-xs text-slate-700 font-medium">
            Período: {periodo}
            {dataPublicacao ? ` | Publicação: ${dataPublicacao}` : ''}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs font-bold text-slate-900">4º BPRv / 1ª Cia</div>
          <div className="text-xs text-slate-600">{pelotaoNome}</div>
        </div>
      </div>

      {renderTableTurno('Turno Diurno', 'diurno', postosDiurno)}
      {renderTableTurno('Turno Noturno', 'noturno', postosNoturno)}

      <div className="mt-6 border border-slate-400 p-3.5 rounded bg-slate-50 break-inside-avoid">
        <h4 className="text-xs font-black uppercase text-slate-900 border-b border-slate-300 pb-1 mb-2">
          Justificativas de Alterações e Regras de Escala (Verso da Escala)
        </h4>
        {alteracoesJustificadas && alteracoesJustificadas.length > 0 ? (
          <ul className="list-disc pl-5 space-y-1 text-xs">
            {alteracoesJustificadas.map((item, idx) => {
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

        <div className="mt-3 pt-2 border-t border-dashed border-slate-300 text-[10px] text-slate-500 text-center">
          Legenda: Azul (Troca de Serviço) | Vermelho (Policial sem CEP) | Verde (Outras Alterações)
        </div>
      </div>
    </div>
  );
};
