import React, { useState, useMemo } from 'react';
import { Justificativa, Policial, RegraJustificativa, PostoServico, DiaEscala } from '../types';
import { AlertTriangle, PlusCircle, Search, Trash2, Pencil, Sparkles } from 'lucide-react';

interface JustificativasTabProps {
  efetivoPM: Policial[];
  diasEscala: DiaEscala[];
  postosDiurno: PostoServico[];
  postosNoturno: PostoServico[];
  escalaData: Record<string, string>;
  alteracoesJustificadas: Justificativa[];
  onAdicionarJustificativaTroca: (
    pmTitular: string,
    reTitular: string,
    data1: string,
    turno1: 'diurno' | 'noturno',
    pmSubstituto: string,
    reSubstituto: string,
    data2: string,
    turno2: 'diurno' | 'noturno'
  ) => void;
  onAdicionarJustificativaSimples: (
    pm: string,
    rePM: string,
    regra: RegraJustificativa,
    tipo: string,
    inicio: string
  ) => void;
  onEditarJustificativa: (index: number) => void;
  onRemoverJustificativa: (index: number) => void;
  onAtualizarRegraCategoria: (index: number, novaRegra: RegraJustificativa) => void;
  onAtualizarJustificativaTexto: (index: number, novoTexto: string) => void;
  onDetectarAlteracoesAutomaticas: () => void;
  onAbrirModalLupa: (titulo: string, onSelect: (re: string) => void) => void;
  onNotificar: (mensagem: string, tipo?: 'sucesso' | 'aviso' | 'erro') => void;
}

export const JustificativasTab: React.FC<JustificativasTabProps> = ({
  efetivoPM,
  diasEscala,
  postosDiurno,
  postosNoturno,
  escalaData,
  alteracoesJustificadas,
  onAdicionarJustificativaTroca,
  onAdicionarJustificativaSimples,
  onEditarJustificativa,
  onRemoverJustificativa,
  onAtualizarRegraCategoria,
  onAtualizarJustificativaTexto,
  onDetectarAlteracoesAutomaticas,
  onAbrirModalLupa,
  onNotificar,
}) => {
  const [dataInicio, setDataInicio] = useState('');
  const [turno1, setTurno1] = useState<'diurno' | 'noturno'>('diurno');
  const [pmTitular, setPmTitular] = useState('');

  const [regra, setRegra] = useState<RegraJustificativa>('troca');

  const [dataFim, setDataFim] = useState('');
  const [turno2, setTurno2] = useState<'diurno' | 'noturno'>('diurno');
  const [pmSubstituto, setPmSubstituto] = useState('');

  const [detalhamento, setDetalhamento] = useState('');

  const obterDiaIdPorDataIso = (dataIso: string) => {
    if (!dataIso) return null;
    const objPorFullDate = diasEscala.find((d) => d.fullDate === dataIso);
    if (objPorFullDate) return objPorFullDate.id;

    const partes = dataIso.split('-');
    if (partes.length !== 3) return null;
    const dataObj = new Date(parseInt(partes[0], 10), parseInt(partes[1], 10) - 1, parseInt(partes[2], 10));
    const mesesNome = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const diaNumStr = String(dataObj.getDate()).padStart(2, '0');
    const mesStr = mesesNome[dataObj.getMonth()];
    const formatoFormatado = `${diaNumStr}-${mesStr}`;
    const obj = diasEscala.find((d) => d.date === formatoFormatado);
    return obj ? obj.id : null;
  };

  const getPoliciaisEscaladosNoDiaETurno = (dataIso: string, turno: 'diurno' | 'noturno') => {
    const diaId = obterDiaIdPorDataIso(dataIso);
    if (!diaId) return [];

    const postosList = turno === 'diurno' ? postosDiurno : postosNoturno;
    const resSet = new Set<string>();

    postosList.forEach((p) => {
      [1, 2, 3].forEach((slot) => {
        const key = `${turno}_${p.id}_${diaId}_p${slot}`;
        const re = escalaData[key];
        if (re) resSet.add(re);
      });
    });

    return efetivoPM.filter((p) => resSet.has(p.re));
  };

  const policiaisTitulares = useMemo(() => {
    let base = efetivoPM;
    if (dataInicio) {
      const escalados = getPoliciaisEscaladosNoDiaETurno(dataInicio, turno1);
      if (escalados.length > 0) base = escalados;
    }
    if (pmTitular) {
      const jaIncluso = base.some((p) => `${p.posto} ${p.re} ${p.nome}` === pmTitular);
      if (!jaIncluso) {
        const encontrado = efetivoPM.find((p) => `${p.posto} ${p.re} ${p.nome}` === pmTitular);
        if (encontrado) return [encontrado, ...base];
      }
    }
    return base;
  }, [dataInicio, turno1, escalaData, efetivoPM, diasEscala, postosDiurno, postosNoturno, pmTitular]);

  const policiaisSubstitutos = useMemo(() => {
    let base = efetivoPM;
    if (dataFim) {
      const escalados = getPoliciaisEscaladosNoDiaETurno(dataFim, turno2);
      if (escalados.length > 0) base = escalados;
    }
    if (pmSubstituto) {
      const jaIncluso = base.some((p) => `${p.posto} ${p.re} ${p.nome}` === pmSubstituto);
      if (!jaIncluso) {
        const encontrado = efetivoPM.find((p) => `${p.posto} ${p.re} ${p.nome}` === pmSubstituto);
        if (encontrado) return [encontrado, ...base];
      }
    }
    return base;
  }, [dataFim, turno2, escalaData, efetivoPM, diasEscala, postosDiurno, postosNoturno, pmSubstituto]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (regra === 'troca') {
      if (!dataInicio || !dataFim || !pmTitular || !pmSubstituto) {
        onNotificar('Selecione ambas as datas e os dois policiais para realizar a troca.', 'aviso');
        return;
      }

      if (pmTitular === pmSubstituto && dataInicio === dataFim && turno1 === turno2) {
        onNotificar('Selecione policiais, datas ou turnos diferentes para realizar a permuta.', 'aviso');
        return;
      }

      const pmTitularObj = efetivoPM.find((p) => `${p.posto} ${p.re} ${p.nome}` === pmTitular || p.re === pmTitular);
      const pmSubstitutoObj = efetivoPM.find((p) => `${p.posto} ${p.re} ${p.nome}` === pmSubstituto || p.re === pmSubstituto);

      if (!pmTitularObj || !pmSubstitutoObj) return;

      onAdicionarJustificativaTroca(
        `${pmTitularObj.posto} ${pmTitularObj.re} ${pmTitularObj.nome}`,
        pmTitularObj.re,
        dataInicio,
        turno1,
        `${pmSubstitutoObj.posto} ${pmSubstitutoObj.re} ${pmSubstitutoObj.nome}`,
        pmSubstitutoObj.re,
        dataFim,
        turno2
      );

      setDataInicio('');
      setDataFim('');
      setPmTitular('');
      setPmSubstituto('');
      setTurno1('diurno');
      setTurno2('diurno');
    } else {
      if (!pmTitular) {
        onNotificar('Selecione o policial militar.', 'aviso');
        return;
      }

      const pmObj = efetivoPM.find((p) => `${p.posto} ${p.re} ${p.nome}` === pmTitular || p.re === pmTitular);
      if (!pmObj) return;

      onAdicionarJustificativaSimples(
        `${pmObj.posto} ${pmObj.re} ${pmObj.nome}`,
        pmObj.re,
        regra,
        detalhamento || (regra === 'nocep' ? 'Policial sem CEP' : 'Outra Alteração'),
        dataInicio || 'Período Integral'
      );
      setDataInicio('');
      setPmTitular('');
      setDetalhamento('');
    }
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto space-y-3">
      <div className="flex items-center justify-between pb-2 border-b border-[#2e3559]">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400" />
          <h2 className="text-xs font-bold text-white uppercase tracking-wider">
            Controle e Justificativas de Alterações de Escala
          </h2>
        </div>

        <button
          type="button"
          onClick={onDetectarAlteracoesAutomaticas}
          className="bg-amber-500/20 hover:bg-amber-500 hover:text-slate-950 text-amber-400 border border-amber-500/40 text-[11px] font-bold px-3 py-1 rounded flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" /> Auto-Detectar Alterações e Policiais sem CEP
        </button>
      </div>

      {/* Legenda de Cores */}
      <div className="flex flex-wrap items-center gap-4 bg-[#15192d] border border-[#2e3559] px-3 py-1.5 rounded-md text-xs">
        <span className="font-bold text-white text-[11px]">Legenda de Sinalização na Escala:</span>
        <span className="text-sky-400 font-bold flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-500 shadow-[0_0_6px_rgba(2,136,209,0.8)]" />
          Azul: Troca de Serviço
        </span>
        <span className="text-red-400 font-bold flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_6px_rgba(211,47,47,0.8)]" />
          Vermelho: Policiais sem CEP
        </span>
        <span className="text-emerald-400 font-bold flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(56,142,60,0.8)]" />
          Verde: Outras Alterações
        </span>
      </div>

      {/* Formulário de Inserir Regra / Permuta */}
      <div className="bg-[#15192d] border border-[#2e3559] p-3 rounded-lg shadow-xs">
        <h3 className="text-xs font-bold text-sky-400 flex items-center gap-1.5 mb-2">
          <PlusCircle className="w-3.5 h-3.5" /> Inserir Regra / Permuta de Serviço
        </h3>

        <form onSubmit={handleSubmit} className="grid grid-cols-12 gap-2 text-xs">
          <div className="col-span-6 md:col-span-2">
            <label className="block text-[11px] text-amber-400 font-bold mb-1">
              1ª Data (Titular)
            </label>
            <input
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2 py-1 text-xs focus:outline-hidden focus:border-amber-400 font-mono"
              required
            />
          </div>

          <div className="col-span-6 md:col-span-2">
            <label className="block text-[11px] text-amber-400 font-bold mb-1">
              Período 1º Policial
            </label>
            <select
              value={turno1}
              onChange={(e) => setTurno1(e.target.value as 'diurno' | 'noturno')}
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2 py-1 text-xs focus:outline-hidden focus:border-amber-400"
            >
              <option value="diurno">Diurno (D)</option>
              <option value="noturno">Noturno (N)</option>
            </select>
          </div>

          <div className="col-span-12 md:col-span-3">
            <label className="block text-[11px] text-slate-300 mb-1">1º Policial (Titular)</label>
            <div className="flex items-center gap-1">
              <select
                value={pmTitular}
                onChange={(e) => setPmTitular(e.target.value)}
                className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2 py-1 text-xs focus:outline-hidden focus:border-amber-400"
                required
              >
                <option value="">Selecione o Policial...</option>
                {policiaisTitulares.map((pm) => (
                  <option key={pm.re} value={`${pm.posto} ${pm.re} ${pm.nome}`}>
                    {pm.posto} {pm.re} {pm.nome}
                    {pm.cep === 'nao' ? ' (SEM CEP)' : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  onAbrirModalLupa('Selecionar 1º Policial (Titular)', (re) => {
                    if (!re) {
                      setPmTitular('');
                      return;
                    }
                    const pm = efetivoPM.find((p) => p.re === re);
                    if (pm) setPmTitular(`${pm.posto} ${pm.re} ${pm.nome}`);
                  })
                }
                className="bg-[#2e3559] hover:bg-[#ff7043] text-amber-400 hover:text-white border border-[#3b4675] rounded p-1.5 transition-colors cursor-pointer shrink-0"
              >
                <Search className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="col-span-6 md:col-span-2">
            <label className="block text-[11px] text-slate-300 mb-1">Regra / Categoria</label>
            <select
              value={regra}
              onChange={(e) => setRegra(e.target.value as RegraJustificativa)}
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2 py-1 text-xs focus:outline-hidden focus:border-amber-400"
            >
              <option value="troca">Troca de Serviço (Azul)</option>
              <option value="nocep">Policiais sem CEP (Vermelho)</option>
              <option value="outros">Outras Alterações (Verde)</option>
            </select>
          </div>

          {regra === 'troca' ? (
            <>
              <div className="col-span-6 md:col-span-2">
                <label className="block text-[11px] text-emerald-400 font-bold mb-1">
                  2ª Data (Substituto)
                </label>
                <input
                  type="date"
                  value={dataFim}
                  onChange={(e) => setDataFim(e.target.value)}
                  className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2 py-1 text-xs focus:outline-hidden focus:border-amber-400 font-mono"
                  required
                />
              </div>

              <div className="col-span-6 md:col-span-2">
                <label className="block text-[11px] text-emerald-400 font-bold mb-1">
                  Período 2º Policial
                </label>
                <select
                  value={turno2}
                  onChange={(e) => setTurno2(e.target.value as 'diurno' | 'noturno')}
                  className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2 py-1 text-xs focus:outline-hidden focus:border-amber-400"
                >
                  <option value="diurno">Diurno (D)</option>
                  <option value="noturno">Noturno (N)</option>
                </select>
              </div>

              <div className="col-span-12 md:col-span-3">
                <label className="block text-[11px] text-sky-400 font-bold mb-1">
                  2º Policial (Substituto)
                </label>
                <div className="flex items-center gap-1">
                  <select
                    value={pmSubstituto}
                    onChange={(e) => setPmSubstituto(e.target.value)}
                    className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2 py-1 text-xs focus:outline-hidden focus:border-amber-400"
                    required
                  >
                    <option value="">Selecione o Substituto...</option>
                    {policiaisSubstitutos.map((pm) => (
                      <option key={pm.re} value={`${pm.posto} ${pm.re} ${pm.nome}`}>
                        {pm.posto} {pm.re} {pm.nome}
                        {pm.cep === 'nao' ? ' (SEM CEP)' : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      onAbrirModalLupa('Selecionar 2º Policial (Substituto)', (re) => {
                        if (!re) {
                          setPmSubstituto('');
                          return;
                        }
                        const pm = efetivoPM.find((p) => p.re === re);
                        if (pm) setPmSubstituto(`${pm.posto} ${pm.re} ${pm.nome}`);
                      })
                    }
                    className="bg-[#2e3559] hover:bg-[#ff7043] text-amber-400 hover:text-white border border-[#3b4675] rounded p-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <Search className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="col-span-12 md:col-span-5">
              <label className="block text-[11px] text-slate-300 mb-1">
                Detalhamento da Alteração
              </label>
              <input
                type="text"
                value={detalhamento}
                onChange={(e) => setDetalhamento(e.target.value)}
                placeholder="Ex: Permuta autorizada / Apoio Especial / Policial sem CEP"
                className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400"
              />
            </div>
          )}

          <div className="col-span-12 flex justify-end mt-1">
            <button
              type="submit"
              className="bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs px-4 py-1.5 rounded flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" /> Processar e Salvar Justificativa
            </button>
          </div>
        </form>
      </div>

      {/* Tabela de Justificativas */}
      <div className="bg-[#15192d] border border-[#2e3559] rounded-lg p-3 flex-1 overflow-auto shadow-xs">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-2">
          Histórico de Justificativas Registradas
        </h3>

        {alteracoesJustificadas.length === 0 ? (
          <div className="text-center py-8 text-slate-500 text-xs italic">
            Nenhuma justificativa registrada. Clique em "Auto-Detectar Alterações e Policiais sem CEP"
            ou insira uma troca acima.
          </div>
        ) : (
          <table className="w-full text-[11px] text-slate-200">
            <thead>
              <tr className="border-b border-[#2e3559] text-slate-400 text-left">
                <th className="py-1 px-1.5">Policial Militar</th>
                <th className="py-1 px-1.5 w-44">Regra / Classificação</th>
                <th className="py-1 px-1.5">Substituto / Detalhamento</th>
                <th className="py-1 px-1.5 w-36">Data / Período</th>
                <th className="py-1 px-1.5 text-center w-16">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#273154]">
              {alteracoesJustificadas.map((alt, idx) => {
                let corClasse = 'text-sky-400';
                if (alt.regra === 'nocep') corClasse = 'text-red-400';
                if (alt.regra === 'outros') corClasse = 'text-emerald-400';

                return (
                  <tr key={idx} className="hover:bg-[#1b203a]/60 transition-colors">
                    <td className={`py-1.5 px-1.5 font-bold ${corClasse}`}>{alt.pm}</td>
                    <td className="py-1.5 px-1.5">
                      <select
                        value={alt.regra || 'troca'}
                        onChange={(e) =>
                          onAtualizarRegraCategoria(idx, e.target.value as RegraJustificativa)
                        }
                        className={`w-full bg-[#101426] border border-[#2e3559] rounded px-1.5 py-0.5 text-[11px] font-semibold ${corClasse}`}
                      >
                        <option value="troca">Troca de Serviço (Azul)</option>
                        <option value="nocep">Policiais sem CEP (Vermelho)</option>
                        <option value="outros">Outras Alterações (Verde)</option>
                      </select>
                    </td>
                    <td className="py-1.5 px-1.5">
                      <input
                        type="text"
                        value={alt.tipo}
                        onChange={(e) => onAtualizarJustificativaTexto(idx, e.target.value)}
                        className="w-full bg-transparent border-none text-slate-200 px-1 py-0.5 text-[11px] hover:bg-[#101426] focus:bg-[#101426] rounded"
                      />
                    </td>
                    <td className="py-1.5 px-1.5 font-mono text-slate-300 text-[10px]">
                      {alt.inicio}
                    </td>
                    <td className="py-1.5 px-1.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditarJustificativa(idx)}
                          title="Editar Justificativa"
                          className="text-amber-400 hover:text-amber-300 p-0.5 hover:bg-slate-700/50 rounded transition-colors"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoverJustificativa(idx)}
                          title="Remover Justificativa"
                          className="text-red-400 hover:text-red-300 p-0.5 hover:bg-slate-700/50 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
