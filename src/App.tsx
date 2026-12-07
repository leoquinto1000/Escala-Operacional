import React, { useState, useEffect, useCallback } from 'react';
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

import { ModalEditarPM } from './components/ModalEditarPM';
import { ModalLupaPesquisa } from './components/ModalLupaPesquisa';
import { ModalCriarPosto } from './components/ModalCriarPosto';
import { ModalEditarAfastamento } from './components/ModalEditarAfastamento';
import { ModalEditarJustificativa } from './components/ModalEditarJustificativa';
import { ModalVisualizarEscala } from './components/ModalVisualizarEscala';

export default function App() {
  // Global states
  const [activeTab, setActiveTab] = useState<TabType>('geral');
  const [efetivoPM, setEfetivoPM] = useState<Policial[]>(() => {
    try {
      const salvos = localStorage.getItem('bprv_efetivo_compartilhado');
      if (salvos) {
        const parsed = JSON.parse(salvos);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return efetivoPadraoGeral;
  });

  const [pelotoes, setPelotoes] = useState<Pelotao[]>(() => {
    try {
      const salvos = localStorage.getItem('bprv_lista_pelotoes_v3');
      if (salvos) {
        const parsed = JSON.parse(salvos);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return listaPelotoesPadrao;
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

  // Modals state
  const [pmEditando, setPmEditando] = useState<Policial | null>(null);
  const [isModalPMOpen, setIsModalPMOpen] = useState(false);

  const [modalLupaState, setModalLupaState] = useState<{
    isOpen: boolean;
    fieldKey: string;
    titulo: string;
  }>({
    isOpen: false,
    fieldKey: '',
    titulo: '',
  });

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

  // Generate 7 days from Sunday
  const recalcularDiasSemana = useCallback((dataStr: string) => {
    if (!dataStr) return;
    localStorage.setItem('bprv_data_inicio', dataStr);

    const partes = dataStr.split('-');
    if (partes.length !== 3) return;
    const dataInicio = new Date(parseInt(partes[0], 10), parseInt(partes[1], 10) - 1, parseInt(partes[2], 10));

    const diasSemanaNome = ['DOMINGO', 'SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO'];
    const mesesNome = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const idsDias = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];

    const novosDias: DiaEscala[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(dataInicio);
      d.setDate(dataInicio.getDate() + i);

      const diaNum = String(d.getDate()).padStart(2, '0');
      const mesNome = mesesNome[d.getMonth()];
      const anoF = d.getFullYear();
      const mesNum = String(d.getMonth() + 1).padStart(2, '0');

      novosDias.push({
        id: idsDias[i],
        label: diasSemanaNome[i],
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
      setFeriasDados(JSON.parse(localStorage.getItem(`bprv_${pId}_ferias`)) || []);
      setCursosDados(JSON.parse(localStorage.getItem(`bprv_${pId}_cursos`)) || []);
      setFolgasDados(JSON.parse(localStorage.getItem(`bprv_${pId}_folgas`)) || []);
      setAlteracoesJustificadas(JSON.parse(localStorage.getItem(`bprv_${pId}_alteracoes_v6`)) || []);
      setEscalaData(JSON.parse(localStorage.getItem(`bprv_${pId}_escala`)) || {});
      setEquipesCadastradas(
        JSON.parse(localStorage.getItem(`bprv_${pId}_equipes`)) || { A: {}, B: {}, C: {}, D: {} }
      );
      setSelecaoEquipeDias(JSON.parse(localStorage.getItem(`bprv_${pId}_selecao_dias`)) || {});
      setEscalasArquivadas(JSON.parse(localStorage.getItem(`bprv_${pId}_arquivadas`)) || []);
      setPostosOcultados(
        Array.from(new Set(JSON.parse(localStorage.getItem(`bprv_${pId}_ocultados_seletivo_v2`)) || []))
      );
      setManualCorOverrides(JSON.parse(localStorage.getItem(`bprv_${pId}_manual_cores`)) || {});
      setSlotsOcultadosPorPosto(JSON.parse(localStorage.getItem(`bprv_${pId}_slots_removidos`)) || {});

      if (pId === 'pel3') {
        setPostosDiurno(
          JSON.parse(localStorage.getItem(`bprv_${pId}_postos_diurno`)) ||
            JSON.parse(JSON.stringify(postosDiurnoPel3_default))
        );
        setPostosNoturno(
          JSON.parse(localStorage.getItem(`bprv_${pId}_postos_noturno`)) ||
            JSON.parse(JSON.stringify(postosNoturnoPel3_default))
        );
      } else {
        setPostosDiurno(
          JSON.parse(localStorage.getItem(`bprv_${pId}_postos_diurno`)) ||
            JSON.parse(JSON.stringify(postosDiurnoPel1_2_default))
        );
        setPostosNoturno(
          JSON.parse(localStorage.getItem(`bprv_${pId}_postos_noturno`)) ||
            JSON.parse(JSON.stringify(postosNoturnoPel1_2_default))
        );
      }
    } catch (e) {
      console.error('Erro ao ler dados do pelotão', e);
    }
  }, []);

  // Initial Boot
  useEffect(() => {
    recalcularDiasSemana(dataInicioSemana);
    carregarDadosDoPelotao(pelotaoAtivoId);
  }, [recalcularDiasSemana, carregarDadosDoPelotao, dataInicioSemana, pelotaoAtivoId]);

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
    carregarDadosDoPelotao(novoId);
  };

  const handleCadastrarNovoPelotao = () => {
    const nomeNovo = prompt('Digite a identificação do novo Pelotão / Local de Trabalho:', '4º Pelotão');
    if (nomeNovo && nomeNovo.trim()) {
      const novoId = 'pel_' + Date.now();
      const novaLista = [...pelotoes, { id: novoId, nome: nomeNovo.trim() }];
      setPelotoes(novaLista);
      localStorage.setItem('bprv_lista_pelotoes_v3', JSON.stringify(novaLista));
      handleTrocarPelotao(novoId);
    }
  };

  // Efetivo Actions
  const handleCadastrarPM = (novoPM: Policial) => {
    const novoEfetivo = [...efetivoPM, novoPM];
    setEfetivoPM(novoEfetivo);
    localStorage.setItem('bprv_efetivo_compartilhado', JSON.stringify(novoEfetivo));
  };

  const handleEditarPMSave = (pmAtualizado: Policial, reAntigo: string) => {
    const novoEfetivo = efetivoPM.map((p) => (p.re === reAntigo ? pmAtualizado : p));
    setEfetivoPM(novoEfetivo);
    localStorage.setItem('bprv_efetivo_compartilhado', JSON.stringify(novoEfetivo));

    if (reAntigo !== pmAtualizado.re) {
      const novaEscala = { ...escalaData };
      for (const key in novaEscala) {
        if (novaEscala[key] === reAntigo) {
          novaEscala[key] = pmAtualizado.re;
        }
      }
      setEscalaData(novaEscala);
      salvarPelotaoStorage(pelotaoAtivoId, { escalaData: novaEscala });
    }
    setIsModalPMOpen(false);
  };

  const handleRemoverPM = (re: string) => {
    const novoEfetivo = efetivoPM.filter((p) => p.re !== re);
    setEfetivoPM(novoEfetivo);
    localStorage.setItem('bprv_efetivo_compartilhado', JSON.stringify(novoEfetivo));
  };

  const handleRecarregarEfetivo = () => {
    setEfetivoPM(efetivoPadraoGeral);
    localStorage.setItem('bprv_efetivo_compartilhado', JSON.stringify(efetivoPadraoGeral));
    alert(`Lista com ${efetivoPadraoGeral.length} policiais restaurada com sucesso!`);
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
    turno: 'diurno' | 'noturno',
    id: string,
    campo: 'name' | 'horario',
    valor: string
  ) => {
    if (turno === 'diurno') {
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
    if (confirm('Deseja realmente excluir esta função / posto de serviço de ambos os turnos?')) {
      const novosD = postosDiurno.filter((p) => p.id !== pId);
      const novosN = postosNoturno.filter((p) => p.id !== pId);
      setPostosDiurno(novosD);
      setPostosNoturno(novosN);
      salvarPelotaoStorage(pelotaoAtivoId, { postosDiurno: novosD, postosNoturno: novosN });
    }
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
    alert('Todas as vagas/slots ocultados foram restauradas!');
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
    if (
      confirm(
        'Tem certeza que deseja ZERAR a grade da escala atual deste Pelotão?\n\nOs cadastros de Policiais, Equipes e Afastamentos NÃO serão apagados.'
      )
    ) {
      setEscalaData({});
      setSelecaoEquipeDias({});
      setManualCorOverrides({});
      salvarPelotaoStorage(pelotaoAtivoId, {
        escalaData: {},
        selecaoEquipeDias: {},
        manualCorOverrides: {},
      });
    }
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
  };

  const handleRemoverAfastamento = (categoria: 'ferias' | 'cursos' | 'folgas', index: number) => {
    if (confirm('Deseja realmente excluir este registro de afastamento?')) {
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
    }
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
  };

  const handleResetarAfastamentosGeral = () => {
    if (
      confirm('Deseja realmente limpar TODOS os registros de afastamentos, férias e folgas deste pelotão?')
    ) {
      setFeriasDados([]);
      setCursosDados([]);
      setFolgasDados([]);
      salvarPelotaoStorage(pelotaoAtivoId, {
        feriasDados: [],
        cursosDados: [],
        folgasDados: [],
      });
    }
  };

  // Justificativas & Permutas
  const obterDiaIdPorDataIso = (dataIso: string) => {
    if (!dataIso) return null;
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

    const novasJustificativas = [
      ...alteracoesJustificadas,
      {
        pm: pmTitular,
        rePM: reTitular,
        regra: 'troca' as RegraJustificativa,
        tipo: `Troca com ${pmSubstituto} (${dFmt2} - ${siglaT2})`,
        inicio: `${dFmt1} (${siglaT1})`,
        termino: `${dFmt2} (${siglaT2})`,
      },
      {
        pm: pmSubstituto,
        rePM: reSubstituto,
        regra: 'troca' as RegraJustificativa,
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
      alert('Troca de serviço processada, invertida na grade da escala e sinalizada com borda azul!');
    } else {
      alert('Justificativas salvas, mas os policiais não foram localizados nos respectivos turnos/dias.');
    }
  };

  const handleAdicionarJustificativaSimples = (
    pm: string,
    rePM: string,
    regra: RegraJustificativa,
    tipo: string,
    inicio: string
  ) => {
    const dataTexto = inicio.includes('-') ? formatarData(inicio) : inicio;
    const novas = [
      ...alteracoesJustificadas,
      {
        pm,
        rePM,
        regra,
        tipo,
        inicio: dataTexto,
        termino: dataTexto,
      },
    ];
    setAlteracoesJustificadas(novas);
    salvarPelotaoStorage(pelotaoAtivoId, { alteracoesJustificadas: novas });
    alert('Justificativa cadastrada com sucesso!');
  };

  const handleRemoverJustificativa = (index: number) => {
    if (confirm('Deseja realmente remover esta justificativa?')) {
      const novas = alteracoesJustificadas.filter((_, i) => i !== index);
      setAlteracoesJustificadas(novas);
      salvarPelotaoStorage(pelotaoAtivoId, { alteracoesJustificadas: novas });
    }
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

  const handleDetectarAlteracoesAutomaticas = () => {
    const novas: Justificativa[] = [];
    efetivoPM.forEach((pm) => {
      if (pm.cep === 'nao') {
        const nomeCompleto = `${pm.posto} ${pm.re} ${pm.nome}`;
        const jaExiste = alteracoesJustificadas.some(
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

    if (novas.length > 0) {
      const combinadas = [...alteracoesJustificadas, ...novas];
      setAlteracoesJustificadas(combinadas);
      salvarPelotaoStorage(pelotaoAtivoId, { alteracoesJustificadas: combinadas });
      alert(`${novas.length} policial(is) sem CEP detectado(s) e adicionado(s) às Justificativas!`);
    } else {
      alert('Nenhum novo policial sem CEP pendente para inclusão.');
    }
  };

  // Publicar e Arquivar
  const handlePublicarEscala = () => {
    handleDetectarAlteracoesAutomaticas();
    const pelotaoObj = pelotoes.find((p) => p.id === pelotaoAtivoId);
    const nomePelotao = pelotaoObj ? pelotaoObj.nome : 'Pelotão';
    const nomePadrao = `Escala ${nomePelotao} — ${diasEscala[0]?.date || ''}`;

    const nomeEscala = prompt('Digite um título/identificação para esta escala:', nomePadrao);
    if (!nomeEscala || !nomeEscala.trim()) return;

    const agora = new Date();
    const dataPublicacao =
      agora.toLocaleDateString('pt-BR') +
      ' às ' +
      agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const novaEscalaPublicada: EscalaArquivada = {
      id: Date.now(),
      titulo: nomeEscala.trim(),
      pelotaoNome: nomePelotao,
      pelotaoId: pelotaoAtivoId,
      periodo: subtituloPeriodo.replace('Período: ', ''),
      dataInicioStr: dataInicioSemana,
      dataPublicacao,
      escalaData: JSON.parse(JSON.stringify(escalaData)),
      selecaoEquipeDias: JSON.parse(JSON.stringify(selecaoEquipeDias)),
      equipesCadastradas: JSON.parse(JSON.stringify(equipesCadastradas)),
      alteracoesJustificadas: JSON.parse(JSON.stringify(alteracoesJustificadas)),
      postosOcultados: JSON.parse(JSON.stringify(postosOcultados)),
      diasEscala: JSON.parse(JSON.stringify(diasEscala)),
    };

    const novasArquivadas = [novaEscalaPublicada, ...escalasArquivadas];
    setEscalasArquivadas(novasArquivadas);
    salvarPelotaoStorage(pelotaoAtivoId, { escalasArquivadas: novasArquivadas });

    alert(`Escala "${nomeEscala}" publicada e salva no histórico com sucesso!`);
    setActiveTab('arquivadas');
  };

  const handleRemoverEscalaArquivada = (index: number) => {
    if (confirm('Deseja realmente remover esta escala do histórico de arquivadas?')) {
      const novas = escalasArquivadas.filter((_, i) => i !== index);
      setEscalasArquivadas(novas);
      salvarPelotaoStorage(pelotaoAtivoId, { escalasArquivadas: novas });
    }
  };

  // Lupa modal selection
  const handleSelectPMLupa = (re: string) => {
    const key = modalLupaState.fieldKey;
    if (!key) return;

    if (key.startsWith('eq_')) {
      // Format: eq_A_diurno_cgp_p1
      const partes = key.split('_');
      const sigla = partes[1];
      const keyModelo = `${partes[2]}_${partes[3]}_${partes[4]}`;
      handleSalvarModeloEquipe(sigla, keyModelo, re);
    } else if (key === 'justificativa_pm1') {
      const pmObj = efetivoPM.find((p) => p.re === re);
      // handled via event or ref if needed
    } else {
      handleSelectServico(key, re);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f1322] text-[#e1e6f0] flex flex-col font-sans select-none antialiased">
      {/* Header Superior */}
      <Header
        pelotoes={pelotoes}
        pelotaoAtivoId={pelotaoAtivoId}
        dataInicioSemana={dataInicioSemana}
        subtituloPeriodo={subtituloPeriodo}
        onTrocarPelotao={handleTrocarPelotao}
        onCadastrarNovoPelotao={handleCadastrarNovoPelotao}
        onAtualizarDataSemana={(data) => {
          setDataInicioSemana(data);
          recalcularDiasSemana(data);
        }}
        onPublicarEscala={handlePublicarEscala}
      />

      {/* Conteúdo Principal */}
      <main className="flex-1 p-3 flex flex-col overflow-hidden max-w-full">
        {/* Navegação por Abas */}
        <TabsNavigation
          activeTab={activeTab}
          onChangeTab={(tab) => setActiveTab(tab)}
          onZerarGrade={handleZerarGrade}
        />

        {/* Layout da Aplicação: Sidebar de Efetivo + Área Central */}
        <div className="flex-1 flex gap-3 overflow-hidden min-h-0">
          {/* Sidebar de Efetivo Geral */}
          <div className="no-print">
            <SidebarEfetivo
              efetivoPM={efetivoPM}
              onCadastrarPM={handleCadastrarPM}
              onEditarPM={(pm) => {
                setPmEditando(pm);
                setIsModalPMOpen(true);
              }}
              onRemoverPM={handleRemoverPM}
              onRecarregarEfetivo={handleRecarregarEfetivo}
            />
          </div>

          {/* Painel Central das Abas */}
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
                onAbrirModalLupa={(fieldKey, titulo) =>
                  setModalLupaState({ isOpen: true, fieldKey, titulo })
                }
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
                onAbrirModalLupa={(fieldKey, titulo) =>
                  setModalLupaState({ isOpen: true, fieldKey, titulo })
                }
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
                onAbrirModalLupa={(fieldKey, titulo) =>
                  setModalLupaState({ isOpen: true, fieldKey, titulo })
                }
              />
            )}

            {activeTab === 'arquivadas' && (
              <EscalasArquivadasTab
                escalasArquivadas={escalasArquivadas}
                onVisualizarEscala={(esc) => setEscalaVisualizando(esc)}
                onRemoverEscala={handleRemoverEscalaArquivada}
              />
            )}
          </div>
        </div>
      </main>

      {/* Modais Globais */}
      <ModalEditarPM
        isOpen={isModalPMOpen}
        pm={pmEditando}
        onClose={() => setIsModalPMOpen(false)}
        onSave={handleEditarPMSave}
      />

      <ModalLupaPesquisa
        isOpen={modalLupaState.isOpen}
        targetFieldTitle={modalLupaState.titulo}
        efetivoPM={efetivoPM}
        onClose={() => setModalLupaState({ isOpen: false, fieldKey: '', titulo: '' })}
        onSelectPM={handleSelectPMLupa}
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
    </div>
  );
}
