import React, { useState } from 'react';
import { PostoServico, Policial } from '../types';
import { Users, Search, Trash2 } from 'lucide-react';

interface ConfigurarEquipesProps {
  postosDiurno: PostoServico[];
  postosNoturno: PostoServico[];
  efetivoPM: Policial[];
  equipesCadastradas: Record<string, Record<string, string>>;
  onSalvarModeloEquipe: (eqSigla: string, keyModelo: string, selectedRE: string) => void;
  onAtualizarPosto: (turno: 'diurno' | 'noturno' | 'ambos', id: string, campo: 'name' | 'horario', valor: string) => void;
  onExcluirPosto: (id: string) => void;
  onAbrirModalLupa: (titulo: string, onSelect: (re: string) => void) => void;
}

export const ConfigurarEquipes: React.FC<ConfigurarEquipesProps> = ({
  postosDiurno,
  postosNoturno,
  efetivoPM,
  equipesCadastradas,
  onSalvarModeloEquipe,
  onAtualizarPosto,
  onExcluirPosto,
  onAbrirModalLupa,
}) => {
  const [equipeSelecionada, setEquipeSelecionada] = useState<'A' | 'B' | 'C' | 'D'>('A');

  const todosPostosMap = new Map<string, PostoServico>();
  postosDiurno.forEach((p) => todosPostosMap.set(p.id, p));
  postosNoturno.forEach((p) => todosPostosMap.set(p.id, p));
  const listaPostosGeral = Array.from(todosPostosMap.values());

  const getSlotLabel = (postId: string, slot: number) => {
    if (postId.includes('cgp') && slot === 1) return 'Enc. (SGT):';
    if (slot === 1) return 'Enc.:';
    if (slot === 2) return 'Motorista:';
    if (slot === 3) return 'Auxiliar:';
    return `PM ${slot}:`;
  };

  const getCorClassePM = (re: string) => {
    const pm = efetivoPM.find((p) => p.re === re);
    if (pm && pm.cep === 'nao') {
      return 'pm-nocep';
    }
    return '';
  };

  const modeloAtual = equipesCadastradas[equipeSelecionada] || {};

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#2e3559]">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-amber-400" />
          <h2 className="text-xs font-bold text-white uppercase tracking-wider">
            Montar Composições das Equipes Fixas (A, B, C, D)
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-300">Equipe em Edição:</span>
          <select
            value={equipeSelecionada}
            onChange={(e) => setEquipeSelecionada(e.target.value as 'A' | 'B' | 'C' | 'D')}
            className="bg-amber-500 text-slate-950 font-bold text-xs px-3 py-1 rounded focus:outline-hidden cursor-pointer"
          >
            <option value="A">EQUIPE A</option>
            <option value="B">EQUIPE B</option>
            <option value="C">EQUIPE C</option>
            <option value="D">EQUIPE D</option>
          </select>
        </div>
      </div>

      <div className="flex-1 overflow-auto border border-[#2e3559] rounded-md">
        <table className="w-full border-collapse text-[11px] text-slate-200">
          <thead>
            <tr className="bg-[#1a2242] border-b border-[#2e3a67] sticky top-0 z-10">
              <th className="p-2 text-left text-amber-400 font-bold border-r border-[#2e3a67] min-w-[240px]">
                FUNÇÃO / POSTO DE SERVIÇO
              </th>
              <th className="p-2 text-center text-white font-bold border-r border-[#2e3a67] min-w-[280px]">
                TURNO DIURNO (COMPOSIÇÃO EQUIPE {equipeSelecionada})
              </th>
              <th className="p-2 text-center text-white font-bold min-w-[280px]">
                TURNO NOTURNO (COMPOSIÇÃO EQUIPE {equipeSelecionada})
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#273154]">
            {listaPostosGeral.map((p) => {
              const pDiurno = postosDiurno.find((item) => item.id === p.id);
              const pNoturno = postosNoturno.find((item) => item.id === p.id);
              const pNome = pDiurno ? pDiurno.name : pNoturno ? pNoturno.name : p.id;

              return (
                <tr key={p.id} className="hover:bg-[#191e36]/60 transition-colors">
                  <td className="p-2 border-r border-[#273154] align-top bg-[#15192d]">
                    <div className="flex items-start justify-between gap-1">
                      <div className="flex-1">
                        <input
                          type="text"
                          value={pNome}
                          onChange={(e) => {
                            if (pDiurno && pNoturno) {
                              onAtualizarPosto('ambos', p.id, 'name', e.target.value);
                            } else if (pDiurno) {
                              onAtualizarPosto('diurno', p.id, 'name', e.target.value);
                            } else if (pNoturno) {
                              onAtualizarPosto('noturno', p.id, 'name', e.target.value);
                            }
                          }}
                          className="w-full bg-transparent font-bold text-amber-400 text-xs px-1 py-0.5 rounded hover:bg-[#1b203a] focus:bg-[#1b203a] border-none focus:outline-hidden"
                          title="Clique para editar o nome da função"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => onExcluirPosto(p.id)}
                        title="Excluir permanentemente este posto"
                        className="text-red-400 hover:text-red-300 p-1 hover:bg-red-950/40 rounded transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>

                  {/* Turno Diurno */}
                  <td className="p-2 border-r border-[#273154] align-top bg-[#15192d]/70">
                    {pDiurno ? (
                      <div className="space-y-1.5">
                        {[1, 2, 3].map((slot) => {
                          const keyModelo = `diurno_${p.id}_p${slot}`;
                          const valRE = modeloAtual[keyModelo] || '';
                          const slotLabel = getSlotLabel(p.id, slot);
                          const classeCor = getCorClassePM(valRE);

                          return (
                            <div key={slot}>
                              <div className="text-[10px] font-bold text-slate-400 mb-0.5 px-0.5">
                                {slotLabel}
                              </div>
                              <div className="flex items-center gap-1">
                                <select
                                  value={valRE}
                                  onChange={(e) =>
                                    onSalvarModeloEquipe(equipeSelecionada, keyModelo, e.target.value)
                                  }
                                  className={`flex-1 min-h-[30px] bg-[#101426] border border-[#3b4675] text-white text-[11px] font-semibold rounded px-2 py-1 focus:outline-hidden focus:border-amber-400 ${classeCor}`}
                                >
                                  <option value="">— Livre —</option>
                                  {efetivoPM.map((pm) => (
                                    <option
                                      key={pm.re}
                                      value={pm.re}
                                      className="bg-[#15192d] text-white"
                                    >
                                      {pm.posto} {pm.re} {pm.nome}
                                      {pm.cep === 'nao' ? ' (SEM CEP)' : ''}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAbrirModalLupa(
                                      `Equipe ${equipeSelecionada} - Diurno: ${p.name} (${slotLabel})`,
                                      (re) => onSalvarModeloEquipe(equipeSelecionada, keyModelo, re)
                                    )
                                  }
                                  title="Pesquisar com Lupa"
                                  className="bg-[#2e3559] hover:bg-[#ff7043] text-amber-400 hover:text-white border border-[#3b4675] rounded p-1.5 transition-colors cursor-pointer shrink-0"
                                >
                                  <Search className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <span className="text-slate-500 text-xs italic">Não alocado no diurno</span>
                    )}
                  </td>

                  {/* Turno Noturno */}
                  <td className="p-2 align-top bg-[#15192d]/70">
                    {pNoturno ? (
                      <div className="space-y-1.5">
                        {[1, 2, 3].map((slot) => {
                          const keyModelo = `noturno_${p.id}_p${slot}`;
                          const valRE = modeloAtual[keyModelo] || '';
                          const slotLabel = getSlotLabel(p.id, slot);
                          const classeCor = getCorClassePM(valRE);

                          return (
                            <div key={slot}>
                              <div className="text-[10px] font-bold text-slate-400 mb-0.5 px-0.5">
                                {slotLabel}
                              </div>
                              <div className="flex items-center gap-1">
                                <select
                                  value={valRE}
                                  onChange={(e) =>
                                    onSalvarModeloEquipe(equipeSelecionada, keyModelo, e.target.value)
                                  }
                                  className={`flex-1 min-h-[30px] bg-[#101426] border border-[#3b4675] text-white text-[11px] font-semibold rounded px-2 py-1 focus:outline-hidden focus:border-amber-400 ${classeCor}`}
                                >
                                  <option value="">— Livre —</option>
                                  {efetivoPM.map((pm) => (
                                    <option
                                      key={pm.re}
                                      value={pm.re}
                                      className="bg-[#15192d] text-white"
                                    >
                                      {pm.posto} {pm.re} {pm.nome}
                                      {pm.cep === 'nao' ? ' (SEM CEP)' : ''}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAbrirModalLupa(
                                      `Equipe ${equipeSelecionada} - Noturno: ${p.name} (${slotLabel})`,
                                      (re) => onSalvarModeloEquipe(equipeSelecionada, keyModelo, re)
                                    )
                                  }
                                  title="Pesquisar com Lupa"
                                  className="bg-[#2e3559] hover:bg-[#ff7043] text-amber-400 hover:text-white border border-[#3b4675] rounded p-1.5 transition-colors cursor-pointer shrink-0"
                                >
                                  <Search className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <span className="text-slate-500 text-xs italic">Não alocado no noturno</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
