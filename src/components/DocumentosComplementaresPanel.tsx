import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Building2,
  CalendarOff,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AvaliacaoFolgaAdm,
  AvaliacaoItemOS,
  CodigoFrequencia,
  DiariaSipaRegistro,
  FolgaAdmItem,
  LinhaFrequenciaMensal,
  OrdemServicoItem,
  OrdemServicoTipoEvento,
  StatusAprovacaoOS,
  TipoFolgaAdm,
} from '../types/frequencia';
import {
  chaveReSemZeros,
  CODIGOS_DISPONIVEIS,
  formatarDataBr,
  MESES_ABREV,
  MESES_NOMES,
  parseIsoDate,
} from '../utils/frequenciaEngine';

interface DocumentosComplementaresPanelProps {
  mes: number;
  ano: number;
  linhasPreviaBase: LinhaFrequenciaMensal[];
  diariasSipa: DiariaSipaRegistro[];
  carregandoSipa: boolean;
  onImportarSipa: (files: FileList | null) => void;
  onAdicionarSipaManual: (params: {
    linha: LinhaFrequenciaMensal;
    dataIso: string;
    destino: string;
    motivo: string;
  }) => void;
  onRemoverRegistroSipa: (id: string) => void;
  onLimparSipa: () => void;
  itensOS: OrdemServicoItem[];
  avaliacoesOS: AvaliacaoItemOS[];
  carregandoOS: boolean;
  codigosOverrideOS: Record<string, CodigoFrequencia>;
  onAlterarCodigoOverrideOS: (chaveOverride: string, codigo: CodigoFrequencia | undefined) => void;
  diasOverrideOS: Record<string, number>;
  onAlterarDiasOverrideOS: (itemId: string, qtdDias: number | undefined) => void;
  onImportarOS: (files: FileList | null) => void;
  onAdicionarOsManual: (item: OrdemServicoItem, aprovarImediatamente: boolean) => void;
  onDecidirItemOS: (itemId: string, decisao: StatusAprovacaoOS) => void;
  onAprovarTodasPendentesOS: () => void;
  onRemoverArquivoOS: (arquivoNome: string) => void;
  onLimparOS: () => void;
  itensFolgasAdm: FolgaAdmItem[];
  avaliacoesFolgasAdm: AvaliacaoFolgaAdm[];
  carregandoFolgasAdm: boolean;
  codigosOverrideFolgasAdm: Record<string, CodigoFrequencia>;
  onAlterarCodigoOverrideFolgaAdm: (
    chaveOverride: string,
    codigo: CodigoFrequencia | undefined
  ) => void;
  onImportarFolgasAdm: (files: FileList | null) => void;
  onAdicionarFolgaAdmManual: (item: FolgaAdmItem, aprovarImediatamente: boolean) => void;
  onDecidirFolgaAdm: (itemId: string, decisao: StatusAprovacaoOS) => void;
  onAprovarTodasPendentesFolgasAdm: () => void;
  onRemoverArquivoFolgasAdm: (arquivoNome: string) => void;
  onLimparFolgasAdm: () => void;
  onFocarPoliciaisNaPrevia: (reBases: string[], label: string) => void;
}

const LABEL_TIPO_OS: Record<OrdemServicoTipoEvento, { label: string; cor: string }> = {
  TROCA: { label: 'Troca', cor: 'bg-sky-950/80 text-sky-300 border-sky-700/60' },
  INVERSAO: { label: 'Inversão', cor: 'bg-indigo-950/80 text-indigo-300 border-indigo-700/60' },
  ADEQUACAO_TROCA_DIA: {
    label: 'Adequação',
    cor: 'bg-amber-950/80 text-amber-300 border-amber-700/60',
  },
  SERVICO_ESCALA: {
    label: 'Serviço / Extra',
    cor: 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60',
  },
  FOLGA_DISPENSA: {
    label: 'Folga / Dispensa',
    cor: 'bg-purple-950/80 text-purple-300 border-purple-700/60',
  },
  DS: { label: 'DS', cor: 'bg-yellow-950/80 text-yellow-300 border-yellow-700/60' },
  CONVALESCENCA: {
    label: 'Convalescença',
    cor: 'bg-yellow-950/80 text-yellow-300 border-yellow-700/60',
  },
  LUTO: { label: 'Luto', cor: 'bg-yellow-950/80 text-yellow-300 border-yellow-700/60' },
  SOBRESTAMENTO_SERVICO: {
    label: 'Sobrestamento',
    cor: 'bg-orange-950/80 text-orange-300 border-orange-700/60',
  },
  ADIDO_EXCLUSAO_MOTORISTA: {
    label: 'Adido / Exclusão',
    cor: 'bg-red-950/80 text-red-300 border-red-700/60',
  },
  INFORMATIVO: { label: 'Informativo', cor: 'bg-slate-800/80 text-slate-300 border-slate-700' },
};

function formatarDelta(n: number): string {
  if (n > 0) return `+${n}`;
  return String(n);
}

type AbaDocumentos = 'dd' | 'os' | 'folgas';
type FiltroStatusOS = 'todos' | 'trocas' | 'pendente' | 'aprovada' | 'conferencia' | 'recusada';
type FiltroStatusFolga = 'todos' | 'integral' | 'meio' | 'pendente' | 'aprovada' | 'recusada';

export const DocumentosComplementaresPanel: React.FC<DocumentosComplementaresPanelProps> = ({
  mes,
  ano,
  linhasPreviaBase,
  diariasSipa,
  carregandoSipa,
  onImportarSipa,
  onAdicionarSipaManual,
  onRemoverRegistroSipa,
  onLimparSipa,
  itensOS,
  avaliacoesOS,
  carregandoOS,
  codigosOverrideOS,
  onAlterarCodigoOverrideOS,
  diasOverrideOS,
  onAlterarDiasOverrideOS,
  onImportarOS,
  onAdicionarOsManual,
  onDecidirItemOS,
  onAprovarTodasPendentesOS,
  onRemoverArquivoOS,
  onLimparOS,
  itensFolgasAdm,
  avaliacoesFolgasAdm,
  carregandoFolgasAdm,
  codigosOverrideFolgasAdm,
  onAlterarCodigoOverrideFolgaAdm,
  onImportarFolgasAdm,
  onAdicionarFolgaAdmManual,
  onDecidirFolgaAdm,
  onAprovarTodasPendentesFolgasAdm,
  onRemoverArquivoFolgasAdm,
  onLimparFolgasAdm,
  onFocarPoliciaisNaPrevia,
}) => {
  const inputSipaRef = useRef<HTMLInputElement | null>(null);
  const inputOsRef = useRef<HTMLInputElement | null>(null);
  const inputFolgasRef = useRef<HTMLInputElement | null>(null);

  const [aberto, setAberto] = useState(true);
  const [abaAtiva, setAbaAtiva] = useState<AbaDocumentos>('os');
  const [buscaDD, setBuscaDD] = useState('');
  const [buscaOS, setBuscaOS] = useState('');
  const [filtroStatusOS, setFiltroStatusOS] = useState<FiltroStatusOS>('todos');
  const [buscaFolgas, setBuscaFolgas] = useState('');
  const [filtroStatusFolga, setFiltroStatusFolga] = useState<FiltroStatusFolga>('todos');

  // Formulário rápido: Inserir DD manual (somente policiais da prévia editável)
  const [formDdAberto, setFormDdAberto] = useState(false);
  const [ddPmReBase, setDdPmReBase] = useState('');
  const [ddDataIso, setDdDataIso] = useState(
    () => `${ano}-${String(mes).padStart(2, '0')}-01`
  );
  const [ddDestino, setDdDestino] = useState('');
  const [ddMotivo, setDdMotivo] = useState('');

  // Formulário rápido: Inserir Troca / Alteração de OS manual (somente policiais da prévia editável)
  const [formOsAberto, setFormOsAberto] = useState(false);
  const [osTipoManual, setOsTipoManual] = useState<'TROCA' | 'ALTERACAO_DIA'>('TROCA');
  const [osNumeroManual, setOsNumeroManual] = useState('OS-MANUAL');
  const [osPmAReBase, setOsPmAReBase] = useState('');
  const [osPmBReBase, setOsPmBReBase] = useState('');
  const [osData1, setOsData1] = useState(
    () => `${ano}-${String(mes).padStart(2, '0')}-01`
  );
  const [osData2, setOsData2] = useState('');
  const [osQtdDiasManual, setOsQtdDiasManual] = useState(1);
  const [osCodigoManual, setOsCodigoManual] = useState<CodigoFrequencia>('2');
  const [osObsManual, setOsObsManual] = useState('');

  // Formulário rápido: Inserir Folga ADM manual (somente policiais da prévia editável)
  const [formFolgaAberto, setFormFolgaAberto] = useState(false);
  const [folgaPmReBase, setFolgaPmReBase] = useState('');
  const [folgaDataIso, setFolgaDataIso] = useState(
    () => `${ano}-${String(mes).padStart(2, '0')}-01`
  );
  const [folgaTipoManual, setFolgaTipoManual] = useState<TipoFolgaAdm>('INTEGRAL');
  const [folgaHorarioManual, setFolgaHorarioManual] = useState('08h às 13h');
  const [folgaMotivoManual, setFolgaMotivoManual] = useState('');

  const dataPadraoMes = `${ano}-${String(mes).padStart(2, '0')}-01`;

  // Mapa estrito dos policiais presentes na Prévia Editável (indexado também sem zeros à esquerda)
  const { efetivoPorReBase, efetivoPorSemZeros } = useMemo(() => {
    const porReBase = new Map<string, LinhaFrequenciaMensal>();
    const porSemZeros = new Map<string, LinhaFrequenciaMensal>();
    for (const l of linhasPreviaBase) {
      porReBase.set(l.reBase, l);
      porSemZeros.set(chaveReSemZeros(l.reBase), l);
    }
    return { efetivoPorReBase: porReBase, efetivoPorSemZeros: porSemZeros };
  }, [linhasPreviaBase]);

  // DD (SIPA): retorna ESTRITAMENTE somente policiais presentes na Prévia Editável e no mês ativo
  const sipaDaPrevia = useMemo(() => {
    const lista: Array<{ reg: DiariaSipaRegistro; linha: LinhaFrequenciaMensal; dia: number; codigoAntes: CodigoFrequencia }> = [];
    for (const reg of diariasSipa) {
      const p = parseIsoDate(reg.dataDeslocamentoIso);
      if (!p || p.mes !== mes || p.ano !== ano) continue;
      const linha =
        efetivoPorReBase.get(reg.reBase) || efetivoPorSemZeros.get(chaveReSemZeros(reg.reBase));
      if (!linha) continue;
      lista.push({
        reg,
        linha,
        dia: p.dia,
        codigoAntes: linha.dias[p.dia] ?? '',
      });
    }
    lista.sort(
      (a, b) =>
        a.reg.dataDeslocamentoIso.localeCompare(b.reg.dataDeslocamentoIso) ||
        a.linha.nome.localeCompare(b.linha.nome, 'pt-BR')
    );
    return lista;
  }, [diariasSipa, efetivoPorReBase, efetivoPorSemZeros, mes, ano]);

  const sipaFiltrada = useMemo(() => {
    const q = buscaDD.trim().toLowerCase();
    if (!q) return sipaDaPrevia;
    return sipaDaPrevia.filter(
      ({ reg, linha }) =>
        linha.nome.toLowerCase().includes(q) ||
        linha.re.toLowerCase().includes(q) ||
        linha.postoGrad.toLowerCase().includes(q) ||
        reg.opmCodigo.toLowerCase().includes(q) ||
        reg.destino.toLowerCase().includes(q) ||
        reg.motivo.toLowerCase().includes(q) ||
        formatarDataBr(reg.dataDeslocamentoIso).includes(q)
    );
  }, [sipaDaPrevia, buscaDD]);

  const ehTipoTrocaEscala = (tipo: OrdemServicoItem['tipoEvento']) =>
    tipo === 'TROCA' || tipo === 'INVERSAO' || tipo === 'ADEQUACAO_TROCA_DIA';

  // OS: retorna TODOS os itens que citam policiais presentes na Prévia Editável no mês ativo
  // (tanto alterações automáticas IMPACTO_PELOTAO quanto conferência INFORMATIVO_PELOTAO).
  // Mantém estritamente ocultos itens de outros pelotões ou fora do mês.
  const osDaPrevia = useMemo(() => {
    const doPelotao = avaliacoesOS.filter(
      (av) => av.classificacao === 'IMPACTO_PELOTAO' || av.classificacao === 'INFORMATIVO_PELOTAO'
    );
    const ordemGrupo = (av: AvaliacaoItemOS): number => {
      if (av.status === 'recusada') return 3;
      if (av.classificacao === 'IMPACTO_PELOTAO' && av.status === 'pendente') return 0;
      if (av.classificacao === 'IMPACTO_PELOTAO' && av.status === 'aprovada') return 1;
      return 2; // INFORMATIVO_PELOTAO (Conferência)
    };
    const prioridadeTipo = (tipo: OrdemServicoItem['tipoEvento']): number => {
      if (tipo === 'TROCA' || tipo === 'INVERSAO') return 0;
      if (tipo === 'ADEQUACAO_TROCA_DIA') return 1;
      return 2;
    };
    doPelotao.sort(
      (a, b) =>
        ordemGrupo(a) - ordemGrupo(b) ||
        prioridadeTipo(a.item.tipoEvento) - prioridadeTipo(b.item.tipoEvento) ||
        (a.item.datasPrincipalIso[0] || '').localeCompare(b.item.datasPrincipalIso[0] || '') ||
        a.item.osNumero.localeCompare(b.item.osNumero)
    );
    const pendentes = doPelotao.filter(
      (a) => a.classificacao === 'IMPACTO_PELOTAO' && a.status === 'pendente'
    ).length;
    const aprovadas = doPelotao.filter(
      (a) => a.classificacao === 'IMPACTO_PELOTAO' && a.status === 'aprovada'
    ).length;
    const conferencia = doPelotao.filter(
      (a) => a.classificacao === 'INFORMATIVO_PELOTAO' && a.status !== 'recusada'
    ).length;
    const recusadas = doPelotao.filter((a) => a.status === 'recusada').length;
    const trocas = doPelotao.filter((a) => ehTipoTrocaEscala(a.item.tipoEvento)).length;
    return { todas: doPelotao, pendentes, aprovadas, conferencia, recusadas, trocas };
  }, [avaliacoesOS]);

  const osFiltrada = useMemo(() => {
    const q = buscaOS.trim().toLowerCase();
    return osDaPrevia.todas.filter((av) => {
      if (filtroStatusOS === 'trocas') {
        if (!ehTipoTrocaEscala(av.item.tipoEvento)) return false;
      } else if (filtroStatusOS === 'pendente') {
        if (!(av.classificacao === 'IMPACTO_PELOTAO' && av.status === 'pendente')) return false;
      } else if (filtroStatusOS === 'aprovada') {
        if (!(av.classificacao === 'IMPACTO_PELOTAO' && av.status === 'aprovada')) return false;
      } else if (filtroStatusOS === 'conferencia') {
        if (!(av.classificacao === 'INFORMATIVO_PELOTAO' && av.status !== 'recusada')) return false;
      } else if (filtroStatusOS === 'recusada') {
        if (av.status !== 'recusada') return false;
      }
      if (!q) return true;
      const batePm = av.policiaisCasados.some((pm) => pm.label.toLowerCase().includes(q));
      const bateOs =
        av.item.osNumero.toLowerCase().includes(q) ||
        av.item.textoOriginal.toLowerCase().includes(q) ||
        LABEL_TIPO_OS[av.item.tipoEvento].label.toLowerCase().includes(q);
      return batePm || bateOs;
    });
  }, [osDaPrevia.todas, filtroStatusOS, buscaOS]);

  const arquivosOsAgrupados = useMemo(() => {
    const mapa = new Map<string, { nome: string; osNumero: string; itensNoPelotao: number }>();
    const idsNoPelotao = new Set(osDaPrevia.todas.map((a) => a.item.id));
    for (const it of itensOS) {
      const atual = mapa.get(it.arquivoOrigem);
      const contaAqui = idsNoPelotao.has(it.id) ? 1 : 0;
      if (atual) {
        atual.itensNoPelotao += contaAqui;
      } else {
        mapa.set(it.arquivoOrigem, {
          nome: it.arquivoOrigem,
          osNumero: it.osNumero,
          itensNoPelotao: contaAqui,
        });
      }
    }
    return Array.from(mapa.values());
  }, [itensOS, osDaPrevia.todas]);

  // Folgas ADM: retorna somente policiais presentes na Prévia Editável no mês ativo
  const folgasDaPrevia = useMemo(() => {
    const naPrevia = avaliacoesFolgasAdm.filter((av) => av.classificacao === 'IMPACTO_PREVIA');
    const ordemStatus = (s: StatusAprovacaoOS) =>
      s === 'pendente' ? 0 : s === 'aprovada' ? 1 : 2;
    naPrevia.sort(
      (a, b) =>
        ordemStatus(a.status) - ordemStatus(b.status) ||
        a.item.dataIso.localeCompare(b.item.dataIso) ||
        (a.policialCasado?.label || a.item.nome).localeCompare(
          b.policialCasado?.label || b.item.nome,
          'pt-BR'
        )
    );
    const pendentes = naPrevia.filter((a) => a.status === 'pendente').length;
    const aprovadas = naPrevia.filter((a) => a.status === 'aprovada').length;
    const recusadas = naPrevia.filter((a) => a.status === 'recusada').length;
    const integrais = naPrevia.filter((a) => a.item.tipo === 'INTEGRAL').length;
    const meioExp = naPrevia.filter((a) => a.item.tipo === 'MEIO_EXPEDIENTE').length;
    const foraPrevia = avaliacoesFolgasAdm.filter(
      (av) => av.classificacao === 'FORA_DA_PREVIA'
    ).length;
    const foraMes = avaliacoesFolgasAdm.filter((av) => av.classificacao === 'FORA_DO_MES').length;
    return {
      todas: naPrevia,
      pendentes,
      aprovadas,
      recusadas,
      integrais,
      meioExp,
      foraPrevia,
      foraMes,
    };
  }, [avaliacoesFolgasAdm]);

  const folgasFiltradas = useMemo(() => {
    const q = buscaFolgas.trim().toLowerCase();
    return folgasDaPrevia.todas.filter((av) => {
      if (filtroStatusFolga === 'integral' && av.item.tipo !== 'INTEGRAL') return false;
      if (filtroStatusFolga === 'meio' && av.item.tipo !== 'MEIO_EXPEDIENTE') return false;
      if (filtroStatusFolga === 'pendente' && av.status !== 'pendente') return false;
      if (filtroStatusFolga === 'aprovada' && av.status !== 'aprovada') return false;
      if (filtroStatusFolga === 'recusada' && av.status !== 'recusada') return false;
      if (!q) return true;
      return (
        (av.policialCasado?.label || '').toLowerCase().includes(q) ||
        av.item.nome.toLowerCase().includes(q) ||
        av.item.re.toLowerCase().includes(q) ||
        av.item.secao.toLowerCase().includes(q) ||
        av.item.numeroEscala.toLowerCase().includes(q) ||
        (av.item.motivoExtra || '').toLowerCase().includes(q) ||
        formatarDataBr(av.item.dataIso).includes(q)
      );
    });
  }, [folgasDaPrevia.todas, filtroStatusFolga, buscaFolgas]);

  const arquivosFolgasAgrupados = useMemo(() => {
    const mapa = new Map<string, { nome: string; numeroEscala: string; itensNaPrevia: number }>();
    const idsNaPrevia = new Set(folgasDaPrevia.todas.map((a) => a.item.id));
    for (const it of itensFolgasAdm) {
      const atual = mapa.get(it.arquivoOrigem);
      const contaAqui = idsNaPrevia.has(it.id) ? 1 : 0;
      if (atual) {
        atual.itensNaPrevia += contaAqui;
      } else {
        mapa.set(it.arquivoOrigem, {
          nome: it.arquivoOrigem,
          numeroEscala: it.numeroEscala || it.arquivoOrigem,
          itensNaPrevia: contaAqui,
        });
      }
    }
    return Array.from(mapa.values());
  }, [itensFolgasAdm, folgasDaPrevia.todas]);

  const handleSubmitDdRapida = (e: React.FormEvent) => {
    e.preventDefault();
    const linha = efetivoPorReBase.get(ddPmReBase);
    const dataUsada = ddDataIso || dataPadraoMes;
    if (!linha || !dataUsada) return;
    onAdicionarSipaManual({
      linha,
      dataIso: dataUsada,
      destino: ddDestino.trim(),
      motivo: ddMotivo.trim(),
    });
    setDdDestino('');
    setDdMotivo('');
  };

  const handleSubmitOsRapida = (e: React.FormEvent) => {
    e.preventDefault();
    const linhaA = efetivoPorReBase.get(osPmAReBase);
    const data1 = osData1 || dataPadraoMes;
    if (!linhaA || !data1) return;

    const numOsLimpo = osNumeroManual.trim() || 'OS-MANUAL';
    const uid = `os_man_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    if (osTipoManual === 'TROCA') {
      const linhaB = efetivoPorReBase.get(osPmBReBase);
      if (!linhaB || linhaB.reBase === linhaA.reBase) return;
      const compIso = osData2 && osData2 !== data1 ? [osData2] : [];
      const textoComp =
        compIso.length > 0 ? `, compensação em ${formatarDataBr(compIso[0])}` : '';
      const novoItem: OrdemServicoItem = {
        id: uid,
        osNumero: numOsLimpo,
        assunto: 'Troca lançada manualmente',
        arquivoOrigem: `${numOsLimpo} (Manual)`,
        formatoOrigem: 'ALTERACAO',
        numeroItem: 'M',
        textoOriginal: `Em ${formatarDataBr(data1)}, ${linhaA.postoGrad} ${linhaA.re} ${linhaA.nome} troca serviço com ${linhaB.postoGrad} ${linhaB.re} ${linhaB.nome}${textoComp}.${osObsManual.trim() ? ` (${osObsManual.trim()})` : ''}`,
        tipoEvento: 'TROCA',
        temImpactoPotencial: true,
        policiais: [
          { postoGrad: linhaA.postoGrad, re: linhaA.re, reBase: linhaA.reBase, nome: linhaA.nome },
          { postoGrad: linhaB.postoGrad, re: linhaB.re, reBase: linhaB.reBase, nome: linhaB.nome },
        ],
        pmA: { postoGrad: linhaA.postoGrad, re: linhaA.re, reBase: linhaA.reBase, nome: linhaA.nome },
        pmB: { postoGrad: linhaB.postoGrad, re: linhaB.re, reBase: linhaB.reBase, nome: linhaB.nome },
        datasPrincipalIso: [data1],
        datasCompensacaoIso: compIso,
        observacaoCurta: osObsManual.trim().toUpperCase() || 'TROCA DE SERVIÇO (OS)',
      };
      onAdicionarOsManual(novoItem, true);
    } else {
      const qtdDias = Math.max(1, Math.min(60, Number(osQtdDiasManual) || 1));
      const pIni = parseIsoDate(data1);
      const datasExpandidas: string[] = [];
      if (pIni) {
        for (let i = 0; i < qtdDias; i++) {
          const dt = new Date(pIni.ano, pIni.mes - 1, pIni.dia + i);
          datasExpandidas.push(
            `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
          );
        }
      } else {
        datasExpandidas.push(data1);
      }
      const sufixoDias = qtdDias > 1 ? ` por ${qtdDias} dias` : '';
      const novoItem: OrdemServicoItem = {
        id: uid,
        osNumero: numOsLimpo,
        assunto: 'Alteração lançada manualmente',
        arquivoOrigem: `${numOsLimpo} (Manual)`,
        formatoOrigem: 'ALTERACAO',
        numeroItem: 'M',
        textoOriginal: `A contar de ${formatarDataBr(data1)}, ${linhaA.postoGrad} ${linhaA.re} ${linhaA.nome} alterado para código "${osCodigoManual || '∅'}"${sufixoDias}.${osObsManual.trim() ? ` (${osObsManual.trim()})` : ''}`,
        tipoEvento:
          osCodigoManual === 'DS'
            ? 'DS'
            : osCodigoManual === 'CV' || osCodigoManual === 'LTS'
              ? 'CONVALESCENCA'
              : osCodigoManual === 'A'
                ? 'FOLGA_DISPENSA'
                : 'SERVICO_ESCALA',
        temImpactoPotencial: true,
        policiais: [
          { postoGrad: linhaA.postoGrad, re: linhaA.re, reBase: linhaA.reBase, nome: linhaA.nome },
        ],
        datasPrincipalIso: datasExpandidas,
        codigoSugerido: osCodigoManual,
        destacarAmarelo:
          osCodigoManual === 'DS' ||
          osCodigoManual === 'CV' ||
          osCodigoManual === 'LP' ||
          osCodigoManual === 'LTS',
        observacaoCurta:
          osObsManual.trim().toUpperCase() || `ALTERAÇÃO ${numOsLimpo}`,
      };
      onAdicionarOsManual(novoItem, true);
    }

    setOsObsManual('');
    setOsData2('');
    setOsQtdDiasManual(1);
    setFormOsAberto(false);
  };

  const handleSubmitFolgaRapida = (e: React.FormEvent) => {
    e.preventDefault();
    const linha = efetivoPorReBase.get(folgaPmReBase);
    const dataUsada = folgaDataIso || dataPadraoMes;
    if (!linha || !dataUsada) return;

    const uid = `folga_man_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const horarioLimpo = folgaTipoManual === 'MEIO_EXPEDIENTE' ? folgaHorarioManual.trim() : undefined;
    const motivoLimpo = folgaMotivoManual.trim() || undefined;
    const codigoSugerido: CodigoFrequencia = folgaTipoManual === 'INTEGRAL' ? 'A' : '0';

    const novoItem: FolgaAdmItem = {
      id: uid,
      numeroEscala: 'MANUAL',
      arquivoOrigem: 'Folga ADM (Manual)',
      secao: 'ADM',
      dataIso: dataUsada,
      postoGrad: linha.postoGrad,
      re: linha.re,
      reBase: linha.reBase,
      nome: linha.nome,
      tipo: folgaTipoManual,
      horarioFolga: horarioLimpo,
      motivoExtra: motivoLimpo,
      textoOriginal: `${linha.postoGrad} ${linha.re} ${linha.nome} — ${
        folgaTipoManual === 'INTEGRAL'
          ? 'Integral'
          : `Meio Expediente${horarioLimpo ? ` (${horarioLimpo})` : ''}`
      }${motivoLimpo ? ` — ${motivoLimpo}` : ''}`,
      codigoSugerido,
    };

    onAdicionarFolgaAdmManual(novoItem, true);
    setFolgaMotivoManual('');
    setFormFolgaAberto(false);
  };

  const sipaGuardadasOutros = Math.max(0, diariasSipa.length - sipaDaPrevia.length);
  const osGuardadasOutros = Math.max(0, itensOS.length - osDaPrevia.todas.length);
  const folgasGuardadasOutros = Math.max(0, itensFolgasAdm.length - folgasDaPrevia.todas.length);

  return (
    <div className="bg-[#15192d] border border-[#2e3559] rounded-lg p-3 flex flex-col gap-2.5">
      {/* Cabeçalho Unificado Compacto */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md bg-[#0f1322] border border-[#252c4a] p-0.5">
            <button
              type="button"
              onClick={() => {
                setAbaAtiva('dd');
                setAberto(true);
              }}
              className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                abaAtiva === 'dd'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Diárias Diligências (DD)
              <span
                className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                  abaAtiva === 'dd' ? 'bg-sky-800/80 text-white' : 'bg-[#222744] text-sky-300'
                }`}
              >
                {sipaDaPrevia.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAbaAtiva('os');
                setAberto(true);
              }}
              className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                abaAtiva === 'os'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              Ordens de Serviço (OS)
              <span
                className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                  abaAtiva === 'os'
                    ? 'bg-amber-800/80 text-white'
                    : osDaPrevia.pendentes > 0
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-[#222744] text-slate-300'
                }`}
              >
                {osDaPrevia.pendentes > 0
                  ? `${osDaPrevia.pendentes} pend.`
                  : osDaPrevia.todas.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAbaAtiva('folgas');
                setAberto(true);
              }}
              className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                abaAtiva === 'folgas'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <CalendarOff className="w-3.5 h-3.5" />
              Folgas ADM
              <span
                className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                  abaAtiva === 'folgas'
                    ? 'bg-purple-800/80 text-white'
                    : folgasDaPrevia.pendentes > 0
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                      : 'bg-[#222744] text-slate-300'
                }`}
              >
                {folgasDaPrevia.pendentes > 0
                  ? `${folgasDaPrevia.pendentes} pend.`
                  : folgasDaPrevia.todas.length}
              </span>
            </button>
          </div>

          <span className="hidden xl:inline text-[11px] text-slate-400">
            Somente policiais da <strong className="text-slate-200">Prévia Editável</strong> ({MESES_ABREV[mes - 1]}/{ano})
            {(sipaGuardadasOutros > 0 || osGuardadasOutros > 0 || folgasGuardadasOutros > 0) && (
              <span className="text-slate-500">
                {' '}• demais registros preservados
              </span>
            )}
          </span>
        </div>

        {/* Botões diretos de anexo (sempre visíveis) */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={carregandoSipa}
            onClick={() => {
              setAbaAtiva('dd');
              setAberto(true);
              inputSipaRef.current?.click();
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-[#222744] hover:bg-[#2e3559] text-sky-300 border border-sky-500/40 cursor-pointer disabled:opacity-50"
          >
            {carregandoSipa ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            {carregandoSipa ? 'Lendo SIPA...' : 'Anexar SIPA (.xlsx/.csv/.pdf)'}
          </button>
          <input
            ref={inputSipaRef}
            type="file"
            accept=".xlsx,.xls,.csv,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
            multiple
            className="hidden"
            onChange={(e) => {
              onImportarSipa(e.target.files);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            disabled={carregandoOS}
            onClick={() => {
              setAbaAtiva('os');
              setAberto(true);
              inputOsRef.current?.click();
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-[#222744] hover:bg-[#2e3559] text-amber-300 border border-amber-500/40 cursor-pointer disabled:opacity-50"
          >
            {carregandoOS ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            {carregandoOS ? 'Lendo OS...' : 'Anexar OS (.pdf)'}
          </button>
          <input
            ref={inputOsRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              onImportarOS(e.target.files);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            disabled={carregandoFolgasAdm}
            onClick={() => {
              setAbaAtiva('folgas');
              setAberto(true);
              inputFolgasRef.current?.click();
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-[#222744] hover:bg-[#2e3559] text-purple-300 border border-purple-500/40 cursor-pointer disabled:opacity-50"
          >
            {carregandoFolgasAdm ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            {carregandoFolgasAdm ? 'Lendo Folgas...' : 'Anexar Folgas ADM (.pdf)'}
          </button>
          <input
            ref={inputFolgasRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              onImportarFolgasAdm(e.target.files);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => setAberto((v) => !v)}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-[#222744] cursor-pointer"
            title={aberto ? 'Recolher painel DD / OS / Folgas' : 'Expandir painel DD / OS / Folgas'}
          >
            {aberto ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {aberto && (
        <div className="pt-2 border-t border-[#252c4a] flex flex-col gap-2">
          {/* ================================================================
              ABA 1: DIÁRIAS DILIGÊNCIAS (DD — SOMENTE EFETIVO DA PRÉVIA)
              ================================================================ */}
          {abaAtiva === 'dd' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={buscaDD}
                      onChange={(e) => setBuscaDD(e.target.value)}
                      placeholder="Buscar policial, RE, data ou OPM..."
                      className="bg-[#0f1322] border border-[#2e3559] rounded pl-7 pr-2 py-1 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400 w-60"
                    />
                  </div>
                  <span className="text-[11px] text-sky-300 font-medium">
                    Aplicação automática p/ código <strong>0</strong> (sem duplicar o mesmo dia)
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={linhasPreviaBase.length === 0}
                    onClick={() => {
                      if (!ddPmReBase && linhasPreviaBase.length > 0) {
                        setDdPmReBase(linhasPreviaBase[0].reBase);
                      }
                      if (!ddDataIso || !ddDataIso.startsWith(`${ano}-${String(mes).padStart(2, '0')}-`)) {
                        setDdDataIso(dataPadraoMes);
                      }
                      setFormDdAberto((v) => !v);
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Inserir DD rápida
                  </button>
                  {diariasSipa.length > 0 && (
                    <button
                      type="button"
                      onClick={onLimparSipa}
                      className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-red-400 hover:bg-red-950/60 cursor-pointer"
                      title="Limpar base SIPA importada"
                    >
                      <Trash2 className="w-3 h-3" />
                      Limpar SIPA
                    </button>
                  )}
                </div>
              </div>

              {/* Formulário 1-linha para inserir DD somente de policiais da prévia editável */}
              {formDdAberto && linhasPreviaBase.length > 0 && (
                <form
                  onSubmit={handleSubmitDdRapida}
                  className="bg-[#0f1322] border border-sky-500/40 rounded-md p-2 grid grid-cols-1 md:grid-cols-12 gap-2 items-end"
                >
                  <div className="md:col-span-4">
                    <label className="block text-[10px] font-semibold text-sky-300 mb-0.5">
                      Policial (desta Prévia Editável)
                    </label>
                    <select
                      value={ddPmReBase || linhasPreviaBase[0]?.reBase || ''}
                      onChange={(e) => setDdPmReBase(e.target.value)}
                      className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-white outline-none focus:border-sky-400"
                    >
                      {linhasPreviaBase.map((l) => (
                        <option key={l.reBase} value={l.reBase} className="bg-[#15192d]">
                          {l.postoGrad} {l.re} {l.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-semibold text-sky-300 mb-0.5">
                      Data Deslocamento
                    </label>
                    <input
                      type="date"
                      value={ddDataIso}
                      onChange={(e) => setDdDataIso(e.target.value)}
                      required
                      className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs font-mono text-white outline-none focus:border-sky-400"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                      Destino (opcional)
                    </label>
                    <input
                      type="text"
                      value={ddDestino}
                      onChange={(e) => setDdDestino(e.target.value)}
                      placeholder="Ex: São Paulo"
                      className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-white outline-none focus:border-sky-400"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                      Motivo (opcional)
                    </label>
                    <input
                      type="text"
                      value={ddMotivo}
                      onChange={(e) => setDdMotivo(e.target.value)}
                      placeholder="Ex: Audiência / Diligência"
                      className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-white outline-none focus:border-sky-400"
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center gap-1">
                    <button
                      type="submit"
                      className="flex-1 px-2.5 py-1 rounded text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
                    >
                      Aplicar 0
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormDdAberto(false)}
                      className="p-1 rounded text-slate-400 hover:text-white hover:bg-[#222744] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              )}

              {linhasPreviaBase.length === 0 ? (
                <div className="bg-[#0f1322]/70 border border-dashed border-[#2e3559] rounded-md px-3 py-4 text-center text-xs text-slate-400">
                  Processe as escalas semanais PDF deste pelotão primeiro — as Diárias Diligências dos policiais desta prévia aparecerão automaticamente aqui.
                </div>
              ) : sipaFiltrada.length === 0 ? (
                <div className="bg-[#0f1322]/70 border border-dashed border-[#2e3559] rounded-md px-3 py-3 text-center text-xs text-slate-400">
                  {sipaDaPrevia.length === 0
                    ? `Nenhuma Diária Diligência encontrada para os policiais desta Prévia Editável em ${MESES_NOMES[mes - 1]}/${ano}. Anexe a planilha/PDF do SIPA ou use "+ Inserir DD rápida".`
                    : 'Nenhuma DD corresponde ao filtro digitado.'}
                </div>
              ) : (
                <div className="overflow-auto max-h-60 border border-[#252c4a] rounded-md bg-[#0f1322]">
                  <table className="w-full border-collapse text-[11px]">
                    <thead className="sticky top-0 bg-[#1c223d] text-slate-300 text-left">
                      <tr>
                        <th className="px-2.5 py-1.5 font-bold border-b border-[#252c4a] whitespace-nowrap">
                          Data
                        </th>
                        <th className="px-2.5 py-1.5 font-bold border-b border-[#252c4a]">
                          Policial (Prévia Editável)
                        </th>
                        <th className="px-2.5 py-1.5 font-bold border-b border-[#252c4a] text-center whitespace-nowrap">
                          Troca na Prévia
                        </th>
                        <th className="px-2.5 py-1.5 font-bold border-b border-[#252c4a]">
                          OPM / Destino / Motivo
                        </th>
                        <th className="px-2.5 py-1.5 font-bold border-b border-[#252c4a] whitespace-nowrap">
                          Status SIPA
                        </th>
                        <th className="px-2.5 py-1.5 font-bold border-b border-[#252c4a] text-right whitespace-nowrap">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1e2440]">
                      {sipaFiltrada.map(({ reg, linha, codigoAntes }) => {
                        const ehDevolvida = /devolvid|cancelad|indeferid/i.test(reg.statusAtual);
                        return (
                          <tr key={reg.id} className="hover:bg-[#171d36]">
                            <td className="px-2.5 py-1.5 font-mono font-bold text-sky-300 whitespace-nowrap">
                              {formatarDataBr(reg.dataDeslocamentoIso)}
                            </td>
                            <td className="px-2.5 py-1.5 font-bold text-white whitespace-nowrap">
                              {linha.postoGrad} {linha.re} {linha.nome}
                            </td>
                            <td className="px-2.5 py-1.5 text-center whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 font-mono bg-[#15192d] border border-sky-500/40 rounded px-1.5 py-0.5">
                                <span className="text-slate-400">{codigoAntes || '∅'}</span>
                                <ArrowRight className="w-2.5 h-2.5 text-sky-400" />
                                <span className="font-bold text-sky-300">0</span>
                              </span>
                            </td>
                            <td className="px-2.5 py-1.5 text-slate-300 max-w-xs truncate">
                              {reg.opmCodigo && (
                                <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-sky-300 bg-sky-950/70 border border-sky-800/60 px-1 rounded mr-1.5">
                                  <Building2 className="w-2.5 h-2.5" />
                                  {reg.opmCodigo}
                                </span>
                              )}
                              {reg.destino ? `${reg.destino} — ` : ''}
                              {reg.motivo || 'Diária Diligência'}
                            </td>
                            <td className="px-2.5 py-1.5 whitespace-nowrap">
                              {ehDevolvida ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  {reg.statusAtual}
                                </span>
                              ) : (
                                <span className="text-[10px] text-emerald-300">
                                  {reg.statusAtual || 'Aplicada'}
                                </span>
                              )}
                            </td>
                            <td className="px-2.5 py-1.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onFocarPoliciaisNaPrevia(
                                      [linha.reBase],
                                      `DD: ${linha.postoGrad} ${linha.nome}`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-[#222744] hover:bg-sky-700 text-sky-200 cursor-pointer"
                                  title="Localizar este policial na Prévia Editável"
                                >
                                  <Eye className="w-3 h-3" />
                                  Ver na prévia
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onRemoverRegistroSipa(reg.id)}
                                  className="p-1 rounded text-slate-500 hover:text-red-400 hover:bg-red-950/50 cursor-pointer"
                                  title="Remover esta Diária Diligência"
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
                </div>
              )}
            </>
          )}

          {/* ================================================================
              ABA 2: ORDENS DE SERVIÇO (OS — SOMENTE EFETIVO DA PRÉVIA)
              ================================================================ */}
          {abaAtiva === 'os' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'todos', label: `Todas (${osDaPrevia.todas.length})` },
                      { id: 'trocas', label: `Trocas (${osDaPrevia.trocas})` },
                      { id: 'pendente', label: `Pendentes (${osDaPrevia.pendentes})` },
                      { id: 'aprovada', label: `Aprovadas (${osDaPrevia.aprovadas})` },
                      { id: 'conferencia', label: `Conferência (${osDaPrevia.conferencia})` },
                      { id: 'recusada', label: `Recusadas (${osDaPrevia.recusadas})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFiltroStatusOS(f.id)}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                        filtroStatusOS === f.id
                          ? f.id === 'trocas'
                            ? 'bg-sky-600 text-white'
                            : f.id === 'pendente'
                              ? 'bg-amber-600 text-white'
                              : f.id === 'aprovada'
                                ? 'bg-emerald-600 text-white'
                                : f.id === 'conferencia'
                                  ? 'bg-slate-600 text-white'
                                  : 'bg-indigo-600 text-white'
                          : f.id === 'trocas' && osDaPrevia.trocas > 0
                            ? 'bg-sky-950/60 text-sky-300 border border-sky-500/40 hover:bg-sky-900/60'
                            : 'bg-[#0f1322] text-slate-300 border border-[#252c4a] hover:bg-[#222744]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}

                  <div className="relative ml-1">
                    <Search className="w-3 h-3 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={buscaOS}
                      onChange={(e) => setBuscaOS(e.target.value)}
                      placeholder="Buscar policial ou nº OS..."
                      className="bg-[#0f1322] border border-[#2e3559] rounded pl-6 pr-2 py-0.5 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400 w-48"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={linhasPreviaBase.length === 0}
                    onClick={() => {
                      if (!osPmAReBase && linhasPreviaBase.length > 0) {
                        setOsPmAReBase(linhasPreviaBase[0].reBase);
                      }
                      if (!osPmBReBase && linhasPreviaBase.length > 1) {
                        setOsPmBReBase(linhasPreviaBase[1].reBase);
                      }
                      if (!osData1 || !osData1.startsWith(`${ano}-${String(mes).padStart(2, '0')}-`)) {
                        setOsData1(dataPadraoMes);
                      }
                      setFormOsAberto((v) => !v);
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold bg-[#222744] hover:bg-[#2e3559] text-amber-300 border border-amber-500/40 cursor-pointer disabled:opacity-40"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    Inserir Troca / OS
                  </button>

                  {osDaPrevia.pendentes > 0 && (
                    <button
                      type="button"
                      onClick={onAprovarTodasPendentesOS}
                      className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Aprovar pendentes ({osDaPrevia.pendentes})
                    </button>
                  )}

                  {itensOS.length > 0 && (
                    <button
                      type="button"
                      onClick={onLimparOS}
                      className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-red-400 hover:bg-red-950/60 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Limpar OS
                    </button>
                  )}
                </div>
              </div>

              {/* Chips compactos dos arquivos de OS anexados (para remoção rápida individual) */}
              {arquivosOsAgrupados.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span className="text-slate-500 font-semibold">OS carregadas:</span>
                  {arquivosOsAgrupados.map((arq) => (
                    <span
                      key={arq.nome}
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 border ${
                        arq.itensNoPelotao > 0
                          ? 'bg-[#0f1322] border-amber-500/40 text-slate-200'
                          : 'bg-[#0f1322]/50 border-[#252c4a] text-slate-500'
                      }`}
                      title={`${arq.nome} — ${arq.itensNoPelotao} item(ns) neste pelotão`}
                    >
                      <FileText className="w-2.5 h-2.5 text-amber-400" />
                      {arq.osNumero}
                      {arq.itensNoPelotao > 0 && (
                        <span className="text-amber-300 font-bold">({arq.itensNoPelotao})</span>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoverArquivoOS(arq.nome)}
                        className="text-slate-500 hover:text-red-400 cursor-pointer ml-0.5"
                        title={`Remover ${arq.nome}`}
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Formulário rápido para inserir Troca ou Alteração de OS (restrito aos PMs da prévia editável) */}
              {formOsAberto && linhasPreviaBase.length > 0 && (
                <form
                  onSubmit={handleSubmitOsRapida}
                  className="bg-[#0f1322] border border-amber-500/40 rounded-md p-2.5 grid grid-cols-1 md:grid-cols-12 gap-2 items-end"
                >
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-semibold text-amber-300 mb-0.5">
                      Tipo
                    </label>
                    <select
                      value={osTipoManual}
                      onChange={(e) => setOsTipoManual(e.target.value as 'TROCA' | 'ALTERACAO_DIA')}
                      className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-white outline-none focus:border-amber-400"
                    >
                      <option value="TROCA">Troca (2 PMs)</option>
                      <option value="ALTERACAO_DIA">Alterar 1 PM</option>
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-semibold text-amber-300 mb-0.5">
                      {osTipoManual === 'TROCA' ? 'Policial 1 (desta Prévia)' : 'Policial (desta Prévia)'}
                    </label>
                    <select
                      value={osPmAReBase || linhasPreviaBase[0]?.reBase || ''}
                      onChange={(e) => setOsPmAReBase(e.target.value)}
                      className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-white outline-none focus:border-amber-400"
                    >
                      {linhasPreviaBase.map((l) => (
                        <option key={l.reBase} value={l.reBase} className="bg-[#15192d]">
                          {l.postoGrad} {l.re} {l.nome}
                        </option>
                      ))}
                    </select>
                  </div>

                  {osTipoManual === 'TROCA' ? (
                    <div className="md:col-span-3">
                      <label className="block text-[10px] font-semibold text-amber-300 mb-0.5">
                        Policial 2 (desta Prévia)
                      </label>
                      <select
                        value={osPmBReBase || linhasPreviaBase[1]?.reBase || ''}
                        onChange={(e) => setOsPmBReBase(e.target.value)}
                        className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-white outline-none focus:border-amber-400"
                      >
                        {linhasPreviaBase.map((l) => (
                          <option key={l.reBase} value={l.reBase} className="bg-[#15192d]">
                            {l.postoGrad} {l.re} {l.nome}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-semibold text-amber-300 mb-0.5">
                        Novo Código
                      </label>
                      <select
                        value={osCodigoManual}
                        onChange={(e) => setOsCodigoManual(e.target.value as CodigoFrequencia)}
                        className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs font-mono text-white outline-none focus:border-amber-400"
                      >
                        {CODIGOS_DISPONIVEIS.map((c) => (
                          <option key={c || 'vazio'} value={c} className="bg-[#15192d]">
                            {c || '(vazio)'}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-semibold text-amber-300 mb-0.5">
                      {osTipoManual === 'TROCA' ? 'Data da Troca' : 'Data'}
                    </label>
                    <input
                      type="date"
                      value={osData1}
                      onChange={(e) => setOsData1(e.target.value)}
                      required
                      className="w-full bg-[#15192d] border border-[#2e3559] rounded px-1.5 py-1 text-xs font-mono text-white outline-none focus:border-amber-400"
                    />
                  </div>

                  {osTipoManual === 'TROCA' ? (
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                        Compensação (opc.)
                      </label>
                      <input
                        type="date"
                        value={osData2}
                        onChange={(e) => setOsData2(e.target.value)}
                        className="w-full bg-[#15192d] border border-[#2e3559] rounded px-1.5 py-1 text-xs font-mono text-white outline-none focus:border-amber-400"
                      />
                    </div>
                  ) : (
                    <>
                      <div className="md:col-span-1">
                        <label className="block text-[10px] font-semibold text-amber-300 mb-0.5">
                          Qtd. dias
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={60}
                          value={osQtdDiasManual}
                          onChange={(e) =>
                            setOsQtdDiasManual(Math.max(1, Math.min(60, Number(e.target.value) || 1)))
                          }
                          className="w-full bg-[#15192d] border border-[#2e3559] rounded px-1.5 py-1 text-xs font-mono text-white outline-none focus:border-amber-400"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                          Nº OS / Motivo
                        </label>
                        <div className="flex gap-1">
                          <input
                            type="text"
                            value={osNumeroManual}
                            onChange={(e) => setOsNumeroManual(e.target.value)}
                            placeholder="OS 028"
                            className="w-20 bg-[#15192d] border border-[#2e3559] rounded px-1.5 py-1 text-xs text-white outline-none focus:border-amber-400"
                          />
                          <input
                            type="text"
                            value={osObsManual}
                            onChange={(e) => setOsObsManual(e.target.value)}
                            placeholder="Motivo..."
                            className="flex-1 min-w-0 bg-[#15192d] border border-[#2e3559] rounded px-1.5 py-1 text-xs text-white outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <div className="md:col-span-12 flex items-center justify-between gap-2 pt-1 border-t border-[#252c4a]">
                    <div className="flex items-center gap-2 flex-1">
                      {osTipoManual === 'TROCA' && (
                        <>
                          <input
                            type="text"
                            value={osNumeroManual}
                            onChange={(e) => setOsNumeroManual(e.target.value)}
                            placeholder="Nº OS (ex: OS 028)"
                            className="w-36 bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-white outline-none focus:border-amber-400"
                          />
                          <input
                            type="text"
                            value={osObsManual}
                            onChange={(e) => setOsObsManual(e.target.value)}
                            placeholder="Observação opcional..."
                            className="flex-1 bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-white outline-none focus:border-amber-400"
                          />
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFormOsAberto(false)}
                        className="px-2.5 py-1 rounded text-xs text-slate-300 hover:bg-[#222744] cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 rounded text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                      >
                        Inserir e Aplicar na Prévia
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Lista enxuta e rápida de verificação — ESTRITAMENTE policiais da prévia editável */}
              {linhasPreviaBase.length === 0 ? (
                <div className="bg-[#0f1322]/70 border border-dashed border-[#2e3559] rounded-md px-3 py-4 text-center text-xs text-slate-400">
                  Processe as escalas semanais PDF deste pelotão primeiro — o sistema filtrará automaticamente somente as Ordens de Serviço dos policiais desta prévia.
                </div>
              ) : osFiltrada.length === 0 ? (
                <div className="bg-[#0f1322]/70 border border-dashed border-[#2e3559] rounded-md px-3 py-3 text-center text-xs text-slate-400">
                  {osDaPrevia.todas.length === 0
                    ? `Nenhuma alteração de OS pendente ou aplicada para os policiais desta Prévia Editável em ${MESES_NOMES[mes - 1]}/${ano}.`
                    : 'Nenhum item de OS corresponde ao filtro selecionado.'}
                </div>
              ) : (
                <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                  {osFiltrada.map((av) => {
                    const badgeTipo = LABEL_TIPO_OS[av.item.tipoEvento];
                    const ehConferencia = av.classificacao === 'INFORMATIVO_PELOTAO';
                    const ehTrocaPrioritaria =
                      av.item.tipoEvento === 'TROCA' || av.item.tipoEvento === 'INVERSAO';
                    const bordaStatus =
                      av.status === 'recusada'
                        ? 'border-slate-700/60 bg-[#0f1322]/40 opacity-65'
                        : !ehConferencia && av.status === 'aprovada'
                          ? 'border-emerald-500/45 bg-emerald-950/15'
                          : ehTrocaPrioritaria
                            ? 'border-sky-400/70 bg-sky-950/20'
                            : ehConferencia
                              ? 'border-slate-600/60 bg-[#0f1322]/85'
                              : 'border-amber-500/45 bg-[#0f1322]';
                    const reBasesAfetados = av.policiaisCasados.map((pm) => pm.reBase);
                    const resComImpacto = new Set(av.impactosPorPolicial.map((imp) => imp.reBase));
                    const policiaisSemAlteracaoAuto = av.policiaisCasados.filter(
                      (pm) => !resComImpacto.has(pm.reBase)
                    );
                    const datasRelevantesMes = Array.from(
                      new Set([
                        ...(av.item.datasPrincipalIso || []),
                        ...(av.item.datasCompensacaoIso || []),
                        ...(av.item.datasFolgaIso || []),
                        ...(av.item.datasServicoIso || []),
                      ])
                    )
                      .map((iso) => {
                        const p = parseIsoDate(iso);
                        return p && p.mes === mes && p.ano === ano ? { iso, dia: p.dia } : null;
                      })
                      .filter((x): x is { iso: string; dia: number } => x !== null)
                      .sort((a, b) => a.dia - b.dia);

                    return (
                      <div
                        key={av.item.id}
                        className={`border rounded-md px-2.5 py-2 flex flex-col gap-1.5 ${bordaStatus}`}
                      >
                        {/* Linha 1: Identificação + Ações rápidas */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="text-[10px] font-mono font-bold text-white bg-[#222744] px-1.5 py-0.5 rounded">
                              OS {av.item.osNumero} • #{av.item.numeroItem}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${badgeTipo.cor}`}
                            >
                              {badgeTipo.label}
                            </span>
                            {ehTrocaPrioritaria && av.status !== 'recusada' && (
                              <span
                                className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-400/50"
                                title="Trocas de serviço alteram a escala operacional e têm prioridade na aplicação"
                              >
                                Prioridade • Escala
                              </span>
                            )}
                            {ehConferencia && av.status !== 'recusada' && (
                              <span
                                className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800/90 text-slate-300 border border-slate-600/60"
                                title="Policial(is) da Prévia citado(s) nesta OS sem alteração automática pendente — você pode conferir ou ajustar o código manualmente abaixo"
                              >
                                Conferência • Sem alteração auto.
                              </span>
                            )}
                            {(av.item.tipoEvento === 'CONVALESCENCA' ||
                              av.item.tipoEvento === 'LUTO' ||
                              av.item.tipoEvento === 'DS' ||
                              av.item.tipoEvento === 'FOLGA_DISPENSA' ||
                              av.item.tipoEvento === 'SOBRESTAMENTO_SERVICO') &&
                              av.item.datasPrincipalIso.length > 0 && (
                                <label
                                  className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border ${
                                    diasOverrideOS[av.item.id] !== undefined
                                      ? 'text-sky-200 bg-sky-950/70 border-sky-400/60'
                                      : 'text-amber-200 bg-amber-950/60 border-amber-500/40'
                                  }`}
                                  title="Quantidade de dias aplicada na prévia a partir da data inicial da OS (clique para ajustar)"
                                >
                                  <input
                                    type="number"
                                    min={1}
                                    max={60}
                                    aria-label={`Quantidade de dias OS ${av.item.osNumero} item ${av.item.numeroItem}`}
                                    value={diasOverrideOS[av.item.id] ?? av.item.datasPrincipalIso.length}
                                    onChange={(e) => {
                                      const val = parseInt(e.target.value, 10);
                                      if (!Number.isNaN(val) && val >= 1) {
                                        onAlterarDiasOverrideOS(av.item.id, val);
                                      }
                                    }}
                                    className="w-8 bg-transparent text-center font-mono font-bold outline-none"
                                  />
                                  <span>
                                    {(diasOverrideOS[av.item.id] ?? av.item.datasPrincipalIso.length) === 1
                                      ? 'dia'
                                      : 'dias'}
                                  </span>
                                </label>
                              )}
                            {!ehConferencia && av.status === 'aprovada' && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-300">
                                <CheckCircle2 className="w-3 h-3" /> Aplicada
                              </span>
                            )}
                            {av.status === 'recusada' && (
                              <span className="text-[10px] font-semibold text-slate-400">
                                Recusada
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                onFocarPoliciaisNaPrevia(
                                  reBasesAfetados,
                                  `OS ${av.item.osNumero} #${av.item.numeroItem}`
                                )
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-[#222744] hover:bg-sky-700 text-sky-200 cursor-pointer"
                              title="Filtrar este(s) policial(is) na Prévia Editável"
                            >
                              <Eye className="w-3 h-3" />
                              Ver na prévia
                            </button>
                            {!ehConferencia && av.status !== 'aprovada' && (
                              <button
                                type="button"
                                onClick={() => onDecidirItemOS(av.item.id, 'aprovada')}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                Aprovar
                              </button>
                            )}
                            {av.status !== 'recusada' && (
                              <button
                                type="button"
                                onClick={() => onDecidirItemOS(av.item.id, 'recusada')}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#222744] hover:bg-red-950/70 text-slate-300 hover:text-red-300 border border-[#3a4370] cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                                {ehConferencia ? 'Dispensar' : 'Recusar'}
                              </button>
                            )}
                            {av.status !== 'pendente' && (
                              <button
                                type="button"
                                onClick={() => onDecidirItemOS(av.item.id, 'pendente')}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#222744] hover:bg-[#2e3559] text-slate-300 cursor-pointer"
                                title="Reverter decisão"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Desfazer
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Linha 2: Quadro direto Antes -> Depois + policiais da Prévia em conferência */}
                        <div className="space-y-1">
                          {av.impactosPorPolicial.map((imp) => (
                            <div
                              key={imp.reBase}
                              className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#15192d] border border-[#252c4a] rounded px-2 py-1"
                            >
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <span className="font-bold text-white">{imp.label}</span>
                                {imp.mudancas.map((m) => {
                                  const chaveOv = m.chaveOverride || `${av.item.id}_${m.reBase}_${m.dia}`;
                                  const temOverride = codigosOverrideOS[chaveOv] !== undefined;
                                  return (
                                    <span
                                      key={`${m.reBase}_${m.dia}`}
                                      className={`inline-flex items-center gap-1 font-mono text-[10px] bg-[#0f1322] border rounded px-1.5 py-0.5 ${
                                        temOverride
                                          ? 'border-sky-400/70'
                                          : 'border-[#2e3559]'
                                      }`}
                                    >
                                      <span className="text-slate-400">
                                        {String(m.dia).padStart(2, '0')}/
                                        {String(mes).padStart(2, '0')}
                                      </span>
                                      <span className="text-slate-300">
                                        {m.codigoAntes || '∅'}
                                      </span>
                                      <ArrowRight className="w-2.5 h-2.5 text-amber-400" />
                                      <select
                                        aria-label={`Código OS ${imp.label} dia ${m.dia}`}
                                        value={m.codigoDepois}
                                        onChange={(e) =>
                                          onAlterarCodigoOverrideOS(
                                            chaveOv,
                                            e.target.value as CodigoFrequencia
                                          )
                                        }
                                        className="bg-transparent text-emerald-300 font-bold outline-none cursor-pointer pr-0.5"
                                        title="Clique para ajustar o código antes ou depois de aprovar"
                                      >
                                        {CODIGOS_DISPONIVEIS.map((cod) => (
                                          <option
                                            key={cod || 'vazio'}
                                            value={cod}
                                            className="bg-[#15192d] text-white"
                                          >
                                            {cod || '∅'}
                                          </option>
                                        ))}
                                      </select>
                                    </span>
                                  );
                                })}
                              </div>
                              <div className="flex items-center gap-2 text-[10px] font-mono shrink-0">
                                <span
                                  className={
                                    imp.deltaMeiaDA > 0
                                      ? 'text-emerald-300 font-bold'
                                      : imp.deltaMeiaDA < 0
                                        ? 'text-amber-300 font-bold'
                                        : 'text-slate-400'
                                  }
                                >
                                  1/2 DA: {formatarDelta(imp.deltaMeiaDA)}
                                </span>
                                <span
                                  className={
                                    imp.deltaAA > 0
                                      ? 'text-emerald-300 font-bold'
                                      : imp.deltaAA < 0
                                        ? 'text-amber-300 font-bold'
                                        : 'text-slate-400'
                                  }
                                >
                                  AA: {formatarDelta(imp.deltaAA)}
                                </span>
                              </div>
                            </div>
                          ))}

                          {policiaisSemAlteracaoAuto.map((pm) => {
                            const linhaPm = efetivoPorReBase.get(pm.reBase);
                            return (
                              <div
                                key={`conf_${pm.reBase}`}
                                className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#15192d]/65 border border-[#252c4a]/80 rounded px-2 py-1"
                              >
                                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                  <span className="font-semibold text-slate-200">{pm.label}</span>
                                  {datasRelevantesMes.map(({ dia }) => {
                                    const atual = linhaPm?.dias[dia] ?? '';
                                    const chaveOv = `${av.item.id}_${pm.reBase}_${dia}`;
                                    return (
                                      <span
                                        key={`${pm.reBase}_${dia}`}
                                        className="inline-flex items-center gap-1 font-mono text-[10px] bg-[#0f1322] border border-[#2e3559] rounded px-1.5 py-0.5"
                                      >
                                        <span className="text-slate-400">
                                          {String(dia).padStart(2, '0')}/
                                          {String(mes).padStart(2, '0')}
                                        </span>
                                        <span className="text-slate-400">atual:</span>
                                        <select
                                          aria-label={`Conferência OS ${pm.label} dia ${dia}`}
                                          value={atual}
                                          onChange={(e) => {
                                            const novo = e.target.value as CodigoFrequencia;
                                            onAlterarCodigoOverrideOS(
                                              chaveOv,
                                              novo === atual ? undefined : novo
                                            );
                                          }}
                                          className="bg-transparent text-sky-300 font-bold outline-none cursor-pointer pr-0.5"
                                          title="Código atual na prévia — selecione outro código para criar alteração"
                                        >
                                          {CODIGOS_DISPONIVEIS.map((cod) => (
                                            <option
                                              key={cod || 'vazio'}
                                              value={cod}
                                              className="bg-[#15192d] text-white"
                                            >
                                              {cod || '∅'}
                                            </option>
                                          ))}
                                        </select>
                                      </span>
                                    );
                                  })}
                                </div>
                                <span className="text-[10px] text-slate-400 shrink-0">
                                  Sem mudança auto.
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {/* Linha 3: Texto original compacto + aviso relevante (se houver) */}
                        <p className="text-[10px] text-slate-400 leading-snug">
                          {av.item.textoOriginal}
                        </p>
                        {av.avisos.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {av.avisos.map((aviso, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 text-[10px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded px-1.5 py-0.5"
                              >
                                <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                                {aviso}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* ================================================================
              ABA 3: ESCALAS DE FOLGA SEMANAL — ADMINISTRAÇÃO (INTEGRAL / MEIO EXP.)
              ================================================================ */}
          {abaAtiva === 'folgas' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'todos', label: `Todas (${folgasDaPrevia.todas.length})` },
                      { id: 'integral', label: `Integral (${folgasDaPrevia.integrais})` },
                      { id: 'meio', label: `Meio Exp. (${folgasDaPrevia.meioExp})` },
                      { id: 'pendente', label: `Pendentes (${folgasDaPrevia.pendentes})` },
                      { id: 'aprovada', label: `Aprovadas (${folgasDaPrevia.aprovadas})` },
                      { id: 'recusada', label: `Recusadas (${folgasDaPrevia.recusadas})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFiltroStatusFolga(f.id)}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                        filtroStatusFolga === f.id
                          ? f.id === 'integral'
                            ? 'bg-purple-600 text-white'
                            : f.id === 'meio'
                              ? 'bg-indigo-600 text-white'
                              : f.id === 'pendente'
                                ? 'bg-amber-600 text-white'
                                : f.id === 'aprovada'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-600 text-white'
                          : 'bg-[#0f1322] text-slate-300 border border-[#252c4a] hover:bg-[#222744]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}

                  <div className="relative ml-1">
                    <Search className="w-3 h-3 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={buscaFolgas}
                      onChange={(e) => setBuscaFolgas(e.target.value)}
                      placeholder="Buscar policial, seção, data..."
                      className="bg-[#0f1322] border border-[#2e3559] rounded pl-6 pr-2 py-0.5 text-xs text-white placeholder-slate-500 outline-none focus:border-purple-400 w-48"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={linhasPreviaBase.length === 0}
                    onClick={() => {
                      if (!folgaPmReBase && linhasPreviaBase.length > 0) {
                        setFolgaPmReBase(linhasPreviaBase[0].reBase);
                      }
                      if (
                        !folgaDataIso ||
                        !folgaDataIso.startsWith(`${ano}-${String(mes).padStart(2, '0')}-`)
                      ) {
                        setFolgaDataIso(dataPadraoMes);
                      }
                      setFormFolgaAberto((v) => !v);
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold bg-[#222744] hover:bg-[#2e3559] text-purple-300 border border-purple-500/40 cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Inserir Folga ADM
                  </button>

                  {folgasDaPrevia.pendentes > 0 && (
                    <button
                      type="button"
                      onClick={onAprovarTodasPendentesFolgasAdm}
                      className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Aprovar pendentes ({folgasDaPrevia.pendentes})
                    </button>
                  )}

                  {itensFolgasAdm.length > 0 && (
                    <button
                      type="button"
                      onClick={onLimparFolgasAdm}
                      className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-red-400 hover:bg-red-950/60 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Limpar Folgas
                    </button>
                  )}
                </div>
              </div>

              <div className="text-[11px] text-purple-200/90 bg-purple-950/25 border border-purple-500/25 rounded px-2.5 py-1 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Regra ADM: <strong className="text-purple-200">Integral</strong> → código{' '}
                  <strong className="font-mono text-white">A</strong> (0 DA, 0 AA) •{' '}
                  <strong className="text-indigo-200">Meio Expediente</strong> (&lt;8h trabalhadas) →
                  código <strong className="font-mono text-white">0</strong> (0 DA, +1 AA). Você pode
                  ajustar o código de qualquer linha antes ou depois de aprovar.
                </span>
                {(folgasDaPrevia.foraPrevia > 0 || folgasDaPrevia.foraMes > 0) && (
                  <span className="text-[10px] text-slate-400">
                    Ocultos automaticamente:{' '}
                    {folgasDaPrevia.foraPrevia > 0
                      ? `${folgasDaPrevia.foraPrevia} fora desta prévia`
                      : ''}
                    {folgasDaPrevia.foraPrevia > 0 && folgasDaPrevia.foraMes > 0 ? ' • ' : ''}
                    {folgasDaPrevia.foraMes > 0
                      ? `${folgasDaPrevia.foraMes} de outro mês`
                      : ''}
                  </span>
                )}
              </div>

              {/* Chips dos PDFs de Folga anexados */}
              {arquivosFolgasAgrupados.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span className="text-slate-500 font-semibold">Escalas de Folga carregadas:</span>
                  {arquivosFolgasAgrupados.map((arq) => (
                    <span
                      key={arq.nome}
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 border ${
                        arq.itensNaPrevia > 0
                          ? 'bg-[#0f1322] border-purple-500/40 text-slate-200'
                          : 'bg-[#0f1322]/50 border-[#252c4a] text-slate-500'
                      }`}
                      title={`${arq.nome} — ${arq.itensNaPrevia} registro(s) nesta prévia`}
                    >
                      <FileText className="w-2.5 h-2.5 text-purple-400" />
                      Folga Nº {arq.numeroEscala}
                      {arq.itensNaPrevia > 0 && (
                        <span className="text-purple-300 font-bold">({arq.itensNaPrevia})</span>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoverArquivoFolgasAdm(arq.nome)}
                        className="text-slate-500 hover:text-red-400 cursor-pointer ml-0.5"
                        title={`Remover ${arq.nome}`}
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Formulário rápido para inserir Folga ADM manual */}
              {formFolgaAberto && linhasPreviaBase.length > 0 && (
                <form
                  onSubmit={handleSubmitFolgaRapida}
                  className="bg-[#0f1322] border border-purple-500/40 rounded-md p-2 grid grid-cols-1 md:grid-cols-12 gap-2 items-end"
                >
                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-semibold text-purple-300 mb-0.5">
                      Policial (desta Prévia)
                    </label>
                    <select
                      value={folgaPmReBase || linhasPreviaBase[0]?.reBase || ''}
                      onChange={(e) => setFolgaPmReBase(e.target.value)}
                      className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-white outline-none focus:border-purple-400"
                    >
                      {linhasPreviaBase.map((l) => (
                        <option key={l.reBase} value={l.reBase} className="bg-[#15192d]">
                          {l.postoGrad} {l.re} {l.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-semibold text-purple-300 mb-0.5">
                      Data
                    </label>
                    <input
                      type="date"
                      value={folgaDataIso}
                      onChange={(e) => setFolgaDataIso(e.target.value)}
                      required
                      className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs font-mono text-white outline-none focus:border-purple-400"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-semibold text-purple-300 mb-0.5">
                      Tipo de Folga
                    </label>
                    <select
                      value={folgaTipoManual}
                      onChange={(e) => setFolgaTipoManual(e.target.value as TipoFolgaAdm)}
                      className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-white outline-none focus:border-purple-400"
                    >
                      <option value="INTEGRAL" className="bg-[#15192d]">
                        Integral (A — 0 DA)
                      </option>
                      <option value="MEIO_EXPEDIENTE" className="bg-[#15192d]">
                        Meio Exp. (0 — 0 DA)
                      </option>
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                      {folgaTipoManual === 'MEIO_EXPEDIENTE'
                        ? 'Horário / Motivo (opc.)'
                        : 'Motivo (opcional)'}
                    </label>
                    <div className="flex gap-1">
                      {folgaTipoManual === 'MEIO_EXPEDIENTE' && (
                        <input
                          type="text"
                          value={folgaHorarioManual}
                          onChange={(e) => setFolgaHorarioManual(e.target.value)}
                          placeholder="08h às 13h"
                          className="w-24 bg-[#15192d] border border-[#2e3559] rounded px-1.5 py-1 text-xs text-white outline-none focus:border-purple-400"
                        />
                      )}
                      <input
                        type="text"
                        value={folgaMotivoManual}
                        onChange={(e) => setFolgaMotivoManual(e.target.value)}
                        placeholder="Ex: Eleição, Comp. feriado..."
                        className="flex-1 min-w-0 bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-white outline-none focus:border-purple-400"
                      />
                    </div>
                  </div>
                  <div className="md:col-span-2 flex items-center gap-1">
                    <button
                      type="submit"
                      className="flex-1 px-2.5 py-1 rounded text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
                    >
                      Aplicar
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormFolgaAberto(false)}
                      className="p-1 rounded text-slate-400 hover:text-white hover:bg-[#222744] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              )}

              {/* Lista de Folgas ADM */}
              {linhasPreviaBase.length === 0 ? (
                <div className="bg-[#0f1322]/70 border border-dashed border-[#2e3559] rounded-md px-3 py-4 text-center text-xs text-slate-400">
                  Processe as escalas semanais da Administração primeiro — depois anexe os PDFs de
                  Controle de Folga Semanal para aplicar folgas integrais (A) e meios expedientes (0).
                </div>
              ) : folgasFiltradas.length === 0 ? (
                <div className="bg-[#0f1322]/70 border border-dashed border-[#2e3559] rounded-md px-3 py-3 text-center text-xs text-slate-400">
                  {folgasDaPrevia.todas.length === 0
                    ? `Nenhuma folga semanal da Administração carregada para ${MESES_NOMES[mes - 1]}/${ano}. Clique em "Anexar Folgas ADM (.pdf)" para importar os controles semanais.`
                    : 'Nenhuma folga corresponde ao filtro selecionado.'}
                </div>
              ) : (
                <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                  {folgasFiltradas.map((av) => {
                    const ehIntegral = av.item.tipo === 'INTEGRAL';
                    const bordaStatus =
                      av.status === 'recusada'
                        ? 'border-slate-700/60 bg-[#0f1322]/40 opacity-65'
                        : av.status === 'aprovada'
                          ? 'border-purple-500/50 bg-purple-950/20'
                          : 'border-purple-500/35 bg-[#0f1322]';
                    const temOverride = codigosOverrideFolgasAdm[av.chaveOverride] !== undefined;

                    return (
                      <div
                        key={av.item.id}
                        className={`border rounded-md px-2.5 py-2 flex flex-col gap-1.5 ${bordaStatus}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="text-[10px] font-mono font-bold text-purple-200 bg-[#222744] px-1.5 py-0.5 rounded">
                              {formatarDataBr(av.item.dataIso)}
                            </span>
                            {av.item.numeroEscala && (
                              <span className="text-[10px] font-mono text-slate-300 bg-[#15192d] border border-[#252c4a] px-1.5 py-0.5 rounded">
                                Nº {av.item.numeroEscala}
                              </span>
                            )}
                            {av.item.secao && (
                              <span className="text-[10px] font-semibold text-slate-300 bg-[#15192d] border border-[#252c4a] px-1.5 py-0.5 rounded">
                                {av.item.secao}
                              </span>
                            )}
                            {ehIntegral ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border bg-purple-950/80 text-purple-200 border-purple-500/50">
                                <CalendarOff className="w-2.5 h-2.5" />
                                Integral (0 DA)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border bg-indigo-950/80 text-indigo-200 border-indigo-500/50">
                                <Clock className="w-2.5 h-2.5" />
                                Meio Exp.{av.item.horarioFolga ? ` ${av.item.horarioFolga}` : ''} (0 DA)
                              </span>
                            )}
                            {av.item.motivoExtra && (
                              <span className="text-[10px] text-amber-200 bg-amber-950/50 border border-amber-500/35 px-1.5 py-0.5 rounded">
                                {av.item.motivoExtra}
                              </span>
                            )}
                            {av.status === 'aprovada' && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-purple-300">
                                <CheckCircle2 className="w-3 h-3" /> Aplicada
                              </span>
                            )}
                            {av.status === 'recusada' && (
                              <span className="text-[10px] font-semibold text-slate-400">
                                Recusada
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {av.policialCasado && (
                              <button
                                type="button"
                                onClick={() =>
                                  onFocarPoliciaisNaPrevia(
                                    [av.policialCasado!.reBase],
                                    `Folga ADM: ${av.policialCasado!.label}`
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-[#222744] hover:bg-purple-700 text-purple-200 cursor-pointer"
                                title="Localizar este policial na Prévia Editável"
                              >
                                <Eye className="w-3 h-3" />
                                Ver na prévia
                              </button>
                            )}
                            {av.status !== 'aprovada' && (
                              <button
                                type="button"
                                onClick={() => onDecidirFolgaAdm(av.item.id, 'aprovada')}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                Aprovar
                              </button>
                            )}
                            {av.status !== 'recusada' && (
                              <button
                                type="button"
                                onClick={() => onDecidirFolgaAdm(av.item.id, 'recusada')}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#222744] hover:bg-red-950/70 text-slate-300 hover:text-red-300 border border-[#3a4370] cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                                Recusar
                              </button>
                            )}
                            {av.status !== 'pendente' && (
                              <button
                                type="button"
                                onClick={() => onDecidirFolgaAdm(av.item.id, 'pendente')}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#222744] hover:bg-[#2e3559] text-slate-300 cursor-pointer"
                                title="Reverter decisão"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Desfazer
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#15192d] border border-[#252c4a] rounded px-2 py-1">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="font-bold text-white">
                              {av.policialCasado?.label ||
                                `${av.item.postoGrad} ${av.item.re} ${av.item.nome}`}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 font-mono text-[10px] bg-[#0f1322] border rounded px-1.5 py-0.5 ${
                                temOverride ? 'border-sky-400/70' : 'border-purple-500/40'
                              }`}
                            >
                              <span className="text-slate-400">
                                {String(av.dia).padStart(2, '0')}/{String(mes).padStart(2, '0')}
                              </span>
                              <span className="text-slate-300">{av.codigoAntes || '∅'}</span>
                              <ArrowRight className="w-2.5 h-2.5 text-purple-400" />
                              <select
                                aria-label={`Código Folga ${av.policialCasado?.label || av.item.nome} dia ${av.dia}`}
                                value={av.codigoDepois}
                                onChange={(e) =>
                                  onAlterarCodigoOverrideFolgaAdm(
                                    av.chaveOverride,
                                    e.target.value as CodigoFrequencia
                                  )
                                }
                                className="bg-transparent text-purple-300 font-bold outline-none cursor-pointer pr-0.5"
                                title="Clique para ajustar o código aplicado (ex.: A ou 0)"
                              >
                                {CODIGOS_DISPONIVEIS.map((cod) => (
                                  <option
                                    key={cod || 'vazio'}
                                    value={cod}
                                    className="bg-[#15192d] text-white"
                                  >
                                    {cod || '∅'}
                                  </option>
                                ))}
                              </select>
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-[10px] font-mono shrink-0">
                            <span
                              className={
                                av.deltaMeiaDA > 0
                                  ? 'text-emerald-300 font-bold'
                                  : av.deltaMeiaDA < 0
                                    ? 'text-amber-300 font-bold'
                                    : 'text-slate-400'
                              }
                            >
                              1/2 DA: {formatarDelta(av.deltaMeiaDA)}
                            </span>
                            <span
                              className={
                                av.deltaAA > 0
                                  ? 'text-emerald-300 font-bold'
                                  : av.deltaAA < 0
                                    ? 'text-amber-300 font-bold'
                                    : 'text-slate-400'
                              }
                            >
                              AA: {formatarDelta(av.deltaAA)}
                            </span>
                          </div>
                        </div>

                        {av.avisos.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {av.avisos.map((aviso, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 text-[10px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded px-1.5 py-0.5"
                              >
                                <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                                {aviso}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
