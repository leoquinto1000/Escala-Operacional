import React, { useState } from 'react';
import { PostoServico, DiaEscala, Policial, Justificativa, Afastamento } from '../types';
import {
  Sun,
  Moon,
  PlusCircle,
  RotateCcw,
  Search,
  Palette,
  EyeOff,
  MinusCircle,
  Trash2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';

interface EscalaGeralProps {
  postosDiurno: PostoServico[];
  postosNoturno: PostoServico[];
  diasEscala: DiaEscala[];
  efetivoPM: Policial[];
  escalaData: Record<string, string>;
  selecaoEquipeDias: Record<string, string>;
  manualCorOverrides: Record<string, string>;
  alteracoesJustificadas: Justificativa[];
  feriasDados: Afastamento[];
  cursosDados: Afastamento[];
  folgasDados: Afastamento[];
  postosOcultados: string[];
  slotsOcultadosPorPosto: Record<string, string[]>;
  pelotaoAtivoId: string;
  onSelectServico: (fieldKey: string, re: string) => void;
  onSelecionarEquipeNoDia: (turno: 'diurno' | 'noturno', diaId: string, equipeSigla: string) => void;
  onAtualizarPosto: (turno: 'diurno' | 'noturno', id: string, campo: 'name' | 'horario', valor: string) => void;
  onExcluirPosto: (id: string) => void;
  onAlternarOcultacaoPostoEspecifico: (turno: 'diurno' | 'noturno', postId: string, diaId: string, slot: number) => void;
  onRemoverOcultacaoEspecifica: (key: string) => void;
  onRestaurarTodosPostosOcultos: () => void;
  onOcultarSlotPosto: (turno: 'diurno' | 'noturno', postId: string, slot: number) => void;
  onRestaurarSlotsOcultosGeral: () => void;
  onDefinirCorManualCelula: (fieldKey: string, classeCor: string) => void;
  onAbrirModalLupa: (titulo: string, onSelect: (re: string) => void) => void;
  onAbrirModalCriarPosto: () => void;
}

const parseOcultadoKey = (key: string) => {
  const match = key.match(/^(diurno|noturno)_(.+)_(dom|seg|ter|qua|qui|sex|sab)_p(\d+)$/);
  if (!match) return null;
  return {
    turno: match[1] as 'diurno' | 'noturno',
    postId: match[2],
    diaId: match[3],
    slot: match[4],
  };
};

const formatIsoToBr = (iso?: string) => {
  if (!iso || !iso.includes('-')) return '';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return '';
  return `${d}/${m}/${y}`;
};

export const EscalaGeral: React.FC<EscalaGeralProps> = ({
  postosDiurno,
  postosNoturno,
  diasEscala,
  efetivoPM,
  escalaData,
  selecaoEquipeDias,
  manualCorOverrides,
  alteracoesJustificadas,
  feriasDados,
  cursosDados,
  folgasDados,
  postosOcultados,
  slotsOcultadosPorPosto,
  pelotaoAtivoId,
  onSelectServico,
  onSelecionarEquipeNoDia,
  onAtualizarPosto,
  onExcluirPosto,
  onAlternarOcultacaoPostoEspecifico,
  onRemoverOcultacaoEspecifica,
  onRestaurarTodosPostosOcultos,
  onOcultarSlotPosto,
  onRestaurarSlotsOcultosGeral,
  onDefinirCorManualCelula,
  onAbrirModalLupa,
  onAbrirModalCriarPosto,
}) => {
  const [minimizarDiurno, setMinimizarDiurno] = useState(false);
  const [minimizarNoturno, setMinimizarNoturno] = useState(false);
  const [paletteAbertaKey, setPaletteAbertaKey] = useState<string | null>(null);

  const isSlotOculto = (turno: 'diurno' | 'noturno', postId: string, slot: number) => {
    const arr = slotsOcultadosPorPosto[pelotaoAtivoId] || [];
    return arr.includes(`${turno}_${postId}_s${slot}`);
  };

  const policialEstaAfastadoNoDia = (rePM: string, diaId: string) => {
    if (!rePM) return false;
    const pmObj = efetivoPM.find((p) => p.re === rePM);
    if (!pmObj) return false;
    const nomeCompletoStr = `${pmObj.posto} ${pmObj.re} ${pmObj.nome}`.trim().toLowerCase();

    const diaObj = diasEscala.find((d) => d.id === diaId);
    if (!diaObj) return false;

    let dataVerifTime = 0;
    if (diaObj.fullDate && diaObj.fullDate.includes('-')) {
      const [y, m, d] = diaObj.fullDate.split('-');
      dataVerifTime = new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10)).getTime();
    } else {
      const [diaNum, mesAbrev] = diaObj.date.split('-');
      const mesesMap: Record<string, string> = {
        Jan: '01',
        Fev: '02',
        Mar: '03',
        Abr: '04',
        Mai: '05',
        Jun: '06',
        Jul: '07',
        Ago: '08',
        Set: '09',
        Out: '10',
        Nov: '11',
        Dez: '12',
      };
      const anoAtual = new Date().getFullYear();
      dataVerifTime = new Date(
        anoAtual,
        parseInt(mesesMap[mesAbrev] || '1', 10) - 1,
        parseInt(diaNum, 10)
      ).getTime();
    }

    const listaAfastamentosGeral = [...feriasDados, ...cursosDados, ...folgasDados];
    const rePattern = /\d{5,6}-[\dA-Za-z]/;
    const reLower = rePM.trim().toLowerCase();
    const nomeLower = pmObj.nome.trim().toLowerCase();

    for (const af of listaAfastamentosGeral) {
      const afPmStr = (af.pm || '').trim();
      const afPmLower = afPmStr.toLowerCase();

      // If afastamento contains a RE, match strictly by RE to avoid partial name false positives
      let atendePM = false;
      if (rePattern.test(afPmStr)) {
        atendePM = afPmLower.includes(reLower);
      } else {
        atendePM = afPmLower === nomeCompletoStr || afPmLower === nomeLower;
      }

      if (!atendePM) continue;

      let t1 = 0;
      let t2 = 0;
      if (af.inicio && af.inicio.includes('-')) {
        const [y1, m1, d1] = af.inicio.split('-');
        t1 = new Date(parseInt(y1, 10), parseInt(m1, 10) - 1, parseInt(d1, 10)).getTime();
      }

      const terminoStr = af.termino || af.inicio;
      if (terminoStr && terminoStr.includes('-')) {
        const [y2, m2, d2] = terminoStr.split('-');
        t2 = new Date(parseInt(y2, 10), parseInt(m2, 10) - 1, parseInt(d2, 10)).getTime();
      }

      if (t1 > 0 && t2 > 0 && dataVerifTime >= t1 && dataVerifTime <= t2) return true;
    }
    return false;
  };

  const getCorClassePM = (re: string, diaId: string, fieldKey: string) => {
    if (!re) return '';

    if (fieldKey && manualCorOverrides[fieldKey]) {
      return manualCorOverrides[fieldKey];
    }

    if (diaId && policialEstaAfastadoNoDia(re, diaId)) {
      return 'pm-conflito-afastamento';
    }

    const diaObj = diasEscala.find((d) => d.id === diaId);
    const dataTexto = diaObj ? diaObj.date : '';
    const dataBr = formatIsoToBr(diaObj?.fullDate);
    const dataIso = diaObj?.fullDate || '';

    const alteracao = alteracoesJustificadas.find((a) => {
      const coincideRE = a.rePM === re || a.pm.includes(re);
      if (!coincideRE) return false;

      const inicioStr = a.inicio || '';
      const coincideDia =
        a.diaId === diaId ||
        a.diaId === 'geral' ||
        inicioStr === 'Período Integral' ||
        (dataIso !== '' && a.dataIso === dataIso) ||
        (dataBr !== '' && inicioStr.includes(dataBr)) ||
        (dataTexto !== '' && inicioStr.includes(dataTexto));
      return coincideDia;
    });

    if (alteracao) {
      if (alteracao.regra === 'troca') return 'pm-troca';
      if (alteracao.regra === 'nocep') return 'pm-nocep';
      if (alteracao.regra === 'outros') return 'pm-outros';
    }

    const pm = efetivoPM.find((p) => p.re === re);
    if (pm && pm.cep === 'nao') {
      return 'pm-nocep';
    }

    return '';
  };

  const getSlotLabel = (postId: string, slot: number) => {
    if (postId.includes('cgp') && slot === 1) return 'Enc. (SGT):';
    if (slot === 1) return 'Enc.:';
    if (slot === 2) return 'Motorista:';
    if (slot === 3) return 'Auxiliar:';
    return `PM ${slot}:`;
  };

  // Check if any visible scheduled officer has a leave conflict in this period (counted once per shift)
  let conflitosCount = 0;
  diasEscala.forEach((dia) => {
    postosDiurno.forEach((p) => {
      [1, 2, 3].forEach((slot) => {
        if (isSlotOculto('diurno', p.id, slot)) return;
        const keyD = `diurno_${p.id}_${dia.id}_p${slot}`;
        if (postosOcultados.includes(keyD)) return;
        if (escalaData[keyD] && policialEstaAfastadoNoDia(escalaData[keyD], dia.id)) {
          conflitosCount++;
        }
      });
    });
    postosNoturno.forEach((p) => {
      [1, 2, 3].forEach((slot) => {
        if (isSlotOculto('noturno', p.id, slot)) return;
        const keyN = `noturno_${p.id}_${dia.id}_p${slot}`;
        if (postosOcultados.includes(keyN)) return;
        if (escalaData[keyN] && policialEstaAfastadoNoDia(escalaData[keyN], dia.id)) {
          conflitosCount++;
        }
      });
    });
  });

  const renderTabelaTurno = (
    titulo: string,
    turnoPrefix: 'diurno' | 'noturno',
    postosList: PostoServico[],
    isMinimizado: boolean,
    onToggleMinimizar: () => void
  ) => {
    return (
      <div className="mb-4">
        <div className="flex items-center justify-between bg-[#191e36] px-3 py-1.5 rounded-t-md border border-[#2e3559]">
          <div className="flex items-center gap-2">
            {turnoPrefix === 'diurno' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-sky-400" />
            )}
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">{titulo}</h3>
          </div>
          <button
            onClick={onToggleMinimizar}
            className="text-[11px] font-mono text-slate-300 hover:text-white px-2 py-0.5 rounded hover:bg-slate-700/50 flex items-center gap-1 transition-colors cursor-pointer"
          >
            {isMinimizado ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            {isMinimizado ? 'Expandir' : 'Minimizar'}
          </button>
        </div>

        {!isMinimizado && (
          <div className="overflow-x-auto border-x border-b border-[#2e3559] rounded-b-md">
            <table className="w-full border-collapse text-[11px] text-slate-200">
              <thead>
                <tr className="bg-[#1a2242] border-b border-[#2e3a67]">
                  <th className="p-2 text-left text-amber-400 font-bold border-r border-[#2e3a67] min-w-[260px]">
                    FUNÇÃO / POSTO DE SERVIÇO
                  </th>
                  {diasEscala.map((dia) => {
                    const keyEquipe = `${turnoPrefix}_${dia.id}_equipe`;
                    const equipeSel = selecaoEquipeDias[keyEquipe] || '';
                    return (
                      <th
                        key={dia.id}
                        className="p-2 text-center border-r border-[#2e3a67] last:border-r-0 min-w-[250px]"
                      >
                        <div className="font-bold text-white uppercase text-xs">{dia.label}</div>
                        <div className="text-[11px] text-amber-400 font-mono">{dia.date}</div>
                        <select
                          value={equipeSel}
                          onChange={(e) =>
                            onSelecionarEquipeNoDia(turnoPrefix, dia.id, e.target.value)
                          }
                          className="mt-1 w-[90%] bg-[#ff7043] hover:bg-[#ff8053] text-white font-bold text-[11px] px-2 py-0.5 rounded border-none focus:outline-hidden cursor-pointer text-center"
                        >
                          <option value="">EQUIPE: —</option>
                          <option value="A">EQUIPE A</option>
                          <option value="B">EQUIPE B</option>
                          <option value="C">EQUIPE C</option>
                          <option value="D">EQUIPE D</option>
                        </select>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#273154]">
                {postosList.map((p) => (
                  <tr key={p.id} className="hover:bg-[#191e36]/60 transition-colors">
                    <td className="p-2 border-r border-[#273154] align-top bg-[#15192d]">
                      <div className="flex items-start justify-between gap-1">
                        <div className="flex-1 space-y-1">
                          <input
                            type="text"
                            value={p.name}
                            onChange={(e) =>
                              onAtualizarPosto(turnoPrefix, p.id, 'name', e.target.value)
                            }
                            className="w-full bg-transparent font-bold text-amber-400 text-xs px-1 py-0.5 rounded hover:bg-[#1b203a] focus:bg-[#1b203a] border-none focus:outline-hidden"
                            title="Clique para editar o nome da função"
                          />
                          <input
                            type="text"
                            value={p.horario}
                            onChange={(e) =>
                              onAtualizarPosto(turnoPrefix, p.id, 'horario', e.target.value)
                            }
                            className="w-full bg-transparent font-mono text-sky-400 text-[10px] px-1 py-0.5 rounded hover:bg-[#1b203a] focus:bg-[#1b203a] border-none focus:outline-hidden"
                            title="Clique para editar o horário da função"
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

                    {diasEscala.map((dia) => (
                      <td
                        key={dia.id}
                        className="p-2 border-r border-[#273154] last:border-r-0 align-top bg-[#15192d]/70"
                      >
                        {[1, 2, 3].map((slot) => {
                          if (isSlotOculto(turnoPrefix, p.id, slot)) return null;

                          const keyOcultarEspecifico = `${turnoPrefix}_${p.id}_${dia.id}_p${slot}`;
                          if (postosOcultados.includes(keyOcultarEspecifico)) return null;

                          const fieldKey = `${turnoPrefix}_${p.id}_${dia.id}_p${slot}`;
                          const valRE = escalaData[fieldKey] || '';
                          const slotLabel = getSlotLabel(p.id, slot);
                          const classeCor = getCorClassePM(valRE, dia.id, fieldKey);
                          const isPaletteOpen = paletteAbertaKey === fieldKey;

                          return (
                            <div key={slot} className="mb-2 last:mb-0">
                              <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 mb-0.5 px-0.5">
                                <span>{slotLabel}</span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onAlternarOcultacaoPostoEspecifico(
                                        turnoPrefix,
                                        p.id,
                                        dia.id,
                                        slot
                                      )
                                    }
                                    title="Ocultar somente esta vaga neste dia"
                                    className="text-slate-500 hover:text-amber-400 p-0.5 cursor-pointer"
                                  >
                                    <EyeOff className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onOcultarSlotPosto(turnoPrefix, p.id, slot)}
                                    title="Ocultar/Remover esta vaga do posto (-)"
                                    className="text-red-500 hover:text-red-400 p-0.5 cursor-pointer"
                                  >
                                    <MinusCircle className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 relative">
                                <select
                                  id={fieldKey}
                                  value={valRE}
                                  onChange={(e) => onSelectServico(fieldKey, e.target.value)}
                                  className={`flex-1 min-h-[34px] bg-[#101426] border border-[#3b4675] text-white text-[11px] font-semibold rounded px-2 py-1 focus:outline-hidden focus:border-amber-400 transition-all ${classeCor}`}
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
                                      `${p.name} (${dia.label} - ${slotLabel})`,
                                      (re) => onSelectServico(fieldKey, re)
                                    )
                                  }
                                  title="Pesquisar Policial na Lupa"
                                  className="bg-[#2e3559] hover:bg-[#ff7043] text-amber-400 hover:text-white border border-[#3b4675] rounded p-1.5 transition-colors cursor-pointer shrink-0"
                                >
                                  <Search className="w-3 h-3" />
                                </button>

                                <div className="relative">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPaletteAbertaKey(isPaletteOpen ? null : fieldKey)
                                    }
                                    title="Selecionar Cor de Destaque"
                                    className="bg-[#2e3559] hover:bg-[#ff7043] text-slate-200 hover:text-white border border-[#3b4675] rounded p-1.5 transition-colors cursor-pointer shrink-0"
                                  >
                                    <Palette className="w-3 h-3" />
                                  </button>

                                  {isPaletteOpen && (
                                    <div className="absolute right-0 top-full mt-1 bg-[#101426] border border-[#2e3559] rounded-md shadow-2xl p-1 z-40 w-36 space-y-0.5 text-xs">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onDefinirCorManualCelula(fieldKey, '');
                                          setPaletteAbertaKey(null);
                                        }}
                                        className="w-full text-left px-2 py-1 rounded text-slate-300 hover:bg-[#1b203a] hover:text-white flex items-center gap-1.5 text-[11px]"
                                      >
                                        <span className="w-2 h-2 rounded-full border border-slate-500" />
                                        Normal
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onDefinirCorManualCelula(fieldKey, 'pm-troca');
                                          setPaletteAbertaKey(null);
                                        }}
                                        className="w-full text-left px-2 py-1 rounded text-sky-400 hover:bg-[#1b203a] hover:text-sky-300 flex items-center gap-1.5 text-[11px]"
                                      >
                                        <span className="w-2 h-2 rounded-full bg-sky-500" />
                                        Azul (Troca)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onDefinirCorManualCelula(fieldKey, 'pm-nocep');
                                          setPaletteAbertaKey(null);
                                        }}
                                        className="w-full text-left px-2 py-1 rounded text-red-400 hover:bg-[#1b203a] hover:text-red-300 flex items-center gap-1.5 text-[11px]"
                                      >
                                        <span className="w-2 h-2 rounded-full bg-red-500" />
                                        Vermelho (s/ CEP)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onDefinirCorManualCelula(fieldKey, 'pm-outros');
                                          setPaletteAbertaKey(null);
                                        }}
                                        className="w-full text-left px-2 py-1 rounded text-emerald-400 hover:bg-[#1b203a] hover:text-emerald-300 flex items-center gap-1.5 text-[11px]"
                                      >
                                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                        Verde (Outros)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onDefinirCorManualCelula(fieldKey, 'pm-conflito-afastamento');
                                          setPaletteAbertaKey(null);
                                        }}
                                        className="w-full text-left px-2 py-1 rounded text-amber-400 hover:bg-[#1b203a] hover:text-amber-300 flex items-center gap-1.5 text-[11px]"
                                      >
                                        <span className="w-2 h-2 rounded-full bg-amber-500" />
                                        Afastamento
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Barra de Ações Superior */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
          <Sun className="w-4 h-4 text-amber-400" />
          Grade Geral de Escala — Diurno e Noturno
        </h2>

        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={onAbrirModalCriarPosto}
            className="bg-[#2e3559] hover:bg-amber-500 hover:text-slate-950 text-amber-400 border border-amber-500/40 text-[11px] font-bold px-2.5 py-1 rounded flex items-center gap-1 transition-colors cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" /> Nova Função / Posto
          </button>

          <button
            type="button"
            onClick={onRestaurarSlotsOcultosGeral}
            title="Restaurar vagas/slots removidos"
            className="bg-[#2e3559] hover:bg-sky-500 hover:text-slate-950 text-sky-300 border border-sky-500/40 text-[11px] font-bold px-2.5 py-1 rounded flex items-center gap-1 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Restaurar Vagas
          </button>

          <span className="bg-emerald-950/80 text-emerald-300 border border-emerald-800 text-[10px] font-medium px-2 py-0.5 rounded">
            Funções: Enc. / Motorista / Auxiliar
          </span>
        </div>
      </div>

      {/* Alerta de Conflito de Afastamento */}
      {conflitosCount > 0 && (
        <div className="mb-2 p-2 bg-amber-500/15 border border-amber-500/50 rounded-md flex items-center justify-between text-amber-200 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>Atenção:</strong> Há <strong>{conflitosCount}</strong> policial(is) escalado(s) com
              afastamento/férias vigente(s) no período! Células destacadas com borda laranja.
            </span>
          </div>
        </div>
      )}

      {/* Painel de Postos/Vagas Ocultados */}
      {postosOcultados.length > 0 && (
        <div className="mb-2 p-2 bg-[#15192d] border border-amber-500/30 rounded-md text-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-bold text-amber-400 flex items-center gap-1 text-[11px]">
              <EyeOff className="w-3.5 h-3.5" /> Vagas / Funções Ocultadas Específicas:
            </span>
            <button
              onClick={onRestaurarTodosPostosOcultos}
              className="text-amber-400 hover:underline text-[10px] font-mono uppercase"
            >
              [ Restaurar Todas ]
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {postosOcultados.map((key) => {
              const parsed = parseOcultadoKey(key);
              const t = parsed ? parsed.turno : 'diurno';
              const pId = parsed ? parsed.postId : key;
              const diaId = parsed ? parsed.diaId : '';
              const slot = parsed ? parsed.slot : '';

              const list = t === 'diurno' ? postosDiurno : postosNoturno;
              const pObj = list.find((p) => p.id === pId);
              const pNome = pObj ? pObj.name : pId;
              const diaObj = diasEscala.find((d) => d.id === diaId);

              return (
                <span
                  key={key}
                  className="bg-slate-800 text-slate-200 px-2 py-0.5 rounded text-[10px] flex items-center gap-1 border border-slate-700"
                >
                  [{t.substring(0, 1).toUpperCase()}] {pNome} ({diaObj?.label || diaId} - Vaga {slot})
                  <button
                    onClick={() => onRemoverOcultacaoEspecifica(key)}
                    className="hover:text-red-400 ml-1"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Tabelas dos Turnos */}
      {renderTabelaTurno(
        'Turno Diurno',
        'diurno',
        postosDiurno,
        minimizarDiurno,
        () => setMinimizarDiurno(!minimizarDiurno)
      )}

      {renderTabelaTurno(
        'Turno Noturno',
        'noturno',
        postosNoturno,
        minimizarNoturno,
        () => setMinimizarNoturno(!minimizarNoturno)
      )}
    </div>
  );
};
