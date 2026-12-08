import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Policial,
  PostoServico,
  Pelotao,
  Afastamento,
  Justificativa,
  DiaEscala,
  EscalaArquivada,
  RegraJustificativa,
} from './types';
import {
  efetivoPadraoGeral,
  listaPelotoesPadrao,
  postosDiurnoPel1_2_default,
  postosNoturnoPel1_2_default,
  postosDiurnoPel3_default,
  postosNoturnoPel3_default,
} from './data/initialData';

import { Header } from './components/Header';
import { SidebarEfetivo } from './components/SidebarEfetivo';
import { TabsNavigation, TabType } from './components/TabsNavigation';
import { EscalaGeral } from './components/EscalaGeral';
import { ConfigurarEquipes } from './components/ConfigurarEquipes';
import { AfastamentosTab } from './components/AfastamentosTab';
import { JustificativasTab } from './components/JustificativasTab';
import { EscalasArquivadasTab } from './components/EscalasArquivadasTab';
import { ControleFrequenciaTab } from './components/ControleFrequenciaTab';
import { DocumentoEscalaImpressao } from './components/DocumentoEscalaImpressao';

import { ModalEditarPM } from './components/ModalEditarPM';
import { ModalLupaPesquisa } from './components/ModalLupaPesquisa';
import { ModalCriarPosto } from './components/ModalCriarPosto';
import { ModalEditarAfastamento } from './components/ModalEditarAfastamento';
import { ModalEditarJustificativa } from './components/ModalEditarJustificativa';
import { ModalVisualizarEscala } from './components/ModalVisualizarEscala';
import { ModalDialogo, DialogConfig } from './components/ModalDialogo';
import { CheckCircle2, AlertTriangle, XCircle, X } from 'lucide-react';

interface ToastMessage {
  id: number;
  mensagem: string;
  tipo: 'sucesso' | 'aviso' | 'erro';
}

const safeParseStorage = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
};

export default function App() {
  // Global states
  const [activeTab, setActiveTab] = useState<TabType>('geral');
  const [efetivoPM, setEfetivoPM] = useState<Policial[]>(() => {
    const salvos = safeParseStorage<Policial[]>('bprv_efetivo_compartilhado', []);
    return Array.isArray(salvos) && salvos.length > 0 ? salvos : efetivoPadraoGeral;
  });

  const [pelotoes, setPelotoes] = useState<Pelotao[]>(() => {
    const salvos = safeParseStorage<Pelotao[]>('bprv_lista_pelotoes_v3', []);
    return Array.isArray(salvos) && salvos.length > 0 ? salvos : listaPelotoesPadrao;
  });

  const [pelotaoAtivoId, setPelotaoAtivoId] = useState<string>(() => {
    return localStorage.getItem('bprv_pelotao_ativo_id_v3') || 'pel1_2';
  });

  const [dataInicioSemana, setDataInicioSemana] = useState<string>(() => {
    return localStorage.getItem('bprv_data_inicio') || '2026-08-09';
  });

  const [diasEscala, setDiasEscala] = useState<DiaEscala[]>([]);
  const [subtituloPeriodo, setSubtituloPeriodo] = useState<string>('');

  // Pelotão specific states
  const [postosDiurno, setPostosDiurno] = useState<PostoServico[]>([]);
  const [postosNoturno, setPostosNoturno] = useState<PostoServico[]>([]);
  const [escalaData, setEscalaData] = useState<Record<string, string>>({});
  const [equipesCadastradas, setEquipesCadastradas] = useState<Record<string, Record<string, string>>>({
    A: {},
    B: {},
    C: {},
    D: {},
  });
  const [selecaoEquipeDias, setSelecaoEquipeDias] = useState<Record<string, string>>({});
  const [feriasDados, setFeriasDados] = useState<Afastamento[]>([]);
  const [cursosDados, setCursosDados] = useState<Afastamento[]>([]);
  const [folgasDados, setFolgasDados] = useState<Afastamento[]>([]);
  const [alteracoesJustificadas, setAlteracoesJustificadas] = useState<Justificativa[]>([]);
  const [escalasArquivadas, setEscalasArquivadas] = useState<EscalaArquivada[]>([]);
  const [postosOcultados, setPostosOcultados] = useState<string[]>([]);
  const [manualCorOverrides, setManualCorOverrides] = useState<Record<string, string>>({});
  const [slotsOcultadosPorPosto, setSlotsOcultadosPorPosto] = useState<Record<string, string[]>>({});

  // In-app dialog & toast states (replaces alert/confirm/prompt)
  const [dialogConfig, setDialogConfig] = useState<DialogConfig | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  const notificar = useCallback((mensagem: string, tipo: 'sucesso' | 'aviso' | 'erro' = 'sucesso') => {
    if (toastTimeoutRef.current) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    setToast({ id: Date.now(), mensagem, tipo });
    toastTimeoutRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  // Modals state
  const [pmEditando, setPmEditando] = useState<Policial | null>(null);
  const [isModalPMOpen, setIsModalPMOpen] = useState(false);

  const [modalLupaState, setModalLupaState] = useState<{
    isOpen: boolean;
    titulo: string;
    onSelect: ((re: string) => void) | null;
  }>({
    isOpen: false,
    titulo: '',
    onSelect: null,
  });

  const abrirModalLupa = useCallback((titulo: string, onSelect: (re: string) => void) => {
    setModalLupaState({ isOpen: true, titulo, onSelect });
  }, []);

  const [isModalCriarPostoOpen, setIsModalCriarPostoOpen] = useState(false);

  const [modalAfastamentoEditando, setModalAfastamentoEditando] = useState<{
    isOpen: boolean;
    categoria: 'ferias' | 'cursos' | 'folgas' | null;
    index: number;
    afastamento: Afastamento | null;
  }>({
    isOpen: false,
    categoria: null,
    index: -1,
    afastamento: null,
  });

  const [modalJustificativaEditando, setModalJustificativaEditando] = useState<{
    isOpen: boolean;
    index: number;
    justificativa: Justificativa | null;
  }>({
    isOpen: false,
    index: -1,
    justificativa: null,
  });

  const [escalaVisualizando, setEscalaVisualizando] = useState<EscalaArquivada | null>(null);

  // Generate 7 consecutive days using the actual weekday of each date
  const recalcularDiasSemana = useCallback((dataStr: string) => {
    if (!dataStr) return;
    localStorage.setItem('bprv_data_inicio', dataStr);

    const partes = dataStr.split('-');
    if (partes.length !== 3) return;
    const dataInicio = new Date(
      parseInt(partes[0], 10),
      parseInt(partes[1], 10) - 1,
      parseInt(partes[2], 10)
    );
    if (isNaN(dataInicio.getTime())) return;

    const diasSemanaNome = ['DOMINGO', 'SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO'];
    const mesesNome = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const idsDias = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];

    const novosDias: DiaEscala[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(dataInicio);
      d.setDate(dataInicio.getDate() + i);

      const dow = d.getDay();
      const diaNum = String(d.getDate()).padStart(2, '0');
      const mesNome = mesesNome[d.getMonth()];
      const anoF = d.getFullYear();
      const mesNum = String(d.getMonth() + 1).padStart(2, '0');

      novosDias.push({
        id: idsDias[dow],
        label: diasSemanaNome[dow],
        date: `${diaNum}-${mesNome}`,
        fullDate: `${anoF}-${mesNum}-${diaNum}`,
      });
    }

    setDiasEscala(novosDias);
    const fimSemana = new Date(dataInicio);
    fimSemana.setDate(dataInicio.getDate() + 6);
    setSubtituloPeriodo(
      `Período: ${novosDias[0].date}/${dataInicio.getFullYear()} a ${novosDias[6].date}/${fimSemana.getFullYear()}`
    );
  }, []);

  // Load Pelotão Specific Data
  const carregarDadosDoPelotao = useCallback((pId: string) => {
    try {
      setFeriasDados(safeParseStorage<Afastamento[]>(`bprv_${pId}_ferias`, []));
      setCursosDados(safeParseStorage<Afastamento[]>(`bprv_${pId}_cursos`, []));
      setFolgasDados(safeParseStorage<Afastamento[]>(`bprv_${pId}_folgas`, []));
      setAlteracoesJustificadas(safeParseStorage<Justificativa[]>(`bprv_${pId}_alteracoes_v6`, []));
      setEscalaData(safeParseStorage<Record<string, string>>(`bprv_${pId}_escala`, {}));
      setEquipesCadastradas(
        safeParseStorage<Record<string, Record<string, string>>>(`bprv_${pId}_equipes`, {
          A: {},
          B: {},
          C: {},
          D: {},
        })
      );
      setSelecaoEquipeDias(safeParseStorage<Record<string, string>>(`bprv_${pId}_selecao_dias`, {}));
      setEscalasArquivadas(safeParseStorage<EscalaArquivada[]>(`bprv_${pId}_arquivadas`, []));
      setPostosOcultados(
        Array.from(new Set(safeParseStorage<string[]>(`bprv_${pId}_ocultados_seletivo_v2`, [])))
      );
      setManualCorOverrides(safeParseStorage<Record<string, string>>(`bprv_${pId}_manual_cores`, {}));
      setSlotsOcultadosPorPosto(
        safeParseStorage<Record<string, string[]>>(`bprv_${pId}_slots_removidos`, {})
      );

      if (pId === 'pel3') {
        setPostosDiurno(
          safeParseStorage<PostoServico[] | null>(`bprv_${pId}_postos_diurno`, null) ||
            JSON.parse(JSON.stringify(postosDiurnoPel3_default))
        );
        setPostosNoturno(
          safeParseStorage<PostoServico[] | null>(`bprv_${pId}_postos_noturno`, null) ||
            JSON.parse(JSON.stringify(postosNoturnoPel3_default))
        );
      } else {
        setPostosDiurno(
          safeParseStorage<PostoServico[] | null>(`bprv_${pId}_postos_diurno`, null) ||
            JSON.parse(JSON.stringify(postosDiurnoPel1_2_default))
        );
        setPostosNoturno(
          safeParseStorage<PostoServico[] | null>(`bprv_${pId}_postos_noturno`, null) ||
            JSON.parse(JSON.stringify(postosNoturnoPel1_2_default))
        );
      }
    } catch (e) {
      console.error('Erro ao ler dados do pelotão', e);
    }
  }, []);

  // Separate effects so changing week start date does not reload pelotão state
  useEffect(() => {
    recalcularDiasSemana(dataInicioSemana);
  }, [dataInicioSemana, recalcularDiasSemana]);

  useEffect(() => {
    carregarDadosDoPelotao(pelotaoAtivoId);
  }, [pelotaoAtivoId, carregarDadosDoPelotao]);

  // Save changes to localStorage
  const salvarPelotaoStorage = (pId: string, overrides?: Record<string, unknown>) => {
    try {
      localStorage.setItem(`bprv_${pId}_ferias`, JSON.stringify(overrides?.feriasDados ?? feriasDados));
      localStorage.setItem(`bprv_${pId}_cursos`, JSON.stringify(overrides?.cursosDados ?? cursosDados));
      localStorage.setItem(`bprv_${pId}_folgas`, JSON.stringify(overrides?.folgasDados ?? folgasDados));
      localStorage.setItem(
        `bprv_${pId}_alteracoes_v6`,
        JSON.stringify(overrides?.alteracoesJustificadas ?? alteracoesJustificadas)
      );
      localStorage.setItem(`bprv_${pId}_escala`, JSON.stringify(overrides?.escalaData ?? escalaData));
      localStorage.setItem(
        `bprv_${pId}_equipes`,
        JSON.stringify(overrides?.equipesCadastradas ?? equipesCadastradas)
      );
      localStorage.setItem(
        `bprv_${pId}_selecao_dias`,
        JSON.stringify(overrides?.selecaoEquipeDias ?? selecaoEquipeDias)
      );
      localStorage.setItem(
        `bprv_${pId}_arquivadas`,
        JSON.stringify(overrides?.escalasArquivadas ?? escalasArquivadas)
      );
      localStorage.setItem(
        `bprv_${pId}_ocultados_seletivo_v2`,
        JSON.stringify(Array.from(new Set((overrides?.postosOcultados as string[]) ?? postosOcultados)))
      );
      localStorage.setItem(
        `bprv_${pId}_manual_cores`,
        JSON.stringify(overrides?.manualCorOverrides ?? manualCorOverrides)
      );
      localStorage.setItem(
        `bprv_${pId}_slots_removidos`,
        JSON.stringify(overrides?.slotsOcultadosPorPosto ?? slotsOcultadosPorPosto)
      );
      localStorage.setItem(
        `bprv_${pId}_postos_diurno`,
        JSON.stringify(overrides?.postosDiurno ?? postosDiurno)
      );
      localStorage.setItem(
        `bprv_${pId}_postos_noturno`,
        JSON.stringify(overrides?.postosNoturno ?? postosNoturno)
      );
    } catch (e) {
      console.error('Erro ao salvar storage', e);
    }
  };

  const handleTrocarPelotao = (novoId: string) => {
    setPelotaoAtivoId(novoId);
    localStorage.setItem('bprv_pelotao_ativo_id_v3', novoId);
  };

  const handleCadastrarNovoPelotao = () => {
    setDialogConfig({
      mode: 'prompt',
      title: 'Cadastrar Novo Pelotão / Local',
      message: 'Digite a identificação do novo Pelotão ou local de trabalho:',
      defaultValue: '4º Pelotão',
      placeholder: 'Ex: 4º Pelotão ou TOR',
      confirmLabel: 'Cadastrar',
      onConfirm: (nomeNovo) => {
        if (!nomeNovo) return;
        const novoId = 'pel_' + Date.now();
        const novaLista = [...pelotoes, { id: novoId, nome: nomeNovo }];
        setPelotoes(novaLista);
        localStorage.setItem('bprv_lista_pelotoes_v3', JSON.stringify(novaLista));
        handleTrocarPelotao(novoId);
        notificar(`Pelotão "${nomeNovo}" cadastrado e ativado.`);
      },
    });
  };

  // Efetivo Actions
  const handleCadastrarPM = (novoPM: Policial) => {
    const novoEfetivo = [...efetivoPM, novoPM];
    setEfetivoPM(novoEfetivo);
    localStorage.setItem('bprv_efetivo_compartilhado', JSON.stringify(novoEfetivo));
    notificar(`${novoPM.posto} ${novoPM.re} ${novoPM.nome} cadastrado no efetivo.`);
  };

  const handleEditarPMSave = (pmAtualizado: Policial, reAntigo: string) => {
    const pmAntigo = efetivoPM.find((p) => p.re === reAntigo);
    const novoEfetivo = efetivoPM.map((p) => (p.re === reAntigo ? pmAtualizado : p));
    setEfetivoPM(novoEfetivo);
    localStorage.setItem('bprv_efetivo_compartilhado', JSON.stringify(novoEfetivo));

    const nomeAntigoCompleto = pmAntigo ? `${pmAntigo.posto} ${pmAntigo.re} ${pmAntigo.nome}` : reAntigo;
    const nomeNovoCompleto = `${pmAtualizado.posto} ${pmAtualizado.re} ${pmAtualizado.nome}`;
    const mudouRE = reAntigo !== pmAtualizado.re;
    const mudouIdentificacao = nomeAntigoCompleto !== nomeNovoCompleto;

    if (mudouRE || mudouIdentificacao) {
      const atualizarListaAfastamentos = (lista: Afastamento[]) => {
        let alterou = false;
        const atualizada = lista.map((item) => {
          if (item.pm === nomeAntigoCompleto || (reAntigo && item.pm.includes(reAntigo))) {
            alterou = true;
            return { ...item, pm: nomeNovoCompleto };
          }
          return item;
        });
        return { atualizada, alterou };
      };

      // Update active pelotão escalaData
      const novaEscala = { ...escalaData };
      if (mudouRE) {
        for (const key in novaEscala) {
          if (novaEscala[key] === reAntigo) {
            novaEscala[key] = pmAtualizado.re;
          }
        }
      }

      // Update active pelotão equipesCadastradas (A, B, C, D)
      const novasEquipes: Record<string, Record<string, string>> = {};
      for (const sigla of Object.keys(equipesCadastradas)) {
        const modelo = { ...equipesCadastradas[sigla] };
        if (mudouRE) {
          for (const key in modelo) {
            if (modelo[key] === reAntigo) {
              modelo[key] = pmAtualizado.re;
            }
          }
        }
        novasEquipes[sigla] = modelo;
      }

      // Update active pelotão alteracoesJustificadas
      const novasJustificativas = alteracoesJustificadas.map((alt) => {
        if (alt.rePM === reAntigo || alt.pm.includes(reAntigo)) {
          return {
            ...alt,
            rePM: pmAtualizado.re,
            pm: nomeNovoCompleto,
          };
        }
        return alt;
      });

      // Update active pelotão afastamentos (Férias, Cursos e Folgas)
      const feriasRes = atualizarListaAfastamentos(feriasDados);
      const cursosRes = atualizarListaAfastamentos(cursosDados);
      const folgasRes = atualizarListaAfastamentos(folgasDados);

      setEscalaData(novaEscala);
      setEquipesCadastradas(novasEquipes);
      setAlteracoesJustificadas(novasJustificativas);
      setFeriasDados(feriasRes.atualizada);
      setCursosDados(cursosRes.atualizada);
      setFolgasDados(folgasRes.atualizada);
      salvarPelotaoStorage(pelotaoAtivoId, {
        escalaData: novaEscala,
        equipesCadastradas: novasEquipes,
        alteracoesJustificadas: novasJustificativas,
        feriasDados: feriasRes.atualizada,
        cursosDados: cursosRes.atualizada,
        folgasDados: folgasRes.atualizada,
      });

      // Cascade RE and name updates to other pelotões stored in localStorage
      pelotoes.forEach((pel) => {
        if (pel.id === pelotaoAtivoId) return;
        if (mudouRE) {
          const escOutro = safeParseStorage<Record<string, string>>(`bprv_${pel.id}_escala`, {});
          let alterouEsc = false;
          for (const k in escOutro) {
            if (escOutro[k] === reAntigo) {
              escOutro[k] = pmAtualizado.re;
              alterouEsc = true;
            }
          }
          if (alterouEsc) localStorage.setItem(`bprv_${pel.id}_escala`, JSON.stringify(escOutro));

          const eqOutro = safeParseStorage<Record<string, Record<string, string>>>(`bprv_${pel.id}_equipes`, {});
          let alterouEq = false;
          for (const s in eqOutro) {
            for (const k in eqOutro[s]) {
              if (eqOutro[s][k] === reAntigo) {
                eqOutro[s][k] = pmAtualizado.re;
                alterouEq = true;
              }
            }
          }
          if (alterouEq) localStorage.setItem(`bprv_${pel.id}_equipes`, JSON.stringify(eqOutro));
        }

        const justOutro = safeParseStorage<Justificativa[]>(`bprv_${pel.id}_alteracoes_v6`, []);
        let alterouJust = false;
        const justAtualizadas = justOutro.map((alt) => {
          if (alt.rePM === reAntigo || alt.pm.includes(reAntigo)) {
            alterouJust = true;
            return { ...alt, rePM: pmAtualizado.re, pm: nomeNovoCompleto };
          }
          return alt;
        });
        if (alterouJust) {
          localStorage.setItem(`bprv_${pel.id}_alteracoes_v6`, JSON.stringify(justAtualizadas));
        }

        (['ferias', 'cursos', 'folgas'] as const).forEach((cat) => {
          const listaOutra = safeParseStorage<Afastamento[]>(`bprv_${pel.id}_${cat}`, []);
          const resOutra = atualizarListaAfastamentos(listaOutra);
          if (resOutra.alterou) {
            localStorage.setItem(`bprv_${pel.id}_${cat}`, JSON.stringify(resOutra.atualizada));
          }
        });
      });
    }

    setIsModalPMOpen(false);
    notificar(`Cadastro de ${nomeNovoCompleto} atualizado.`);
  };

  const handleRemoverPM = (pm: Policial) => {
    setDialogConfig({
      mode: 'confirm',
      title: 'Remover Policial do Efetivo',
      message: `Deseja realmente remover ${pm.posto} ${pm.re} ${pm.nome} do cadastro geral de efetivo?`,
      confirmLabel: 'Remover',
      danger: true,
      onConfirm: () => {
        const novoEfetivo = efetivoPM.filter((p) => p.re !== pm.re);
        setEfetivoPM(novoEfetivo);
        localStorage.setItem('bprv_efetivo_compartilhado', JSON.stringify(novoEfetivo));
        notificar(`${pm.posto} ${pm.re} ${pm.nome} removido do efetivo.`, 'aviso');
      },
    });
  };

  const handleRecarregarEfetivo = () => {
    setDialogConfig({
      mode: 'confirm',
      title: 'Restaurar Efetivo Padrão',
      message: `Deseja restaurar a lista padrão com ${efetivoPadraoGeral.length} policiais? Alterações manuais no cadastro do efetivo serão substituídas.`,
      confirmLabel: 'Restaurar',
      onConfirm: () => {
        setEfetivoPM(efetivoPadraoGeral);
        localStorage.setItem('bprv_efetivo_compartilhado', JSON.stringify(efetivoPadraoGeral));
        notificar(`Lista com ${efetivoPadraoGeral.length} policiais restaurada com sucesso.`);
      },
    });
  };

  // Schedule grid actions
  const handleSelectServico = (fieldKey: string, re: string) => {
    const novaEscala = { ...escalaData, [fieldKey]: re };
    setEscalaData(novaEscala);
    salvarPelotaoStorage(pelotaoAtivoId, { escalaData: novaEscala });
  };

  const handleSelecionarEquipeNoDia = (
    turno: 'diurno' | 'noturno',
    diaId: string,
    equipeSigla: string
  ) => {
    const novaSelecao = { ...selecaoEquipeDias, [`${turno}_${diaId}_equipe`]: equipeSigla };
    setSelecaoEquipeDias(novaSelecao);

    if (equipeSigla && equipesCadastradas[equipeSigla]) {
      const postosList = turno === 'diurno' ? postosDiurno : postosNoturno;
      const modeloEquipe = equipesCadastradas[equipeSigla];
      const novaEscala = { ...escalaData };

      postosList.forEach((p) => {
        for (let slot = 1; slot <= 3; slot++) {
          const keyModelo = `${turno}_${p.id}_p${slot}`;
          const keyEscala = `${turno}_${p.id}_${diaId}_p${slot}`;
          if (modeloEquipe[keyModelo] !== undefined) {
            novaEscala[keyEscala] = modeloEquipe[keyModelo];
          }
        }
      });

      setEscalaData(novaEscala);
      salvarPelotaoStorage(pelotaoAtivoId, {
        selecaoEquipeDias: novaSelecao,
        escalaData: novaEscala,
      });
    } else {
      salvarPelotaoStorage(pelotaoAtivoId, { selecaoEquipeDias: novaSelecao });
    }
  };

  const handleAtualizarPosto = (
    turno: 'diurno' | 'noturno' | 'ambos',
    id: string,
    campo: 'name' | 'horario',
    valor: string
  ) => {
    if (turno === 'ambos') {
      const novaListaD = postosDiurno.map((p) => (p.id === id ? { ...p, [campo]: valor } : p));
      const novaListaN = postosNoturno.map((p) => (p.id === id ? { ...p, [campo]: valor } : p));
      setPostosDiurno(novaListaD);
      setPostosNoturno(novaListaN);
      salvarPelotaoStorage(pelotaoAtivoId, { postosDiurno: novaListaD, postosNoturno: novaListaN });
    } else if (turno === 'diurno') {
      const novaLista = postosDiurno.map((p) => (p.id === id ? { ...p, [campo]: valor } : p));
      setPostosDiurno(novaLista);
      salvarPelotaoStorage(pelotaoAtivoId, { postosDiurno: novaLista });
    } else {
      const novaLista = postosNoturno.map((p) => (p.id === id ? { ...p, [campo]: valor } : p));
      setPostosNoturno(novaLista);
      salvarPelotaoStorage(pelotaoAtivoId, { postosNoturno: novaLista });
    }
  };

  const handleExcluirPosto = (pId: string) => {
    const postoObj = postosDiurno.find((p) => p.id === pId) || postosNoturno.find((p) => p.id === pId);
    setDialogConfig({
      mode: 'confirm',
      title: 'Excluir Função / Posto de Serviço',
      message: `Deseja realmente excluir "${postoObj?.name || pId}" de ambos os turnos neste pelotão?`,
      confirmLabel: 'Excluir',
      danger: true,
      onConfirm: () => {
        const novosD = postosDiurno.filter((p) => p.id !== pId);
        const novosN = postosNoturno.filter((p) => p.id !== pId);
        setPostosDiurno(novosD);
        setPostosNoturno(novosN);
        salvarPelotaoStorage(pelotaoAtivoId, { postosDiurno: novosD, postosNoturno: novosN });
        notificar(`Posto "${postoObj?.name || pId}" excluído.`, 'aviso');
      },
    });
  };

  const handleSalvarNovoPosto = (
    turno: 'diurno' | 'noturno' | 'ambos',
    nome: string,
    horario: string
  ) => {
    const novoId = 'p_' + Date.now();
    const novoD = [...postosDiurno];
    const novoN = [...postosNoturno];

    if (turno === 'diurno' || turno === 'ambos') {
      novoD.push({ id: novoId, name: nome, horario });
      setPostosDiurno(novoD);
    }
    if (turno === 'noturno' || turno === 'ambos') {
      novoN.push({ id: novoId, name: nome, horario: turno === 'ambos' ? '17h45 às 06h00' : horario });
      setPostosNoturno(novoN);
    }

    salvarPelotaoStorage(pelotaoAtivoId, { postosDiurno: novoD, postosNoturno: novoN });
    notificar(`Posto "${nome}" criado com sucesso.`);
  };

  const handleAlternarOcultacaoPostoEspecifico = (
    turno: 'diurno' | 'noturno',
    postId: string,
    diaId: string,
    slot: number
  ) => {
    const key = `${turno}_${postId}_${diaId}_p${slot}`;
    const novos = postosOcultados.includes(key)
      ? postosOcultados.filter((item) => item !== key)
      : [...postosOcultados, key];

    setPostosOcultados(novos);
    salvarPelotaoStorage(pelotaoAtivoId, { postosOcultados: novos });
  };

  const handleRemoverOcultacaoEspecifica = (key: string) => {
    const novos = postosOcultados.filter((item) => item !== key);
    setPostosOcultados(novos);
    salvarPelotaoStorage(pelotaoAtivoId, { postosOcultados: novos });
  };

  const handleRestaurarTodosPostosOcultos = () => {
    setPostosOcultados([]);
    salvarPelotaoStorage(pelotaoAtivoId, { postosOcultados: [] });
    notificar('Todas as vagas ocultadas específicas foram restauradas.');
  };

  const handleOcultarSlotPosto = (turno: 'diurno' | 'noturno', postId: string, slot: number) => {
    const key = `${turno}_${postId}_s${slot}`;
    const current = slotsOcultadosPorPosto[pelotaoAtivoId] || [];
    if (!current.includes(key)) {
      const novosSlots = {
        ...slotsOcultadosPorPosto,
        [pelotaoAtivoId]: [...current, key],
      };
      setSlotsOcultadosPorPosto(novosSlots);
      salvarPelotaoStorage(pelotaoAtivoId, { slotsOcultadosPorPosto: novosSlots });
    }
  };

  const handleRestaurarSlotsOcultosGeral = () => {
    const novosSlots = { ...slotsOcultadosPorPosto, [pelotaoAtivoId]: [] };
    setSlotsOcultadosPorPosto(novosSlots);
    salvarPelotaoStorage(pelotaoAtivoId, { slotsOcultadosPorPosto: novosSlots });
    notificar('Todas as vagas/slots ocultados foram restauradas.');
  };

  const handleDefinirCorManualCelula = (fieldKey: string, classeCor: string) => {
    const novos = { ...manualCorOverrides };
    if (!classeCor) {
      delete novos[fieldKey];
    } else {
      novos[fieldKey] = classeCor;
    }
    setManualCorOverrides(novos);
    salvarPelotaoStorage(pelotaoAtivoId, { manualCorOverrides: novos });
  };

  const handleZerarGrade = () => {
    setDialogConfig({
      mode: 'confirm',
      title: 'Zerar Grade da Escala Atual',
      message:
        'Tem certeza que deseja ZERAR a grade da escala atual deste Pelotão?\n\nOs cadastros de Policiais, Equipes e Afastamentos NÃO serão apagados.',
      confirmLabel: 'Zerar Grade',
      danger: true,
      onConfirm: () => {
        setEscalaData({});
        setSelecaoEquipeDias({});
        setManualCorOverrides({});
        salvarPelotaoStorage(pelotaoAtivoId, {
          escalaData: {},
          selecaoEquipeDias: {},
          manualCorOverrides: {},
        });
        notificar('Grade da escala atual zerada.', 'aviso');
      },
    });
  };

  // Equipes Baseline
  const handleSalvarModeloEquipe = (eqSigla: string, keyModelo: string, selectedRE: string) => {
    const novoEquipes = {
      ...equipesCadastradas,
      [eqSigla]: {
        ...(equipesCadastradas[eqSigla] || {}),
        [keyModelo]: selectedRE,
      },
    };
    setEquipesCadastradas(novoEquipes);
    salvarPelotaoStorage(pelotaoAtivoId, { equipesCadastradas: novoEquipes });
  };

  // Afastamentos Actions
  const handleAdicionarAfastamento = (
    categoria: 'ferias' | 'cursos' | 'folgas',
    afastamento: Afastamento
  ) => {
    if (categoria === 'ferias') {
      const novos = [...feriasDados, afastamento];
      setFeriasDados(novos);
      salvarPelotaoStorage(pelotaoAtivoId, { feriasDados: novos });
    } else if (categoria === 'cursos') {
      const novos = [...cursosDados, afastamento];
      setCursosDados(novos);
      salvarPelotaoStorage(pelotaoAtivoId, { cursosDados: novos });
    } else {
      const novos = [...folgasDados, afastamento];
      setFolgasDados(novos);
      salvarPelotaoStorage(pelotaoAtivoId, { folgasDados: novos });
    }
    notificar(`Afastamento de ${afastamento.pm} salvo com sucesso.`);
  };

  const handleRemoverAfastamento = (categoria: 'ferias' | 'cursos' | 'folgas', index: number) => {
    setDialogConfig({
      mode: 'confirm',
      title: 'Remover Afastamento',
      message: 'Deseja realmente excluir este registro de afastamento?',
      confirmLabel: 'Excluir',
      danger: true,
      onConfirm: () => {
        if (categoria === 'ferias') {
          const novos = feriasDados.filter((_, i) => i !== index);
          setFeriasDados(novos);
          salvarPelotaoStorage(pelotaoAtivoId, { feriasDados: novos });
        } else if (categoria === 'cursos') {
          const novos = cursosDados.filter((_, i) => i !== index);
          setCursosDados(novos);
          salvarPelotaoStorage(pelotaoAtivoId, { cursosDados: novos });
        } else {
          const novos = folgasDados.filter((_, i) => i !== index);
          setFolgasDados(novos);
          salvarPelotaoStorage(pelotaoAtivoId, { folgasDados: novos });
        }
        notificar('Registro de afastamento removido.', 'aviso');
      },
    });
  };

  const handleEditarAfastamentoOpen = (categoria: 'ferias' | 'cursos' | 'folgas', index: number) => {
    let af: Afastamento | null = null;
    if (categoria === 'ferias') af = feriasDados[index];
    else if (categoria === 'cursos') af = cursosDados[index];
    else af = folgasDados[index];

    if (af) {
      setModalAfastamentoEditando({
        isOpen: true,
        categoria,
        index,
        afastamento: af,
      });
    }
  };

  const handleEditarAfastamentoSave = (atualizado: Afastamento) => {
    const { categoria, index } = modalAfastamentoEditando;
    if (!categoria || index < 0) return;

    if (categoria === 'ferias') {
      const novos = feriasDados.map((item, i) => (i === index ? atualizado : item));
      setFeriasDados(novos);
      salvarPelotaoStorage(pelotaoAtivoId, { feriasDados: novos });
    } else if (categoria === 'cursos') {
      const novos = cursosDados.map((item, i) => (i === index ? atualizado : item));
      setCursosDados(novos);
      salvarPelotaoStorage(pelotaoAtivoId, { cursosDados: novos });
    } else {
      const novos = folgasDados.map((item, i) => (i === index ? atualizado : item));
      setFolgasDados(novos);
      salvarPelotaoStorage(pelotaoAtivoId, { folgasDados: novos });
    }
    setModalAfastamentoEditando({ isOpen: false, categoria: null, index: -1, afastamento: null });
    notificar('Afastamento atualizado com sucesso.');
  };

  const handleResetarAfastamentosGeral = () => {
    setDialogConfig({
      mode: 'confirm',
      title: 'Resetar Todos os Afastamentos',
      message: 'Deseja realmente limpar TODOS os registros de afastamentos, férias e folgas deste pelotão?',
      confirmLabel: 'Limpar Tudo',
      danger: true,
      onConfirm: () => {
        setFeriasDados([]);
        setCursosDados([]);
        setFolgasDados([]);
        salvarPelotaoStorage(pelotaoAtivoId, {
          feriasDados: [],
          cursosDados: [],
          folgasDados: [],
        });
        notificar('Todos os afastamentos deste pelotão foram limpos.', 'aviso');
      },
    });
  };

  // Justificativas & Permutas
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

  const formatarData = (dataIso: string) => {
    if (!dataIso) return '';
    const partes = dataIso.split('-');
    if (partes.length === 3) return `${partes[2]}/${partes[1]}/${partes[0]}`;
    return dataIso;
  };

  const handleAdicionarJustificativaTroca = (
    pmTitular: string,
    reTitular: string,
    data1: string,
    turno1: 'diurno' | 'noturno',
    pmSubstituto: string,
    reSubstituto: string,
    data2: string,
    turno2: 'diurno' | 'noturno'
  ) => {
    const diaId1 = obterDiaIdPorDataIso(data1);
    const diaId2 = obterDiaIdPorDataIso(data2);

    let chave1: string | null = null;
    let chave2: string | null = null;

    const novaEscala = { ...escalaData };
    const novasCores = { ...manualCorOverrides };

    if (diaId1) {
      const postosList1 = turno1 === 'diurno' ? postosDiurno : postosNoturno;
      postosList1.forEach((p) => {
        for (let slot = 1; slot <= 3; slot++) {
          const fieldKey = `${turno1}_${p.id}_${diaId1}_p${slot}`;
          if (novaEscala[fieldKey] === reTitular) chave1 = fieldKey;
        }
      });
    }

    if (diaId2) {
      const postosList2 = turno2 === 'diurno' ? postosDiurno : postosNoturno;
      postosList2.forEach((p) => {
        for (let slot = 1; slot <= 3; slot++) {
          const fieldKey = `${turno2}_${p.id}_${diaId2}_p${slot}`;
          if (novaEscala[fieldKey] === reSubstituto) chave2 = fieldKey;
        }
      });
    }

    let trocadoComSucesso = false;
    if (chave1 && chave2) {
      novaEscala[chave1] = reSubstituto;
      novaEscala[chave2] = reTitular;
      novasCores[chave1] = 'pm-troca';
      novasCores[chave2] = 'pm-troca';
      trocadoComSucesso = true;
    } else if (chave1) {
      novaEscala[chave1] = reSubstituto;
      novasCores[chave1] = 'pm-troca';
      trocadoComSucesso = true;
    } else if (chave2) {
      novaEscala[chave2] = reTitular;
      novasCores[chave2] = 'pm-troca';
      trocadoComSucesso = true;
    }

    const siglaT1 = turno1 === 'diurno' ? 'D' : 'N';
    const siglaT2 = turno2 === 'diurno' ? 'D' : 'N';
    const dFmt1 = formatarData(data1);
    const dFmt2 = formatarData(data2);

    const novasJustificativas: Justificativa[] = [
      ...alteracoesJustificadas,
      {
        pm: pmTitular,
        rePM: reTitular,
        diaId: diaId2 || undefined,
        dataIso: data2,
        regra: 'troca',
        tipo: `Troca com ${pmSubstituto} (${dFmt2} - ${siglaT2})`,
        inicio: `${dFmt1} (${siglaT1})`,
        termino: `${dFmt2} (${siglaT2})`,
      },
      {
        pm: pmSubstituto,
        rePM: reSubstituto,
        diaId: diaId1 || undefined,
        dataIso: data1,
        regra: 'troca',
        tipo: `Troca com ${pmTitular} (${dFmt1} - ${siglaT1})`,
        inicio: `${dFmt2} (${siglaT2})`,
        termino: `${dFmt1} (${siglaT1})`,
      },
    ];

    setEscalaData(novaEscala);
    setManualCorOverrides(novasCores);
    setAlteracoesJustificadas(novasJustificativas);

    salvarPelotaoStorage(pelotaoAtivoId, {
      escalaData: novaEscala,
      manualCorOverrides: novasCores,
      alteracoesJustificadas: novasJustificativas,
    });

    if (trocadoComSucesso) {
      notificar('Troca processada, invertida na grade da escala e sinalizada em azul!');
    } else {
      notificar(
        'Justificativas salvas, mas os policiais não estavam alocados na grade nos respectivos dias/turnos.',
        'aviso'
      );
    }
  };

  const handleAdicionarJustificativaSimples = (
    pm: string,
    rePM: string,
    regra: RegraJustificativa,
    tipo: string,
    inicio: string
  ) => {
    const isIso = /^\d{4}-\d{2}-\d{2}$/.test(inicio);
    const dataTexto = isIso ? formatarData(inicio) : inicio;
    const diaId = isIso ? obterDiaIdPorDataIso(inicio) || undefined : 'geral';

    const novas: Justificativa[] = [
      ...alteracoesJustificadas,
      {
        pm,
        rePM,
        diaId,
        dataIso: isIso ? inicio : undefined,
        regra,
        tipo,
        inicio: dataTexto,
        termino: dataTexto,
      },
    ];
    setAlteracoesJustificadas(novas);
    salvarPelotaoStorage(pelotaoAtivoId, { alteracoesJustificadas: novas });
    notificar('Justificativa cadastrada e aplicada na escala.');
  };

  const handleRemoverJustificativa = (index: number) => {
    setDialogConfig({
      mode: 'confirm',
      title: 'Remover Justificativa',
      message: 'Deseja realmente remover esta justificativa?',
      confirmLabel: 'Remover',
      danger: true,
      onConfirm: () => {
        const novas = alteracoesJustificadas.filter((_, i) => i !== index);
        setAlteracoesJustificadas(novas);
        salvarPelotaoStorage(pelotaoAtivoId, { alteracoesJustificadas: novas });
        notificar('Justificativa removida.', 'aviso');
      },
    });
  };

  const handleEditarJustificativaOpen = (index: number) => {
    const just = alteracoesJustificadas[index];
    if (just) {
      setModalJustificativaEditando({
        isOpen: true,
        index,
        justificativa: just,
      });
    }
  };

  const handleEditarJustificativaSave = (atualizada: Justificativa) => {
    const { index } = modalJustificativaEditando;
    if (index < 0) return;
    const novas = alteracoesJustificadas.map((item, i) => (i === index ? atualizada : item));
    setAlteracoesJustificadas(novas);
    salvarPelotaoStorage(pelotaoAtivoId, { alteracoesJustificadas: novas });
    setModalJustificativaEditando({ isOpen: false, index: -1, justificativa: null });
    notificar('Justificativa atualizada.');
  };

  const handleAtualizarRegraCategoria = (index: number, novaRegra: RegraJustificativa) => {
    const novas = alteracoesJustificadas.map((item, i) =>
      i === index ? { ...item, regra: novaRegra } : item
    );
    setAlteracoesJustificadas(novas);
    salvarPelotaoStorage(pelotaoAtivoId, { alteracoesJustificadas: novas });
  };

  const handleAtualizarJustificativaTexto = (index: number, novoTexto: string) => {
    const novas = alteracoesJustificadas.map((item, i) =>
      i === index ? { ...item, tipo: novoTexto } : item
    );
    setAlteracoesJustificadas(novas);
    salvarPelotaoStorage(pelotaoAtivoId, { alteracoesJustificadas: novas });
  };

  // Pure helper so auto-detect works synchronously both standalone and during publish
  const calcularNovasSemCep = (
    efetivoAtual: Policial[],
    justificativasAtuais: Justificativa[]
  ): Justificativa[] => {
    const novas: Justificativa[] = [];
    efetivoAtual.forEach((pm) => {
      if (pm.cep === 'nao') {
        const nomeCompleto = `${pm.posto} ${pm.re} ${pm.nome}`;
        const jaExiste = justificativasAtuais.some(
          (a) => (a.rePM === pm.re || a.pm.includes(pm.re)) && a.regra === 'nocep'
        );
        if (!jaExiste) {
          novas.push({
            pm: nomeCompleto,
            rePM: pm.re,
            diaId: 'geral',
            regra: 'nocep',
            tipo: 'Policial sem CEP (Sem Curso de Especialização)',
            inicio: 'Período Integral',
            termino: 'Período Integral',
          });
        }
      }
    });
    return novas;
  };

  const handleDetectarAlteracoesAutomaticas = () => {
    const novas = calcularNovasSemCep(efetivoPM, alteracoesJustificadas);
    if (novas.length > 0) {
      const combinadas = [...alteracoesJustificadas, ...novas];
      setAlteracoesJustificadas(combinadas);
      salvarPelotaoStorage(pelotaoAtivoId, { alteracoesJustificadas: combinadas });
      notificar(`${novas.length} policial(is) sem CEP detectado(s) e adicionado(s) às Justificativas.`);
    } else {
      notificar('Nenhum novo policial sem CEP pendente para inclusão.', 'aviso');
    }
  };

  // Publicar e Arquivar (synchronous snapshot including custom postos, hidden slots, colors, and fresh Sem CEP detections)
  const handlePublicarEscala = () => {
    const pelotaoObj = pelotoes.find((p) => p.id === pelotaoAtivoId);
    const nomePelotao = pelotaoObj ? pelotaoObj.nome : 'Pelotão';
    const nomePadrao = `Escala ${nomePelotao} — ${diasEscala[0]?.date || ''}`;

    setDialogConfig({
      mode: 'prompt',
      title: 'Publicar e Arquivar Escala',
      message: 'Digite um título ou identificação para arquivar esta escala no histórico:',
      defaultValue: nomePadrao,
      placeholder: 'Ex: Escala 1º e 2º Pelotão — 09-Ago',
      confirmLabel: 'Publicar Escala',
      onConfirm: (nomeEscala) => {
        if (!nomeEscala) return;

        const novasSemCep = calcularNovasSemCep(efetivoPM, alteracoesJustificadas);
        const justificativasCompletas =
          novasSemCep.length > 0
            ? [...alteracoesJustificadas, ...novasSemCep]
            : [...alteracoesJustificadas];

        if (novasSemCep.length > 0) {
          setAlteracoesJustificadas(justificativasCompletas);
        }

        const agora = new Date();
        const dataPublicacao =
          agora.toLocaleDateString('pt-BR') +
          ' às ' +
          agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

        const novaEscalaPublicada: EscalaArquivada = {
          id: Date.now(),
          titulo: nomeEscala,
          pelotaoNome: nomePelotao,
          pelotaoId: pelotaoAtivoId,
          periodo: subtituloPeriodo.replace('Período: ', ''),
          dataInicioStr: dataInicioSemana,
          dataPublicacao,
          escalaData: JSON.parse(JSON.stringify(escalaData)),
          selecaoEquipeDias: JSON.parse(JSON.stringify(selecaoEquipeDias)),
          equipesCadastradas: JSON.parse(JSON.stringify(equipesCadastradas)),
          alteracoesJustificadas: JSON.parse(JSON.stringify(justificativasCompletas)),
          postosOcultados: JSON.parse(JSON.stringify(postosOcultados)),
          diasEscala: JSON.parse(JSON.stringify(diasEscala)),
          postosDiurno: JSON.parse(JSON.stringify(postosDiurno)),
          postosNoturno: JSON.parse(JSON.stringify(postosNoturno)),
          slotsOcultados: JSON.parse(JSON.stringify(slotsOcultadosPorPosto[pelotaoAtivoId] || [])),
          manualCorOverrides: JSON.parse(JSON.stringify(manualCorOverrides)),
          efetivoSnapshot: JSON.parse(JSON.stringify(efetivoPM)),
        };

        const novasArquivadas = [novaEscalaPublicada, ...escalasArquivadas];
        setEscalasArquivadas(novasArquivadas);
        salvarPelotaoStorage(pelotaoAtivoId, {
          alteracoesJustificadas: justificativasCompletas,
          escalasArquivadas: novasArquivadas,
        });

        notificar(`Escala "${nomeEscala}" publicada e arquivada com sucesso!`);
        setActiveTab('arquivadas');
      },
    });
  };

  const handleRemoverEscalaArquivada = (index: number) => {
    setDialogConfig({
      mode: 'confirm',
      title: 'Remover Escala Arquivada',
      message: 'Deseja realmente remover esta escala do histórico de arquivadas?',
      confirmLabel: 'Remover',
      danger: true,
      onConfirm: () => {
        const novas = escalasArquivadas.filter((_, i) => i !== index);
        setEscalasArquivadas(novas);
        salvarPelotaoStorage(pelotaoAtivoId, { escalasArquivadas: novas });
        notificar('Escala removida do histórico.', 'aviso');
      },
    });
  };

  const pelotaoAtivoNome =
    pelotoes.find((p) => p.id === pelotaoAtivoId)?.nome || 'Pelotão';

  const pelotoesDisponiveisEfetivo = useMemo(() => {
    const base = ['1º Pelotão', '2º Pelotão', '3º Pelotão', 'TOR'];
    const vistos = new Set(base.map((n) => n.toLowerCase()));
    const extras: string[] = [];

    const adicionarSeNovo = (nomeRaw?: string) => {
      const nome = (nomeRaw || '').trim();
      if (!nome) return;
      const lower = nome.toLowerCase();
      if (lower === 'outros' || vistos.has(lower)) return;
      vistos.add(lower);
      extras.push(nome);
    };

    pelotoes.forEach((pel) => {
      if (pel.id === 'pel1_2' || pel.id === 'pel3') return;
      adicionarSeNovo(pel.nome);
    });

    efetivoPM.forEach((pm) => {
      adicionarSeNovo(pm.pelotao);
    });

    return [...base, ...extras, 'Outros'];
  }, [pelotoes, efetivoPM]);

  return (
    <div className="min-h-screen bg-[#0f1322] text-[#e1e6f0] flex flex-col font-sans select-none antialiased">
      {/* Interface Interativa Principal (oculta na impressão para gerar documento oficial limpo) */}
      <div className="min-h-screen flex flex-col no-print">
        <Header
          pelotoes={pelotoes}
          pelotaoAtivoId={pelotaoAtivoId}
          dataInicioSemana={dataInicioSemana}
          subtituloPeriodo={subtituloPeriodo}
          onTrocarPelotao={handleTrocarPelotao}
          onCadastrarNovoPelotao={handleCadastrarNovoPelotao}
          onAtualizarDataSemana={(data) => setDataInicioSemana(data)}
          onPublicarEscala={handlePublicarEscala}
        />

        <main className="flex-1 p-3 flex flex-col overflow-hidden max-w-full">
          <TabsNavigation
            activeTab={activeTab}
            onChangeTab={(tab) => setActiveTab(tab)}
            onZerarGrade={handleZerarGrade}
          />

          <div className="flex-1 flex gap-3 overflow-hidden min-h-0">
            {activeTab !== 'frequencia' && (
              <SidebarEfetivo
                efetivoPM={efetivoPM}
                pelotoesDisponiveis={pelotoesDisponiveisEfetivo}
                onCadastrarPM={handleCadastrarPM}
                onEditarPM={(pm) => {
                  setPmEditando(pm);
                  setIsModalPMOpen(true);
                }}
                onRemoverPM={handleRemoverPM}
                onRecarregarEfetivo={handleRecarregarEfetivo}
                onNotificar={notificar}
              />
            )}

            <div className="flex-1 bg-[#1b203a] border border-[#2e3559] rounded-lg p-3.5 flex flex-col overflow-hidden shadow-sm">
              {activeTab === 'geral' && (
                <EscalaGeral
                  postosDiurno={postosDiurno}
                  postosNoturno={postosNoturno}
                  diasEscala={diasEscala}
                  efetivoPM={efetivoPM}
                  escalaData={escalaData}
                  selecaoEquipeDias={selecaoEquipeDias}
                  manualCorOverrides={manualCorOverrides}
                  alteracoesJustificadas={alteracoesJustificadas}
                  feriasDados={feriasDados}
                  cursosDados={cursosDados}
                  folgasDados={folgasDados}
                  postosOcultados={postosOcultados}
                  slotsOcultadosPorPosto={slotsOcultadosPorPosto}
                  pelotaoAtivoId={pelotaoAtivoId}
                  onSelectServico={handleSelectServico}
                  onSelecionarEquipeNoDia={handleSelecionarEquipeNoDia}
                  onAtualizarPosto={handleAtualizarPosto}
                  onExcluirPosto={handleExcluirPosto}
                  onAlternarOcultacaoPostoEspecifico={handleAlternarOcultacaoPostoEspecifico}
                  onRemoverOcultacaoEspecifica={handleRemoverOcultacaoEspecifica}
                  onRestaurarTodosPostosOcultos={handleRestaurarTodosPostosOcultos}
                  onOcultarSlotPosto={handleOcultarSlotPosto}
                  onRestaurarSlotsOcultosGeral={handleRestaurarSlotsOcultosGeral}
                  onDefinirCorManualCelula={handleDefinirCorManualCelula}
                  onAbrirModalLupa={abrirModalLupa}
                  onAbrirModalCriarPosto={() => setIsModalCriarPostoOpen(true)}
                />
              )}

              {activeTab === 'equipes' && (
                <ConfigurarEquipes
                  postosDiurno={postosDiurno}
                  postosNoturno={postosNoturno}
                  efetivoPM={efetivoPM}
                  equipesCadastradas={equipesCadastradas}
                  onSalvarModeloEquipe={handleSalvarModeloEquipe}
                  onAtualizarPosto={handleAtualizarPosto}
                  onExcluirPosto={handleExcluirPosto}
                  onAbrirModalLupa={abrirModalLupa}
                />
              )}

              {activeTab === 'alteracoes' && (
                <AfastamentosTab
                  efetivoPM={efetivoPM}
                  feriasDados={feriasDados}
                  cursosDados={cursosDados}
                  folgasDados={folgasDados}
                  onAdicionarAfastamento={handleAdicionarAfastamento}
                  onEditarAfastamento={handleEditarAfastamentoOpen}
                  onRemoverAfastamento={handleRemoverAfastamento}
                  onResetarAfastamentosGeral={handleResetarAfastamentosGeral}
                  onNotificar={notificar}
                />
              )}

              {activeTab === 'justificativas' && (
                <JustificativasTab
                  efetivoPM={efetivoPM}
                  diasEscala={diasEscala}
                  postosDiurno={postosDiurno}
                  postosNoturno={postosNoturno}
                  escalaData={escalaData}
                  alteracoesJustificadas={alteracoesJustificadas}
                  onAdicionarJustificativaTroca={handleAdicionarJustificativaTroca}
                  onAdicionarJustificativaSimples={handleAdicionarJustificativaSimples}
                  onEditarJustificativa={handleEditarJustificativaOpen}
                  onRemoverJustificativa={handleRemoverJustificativa}
                  onAtualizarRegraCategoria={handleAtualizarRegraCategoria}
                  onAtualizarJustificativaTexto={handleAtualizarJustificativaTexto}
                  onDetectarAlteracoesAutomaticas={handleDetectarAlteracoesAutomaticas}
                  onAbrirModalLupa={abrirModalLupa}
                  onNotificar={notificar}
                />
              )}

              {activeTab === 'arquivadas' && (
                <EscalasArquivadasTab
                  escalasArquivadas={escalasArquivadas}
                  onVisualizarEscala={(esc) => setEscalaVisualizando(esc)}
                  onRemoverEscala={handleRemoverEscalaArquivada}
                />
              )}

              {activeTab === 'frequencia' && (
                <ControleFrequenciaTab onNotificar={notificar} />
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Documento Oficial de Impressão para a Escala Ativa (somente quando não está visualizando uma arquivada) */}
      {!escalaVisualizando && (
        <div className="print-only p-2 bg-white text-slate-900">
          <DocumentoEscalaImpressao
            titulo={`Escala Operacional — ${pelotaoAtivoNome}`}
            pelotaoNome={pelotaoAtivoNome}
            periodo={subtituloPeriodo.replace('Período: ', '')}
            diasEscala={diasEscala}
            postosDiurno={postosDiurno}
            postosNoturno={postosNoturno}
            efetivoPM={efetivoPM}
            escalaData={escalaData}
            selecaoEquipeDias={selecaoEquipeDias}
            equipesCadastradas={equipesCadastradas}
            alteracoesJustificadas={alteracoesJustificadas}
            postosOcultados={postosOcultados}
            slotsOcultados={slotsOcultadosPorPosto[pelotaoAtivoId] || []}
            manualCorOverrides={manualCorOverrides}
          />
        </div>
      )}

      {/* Modais Globais */}
      <ModalEditarPM
        isOpen={isModalPMOpen}
        pm={pmEditando}
        efetivoPM={efetivoPM}
        pelotoesDisponiveis={pelotoesDisponiveisEfetivo}
        onClose={() => setIsModalPMOpen(false)}
        onSave={handleEditarPMSave}
      />

      <ModalLupaPesquisa
        isOpen={modalLupaState.isOpen}
        targetFieldTitle={modalLupaState.titulo}
        efetivoPM={efetivoPM}
        onClose={() => setModalLupaState({ isOpen: false, titulo: '', onSelect: null })}
        onSelectPM={(re) => {
          if (modalLupaState.onSelect) {
            modalLupaState.onSelect(re);
          }
        }}
      />

      <ModalCriarPosto
        isOpen={isModalCriarPostoOpen}
        onClose={() => setIsModalCriarPostoOpen(false)}
        onSave={handleSalvarNovoPosto}
      />

      <ModalEditarAfastamento
        isOpen={modalAfastamentoEditando.isOpen}
        categoria={modalAfastamentoEditando.categoria}
        afastamento={modalAfastamentoEditando.afastamento}
        onClose={() =>
          setModalAfastamentoEditando({ isOpen: false, categoria: null, index: -1, afastamento: null })
        }
        onSave={handleEditarAfastamentoSave}
      />

      <ModalEditarJustificativa
        isOpen={modalJustificativaEditando.isOpen}
        justificativa={modalJustificativaEditando.justificativa}
        onClose={() =>
          setModalJustificativaEditando({ isOpen: false, index: -1, justificativa: null })
        }
        onSave={handleEditarJustificativaSave}
      />

      <ModalVisualizarEscala
        isOpen={!!escalaVisualizando}
        escala={escalaVisualizando}
        efetivoPM={efetivoPM}
        postosDiurno={
          escalaVisualizando?.pelotaoId === 'pel3' ? postosDiurnoPel3_default : postosDiurnoPel1_2_default
        }
        postosNoturno={
          escalaVisualizando?.pelotaoId === 'pel3' ? postosNoturnoPel3_default : postosNoturnoPel1_2_default
        }
        onClose={() => setEscalaVisualizando(null)}
      />

      <ModalDialogo config={dialogConfig} onClose={() => setDialogConfig(null)} />

      {/* Notificação Toast (substitui alert nativo) */}
      {toast && (
        <div
          key={toast.id}
          className={`fixed bottom-4 right-4 z-[70] max-w-md px-3.5 py-2.5 rounded-lg border shadow-2xl flex items-center gap-2.5 text-xs font-medium no-print animate-in fade-in slide-in-from-bottom-2 duration-150 ${
            toast.tipo === 'erro'
              ? 'bg-red-950/95 border-red-600/80 text-red-100'
              : toast.tipo === 'aviso'
              ? 'bg-amber-950/95 border-amber-500/80 text-amber-100'
              : 'bg-emerald-950/95 border-emerald-500/80 text-emerald-100'
          }`}
        >
          {toast.tipo === 'erro' ? (
            <XCircle className="w-4 h-4 text-red-400 shrink-0" />
          ) : toast.tipo === 'aviso' ? (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="flex-1 leading-snug">{toast.mensagem}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-300 hover:text-white p-0.5 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
