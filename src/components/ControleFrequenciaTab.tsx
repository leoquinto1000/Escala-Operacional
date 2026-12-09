import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  PenLine,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {
  CodigoFrequencia,
  DiariaSipaRegistro,
  FolgaAdmItem,
  LancamentoExtraManual,
  LinhaFrequenciaMensal,
  OrdemServicoItem,
  OrigemCelulaDia,
  RegistroPlanilhaBase,
  ResultadoExtracaoPdf,
  StatusAprovacaoOS,
  TipoLancamentoExtra,
} from '../types/frequencia';
import {
  chaveReSemZeros,
  CODIGOS_DISPONIVEIS,
  consolidarFrequenciaMensal,
  diasNoMes,
  formatarDataBr,
  formatarPeriodoCurtoObs,
  isFimDeSemana,
  iterarDiasNoMes,
  MESES_ABREV,
  MESES_NOMES,
  normalizarPatente,
  normalizarReBase,
  parseIsoDate,
} from '../utils/frequenciaEngine';
import { parsePlanilhaBase } from '../utils/planilhaBaseParser';
import {
  ASSINATURAS_PADRAO,
  AssinaturasFrequencia,
  exportarFrequenciaXlsx,
} from '../utils/exportarFrequenciaXlsx';
import { extrairEscalaPdfNoNavegador } from '../utils/pdfEscalaBrowserParser';
import { extrairSipaNoNavegador } from '../utils/sipaDiariaBrowserParser';
import { mesclarRegistrosSipa } from '../utils/sipaDiariaParserCore';
import { extrairOrdemServicoPdfNoNavegador } from '../utils/ordemServicoBrowserParser';
import { avaliarItensOsContraPrevia } from '../utils/ordemServicoParserCore';
import { extrairFolgaAdmPdfNoNavegador } from '../utils/folgaAdmBrowserParser';
import { avaliarFolgasAdmContraPrevia, mesclarFolgasAdm } from '../utils/folgaAdmParserCore';
import { DocumentosComplementaresPanel } from './DocumentosComplementaresPanel';

const STORAGE_KEY_ASSINATURAS = 'bprv_frequencia_assinaturas_v1';
const STORAGE_KEY_EXTRAS = 'bprv_frequencia_extras_v1';
const STORAGE_KEY_SIPA = 'bprv_frequencia_sipa_v1';
const STORAGE_KEY_OS_ITENS = 'bprv_frequencia_os_itens_v1';
const STORAGE_KEY_OS_DECISOES = 'bprv_frequencia_os_decisoes_v1';
const STORAGE_KEY_OS_OVERRIDES = 'bprv_frequencia_os_overrides_v1';
const STORAGE_KEY_OS_DIAS_OVERRIDES = 'bprv_frequencia_os_dias_overrides_v1';
const STORAGE_KEY_FOLGAS_ITENS = 'bprv_frequencia_folgas_adm_itens_v1';
const STORAGE_KEY_FOLGAS_DECISOES = 'bprv_frequencia_folgas_adm_decisoes_v1';
const STORAGE_KEY_FOLGAS_OVERRIDES = 'bprv_frequencia_folgas_adm_overrides_v1';

const OPCOES_TIPO_EXTRA: Array<{ value: TipoLancamentoExtra; label: string }> = [
  { value: 'DIARIA_DILIGENCIA', label: '0 — Diária Diligência (aplica 0 na célula e grava na Observação)' },
  { value: '1', label: '1 — Serviço / Curso / Missão (8h a 12h: EAP, Câmara Temática, Hab. AIN, Eleição)' },
  { value: '0', label: '0 — Serviço / Expediente Reduzido (< 8h: 0 em 1/2 DA, +1 em AA)' },
  { value: '2', label: '2 — Turno Operacional (12h a 18h)' },
  { value: '3', label: '3 — Dobra Contínua (18h a 24h)' },
  { value: 'DS', label: 'DS — Dispensa do Serviço (Fundo Amarelo, sem 1/2 DA / AA)' },
  { value: 'CV', label: 'CV — Convalescença Médica (Fundo Amarelo, sem 1/2 DA / AA)' },
  { value: 'A_AMARELO', label: 'A (Amarelo) — Núpcias, Lic. Paternidade, Luto ou Fim CEP' },
  { value: 'F', label: 'F — Férias (Fundo Laranja)' },
  { value: 'LP', label: 'LP — Licença-Prêmio (Fundo Amarelo)' },
  { value: 'LTS', label: 'LTS — Licença Tratamento de Saúde (Fundo Amarelo)' },
  { value: 'A', label: 'A — Folga / Afastamento comum' },
  { value: 'FS', label: 'FS — Falta ao Serviço' },
  { value: 'REGIME_5X2', label: 'Regime 5x2 — Seg a Sex = 1 / Sáb e Dom = A' },
  { value: 'BRANCO', label: 'Em branco — Curso Longo Externo / Inatividade / TOR / Transferência' },
];

const LABEL_CURTO_TIPO_EXTRA: Record<TipoLancamentoExtra, string> = {
  DIARIA_DILIGENCIA: '0 (Diária Dilig.)',
  '0': '0 (<8h)',
  '1': '1 (8h–12h)',
  '2': '2 (12h–18h)',
  '3': '3 (18h–24h)',
  DS: 'DS (Dispensa)',
  CV: 'CV (Conval.)',
  A_AMARELO: 'A (Amarelo)',
  F: 'F (Férias)',
  LP: 'LP',
  LTS: 'LTS',
  A: 'A (Folga)',
  FS: 'FS',
  REGIME_5X2: 'Regime 5x2',
  BRANCO: 'Em branco',
};

function carregarAssinaturasSalvas(): AssinaturasFrequencia {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ASSINATURAS);
    if (!raw) return ASSINATURAS_PADRAO;
    const parsed = JSON.parse(raw) as Partial<AssinaturasFrequencia>;
    return {
      elaborador: {
        nome: parsed.elaborador?.nome ?? ASSINATURAS_PADRAO.elaborador.nome,
        cargo: parsed.elaborador?.cargo ?? ASSINATURAS_PADRAO.elaborador.cargo,
      },
      conferencia: {
        nome: parsed.conferencia?.nome ?? ASSINATURAS_PADRAO.conferencia.nome,
        cargo: parsed.conferencia?.cargo ?? ASSINATURAS_PADRAO.conferencia.cargo,
      },
      comandante: {
        nome: parsed.comandante?.nome ?? ASSINATURAS_PADRAO.comandante.nome,
        cargo: parsed.comandante?.cargo ?? ASSINATURAS_PADRAO.comandante.cargo,
      },
    };
  } catch {
    return ASSINATURAS_PADRAO;
  }
}

function carregarExtrasSalvos(): LancamentoExtraManual[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_EXTRAS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LancamentoExtraManual[]) : [];
  } catch {
    return [];
  }
}

function carregarSipaSalvos(): DiariaSipaRegistro[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SIPA);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DiariaSipaRegistro[]) : [];
  } catch {
    return [];
  }
}

function carregarItensOsSalvos(): OrdemServicoItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_OS_ITENS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OrdemServicoItem[]) : [];
  } catch {
    return [];
  }
}

function carregarDecisoesOsSalvas(): Record<string, StatusAprovacaoOS> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_OS_DECISOES);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, StatusAprovacaoOS>) : {};
  } catch {
    return {};
  }
}

function carregarOverridesOsSalvos(): Record<string, CodigoFrequencia> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_OS_OVERRIDES);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, CodigoFrequencia>) : {};
  } catch {
    return {};
  }
}

function carregarDiasOverridesOsSalvos(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_OS_DIAS_OVERRIDES);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function carregarItensFolgasSalvos(): FolgaAdmItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_FOLGAS_ITENS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FolgaAdmItem[]) : [];
  } catch {
    return [];
  }
}

function carregarDecisoesFolgasSalvas(): Record<string, StatusAprovacaoOS> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_FOLGAS_DECISOES);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, StatusAprovacaoOS>) : {};
  } catch {
    return {};
  }
}

function carregarOverridesFolgasSalvos(): Record<string, CodigoFrequencia> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_FOLGAS_OVERRIDES);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, CodigoFrequencia>) : {};
  } catch {
    return {};
  }
}

interface ControleFrequenciaTabProps {
  onNotificar: (mensagem: string, tipo?: 'sucesso' | 'aviso' | 'erro') => void;
}

interface PdfFilaItem {
  id: string;
  file: File;
  nome: string;
  tamanhoKb: number;
  status: 'pendente' | 'processando' | 'concluido' | 'erro';
  erroMensagem?: string;
  extracao?: ResultadoExtracaoPdf;
}

async function fileParaBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

const MESES_FILENAME_MAP: Record<string, number> = {
  JAN: 1,
  FEV: 2,
  MAR: 3,
  ABR: 4,
  MAI: 5,
  JUN: 6,
  JUL: 7,
  AGO: 8,
  SET: 9,
  OUT: 10,
  NOV: 11,
  DEZ: 12,
};

function detectarCompetenciaDeNomes(nomes: string[]): { mes: number; ano: number } | null {
  const contagem = new Map<string, number>();
  for (const nome of nomes) {
    const upper = nome.toUpperCase();
    const matches = upper.matchAll(
      /\d{1,2}\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)(\d{2,4})/g
    );
    let achou = false;
    for (const m of matches) {
      const mesNum = MESES_FILENAME_MAP[m[1]];
      let anoNum = parseInt(m[2], 10);
      if (anoNum < 100) anoNum += 2000;
      if (mesNum && anoNum >= 2020 && anoNum <= 2040) {
        const key = `${anoNum}-${mesNum}`;
        contagem.set(key, (contagem.get(key) || 0) + 1);
        achou = true;
      }
    }
    if (!achou) {
      const mNum = upper.match(/\.(\d{2})\.(\d{2})\b/);
      if (mNum) {
        const mesNum = parseInt(mNum[1], 10);
        const anoNum = 2000 + parseInt(mNum[2], 10);
        if (mesNum >= 1 && mesNum <= 12 && anoNum >= 2020 && anoNum <= 2040) {
          const key = `${anoNum}-${mesNum}`;
          contagem.set(key, (contagem.get(key) || 0) + 1);
        }
      }
    }
  }
  let melhorKey = '';
  let melhorCount = 0;
  for (const [k, v] of contagem.entries()) {
    if (v > melhorCount) {
      melhorCount = v;
      melhorKey = k;
    }
  }
  if (!melhorKey) return null;
  const [anoStr, mesStr] = melhorKey.split('-');
  return { ano: parseInt(anoStr, 10), mes: parseInt(mesStr, 10) };
}

function detectarCompetenciaDeExtracoes(
  extracoes: ResultadoExtracaoPdf[]
): { mes: number; ano: number; diasCount: number } | null {
  const contagem = new Map<string, number>();
  for (const ext of extracoes) {
    for (const iso of ext.datasSemanaIso || []) {
      const m = iso.match(/^(\d{4})-(\d{2})-\d{2}$/);
      if (!m) continue;
      const key = `${parseInt(m[1], 10)}-${parseInt(m[2], 10)}`;
      contagem.set(key, (contagem.get(key) || 0) + 1);
    }
  }
  let melhorKey = '';
  let melhorCount = 0;
  for (const [k, v] of contagem.entries()) {
    if (v > melhorCount) {
      melhorCount = v;
      melhorKey = k;
    }
  }
  if (!melhorKey) return null;
  const [anoStr, mesStr] = melhorKey.split('-');
  return { ano: parseInt(anoStr, 10), mes: parseInt(mesStr, 10), diasCount: melhorCount };
}

function contarAlocacoesNaCompetencia(
  ext: ResultadoExtracaoPdf,
  mesAlvo: number,
  anoAlvo: number
): number {
  const prefix = `${anoAlvo}-${String(mesAlvo).padStart(2, '0')}-`;
  return (ext.alocacoesPagina1 || []).filter((a) => (a.dataIso || '').startsWith(prefix)).length;
}

type AbaAuditoria = 'divergencias' | 'novos' | 'regras' | 'conflitos' | 'justificativas';

export const ControleFrequenciaTab: React.FC<ControleFrequenciaTabProps> = ({ onNotificar }) => {
  const [mes, setMes] = useState<number>(11); // NOV padrão
  const [ano, setAno] = useState<number>(2026);

  const [pdfsFila, setPdfsFila] = useState<PdfFilaItem[]>([]);
  const [planilhaBase, setPlanilhaBase] = useState<RegistroPlanilhaBase[]>([]);
  const [planilhaBaseInfo, setPlanilhaBaseInfo] = useState<{
    nomeArquivo: string;
    aba: string;
    total: number;
  } | null>(null);

  const [decisoesRE, setDecisoesRE] = useState<Record<string, 'base' | 'pdf'>>({});
  const [novosConfirmados, setNovosConfirmados] = useState<Record<string, boolean>>({});
  const [regrasAtivas, setRegrasAtivas] = useState<Record<string, boolean>>({});
  const [edicoesManuais, setEdicoesManuais] = useState<Record<string, CodigoFrequencia>>({});
  const [observacoesManuais, setObservacoesManuais] = useState<Record<string, string>>({});
  const [lancamentosExtras, setLancamentosExtras] =
    useState<LancamentoExtraManual[]>(carregarExtrasSalvos);
  const [diariasSipa, setDiariasSipa] = useState<DiariaSipaRegistro[]>(carregarSipaSalvos);
  const [carregandoSipa, setCarregandoSipa] = useState(false);
  const [itensOS, setItensOS] = useState<OrdemServicoItem[]>(carregarItensOsSalvos);
  const [decisoesOS, setDecisoesOS] =
    useState<Record<string, StatusAprovacaoOS>>(carregarDecisoesOsSalvas);
  const [codigosOverrideOS, setCodigosOverrideOS] =
    useState<Record<string, CodigoFrequencia>>(carregarOverridesOsSalvos);
  const [diasOverrideOS, setDiasOverrideOS] =
    useState<Record<string, number>>(carregarDiasOverridesOsSalvos);
  const [carregandoOS, setCarregandoOS] = useState(false);
  const [itensFolgasAdm, setItensFolgasAdm] =
    useState<FolgaAdmItem[]>(carregarItensFolgasSalvos);
  const [decisoesFolgasAdm, setDecisoesFolgasAdm] =
    useState<Record<string, StatusAprovacaoOS>>(carregarDecisoesFolgasSalvas);
  const [codigosOverrideFolgasAdm, setCodigosOverrideFolgasAdm] =
    useState<Record<string, CodigoFrequencia>>(carregarOverridesFolgasSalvos);
  const [carregandoFolgasAdm, setCarregandoFolgasAdm] = useState(false);
  const [filtroRapidoPrevia, setFiltroRapidoPrevia] = useState<'todos' | 'dd' | 'os' | 'folga' | 'alerta'>('todos');
  const [focoPoliciaisPrevia, setFocoPoliciaisPrevia] = useState<{ reBases: string[]; label: string } | null>(null);

  // Estado do formulário de Lançamento Extra (Fora da Escala PDF)
  const [painelExtrasAberto, setPainelExtrasAberto] = useState(false);
  const [extraPmSelecionado, setExtraPmSelecionado] = useState<string>('__manual__');
  const [extraPostoManual, setExtraPostoManual] = useState('Sd PM');
  const [extraReManual, setExtraReManual] = useState('');
  const [extraNomeManual, setExtraNomeManual] = useState('');
  const [extraTipo, setExtraTipo] = useState<TipoLancamentoExtra>('1');
  const [extraDataInicio, setExtraDataInicio] = useState(
    () => `${ano}-${String(mes).padStart(2, '0')}-01`
  );
  const [extraDataTermino, setExtraDataTermino] = useState('');
  const [extraObservacao, setExtraObservacao] = useState('');
  const [extraSobrescrever, setExtraSobrescrever] = useState(true);

  useEffect(() => {
    const prefixoMes = `${ano}-${String(mes).padStart(2, '0')}-`;
    if (!extraDataInicio || !extraDataInicio.startsWith(prefixoMes)) {
      const primeiroDia = `${prefixoMes}01`;
      setExtraDataInicio(primeiroDia);
      setExtraDataTermino('');
    }
  }, [mes, ano]);

  const [modoLeitura, setModoLeitura] = useState<'local' | 'gemini'>('local');
  const [processando, setProcessando] = useState(false);
  const [progressoTexto, setProgressoTexto] = useState('');
  const [progressoAtual, setProgressoAtual] = useState(0);
  const [progressoTotal, setProgressoTotal] = useState(0);
  const [ultimoResumoLido, setUltimoResumoLido] = useState('');
  const [exportando, setExportando] = useState(false);
  const [buscaEfetivo, setBuscaEfetivo] = useState('');
  const [abaAuditoria, setAbaAuditoria] = useState<AbaAuditoria>('divergencias');
  const [assinaturas, setAssinaturas] = useState<AssinaturasFrequencia>(carregarAssinaturasSalvas);
  const [painelAssinaturasAberto, setPainelAssinaturasAberto] = useState(false);

  const salvarExtrasStorage = (lista: LancamentoExtraManual[]) => {
    try {
      localStorage.setItem(STORAGE_KEY_EXTRAS, JSON.stringify(lista));
    } catch {
      // ignore storage quota errors
    }
  };

  const atualizarAssinatura = (
    bloco: keyof AssinaturasFrequencia,
    campo: 'nome' | 'cargo',
    valor: string
  ) => {
    setAssinaturas((prev) => {
      const proximo: AssinaturasFrequencia = {
        ...prev,
        [bloco]: {
          ...prev[bloco],
          [campo]: campo === 'nome' ? valor.toUpperCase() : valor,
        },
      };
      try {
        localStorage.setItem(STORAGE_KEY_ASSINATURAS, JSON.stringify(proximo));
      } catch {
        // ignore storage quota errors
      }
      return proximo;
    });
  };

  const restaurarAssinaturasPadrao = () => {
    setAssinaturas(ASSINATURAS_PADRAO);
    try {
      localStorage.setItem(STORAGE_KEY_ASSINATURAS, JSON.stringify(ASSINATURAS_PADRAO));
    } catch {
      // ignore storage quota errors
    }
    onNotificar('Assinaturas do rodapé restauradas para o padrão.');
  };

  const inputPdfRef = useRef<HTMLInputElement | null>(null);
  const inputExcelRef = useRef<HTMLInputElement | null>(null);
  const previaRef = useRef<HTMLDivElement | null>(null);

  const extracoesConcluidas = useMemo(
    () => pdfsFila.filter((p) => p.status === 'concluido' && p.extracao).map((p) => p.extracao!),
    [pdfsFila]
  );

  const totalDiasMes = useMemo(() => diasNoMes(mes, ano), [mes, ano]);

  const consolidadoPreOs = useMemo(
    () =>
      consolidarFrequenciaMensal({
        mes,
        ano,
        extracoes: extracoesConcluidas,
        planilhaBase,
        decisoesRE,
        novosConfirmados,
        regrasAtivas,
        edicoesManuais: {},
        observacoesManuais: {},
        lancamentosExtras,
      }),
    [
      mes,
      ano,
      extracoesConcluidas,
      planilhaBase,
      decisoesRE,
      novosConfirmados,
      regrasAtivas,
      lancamentosExtras,
    ]
  );

  const avaliacoesOS = useMemo(
    () =>
      avaliarItensOsContraPrevia({
        itens: itensOS,
        linhasPreviaBase: consolidadoPreOs.linhas,
        decisoes: decisoesOS,
        mes,
        ano,
        extracoes: extracoesConcluidas,
        codigosOverride: codigosOverrideOS,
        diasOverride: diasOverrideOS,
      }),
    [
      itensOS,
      consolidadoPreOs.linhas,
      decisoesOS,
      mes,
      ano,
      extracoesConcluidas,
      codigosOverrideOS,
      diasOverrideOS,
    ]
  );

  const alteracoesOsAprovadas = useMemo(() => {
    const prioridadeEventoOS = (tipo: OrdemServicoItem['tipoEvento']): number => {
      if (tipo === 'TROCA' || tipo === 'INVERSAO') return 2;
      if (tipo === 'ADEQUACAO_TROCA_DIA') return 1;
      return 0;
    };
    return avaliacoesOS
      .filter((av) => av.classificacao === 'IMPACTO_PELOTAO' && av.status === 'aprovada')
      .sort((a, b) => prioridadeEventoOS(a.item.tipoEvento) - prioridadeEventoOS(b.item.tipoEvento))
      .flatMap((av) => av.alteracoes);
  }, [avaliacoesOS]);

  const detalhesOsInformativos = useMemo(() => {
    const lista: Array<{ reBase: string; dia: number; texto: string }> = [];
    for (const av of avaliacoesOS) {
      if (av.classificacao !== 'INFORMATIVO_PELOTAO') continue;
      const texto = `OS ${av.item.osNumero} (Item ${av.item.numeroItem} • Informativo): ${av.item.textoOriginal}`;
      for (const iso of av.item.datasPrincipalIso || []) {
        const p = parseIsoDate(iso);
        if (!p || p.mes !== mes || p.ano !== ano) continue;
        for (const pm of av.policiaisCasados) {
          lista.push({ reBase: pm.reBase, dia: p.dia, texto });
        }
      }
    }
    return lista;
  }, [avaliacoesOS, mes, ano]);

  const avaliacoesFolgasAdm = useMemo(
    () =>
      avaliarFolgasAdmContraPrevia({
        itens: itensFolgasAdm,
        linhasPreviaBase: consolidadoPreOs.linhas,
        decisoes: decisoesFolgasAdm,
        mes,
        ano,
        codigosOverride: codigosOverrideFolgasAdm,
      }),
    [
      itensFolgasAdm,
      consolidadoPreOs.linhas,
      decisoesFolgasAdm,
      mes,
      ano,
      codigosOverrideFolgasAdm,
    ]
  );

  const alteracoesFolgasAprovadas = useMemo(
    () =>
      avaliacoesFolgasAdm
        .filter((av) => av.classificacao === 'IMPACTO_PREVIA' && av.status === 'aprovada' && av.alteracao)
        .map((av) => av.alteracao!),
    [avaliacoesFolgasAdm]
  );

  const consolidado = useMemo(
    () =>
      consolidarFrequenciaMensal({
        mes,
        ano,
        extracoes: extracoesConcluidas,
        planilhaBase,
        decisoesRE,
        novosConfirmados,
        regrasAtivas,
        edicoesManuais,
        observacoesManuais,
        lancamentosExtras,
        diariasSipa,
        alteracoesFolgasAprovadas,
        alteracoesOsAprovadas,
        detalhesOsInformativos,
      }),
    [
      mes,
      ano,
      extracoesConcluidas,
      planilhaBase,
      decisoesRE,
      novosConfirmados,
      regrasAtivas,
      edicoesManuais,
      observacoesManuais,
      lancamentosExtras,
      diariasSipa,
      alteracoesFolgasAprovadas,
      alteracoesOsAprovadas,
      detalhesOsInformativos,
    ]
  );

  const salvarSipaStorage = (lista: DiariaSipaRegistro[]) => {
    try {
      localStorage.setItem(STORAGE_KEY_SIPA, JSON.stringify(lista));
    } catch {
      // ignore storage quota errors
    }
  };

  const salvarItensOsStorage = (lista: OrdemServicoItem[]) => {
    try {
      localStorage.setItem(STORAGE_KEY_OS_ITENS, JSON.stringify(lista));
    } catch {
      // ignore storage quota errors
    }
  };

  const salvarDecisoesOsStorage = (mapa: Record<string, StatusAprovacaoOS>) => {
    try {
      localStorage.setItem(STORAGE_KEY_OS_DECISOES, JSON.stringify(mapa));
    } catch {
      // ignore storage quota errors
    }
  };

  const salvarOverridesOsStorage = (mapa: Record<string, CodigoFrequencia>) => {
    try {
      localStorage.setItem(STORAGE_KEY_OS_OVERRIDES, JSON.stringify(mapa));
    } catch {
      // ignore storage quota errors
    }
  };

  const salvarDiasOverridesOsStorage = (mapa: Record<string, number>) => {
    try {
      localStorage.setItem(STORAGE_KEY_OS_DIAS_OVERRIDES, JSON.stringify(mapa));
    } catch {
      // ignore storage quota errors
    }
  };

  const salvarItensFolgasStorage = (lista: FolgaAdmItem[]) => {
    try {
      localStorage.setItem(STORAGE_KEY_FOLGAS_ITENS, JSON.stringify(lista));
    } catch {
      // ignore storage quota errors
    }
  };

  const salvarDecisoesFolgasStorage = (mapa: Record<string, StatusAprovacaoOS>) => {
    try {
      localStorage.setItem(STORAGE_KEY_FOLGAS_DECISOES, JSON.stringify(mapa));
    } catch {
      // ignore storage quota errors
    }
  };

  const salvarOverridesFolgasStorage = (mapa: Record<string, CodigoFrequencia>) => {
    try {
      localStorage.setItem(STORAGE_KEY_FOLGAS_OVERRIDES, JSON.stringify(mapa));
    } catch {
      // ignore storage quota errors
    }
  };

  const limparObsManuaisParaRes = (reBases: Iterable<string>) => {
    setObservacoesManuais((prev) => {
      let alterou = false;
      const next = { ...prev };
      for (const rb of reBases) {
        if (next[rb] !== undefined) {
          delete next[rb];
          alterou = true;
        }
      }
      return alterou ? next : prev;
    });
  };

  const handleImportarSipa = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setCarregandoSipa(true);
    try {
      const novosColetados: DiariaSipaRegistro[] = [];
      let duplicadasInternas = 0;

      for (const file of Array.from(files)) {
        const res = await extrairSipaNoNavegador(file);
        novosColetados.push(...res.registros);
        duplicadasInternas += res.duplicadasRemovidas;
      }

      if (novosColetados.length === 0) {
        onNotificar('Nenhuma Diária Diligência válida encontrada nos arquivos SIPA enviados.', 'aviso');
        return;
      }

      const { registros, adicionados, ignoradosDuplicados } = mesclarRegistrosSipa(
        diariasSipa,
        novosColetados
      );
      setDiariasSipa(registros);
      salvarSipaStorage(registros);

      const mapaSemZerosParaReBase = new Map<string, string>();
      for (const l of consolidadoPreOs.linhas) {
        mapaSemZerosParaReBase.set(chaveReSemZeros(l.reBase), l.reBase);
      }

      // Limpa eventuais edições manuais e observações congeladas nas células substituídas pelo SIPA no mês atual
      const resAfetados = new Set<string>();
      setEdicoesManuais((prev) => {
        const next = { ...prev };
        for (const reg of novosColetados) {
          const p = parseIsoDate(reg.dataDeslocamentoIso);
          if (p && p.mes === mes && p.ano === ano) {
            const rbAtivo = mapaSemZerosParaReBase.get(chaveReSemZeros(reg.reBase)) || reg.reBase;
            delete next[`${rbAtivo}_${p.dia}`];
            resAfetados.add(rbAtivo);
          }
        }
        return next;
      });
      if (resAfetados.size > 0) limparObsManuaisParaRes(resAfetados);

      const aplicadasAqui = registros.filter((r) => {
        const p = parseIsoDate(r.dataDeslocamentoIso);
        return Boolean(
          p && p.mes === mes && p.ano === ano && mapaSemZerosParaReBase.has(chaveReSemZeros(r.reBase))
        );
      }).length;
      const totalDuplicadas = duplicadasInternas + ignoradosDuplicados;

      onNotificar(
        `SIPA importado: ${adicionados} nova(s) diária(s) (${aplicadasAqui} aplicada(s) nesta prévia${totalDuplicadas > 0 ? `, ${totalDuplicadas} repetição(ões) no mesmo dia ignorada(s)` : ''}).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao ler relatório SIPA.';
      onNotificar(msg, 'erro');
    } finally {
      setCarregandoSipa(false);
    }
  };

  const handleAdicionarSipaManual = (params: {
    linha: LinhaFrequenciaMensal;
    dataIso: string;
    destino: string;
    motivo: string;
  }) => {
    const { linha, dataIso, destino, motivo } = params;
    const chaveUnica = `${chaveReSemZeros(linha.reBase)}_${dataIso}`;
    const jaExiste = diariasSipa.some(
      (r) => `${chaveReSemZeros(r.reBase)}_${r.dataDeslocamentoIso}` === chaveUnica
    );
    if (jaExiste) {
      onNotificar(
        `${linha.postoGrad} ${linha.nome} já possui Diária Diligência lançada em ${formatarDataBr(dataIso)} (não é permitido duplicar o mesmo dia).`,
        'aviso'
      );
      return;
    }

    const novoReg: DiariaSipaRegistro = {
      id: chaveUnica,
      reBase: linha.reBase,
      re: linha.re,
      nomeFavorecido: linha.nome,
      dataDeslocamentoIso: dataIso,
      numeroDiaria: 'MANUAL',
      dlcDiaIdf: '',
      opmCodigo: '',
      opmDescricao: '',
      destino,
      tipoDiaria: 'DIÁRIA DILIGÊNCIA',
      motivo: motivo || 'DIÁRIA DILIGÊNCIA',
      statusAtual: 'Inserida manualmente',
      valor: '',
      arquivoOrigem: 'Inserção Manual',
    };

    const { registros } = mesclarRegistrosSipa(diariasSipa, [novoReg]);
    setDiariasSipa(registros);
    salvarSipaStorage(registros);

    const p = parseIsoDate(dataIso);
    if (p && p.mes === mes && p.ano === ano) {
      setEdicoesManuais((prev) => {
        const next = { ...prev };
        delete next[`${linha.reBase}_${p.dia}`];
        return next;
      });
      limparObsManuaisParaRes([linha.reBase]);
    }

    onNotificar(
      `DD aplicada na prévia: ${linha.postoGrad} ${linha.nome} em ${formatarDataBr(dataIso)} → 0.`
    );
  };

  const handleRemoverRegistroSipa = (id: string) => {
    const alvo = diariasSipa.find((r) => r.id === id);
    setDiariasSipa((prev) => {
      const next = prev.filter((r) => r.id !== id);
      salvarSipaStorage(next);
      return next;
    });
    if (alvo) limparObsManuaisParaRes([alvo.reBase]);
    onNotificar('Registro de Diária Diligência removido da prévia.');
  };

  const handleLimparSipa = () => {
    setDiariasSipa([]);
    salvarSipaStorage([]);
    onNotificar('Todos os registros SIPA foram removidos.');
  };

  const handleImportarOS = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setCarregandoOS(true);
    try {
      const todosNovos: OrdemServicoItem[] = [];
      let arquivosLidos = 0;

      for (const file of Array.from(files)) {
        if (!file.name.toLowerCase().endsWith('.pdf')) continue;
        const res = await extrairOrdemServicoPdfNoNavegador({ file, anoPadrao: ano });
        todosNovos.push(...res.itens);
        arquivosLidos++;
      }

      if (todosNovos.length === 0) {
        onNotificar('Nenhum item reconhecido nos PDFs de Ordem de Serviço enviados.', 'aviso');
        return;
      }

      const arquivosReimportados = new Set(todosNovos.map((it) => it.arquivoOrigem));
      const mapa = new Map<string, OrdemServicoItem>();
      for (const it of itensOS) {
        if (!arquivosReimportados.has(it.arquivoOrigem)) {
          mapa.set(it.id, it);
        }
      }
      let novosAdicionados = 0;
      for (const it of todosNovos) {
        if (!mapa.has(it.id)) novosAdicionados++;
        mapa.set(it.id, it);
      }
      const listaFinal = Array.from(mapa.values());
      setItensOS(listaFinal);
      salvarItensOsStorage(listaFinal);

      onNotificar(
        `${arquivosLidos} Ordem(ns) de Serviço lida(s): ${novosAdicionados} item(ns) adicionado(s) à fila (exibindo somente os policiais desta prévia).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao ler PDF de Ordem de Serviço.';
      onNotificar(msg, 'erro');
    } finally {
      setCarregandoOS(false);
    }
  };

  const handleAdicionarOsManual = (item: OrdemServicoItem, aprovarImediatamente: boolean) => {
    const proximosItens = [...itensOS, item];
    setItensOS(proximosItens);
    salvarItensOsStorage(proximosItens);
    if (aprovarImediatamente) {
      setDecisoesOS((prev) => {
        const next: Record<string, StatusAprovacaoOS> = { ...prev, [item.id]: 'aprovada' };
        salvarDecisoesOsStorage(next);
        return next;
      });
      const resAfetados = item.policiais.map((p) => p.reBase).filter(Boolean);
      const datasAfetadas = [
        ...(item.datasPrincipalIso || []),
        ...(item.datasCompensacaoIso || []),
      ];
      setEdicoesManuais((prev) => {
        const next = { ...prev };
        for (const rb of resAfetados) {
          for (const iso of datasAfetadas) {
            const p = parseIsoDate(iso);
            if (p && p.mes === mes && p.ano === ano) {
              delete next[`${rb}_${p.dia}`];
            }
          }
        }
        return next;
      });
      limparObsManuaisParaRes(resAfetados);
    }
    onNotificar(`Alteração ${item.osNumero} inserida e aplicada na Prévia Editável.`);
  };

  const handleAlterarCodigoOverrideOS = (
    chaveOverride: string,
    codigo: CodigoFrequencia | undefined
  ) => {
    setCodigosOverrideOS((prev) => {
      const next = { ...prev };
      if (codigo === undefined) {
        delete next[chaveOverride];
      } else {
        next[chaveOverride] = codigo;
      }
      salvarOverridesOsStorage(next);
      return next;
    });
  };

  const handleAlterarDiasOverrideOS = (itemId: string, qtdDias: number | undefined) => {
    setDiasOverrideOS((prev) => {
      const next = { ...prev };
      if (qtdDias === undefined || qtdDias < 1) {
        delete next[itemId];
      } else {
        next[itemId] = Math.max(1, Math.min(60, Math.round(qtdDias)));
      }
      salvarDiasOverridesOsStorage(next);
      return next;
    });
    const av = avaliacoesOS.find((a) => a.item.id === itemId);
    if (av && av.policiaisCasados.length > 0) {
      limparObsManuaisParaRes(av.policiaisCasados.map((p) => p.reBase));
    }
  };

  const handleDecidirItemOS = (itemId: string, decisao: StatusAprovacaoOS) => {
    setDecisoesOS((prev) => {
      const next = { ...prev, [itemId]: decisao };
      salvarDecisoesOsStorage(next);
      return next;
    });

    const av = avaliacoesOS.find((a) => a.item.id === itemId);
    if (av && av.alteracoes.length > 0) {
      if (decisao === 'aprovada') {
        setEdicoesManuais((prev) => {
          const next = { ...prev };
          for (const alt of av.alteracoes) {
            delete next[`${alt.reBase}_${alt.dia}`];
          }
          return next;
        });
      }
      limparObsManuaisParaRes(av.alteracoes.map((a) => a.reBase));
    }

    if (decisao === 'aprovada') {
      onNotificar('Alteração da Ordem de Serviço aprovada e aplicada na prévia.');
    } else if (decisao === 'recusada') {
      onNotificar('Alteração da Ordem de Serviço recusada.');
    } else {
      onNotificar('Decisão revertida para pendente.');
    }
  };

  const handleAprovarTodasPendentesOS = () => {
    const pendentes = avaliacoesOS.filter(
      (av) => av.classificacao === 'IMPACTO_PELOTAO' && av.status === 'pendente'
    );
    if (pendentes.length === 0) return;

    setDecisoesOS((prev) => {
      const next = { ...prev };
      for (const av of pendentes) {
        next[av.item.id] = 'aprovada';
      }
      salvarDecisoesOsStorage(next);
      return next;
    });

    const resAfetados = new Set<string>();
    setEdicoesManuais((prev) => {
      const next = { ...prev };
      for (const av of pendentes) {
        for (const alt of av.alteracoes) {
          delete next[`${alt.reBase}_${alt.dia}`];
          resAfetados.add(alt.reBase);
        }
      }
      return next;
    });
    if (resAfetados.size > 0) limparObsManuaisParaRes(resAfetados);

    onNotificar(`${pendentes.length} alteração(ões) de OS aprovada(s) e aplicada(s) na prévia.`);
  };

  const handleRemoverArquivoOS = (arquivoNome: string) => {
    const removidosIds = new Set<string>(
      itensOS.filter((it) => it.arquivoOrigem === arquivoNome).map((it) => it.id)
    );
    const proximosItens = itensOS.filter((it) => it.arquivoOrigem !== arquivoNome);
    setItensOS(proximosItens);
    salvarItensOsStorage(proximosItens);

    setDecisoesOS((prev) => {
      const next = { ...prev };
      for (const id of removidosIds) delete next[id];
      salvarDecisoesOsStorage(next);
      return next;
    });
    setCodigosOverrideOS((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(next)) {
        const prefixId = k.split('_').slice(0, -2).join('_');
        if (removidosIds.has(prefixId)) delete next[k];
      }
      salvarOverridesOsStorage(next);
      return next;
    });
    setDiasOverrideOS((prev) => {
      const next = { ...prev };
      for (const id of removidosIds) delete next[id];
      salvarDiasOverridesOsStorage(next);
      return next;
    });
    onNotificar(`Ordem de Serviço "${arquivoNome}" removida da fila.`);
  };

  const handleLimparOS = () => {
    setItensOS([]);
    setDecisoesOS({});
    setCodigosOverrideOS({});
    setDiasOverrideOS({});
    salvarItensOsStorage([]);
    salvarDecisoesOsStorage({});
    salvarOverridesOsStorage({});
    salvarDiasOverridesOsStorage({});
    onNotificar('Fila de Ordens de Serviço limpa.');
  };

  const handleImportarFolgasAdm = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setCarregandoFolgasAdm(true);
    try {
      const todosNovos: FolgaAdmItem[] = [];
      let arquivosLidos = 0;

      for (const file of Array.from(files)) {
        const res = await extrairFolgaAdmPdfNoNavegador({ file, ano });
        todosNovos.push(...res.itens);
        arquivosLidos++;
      }

      if (todosNovos.length === 0) {
        onNotificar(
          'Nenhuma folga reconhecida nos PDFs enviados. Verifique se o documento é uma Escala de Folga Semanal da Administração.',
          'aviso'
        );
        return;
      }

      const arquivosReimportados = new Set(todosNovos.map((it) => it.arquivoOrigem));
      const baseSemReimportados = itensFolgasAdm.filter(
        (it) => !arquivosReimportados.has(it.arquivoOrigem)
      );
      const { itens: listaFinal, adicionados } = mesclarFolgasAdm(baseSemReimportados, todosNovos);
      setItensFolgasAdm(listaFinal);
      salvarItensFolgasStorage(listaFinal);

      onNotificar(
        `${arquivosLidos} Escala(s) de Folga ADM lida(s): ${adicionados} registro(s) carregado(s) para conferência e aprovação.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao ler PDF de Escala de Folga ADM.';
      onNotificar(msg, 'erro');
    } finally {
      setCarregandoFolgasAdm(false);
    }
  };

  const handleAdicionarFolgaAdmManual = (
    item: FolgaAdmItem,
    aprovarImediatamente: boolean
  ) => {
    const { itens: listaFinal } = mesclarFolgasAdm(itensFolgasAdm, [item]);
    setItensFolgasAdm(listaFinal);
    salvarItensFolgasStorage(listaFinal);
    if (aprovarImediatamente) {
      setDecisoesFolgasAdm((prev) => {
        const next: Record<string, StatusAprovacaoOS> = { ...prev, [item.id]: 'aprovada' };
        salvarDecisoesFolgasStorage(next);
        return next;
      });
      const p = parseIsoDate(item.dataIso);
      if (p && p.mes === mes && p.ano === ano) {
        setEdicoesManuais((prev) => {
          const next = { ...prev };
          delete next[`${item.reBase}_${p.dia}`];
          return next;
        });
        limparObsManuaisParaRes([item.reBase]);
      }
    }
    onNotificar(`Folga ADM de ${item.postoGrad} ${item.nome} inserida e aplicada na Prévia.`);
  };

  const handleAlterarCodigoOverrideFolgaAdm = (
    chaveOverride: string,
    codigo: CodigoFrequencia | undefined
  ) => {
    setCodigosOverrideFolgasAdm((prev) => {
      const next = { ...prev };
      if (codigo === undefined) {
        delete next[chaveOverride];
      } else {
        next[chaveOverride] = codigo;
      }
      salvarOverridesFolgasStorage(next);
      return next;
    });
  };

  const handleDecidirFolgaAdm = (itemId: string, decisao: StatusAprovacaoOS) => {
    setDecisoesFolgasAdm((prev) => {
      const next = { ...prev, [itemId]: decisao };
      salvarDecisoesFolgasStorage(next);
      return next;
    });

    const av = avaliacoesFolgasAdm.find((a) => a.item.id === itemId);
    if (av && av.policialCasado) {
      if (decisao === 'aprovada') {
        setEdicoesManuais((prev) => {
          const next = { ...prev };
          delete next[`${av.policialCasado!.reBase}_${av.dia}`];
          return next;
        });
      }
      limparObsManuaisParaRes([av.policialCasado.reBase]);
    }

    if (decisao === 'aprovada') {
      onNotificar('Folga ADM aprovada e aplicada na prévia.');
    } else if (decisao === 'recusada') {
      onNotificar('Folga ADM recusada.');
    } else {
      onNotificar('Decisão da Folga ADM revertida para pendente.');
    }
  };

  const handleAprovarTodasPendentesFolgasAdm = () => {
    const pendentes = avaliacoesFolgasAdm.filter(
      (av) => av.classificacao === 'IMPACTO_PREVIA' && av.status === 'pendente'
    );
    if (pendentes.length === 0) return;

    setDecisoesFolgasAdm((prev) => {
      const next = { ...prev };
      for (const av of pendentes) {
        next[av.item.id] = 'aprovada';
      }
      salvarDecisoesFolgasStorage(next);
      return next;
    });

    const resAfetados = new Set<string>();
    setEdicoesManuais((prev) => {
      const next = { ...prev };
      for (const av of pendentes) {
        if (av.policialCasado) {
          delete next[`${av.policialCasado.reBase}_${av.dia}`];
          resAfetados.add(av.policialCasado.reBase);
        }
      }
      return next;
    });
    if (resAfetados.size > 0) limparObsManuaisParaRes(resAfetados);

    onNotificar(`${pendentes.length} folga(s) ADM aprovada(s) e aplicada(s) na prévia.`);
  };

  const handleRemoverArquivoFolgasAdm = (arquivoNome: string) => {
    const removidosIds = new Set<string>(
      itensFolgasAdm.filter((it) => it.arquivoOrigem === arquivoNome).map((it) => it.id)
    );
    const proximosItens = itensFolgasAdm.filter((it) => it.arquivoOrigem !== arquivoNome);
    setItensFolgasAdm(proximosItens);
    salvarItensFolgasStorage(proximosItens);

    setDecisoesFolgasAdm((prev) => {
      const next = { ...prev };
      for (const id of removidosIds) delete next[id];
      salvarDecisoesFolgasStorage(next);
      return next;
    });
    setCodigosOverrideFolgasAdm((prev) => {
      const next = { ...prev };
      for (const id of removidosIds) delete next[`${id}_codigo`];
      salvarOverridesFolgasStorage(next);
      return next;
    });
    onNotificar(`Escala de Folga "${arquivoNome}" removida.`);
  };

  const handleLimparFolgasAdm = () => {
    setItensFolgasAdm([]);
    setDecisoesFolgasAdm({});
    setCodigosOverrideFolgasAdm({});
    salvarItensFolgasStorage([]);
    salvarDecisoesFolgasStorage({});
    salvarOverridesFolgasStorage({});
    onNotificar('Fila de Folgas ADM limpa.');
  };

  const handleFocarPoliciaisNaPrevia = (reBases: string[], label: string) => {
    if (reBases.length === 0) return;
    setFocoPoliciaisPrevia({ reBases, label });
    setFiltroRapidoPrevia('todos');
    setBuscaEfetivo('');
    previaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const linhasComJustificativa = useMemo(
    () => consolidado.linhas.filter((l) => l.observacao.trim().length > 0),
    [consolidado.linhas]
  );

  const extrasDoMesAtual = useMemo(() => {
    const mesPrefix = `${ano}-${String(mes).padStart(2, '0')}-`;
    const mesIni = `${mesPrefix}01`;
    const mesFim = `${mesPrefix}${String(totalDiasMes).padStart(2, '0')}`;
    return lancamentosExtras.filter((ex) => {
      const fim = ex.dataTerminoIso || ex.dataInicioIso;
      return ex.dataInicioIso <= mesFim && fim >= mesIni;
    });
  }, [lancamentosExtras, ano, mes, totalDiasMes]);

  const handleAdicionarLancamentoExtra = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraDataInicio) {
      onNotificar('Informe pelo menos a Data de Início do lançamento extra.', 'aviso');
      return;
    }
    const fimFinal = extraDataTermino || extraDataInicio;
    if (fimFinal < extraDataInicio) {
      onNotificar('A Data de Término não pode ser anterior à Data de Início.', 'erro');
      return;
    }

    let postoFinal = '';
    let reFinal = '';
    let nomeFinal = '';
    let reBaseFinal = '';

    if (extraPmSelecionado !== '__manual__') {
      const linha = consolidado.linhas.find((l) => l.reBase === extraPmSelecionado);
      if (linha) {
        postoFinal = linha.postoGrad;
        reFinal = linha.re;
        nomeFinal = linha.nome;
        reBaseFinal = linha.reBase;
      }
    }

    if (!reBaseFinal) {
      const reLimpo = extraReManual.trim().toUpperCase();
      const nomeLimpo = extraNomeManual.trim();
      if (!reLimpo || !nomeLimpo) {
        onNotificar('Selecione um policial da lista ou informe Posto/Grad, RE e Nome.', 'aviso');
        return;
      }
      postoFinal = normalizarPatente(extraPostoManual);
      reFinal = reLimpo;
      nomeFinal = nomeLimpo;
      reBaseFinal = normalizarReBase(reLimpo);
    }

    const obsLimpa = extraObservacao.trim().toUpperCase();
    const obsFinal =
      obsLimpa ||
      (extraTipo === 'DIARIA_DILIGENCIA'
        ? `DIÁRIA DILIGÊNCIA ${formatarPeriodoCurtoObs(extraDataInicio, fimFinal)}`
        : '');

    const novoItem: LancamentoExtraManual = {
      id: `ext_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      reBase: reBaseFinal,
      postoGrad: postoFinal,
      re: reFinal,
      nome: nomeFinal,
      tipo: extraTipo,
      dataInicioIso: extraDataInicio,
      dataTerminoIso: fimFinal,
      observacao: obsFinal,
      sobrescrever: extraSobrescrever,
    };

    const diasAfetadosNoMes = iterarDiasNoMes(extraDataInicio, fimFinal, mes, ano);

    const atualizada = [...lancamentosExtras, novoItem];
    setLancamentosExtras(atualizada);
    salvarExtrasStorage(atualizada);

    // Garante que o lançamento extra recém-inserido atualize a Prévia Editável imediatamente,
    // limpando edições manuais anteriores nas mesmas células e mesclando observação manual se existir.
    if (diasAfetadosNoMes.length > 0) {
      setEdicoesManuais((prev) => {
        let alterou = false;
        const next = { ...prev };
        for (const dia of diasAfetadosNoMes) {
          const k = `${reBaseFinal}_${dia}`;
          if (next[k] !== undefined) {
            delete next[k];
            alterou = true;
          }
        }
        return alterou ? next : prev;
      });

      if (obsFinal) {
        setObservacoesManuais((prev) => {
          if (prev[reBaseFinal] === undefined) return prev;
          const atualObs = prev[reBaseFinal].trim().toUpperCase();
          if (atualObs.includes(obsFinal)) return prev;
          return {
            ...prev,
            [reBaseFinal]: atualObs ? `${atualObs} / ${obsFinal}` : obsFinal,
          };
        });
      }

      // Se a busca estiver filtrando a tabela e escondendo este policial, limpa a busca para mostrar a mudança na hora
      if (buscaEfetivo.trim()) {
        const q = buscaEfetivo.trim().toLowerCase();
        const apareceNaBusca =
          nomeFinal.toLowerCase().includes(q) ||
          reFinal.toLowerCase().includes(q) ||
          postoFinal.toLowerCase().includes(q) ||
          obsFinal.toLowerCase().includes(q);
        if (!apareceNaBusca) {
          setBuscaEfetivo('');
        }
      }
    }

    setExtraObservacao('');
    setExtraDataTermino('');
    if (extraPmSelecionado === '__manual__') {
      setExtraReManual('');
      setExtraNomeManual('');
    }

    if (diasAfetadosNoMes.length === 0) {
      onNotificar(
        `Lançamento salvo, mas a data informada (${formatarDataBr(extraDataInicio)}) não pertence a ${MESES_ABREV[mes - 1]}/${ano}. Ajuste o mês ou a data para refletir na prévia.`,
        'aviso'
      );
    } else {
      const diasResumo =
        diasAfetadosNoMes.length === 1
          ? `dia ${String(diasAfetadosNoMes[0]).padStart(2, '0')}/${String(mes).padStart(2, '0')}`
          : `dias ${String(diasAfetadosNoMes[0]).padStart(2, '0')} a ${String(diasAfetadosNoMes[diasAfetadosNoMes.length - 1]).padStart(2, '0')}/${String(mes).padStart(2, '0')}`;
      onNotificar(
        `Aplicado na prévia editável: ${postoFinal} ${reFinal} ${nomeFinal} — ${LABEL_CURTO_TIPO_EXTRA[extraTipo]} (${diasResumo}).`
      );
    }
  };

  const handleRemoverLancamentoExtra = (id: string) => {
    const atualizada = lancamentosExtras.filter((item) => item.id !== id);
    setLancamentosExtras(atualizada);
    salvarExtrasStorage(atualizada);
  };

  const handleLimparLancamentosExtras = () => {
    setLancamentosExtras([]);
    salvarExtrasStorage([]);
    onNotificar('Todos os lançamentos extras manuais foram removidos.', 'aviso');
  };

  const contadoresPrevia = useMemo(() => {
    let comDd = 0;
    let comOs = 0;
    let comFolga = 0;
    let comAlerta = 0;
    for (const l of consolidado.linhas) {
      const origens = Object.values(l.diasOrigem || {});
      if (origens.includes('SIPA')) comDd++;
      if (origens.includes('OS')) comOs++;
      if (origens.includes('FOLGA')) comFolga++;
      const temAlerta = Object.entries(l.diasAlertaAusencia || {}).some(
        ([d, ativo]) => ativo && (l.dias[Number(d)] ?? '') === ''
      );
      if (temAlerta) comAlerta++;
    }
    return { comDd, comOs, comFolga, comAlerta };
  }, [consolidado.linhas]);

  const linhasFiltradas = useMemo(() => {
    let base = consolidado.linhas;

    if (focoPoliciaisPrevia && focoPoliciaisPrevia.reBases.length > 0) {
      const focoSet = new Set(focoPoliciaisPrevia.reBases);
      base = base.filter((l) => focoSet.has(l.reBase));
    } else if (filtroRapidoPrevia === 'dd') {
      base = base.filter((l) => Object.values(l.diasOrigem || {}).includes('SIPA'));
    } else if (filtroRapidoPrevia === 'os') {
      base = base.filter((l) => Object.values(l.diasOrigem || {}).includes('OS'));
    } else if (filtroRapidoPrevia === 'folga') {
      base = base.filter((l) => Object.values(l.diasOrigem || {}).includes('FOLGA'));
    } else if (filtroRapidoPrevia === 'alerta') {
      base = base.filter((l) =>
        Object.entries(l.diasAlertaAusencia || {}).some(
          ([d, ativo]) => ativo && (l.dias[Number(d)] ?? '') === ''
        )
      );
    }

    const q = buscaEfetivo.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (l) =>
        l.nome.toLowerCase().includes(q) ||
        l.re.toLowerCase().includes(q) ||
        l.postoGrad.toLowerCase().includes(q) ||
        l.observacao.toLowerCase().includes(q)
    );
  }, [consolidado.linhas, buscaEfetivo, filtroRapidoPrevia, focoPoliciaisPrevia]);

  const contagemTrocasAlertas = useMemo(() => {
    const trocas = consolidado.regrasObservacoes.filter(
      (r) => r.tipo === 'TROCA' || r.tipo === 'INVERSAO'
    ).length;
    const missoes = consolidado.regrasObservacoes.length - trocas;
    return { trocas, missoes };
  }, [consolidado.regrasObservacoes]);

  const totalAlertas =
    consolidado.divergenciasRE.length +
    consolidado.policiaisNovos.length +
    consolidado.regrasObservacoes.length +
    consolidado.conflitos.length;

  const resumoTotais = useMemo(() => {
    let somaMeiaDA = 0;
    let somaAA = 0;
    for (const l of consolidado.linhas) {
      somaMeiaDA += l.meiaDA;
      somaAA += l.aa;
    }
    return { somaMeiaDA, somaAA };
  }, [consolidado.linhas]);

  const competenciaDetectadaPdfs = useMemo(
    () => detectarCompetenciaDeExtracoes(extracoesConcluidas),
    [extracoesConcluidas]
  );

  const totalAlocacoesNoMesSelecionado = useMemo(
    () =>
      extracoesConcluidas.reduce(
        (acc, ext) => acc + contarAlocacoesNaCompetencia(ext, mes, ano),
        0
      ),
    [extracoesConcluidas, mes, ano]
  );

  const limparEstadosAuditoria = () => {
    setDecisoesRE({});
    setNovosConfirmados({});
    setRegrasAtivas({});
    setEdicoesManuais({});
    setObservacoesManuais({});
    setUltimoResumoLido('');
    setProgressoAtual(0);
    setProgressoTotal(0);
  };

  const opmDetectada = useMemo(() => {
    const encontrada = extracoesConcluidas.find((ext) => ext.opm && ext.opm.trim().length > 0)?.opm;
    return encontrada ? encontrada.trim() : '';
  }, [extracoesConcluidas]);

  const handleAdicionarPdfs = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const novos: PdfFilaItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!f.name.toLowerCase().endsWith('.pdf') && f.type !== 'application/pdf') {
        onNotificar(`Arquivo "${f.name}" ignorado: envie apenas arquivos PDF.`, 'aviso');
        continue;
      }
      novos.push({
        id: `${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`,
        file: f,
        nome: f.name,
        tamanhoKb: Math.max(1, Math.round(f.size / 1024)),
        status: 'pendente',
      });
    }

    if (novos.length > 0) {
      setPdfsFila((prev) => {
        const nomesExistentes = new Set(prev.map((p) => p.nome));
        const filtrados = novos.filter((n) => !nomesExistentes.has(n.nome));
        return [...prev, ...filtrados];
      });

      // Se a fila estava vazia, pré-ajustar Mês/Ano pelo nome dos arquivos
      if (pdfsFila.length === 0) {
        const compNome = detectarCompetenciaDeNomes(novos.map((n) => n.nome));
        if (compNome && (compNome.mes !== mes || compNome.ano !== ano)) {
          setMes(compNome.mes);
          setAno(compNome.ano);
          onNotificar(
            `${novos.length} escala(s) anexada(s) e competência ajustada para ${MESES_ABREV[compNome.mes - 1]}/${compNome.ano}. Clique em "Processar Escalas".`
          );
          if (inputPdfRef.current) inputPdfRef.current.value = '';
          return;
        }
      }

      onNotificar(`${novos.length} escala(s) PDF anexada(s). Clique em "Processar Escalas".`);
    }
    if (inputPdfRef.current) inputPdfRef.current.value = '';
  };

  const handleUploadPlanilhaBase = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    try {
      const { registros, abaUtilizada } = await parsePlanilhaBase(file);
      setPlanilhaBase(registros);
      setPlanilhaBaseInfo({
        nomeArquivo: file.name,
        aba: abaUtilizada,
        total: registros.length,
      });
      onNotificar(
        `Planilha base "${file.name}" importada (${registros.length} policiais da aba ${abaUtilizada}).`
      );
    } catch (err) {
      onNotificar(
        err instanceof Error ? err.message : 'Erro ao ler planilha base (.xls/.xlsx).',
        'erro'
      );
    } finally {
      if (inputExcelRef.current) inputExcelRef.current.value = '';
    }
  };

  const extrairUmPdf = async (
    item: PdfFilaItem,
    modo: 'local' | 'gemini'
  ): Promise<ResultadoExtracaoPdf> => {
    // Leitura Direta roda 100% no navegador (sem depender de backend / sem erro 404 na Vercel)
    if (modo === 'local') {
      return extrairEscalaPdfNoNavegador({
        file: item.file,
        ano,
      });
    }

    const pdfBase64 = await fileParaBase64(item.file);
    const apiUrl = new URL('/api/frequencia/extrair-pdf', window.location.origin).toString();
    const resp = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: item.nome,
        pdfBase64,
        mes,
        ano,
      }),
    });

    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      if (resp.status === 404) {
        throw new Error(
          'Rota da IA Gemini indisponível nesta hospedagem (HTTP 404). Selecione o motor "Leitura Direta PDF (Sem Cota)", que funciona 100% no navegador.'
        );
      }
      const rawBody = (await resp.text().catch(() => ''))
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const trecho = rawBody ? ` — "${rawBody.slice(0, 120)}"` : '';
      throw new Error(
        `Servidor retornou resposta não-JSON (HTTP ${resp.status}) em ${resp.url || apiUrl}${trecho}`
      );
    }

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || `Erro HTTP ${resp.status} ao extrair ${item.nome}`);
    }
    return data as ResultadoExtracaoPdf;
  };

  const handleProcessarPdfs = async (reprocessarTodos = false) => {
    const alvos = reprocessarTodos
      ? pdfsFila
      : pdfsFila.filter((p) => p.status !== 'concluido');

    if (alvos.length === 0) {
      onNotificar('Todas as escalas anexadas já foram processadas.', 'aviso');
      return;
    }

    setProcessando(true);
    setProgressoTotal(alvos.length);
    setProgressoAtual(0);
    setUltimoResumoLido('');
    let sucessos = 0;
    let falhas = 0;
    const resultadosLote: ResultadoExtracaoPdf[] = [];

    for (let i = 0; i < alvos.length; i++) {
      const item = alvos[i];
      setProgressoTexto(`Lendo ${i + 1} de ${alvos.length}: ${item.nome}`);
      setPdfsFila((prev) =>
        prev.map((p) =>
          p.id === item.id ? { ...p, status: 'processando', erroMensagem: undefined } : p
        )
      );

      try {
        const resultado = await extrairUmPdf(item, modoLeitura);
        sucessos++;
        resultadosLote.push(resultado);
        setProgressoAtual(i + 1);
        setUltimoResumoLido(
          `Escala ${resultado.numeroEscala || item.nome} (${formatarDataBr(resultado.periodoInicioIso)} a ${formatarDataBr(resultado.periodoFimIso)}): +${resultado.alocacoesPagina1.length} turnos Pág.1, ${resultado.afastamentosPagina2.length} afastamentos Pág.2.`
        );
        setPdfsFila((prev) =>
          prev.map((p) =>
            p.id === item.id
              ? { ...p, status: 'concluido', extracao: resultado, erroMensagem: undefined }
              : p
          )
        );
        // Yield briefly so the user sees the progress bar and 31-day grid update week by week
        if (i < alvos.length - 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 260));
        }
      } catch (err) {
        falhas++;
        setProgressoAtual(i + 1);
        const msg = err instanceof Error ? err.message : 'Erro ao processar PDF.';
        setPdfsFila((prev) =>
          prev.map((p) =>
            p.id === item.id ? { ...p, status: 'erro', erroMensagem: msg } : p
          )
        );
      }
    }

    setProcessando(false);
    setProgressoTexto('');

    // Auto-ajustar Mês/Ano se as escalas recém-lidas não tiverem nenhum dia na competência selecionada
    if (resultadosLote.length > 0) {
      const alocacoesNaCompAtual = resultadosLote.reduce(
        (acc, r) => acc + contarAlocacoesNaCompetencia(r, mes, ano),
        0
      );
      const compDetectada = detectarCompetenciaDeExtracoes(resultadosLote);
      if (
        alocacoesNaCompAtual === 0 &&
        compDetectada &&
        (compDetectada.mes !== mes || compDetectada.ano !== ano)
      ) {
        setMes(compDetectada.mes);
        setAno(compDetectada.ano);
        onNotificar(
          `${sucessos} escala(s) lida(s)! Competência ajustada automaticamente para ${MESES_ABREV[compDetectada.mes - 1]}/${compDetectada.ano} conforme as datas dos PDFs.`
        );
        return;
      }
    }

    if (falhas === 0) {
      onNotificar(`${sucessos} escala(s) PDF extraída(s) e consolidada(s) com sucesso!`);
    } else if (sucessos > 0) {
      onNotificar(
        `${sucessos} escala(s) concluída(s) e ${falhas} com erro. Verifique os itens destacados.`,
        'aviso'
      );
    } else {
      onNotificar('Falha ao extrair os PDFs. Verifique os erros exibidos na lista.', 'erro');
    }
  };

  const handleExportarExcel = async () => {
    if (consolidado.linhas.length === 0) {
      onNotificar('Nenhum policial consolidado para exportar.', 'aviso');
      return;
    }
    setExportando(true);
    try {
      const nomeArquivo = await exportarFrequenciaXlsx({
        mes,
        ano,
        opm: opmDetectada || undefined,
        assinaturas,
        resultado: consolidado,
        extracoes: extracoesConcluidas,
        lancamentosExtras: extrasDoMesAtual,
      });
      onNotificar(`Planilha oficial "${nomeArquivo}" exportada com sucesso!`);
    } catch (err) {
      onNotificar(
        err instanceof Error ? err.message : 'Erro ao gerar planilha Excel (.xlsx).',
        'erro'
      );
    } finally {
      setExportando(false);
    }
  };

  const handleAlterarCelula = (reBase: string, dia: number, novoCodigo: CodigoFrequencia) => {
    setEdicoesManuais((prev) => ({
      ...prev,
      [`${reBase}_${dia}`]: novoCodigo,
    }));
  };

  const getCellStyleClasses = (
    codigo: CodigoFrequencia,
    isFds: boolean,
    isManual: boolean,
    isAmareloEspecial: boolean,
    isAlertaAusencia: boolean,
    origem?: OrigemCelulaDia
  ) => {
    let base =
      'w-full h-7 text-center text-[11px] font-bold rounded-none outline-none cursor-pointer appearance-none transition-colors border-0 ';
    if (codigo === 'F') {
      base += 'bg-[#FF9900] text-slate-950 ';
    } else if (codigo === 'LP' || codigo === 'LTS' || codigo === 'DS' || codigo === 'CV' || isAmareloEspecial) {
      base += 'bg-[#FFFF00] text-slate-950 ';
    } else if (codigo === 'FS') {
      base += 'bg-red-500 text-white ';
    } else if (isAlertaAusencia && codigo === '') {
      base += 'bg-[#FF6666] text-white hover:bg-[#ff5252] ';
    } else if (isFds) {
      base += 'bg-[#CCCCFF] text-slate-950 ';
    } else if (codigo === '1' || codigo === '2' || codigo === '3' || codigo === '0') {
      base += 'bg-[#1a213d] text-emerald-300 hover:bg-[#253059] ';
    } else if (codigo === 'A') {
      base += 'bg-[#121629] text-slate-400 hover:bg-[#1e2545] ';
    } else {
      base += 'bg-[#0e1222] text-slate-600 hover:bg-[#1c2340] ';
    }

    if (origem === 'SIPA') {
      base += 'ring-2 ring-inset ring-sky-400 ';
    } else if (origem === 'OS') {
      base += 'ring-2 ring-inset ring-emerald-400 ';
    } else if (origem === 'FOLGA') {
      base += 'ring-2 ring-inset ring-purple-400 ';
    } else if (isManual) {
      base += 'ring-1 ring-inset ring-amber-400 ';
    }
    return base;
  };

  const totalEdicoesManuais =
    Object.keys(edicoesManuais).length + Object.keys(observacoesManuais).length;

  return (
    <div className="flex-1 flex flex-col gap-3 overflow-y-auto pr-1 select-text">
      {/* Cabeçalho e Barra de Competência */}
      <div className="bg-[#15192d] border border-[#2e3559] rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#ff7043]" />
            <h2 className="text-sm font-bold text-white tracking-tight">
              Controle de Frequência (1/2 DA e AA) — {opmDetectada || 'OPM detectada automaticamente do PDF'}
            </h2>
          </div>
          <p className="text-[11px] text-[#9aa5cc] mt-0.5">
            Gera a planilha mensal unificada (aba <span className="font-mono text-slate-200">Pag_1_2</span> +{' '}
            <span className="font-mono text-slate-200">Auditoria_e_Divergencias</span>) a partir das Escalas Operacionais semanais em PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Competência: Mês */}
          <div className="flex items-center gap-1.5 bg-[#0f1322] border border-[#2e3559] rounded px-2.5 py-1.5">
            <label htmlFor="freq-mes" className="text-[11px] font-semibold text-[#9aa5cc]">
              MÊS:
            </label>
            <select
              id="freq-mes"
              value={mes}
              onChange={(e) => setMes(Number(e.target.value))}
              className="bg-transparent text-xs font-bold text-white outline-none cursor-pointer"
            >
              {MESES_ABREV.map((abrev, idx) => (
                <option key={abrev} value={idx + 1} className="bg-[#15192d] text-white">
                  {abrev} — {MESES_NOMES[idx]}
                </option>
              ))}
            </select>
          </div>

          {/* Competência: Ano */}
          <div className="flex items-center gap-1.5 bg-[#0f1322] border border-[#2e3559] rounded px-2.5 py-1.5">
            <label htmlFor="freq-ano" className="text-[11px] font-semibold text-[#9aa5cc]">
              ANO:
            </label>
            <input
              id="freq-ano"
              type="number"
              min={2020}
              max={2040}
              value={ano}
              onChange={(e) => setAno(Number(e.target.value) || 2026)}
              className="w-16 bg-transparent text-xs font-bold text-white outline-none"
            />
          </div>

          {/* Motor de Leitura */}
          <div className="flex items-center gap-1.5 bg-[#0f1322] border border-[#2e3559] rounded px-2.5 py-1.5">
            <label htmlFor="freq-modo" className="text-[11px] font-semibold text-[#9aa5cc]">
              MOTOR:
            </label>
            <select
              id="freq-modo"
              value={modoLeitura}
              disabled={processando}
              onChange={(e) => setModoLeitura(e.target.value as 'local' | 'gemini')}
              className="bg-transparent text-xs font-bold text-emerald-300 outline-none cursor-pointer disabled:opacity-50"
            >
              <option value="local" className="bg-[#15192d] text-white">
                Leitura Direta PDF (Sem Cota)
              </option>
              <option value="gemini" className="bg-[#15192d] text-white">
                IA Gemini (API)
              </option>
            </select>
          </div>

          <button
            type="button"
            disabled={processando || pdfsFila.length === 0}
            onClick={() => handleProcessarPdfs(false)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-bold bg-[#ff7043] hover:bg-[#f45b2c] text-white shadow-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            {processando ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {processando ? 'Lendo Escalas...' : 'Processar Escalas'}
          </button>

          <button
            type="button"
            disabled={exportando || consolidado.linhas.length === 0}
            onClick={handleExportarExcel}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            {exportando ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Exportar Planilha Oficial (.xlsx)
          </button>
        </div>
      </div>

      {/* Progresso ao Vivo da Leitura (atualiza a grade conforme cada escala é lida) */}
      {(processando || ultimoResumoLido) && (
        <div
          className={`rounded-lg px-3.5 py-2.5 border flex flex-col gap-1.5 transition-all ${
            processando
              ? 'bg-amber-950/40 border-amber-500/50 text-amber-100'
              : 'bg-emerald-950/35 border-emerald-500/40 text-emerald-100'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              {processando ? (
                <Loader2 className="w-4 h-4 animate-spin text-amber-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span className="font-bold">
                {processando
                  ? progressoTexto || 'Processando escalas...'
                  : `Leitura concluída (${extracoesConcluidas.length}/${pdfsFila.length} escalas na grade)`}
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <span>
                PMs na grade: <strong className="text-white">{consolidado.linhas.length}</strong>
              </span>
              <span>
                1/2 DA: <strong className="text-amber-300">{resumoTotais.somaMeiaDA}</strong>
              </span>
              <span>
                AA: <strong className="text-emerald-300">{resumoTotais.somaAA}</strong>
              </span>
              {progressoTotal > 0 && (
                <span className="font-mono font-bold text-white">
                  {Math.round((progressoAtual / progressoTotal) * 100)}%
                </span>
              )}
            </div>
          </div>

          {progressoTotal > 0 && (
            <div className="w-full h-1.5 bg-[#0f1322] rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  processando ? 'bg-[#ff7043]' : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.round((progressoAtual / progressoTotal) * 100)}%` }}
              />
            </div>
          )}

          {ultimoResumoLido && (
            <p className="text-[11px] opacity-90">{ultimoResumoLido}</p>
          )}
        </div>
      )}

      {/* Uploads: PDFs Semanais + Planilha Base do Mês Anterior */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Upload Múltiplo de Escalas PDF */}
        <div className="lg:col-span-7 bg-[#15192d] border border-[#2e3559] rounded-lg p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#ff7043]" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                1. Escalas Semanais em PDF ({pdfsFila.length})
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              {pdfsFila.length > 0 && pdfsFila.some((p) => p.status === 'concluido') && (
                <button
                  type="button"
                  disabled={processando}
                  onClick={() => handleProcessarPdfs(true)}
                  className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-[#222744] hover:bg-[#2e3559] text-slate-300 cursor-pointer disabled:opacity-50"
                  title="Reprocessar todos os PDFs para a competência selecionada"
                >
                  <RefreshCw className="w-3 h-3" />
                  Reprocessar
                </button>
              )}
              {pdfsFila.length > 0 && (
                <button
                  type="button"
                  disabled={processando}
                  onClick={() => {
                    setPdfsFila([]);
                    limparEstadosAuditoria();
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-red-400 hover:bg-red-950/60 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3" />
                  Limpar
                </button>
              )}
              <button
                type="button"
                disabled={processando}
                onClick={() => inputPdfRef.current?.click()}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-[#222744] hover:bg-[#2e3559] text-white border border-[#3a4370] cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5 text-[#ff7043]" />
                Anexar PDFs
              </button>
              <input
                ref={inputPdfRef}
                type="file"
                accept=".pdf,application/pdf"
                multiple
                className="hidden"
                onChange={(e) => handleAdicionarPdfs(e.target.files)}
              />
            </div>
          </div>

          {pdfsFila.length === 0 ? (
            <div
              onClick={() => inputPdfRef.current?.click()}
              className="border border-dashed border-[#3a4370] hover:border-[#ff7043] rounded-md p-4 text-center cursor-pointer transition-colors bg-[#0f1322]/60"
            >
              <p className="text-xs text-slate-300 font-medium">
                Clique para anexar as Escalas de Serviço Operacional semanais (ex.: Escala Op 044 a 048)
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Suporta múltiplos PDFs simultâneos • Filtro automático para {MESES_NOMES[mes - 1]}/{ano}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {pdfsFila.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 bg-[#0f1322] border border-[#252c4a] rounded px-2.5 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {item.status === 'concluido' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    )}
                    {item.status === 'processando' && (
                      <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
                    )}
                    {item.status === 'erro' && (
                      <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    )}
                    {item.status === 'pendente' && (
                      <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-slate-200 font-medium truncate">{item.nome}</p>
                      {item.status === 'concluido' && item.extracao && (() => {
                        const noMes = contarAlocacoesNaCompetencia(item.extracao, mes, ano);
                        const foraDaComp =
                          item.extracao.alocacoesPagina1.length > 0 && noMes === 0;
                        return (
                          <p
                            className={`text-[10px] ${
                              foraDaComp ? 'text-amber-400' : 'text-emerald-400/90'
                            }`}
                          >
                            Escala {item.extracao.numeroEscala || '-'} •{' '}
                            {formatarDataBr(item.extracao.periodoInicioIso)} a{' '}
                            {formatarDataBr(item.extracao.periodoFimIso)} •{' '}
                            {foraDaComp
                              ? `0 turnos em ${MESES_ABREV[mes - 1]}/${ano} (${item.extracao.alocacoesPagina1.length} turnos em outro mês/ano)`
                              : `${noMes} turnos em ${MESES_ABREV[mes - 1]}/${ano}, ${item.extracao.afastamentosPagina2.length} afastamentos Pág.2`}
                          </p>
                        );
                      })()}
                      {item.status === 'erro' && (
                        <p className="text-[10px] text-red-400 truncate" title={item.erroMensagem}>
                          {item.erroMensagem}
                        </p>
                      )}
                      {item.status === 'pendente' && (
                        <p className="text-[10px] text-slate-500">
                          {item.tamanhoKb} KB • Aguardando processamento
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={processando}
                    onClick={() => setPdfsFila((prev) => prev.filter((p) => p.id !== item.id))}
                    className="text-slate-500 hover:text-red-400 p-1 rounded cursor-pointer disabled:opacity-40"
                    title="Remover PDF"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upload Planilha Base do Mês Anterior (.xls / .xlsx) */}
        <div className="lg:col-span-5 bg-[#15192d] border border-[#2e3559] rounded-lg p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                2. Planilha Base Anterior (.xls / .xlsx)
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              {planilhaBaseInfo && (
                <button
                  type="button"
                  onClick={() => {
                    setPlanilhaBase([]);
                    setPlanilhaBaseInfo(null);
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-red-400 hover:bg-red-950/60 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Remover
                </button>
              )}
              <button
                type="button"
                onClick={() => inputExcelRef.current?.click()}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-[#222744] hover:bg-[#2e3559] text-white border border-[#3a4370] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-400" />
                {planilhaBaseInfo ? 'Trocar Base' : 'Importar Base'}
              </button>
              <input
                ref={inputExcelRef}
                type="file"
                accept=".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={(e) => handleUploadPlanilhaBase(e.target.files)}
              />
            </div>
          </div>

          {!planilhaBaseInfo ? (
            <div
              onClick={() => inputExcelRef.current?.click()}
              className="border border-dashed border-[#3a4370] hover:border-emerald-400 rounded-md p-4 text-center cursor-pointer transition-colors bg-[#0f1322]/60"
            >
              <p className="text-xs text-slate-300 font-medium">
                Opcional / Recomendado: anexe a planilha unificada do mês anterior
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Importa lista-mestre (Posto/Grad, RE, Nome), adidos contínuos e compara dígitos de RE
              </p>
            </div>
          ) : (
            <div className="bg-[#0f1322] border border-emerald-500/30 rounded-md p-3 flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-bold text-white truncate">
                  {planilhaBaseInfo.nomeArquivo}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                <span>
                  Aba lida: <strong className="text-emerald-300">{planilhaBaseInfo.aba}</strong>
                </span>
                <span>
                  Efetivo base: <strong className="text-white">{planilhaBaseInfo.total} PMs</strong>
                </span>
                <span>
                  Obs. contínuas:{' '}
                  <strong className="text-amber-300">
                    {planilhaBase.filter((r) => r.observacaoContinua).length}
                  </strong>
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Assinaturas do Rodapé da Planilha Oficial (Excel) */}
      <div className="bg-[#15192d] border border-[#2e3559] rounded-lg px-3 py-2 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setPainelAssinaturasAberto((v) => !v)}
            className="flex items-center gap-2 text-left cursor-pointer group"
          >
            <PenLine className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="text-xs font-bold text-white uppercase tracking-wide group-hover:text-amber-300 transition-colors">
              3. Assinaturas do Rodapé (.xlsx)
            </span>
            <span className="hidden md:inline text-[11px] text-slate-400 truncate max-w-2xl">
              — {assinaturas.elaborador.nome || '—'} • {assinaturas.conferencia.nome || '—'} •{' '}
              {assinaturas.comandante.nome || '—'}
            </span>
          </button>

          <div className="flex items-center gap-1.5">
            {painelAssinaturasAberto && (
              <button
                type="button"
                onClick={restaurarAssinaturasPadrao}
                className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-[#222744] hover:bg-[#2e3559] text-slate-300 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Restaurar padrão
              </button>
            )}
            <button
              type="button"
              onClick={() => setPainelAssinaturasAberto((v) => !v)}
              className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-[#222744] hover:bg-[#2e3559] text-amber-300 border border-[#3a4370] cursor-pointer"
            >
              {painelAssinaturasAberto ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" /> Ocultar
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" /> Editar Assinaturas
                </>
              )}
            </button>
          </div>
        </div>

        {painelAssinaturasAberto && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-2 border-t border-[#252c4a]">
            {(
              [
                { key: 'elaborador', titulo: 'Elaborador / Conferidor' },
                { key: 'conferencia', titulo: 'Conferência' },
                { key: 'comandante', titulo: 'Cmt / Diretor / Chefe' },
              ] as const
            ).map(({ key, titulo }) => (
              <div
                key={key}
                className="bg-[#0f1322] border border-[#252c4a] rounded-md p-2.5 flex flex-col gap-1.5"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  {titulo}
                </span>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Nome Completo</label>
                  <input
                    type="text"
                    value={assinaturas[key].nome}
                    onChange={(e) => atualizarAssinatura(key, 'nome', e.target.value)}
                    placeholder="NOME EM MAIÚSCULAS"
                    className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs font-semibold text-white uppercase outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Posto / Cargo</label>
                  <input
                    type="text"
                    value={assinaturas[key].cargo}
                    onChange={(e) => atualizarAssinatura(key, 'cargo', e.target.value)}
                    placeholder="Ex: 1º Ten Cmt de Pel"
                    className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-slate-200 outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Central Unificada: Diárias Diligências (DD) e Ordens de Serviço (OS) — Somente Efetivo da Prévia */}
      <DocumentosComplementaresPanel
        mes={mes}
        ano={ano}
        linhasPreviaBase={consolidadoPreOs.linhas}
        diariasSipa={diariasSipa}
        carregandoSipa={carregandoSipa}
        onImportarSipa={handleImportarSipa}
        onAdicionarSipaManual={handleAdicionarSipaManual}
        onRemoverRegistroSipa={handleRemoverRegistroSipa}
        onLimparSipa={handleLimparSipa}
        itensOS={itensOS}
        avaliacoesOS={avaliacoesOS}
        carregandoOS={carregandoOS}
        codigosOverrideOS={codigosOverrideOS}
        onAlterarCodigoOverrideOS={handleAlterarCodigoOverrideOS}
        diasOverrideOS={diasOverrideOS}
        onAlterarDiasOverrideOS={handleAlterarDiasOverrideOS}
        onImportarOS={handleImportarOS}
        onAdicionarOsManual={handleAdicionarOsManual}
        onDecidirItemOS={handleDecidirItemOS}
        onAprovarTodasPendentesOS={handleAprovarTodasPendentesOS}
        onRemoverArquivoOS={handleRemoverArquivoOS}
        onLimparOS={handleLimparOS}
        itensFolgasAdm={itensFolgasAdm}
        avaliacoesFolgasAdm={avaliacoesFolgasAdm}
        carregandoFolgasAdm={carregandoFolgasAdm}
        codigosOverrideFolgasAdm={codigosOverrideFolgasAdm}
        onAlterarCodigoOverrideFolgaAdm={handleAlterarCodigoOverrideFolgaAdm}
        onImportarFolgasAdm={handleImportarFolgasAdm}
        onAdicionarFolgaAdmManual={handleAdicionarFolgaAdmManual}
        onDecidirFolgaAdm={handleDecidirFolgaAdm}
        onAprovarTodasPendentesFolgasAdm={handleAprovarTodasPendentesFolgasAdm}
        onRemoverArquivoFolgasAdm={handleRemoverArquivoFolgasAdm}
        onLimparFolgasAdm={handleLimparFolgasAdm}
        onFocarPoliciaisNaPrevia={handleFocarPoliciaisNaPrevia}
      />

      {/* 6. Lançamentos Extras Manuais (Eventos que não constam na escala PDF) */}
      <div className="bg-[#15192d] border border-[#2e3559] rounded-lg px-3 py-2 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setPainelExtrasAberto((v) => !v)}
            className="flex items-center gap-2 text-left cursor-pointer group"
          >
            <PlusCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-xs font-bold text-white uppercase tracking-wide group-hover:text-emerald-300 transition-colors">
              6. Lançamentos Extras Manuais — Fora da Escala PDF ({extrasDoMesAtual.length} em{' '}
              {MESES_ABREV[mes - 1]}/{ano}
              {lancamentosExtras.length > extrasDoMesAtual.length
                ? ` • ${lancamentosExtras.length} total`
                : ''}
              )
            </span>
          </button>

          <div className="flex items-center gap-1.5">
            {lancamentosExtras.length > 0 && (
              <button
                type="button"
                onClick={handleLimparLancamentosExtras}
                className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-red-400 hover:bg-red-950/60 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Limpar Extras
              </button>
            )}
            <button
              type="button"
              onClick={() => setPainelExtrasAberto((v) => !v)}
              className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-[#222744] hover:bg-[#2e3559] text-emerald-300 border border-[#3a4370] cursor-pointer"
            >
              {painelExtrasAberto ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" /> Ocultar
                </>
              ) : (
                <>
                  <PlusCircle className="w-3.5 h-3.5" /> Adicionar Evento Extra
                </>
              )}
            </button>
          </div>
        </div>

        {painelExtrasAberto && (
          <div className="pt-2 border-t border-[#252c4a] flex flex-col gap-3">
            <p className="text-[11px] text-slate-400">
              Insira aqui eventos que não constam nos PDFs enviados (ex.: sobrestamento pontual, Eleição, Dispensa de Serviço, Câmara Temática, Habilitação AIN, Convalescença, Núpcias, Licença Paternidade, expediente &lt; 8h ou Regime 5x2). Eles entram automaticamente no cálculo da grade, nas fórmulas de 1/2 DA / AA e na exportação Excel.
            </p>

            <form
              onSubmit={handleAdicionarLancamentoExtra}
              className="bg-[#0f1322] border border-[#252c4a] rounded-md p-2.5 grid grid-cols-1 md:grid-cols-12 gap-2"
            >
              {/* Seletor de Policial */}
              <div className="md:col-span-4">
                <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                  Policial
                </label>
                <select
                  value={extraPmSelecionado}
                  onChange={(e) => setExtraPmSelecionado(e.target.value)}
                  className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1.5 text-xs text-white outline-none focus:border-emerald-400"
                >
                  <option value="__manual__" className="bg-[#15192d] text-amber-300">
                    + Informar Policial Manualmente (RE / Nome)
                  </option>
                  {consolidado.linhas.map((l) => (
                    <option key={l.reBase} value={l.reBase} className="bg-[#15192d] text-white">
                      {l.postoGrad} {l.re} {l.nome}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tipo / Código */}
              <div className="md:col-span-5">
                <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                  Tipo / Código a Aplicar
                </label>
                <select
                  value={extraTipo}
                  onChange={(e) => setExtraTipo(e.target.value as TipoLancamentoExtra)}
                  className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1.5 text-xs text-white outline-none focus:border-emerald-400"
                >
                  {OPCOES_TIPO_EXTRA.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#15192d] text-white">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Data Início */}
              <div className="md:col-span-3 grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                    Data Início *
                  </label>
                  <input
                    type="date"
                    value={extraDataInicio}
                    onChange={(e) => {
                      const novaData = e.target.value;
                      const inicioAnterior = extraDataInicio;
                      setExtraDataInicio(novaData);
                      if (!extraDataTermino || extraDataTermino < novaData || extraDataTermino === inicioAnterior) {
                        setExtraDataTermino(novaData);
                      }
                    }}
                    required
                    className="w-full bg-[#15192d] border border-[#2e3559] rounded px-1.5 py-1 text-[11px] text-white font-mono outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                    Data Término
                  </label>
                  <input
                    type="date"
                    value={extraDataTermino}
                    min={extraDataInicio || undefined}
                    onChange={(e) => setExtraDataTermino(e.target.value)}
                    className="w-full bg-[#15192d] border border-[#2e3559] rounded px-1.5 py-1 text-[11px] text-white font-mono outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              {/* Campos manuais de policial (se __manual__) */}
              {extraPmSelecionado === '__manual__' && (
                <>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                      Posto / Grad
                    </label>
                    <select
                      value={extraPostoManual}
                      onChange={(e) => setExtraPostoManual(e.target.value)}
                      className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-white outline-none focus:border-emerald-400"
                    >
                      <option value="1º Ten PM">1º Ten PM</option>
                      <option value="2º Ten PM">2º Ten PM</option>
                      <option value="Subten PM">Subten PM</option>
                      <option value="1º Sgt PM">1º Sgt PM</option>
                      <option value="2º Sgt PM">2º Sgt PM</option>
                      <option value="3º Sgt PM">3º Sgt PM</option>
                      <option value="Cb PM">Cb PM</option>
                      <option value="Sd PM">Sd PM</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                      RE *
                    </label>
                    <input
                      type="text"
                      value={extraReManual}
                      onChange={(e) => setExtraReManual(e.target.value)}
                      placeholder="Ex: 148798-1"
                      className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs font-mono text-white outline-none focus:border-emerald-400"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                      Nome de Guerra *
                    </label>
                    <input
                      type="text"
                      value={extraNomeManual}
                      onChange={(e) => setExtraNomeManual(e.target.value)}
                      placeholder="Ex: LARISSA"
                      className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-white outline-none focus:border-emerald-400"
                    />
                  </div>
                </>
              )}

              {/* Justificativa OBSERVAÇÃO */}
              <div className={extraPmSelecionado === '__manual__' ? 'md:col-span-5' : 'md:col-span-7'}>
                <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                  Justificativa para coluna OBSERVAÇÃO (opcional — concatena com /)
                </label>
                <input
                  type="text"
                  value={extraObservacao}
                  onChange={(e) => {
                    const val = e.target.value;
                    setExtraObservacao(val);
                    const valNorm = val
                      .normalize('NFD')
                      .replace(/[\u0300-\u036f]/g, '')
                      .toLowerCase();
                    if (
                      extraTipo === '1' &&
                      (valNorm.includes('diaria') || valNorm.includes('diligencia'))
                    ) {
                      setExtraTipo('DIARIA_DILIGENCIA');
                    }
                  }}
                  placeholder="Ex: DIÁRIA DILIGÊNCIA, ELEIÇÃO 25OUT26, DS 30OUT26, CONVAL, CAMARA TEMATICA..."
                  className="w-full bg-[#15192d] border border-[#2e3559] rounded px-2 py-1 text-xs text-white uppercase outline-none focus:border-emerald-400"
                />
              </div>

              {/* Sobrescrever + Botão Adicionar */}
              <div
                className={`${
                  extraPmSelecionado === '__manual__' ? 'md:col-span-12' : 'md:col-span-5'
                } flex flex-wrap items-center justify-between gap-2 pt-1`}
              >
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={extraSobrescrever}
                    onChange={(e) => setExtraSobrescrever(e.target.checked)}
                    className="accent-emerald-500 cursor-pointer"
                  />
                  Sobrescrever escala/férias existentes nessas datas
                </label>

                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer transition-colors"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  Inserir na Frequência
                </button>
              </div>
            </form>

            {/* Lista dos lançamentos extras já inseridos */}
            {lancamentosExtras.length > 0 && (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {lancamentosExtras.map((ex) => {
                  const ativoNoMes = extrasDoMesAtual.some((item) => item.id === ex.id);
                  return (
                    <div
                      key={ex.id}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded px-2.5 py-1.5 text-xs border ${
                        ativoNoMes
                          ? 'bg-[#0f1322] border-emerald-500/35'
                          : 'bg-[#0f1322]/60 border-[#252c4a] opacity-70'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-600/40 text-emerald-300 font-bold text-[10px]">
                          {LABEL_CURTO_TIPO_EXTRA[ex.tipo]}
                        </span>
                        <span className="font-bold text-white">
                          {ex.postoGrad} {ex.re} {ex.nome}
                        </span>
                        <span className="text-[11px] font-mono text-amber-300">
                          {ex.dataInicioIso === ex.dataTerminoIso
                            ? formatarDataBr(ex.dataInicioIso)
                            : `${formatarDataBr(ex.dataInicioIso)} a ${formatarDataBr(ex.dataTerminoIso)}`}
                        </span>
                        {ex.observacao && (
                          <span className="text-[11px] text-slate-300 truncate">
                            • Obs: <strong className="text-slate-100">{ex.observacao}</strong>
                          </span>
                        )}
                        {!ativoNoMes && (
                          <span className="text-[10px] text-slate-500 italic">(outro mês)</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoverLancamentoExtra(ex.id)}
                        title="Remover lançamento extra"
                        className="text-slate-500 hover:text-red-400 p-1 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Aviso de Divergência de Competência (PDFs de outro mês/ano) */}
      {extracoesConcluidas.length > 0 &&
        competenciaDetectadaPdfs &&
        (competenciaDetectadaPdfs.mes !== mes || competenciaDetectadaPdfs.ano !== ano) &&
        totalAlocacoesNoMesSelecionado === 0 && (
          <div className="bg-amber-950/50 border border-amber-500/60 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-amber-100">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Os PDFs processados pertencem a{' '}
                <strong className="text-white">
                  {MESES_ABREV[competenciaDetectadaPdfs.mes - 1]}/{competenciaDetectadaPdfs.ano}
                </strong>
                , mas a competência selecionada no topo está em{' '}
                <strong className="text-amber-300">
                  {MESES_ABREV[mes - 1]}/{ano}
                </strong>
                . Por isso nenhum turno foi lançado na grade.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setMes(competenciaDetectadaPdfs.mes);
                setAno(competenciaDetectadaPdfs.ano);
              }}
              className="px-3 py-1.5 rounded text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer transition-colors"
            >
              Mudar para {MESES_ABREV[competenciaDetectadaPdfs.mes - 1]}/{competenciaDetectadaPdfs.ano}
            </button>
          </div>
        )}

      {/* Bloco de Alertas e Divergências (Auditoria Interativa) */}
      {(totalAlertas > 0 || extracoesConcluidas.length > 0 || linhasComJustificativa.length > 0) && (
        <div className="bg-[#15192d] border border-[#2e3559] rounded-lg p-3 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                Alertas, Divergências e Justificativas Pré-Exportação ({totalAlertas})
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setAbaAuditoria('divergencias')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  abaAuditoria === 'divergencias'
                    ? 'bg-amber-600 text-white'
                    : 'bg-[#222744] text-slate-300 hover:bg-[#2e3559]'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                Dígitos RE ({consolidado.divergenciasRE.length})
              </button>
              <button
                type="button"
                onClick={() => setAbaAuditoria('novos')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  abaAuditoria === 'novos'
                    ? 'bg-sky-600 text-white'
                    : 'bg-[#222744] text-slate-300 hover:bg-[#2e3559]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Policiais Novos ({consolidado.policiaisNovos.length})
              </button>
              <button
                type="button"
                onClick={() => setAbaAuditoria('regras')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  abaAuditoria === 'regras'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-[#222744] text-slate-300 hover:bg-[#2e3559]'
                }`}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Trocas / Missões Pág. 2 ({consolidado.regrasObservacoes.length})
              </button>
              <button
                type="button"
                onClick={() => setAbaAuditoria('conflitos')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  abaAuditoria === 'conflitos'
                    ? 'bg-rose-600 text-white'
                    : 'bg-[#222744] text-slate-300 hover:bg-[#2e3559]'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Conflitos Pág. 1 × Pág. 2 ({consolidado.conflitos.length})
              </button>
              <button
                type="button"
                onClick={() => setAbaAuditoria('justificativas')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  abaAuditoria === 'justificativas'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#222744] text-slate-300 hover:bg-[#2e3559]'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                Justificativas Auto ({linhasComJustificativa.length})
              </button>
            </div>
          </div>

          <div className="bg-[#0f1322] border border-[#252c4a] rounded-md p-2.5 max-h-48 overflow-y-auto">
            {abaAuditoria === 'divergencias' && (
              <>
                {consolidado.divergenciasRE.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Nenhuma divergência de dígito de RE detectada entre a planilha base e os PDFs.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {consolidado.divergenciasRE.map((div) => (
                      <div
                        key={div.reBase}
                        className="flex flex-wrap items-center justify-between gap-2 bg-[#15192d] border border-amber-500/30 rounded px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-white">
                            {div.postoGrad} {div.nome}
                          </span>
                          <span className="text-slate-400 ml-2 text-[11px]">
                            Base: <strong className="text-amber-300">{div.rePlanilhaBase}</strong> vs PDF:{' '}
                            <strong className="text-sky-300">{div.rePdf}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDecisoesRE((prev) => ({ ...prev, [div.reBase]: 'base' }))
                            }
                            className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer border ${
                              div.escolhido === 'base'
                                ? 'bg-amber-600 border-amber-400 text-white'
                                : 'bg-[#0f1322] border-[#2e3559] text-slate-300 hover:bg-[#222744]'
                            }`}
                          >
                            Manter Base ({div.rePlanilhaBase})
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDecisoesRE((prev) => ({ ...prev, [div.reBase]: 'pdf' }))
                            }
                            className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer border ${
                              div.escolhido === 'pdf'
                                ? 'bg-sky-600 border-sky-400 text-white'
                                : 'bg-[#0f1322] border-[#2e3559] text-slate-300 hover:bg-[#222744]'
                            }`}
                          >
                            Usar PDF ({div.rePdf})
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {abaAuditoria === 'novos' && (
              <>
                {consolidado.policiaisNovos.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    {planilhaBase.length === 0
                      ? 'Importe uma planilha base do mês anterior para identificar policiais novos nas escalas.'
                      : 'Nenhum policial novo fora da planilha base foi detectado nos PDFs.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {consolidado.policiaisNovos.map((novo) => (
                      <label
                        key={novo.reBase}
                        className="flex items-start gap-2.5 bg-[#15192d] border border-sky-500/30 rounded px-3 py-2 text-xs cursor-pointer hover:bg-[#1b213d]"
                      >
                        <input
                          type="checkbox"
                          checked={novo.confirmado}
                          onChange={(e) =>
                            setNovosConfirmados((prev) => ({
                              ...prev,
                              [novo.reBase]: e.target.checked,
                            }))
                          }
                          className="mt-0.5 accent-sky-500 cursor-pointer"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-white">
                            {novo.postoGrad} {novo.re} {novo.nome}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">
                            Detectado em: {novo.origemArquivos.join(', ')}
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </>
            )}

            {abaAuditoria === 'regras' && (
              <>
                {consolidado.regrasObservacoes.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Nenhuma troca, inversão ou missão extra nas Observações da Página 2 afeta{' '}
                    {MESES_NOMES[mes - 1]}/{ano}.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    <p className="text-[11px] text-slate-400 pb-1">
                      Detectadas{' '}
                      <strong className="text-indigo-300">
                        {contagemTrocasAlertas.trocas} troca(s)/inversão(ões)
                      </strong>{' '}
                      e{' '}
                      <strong className="text-emerald-300">
                        {contagemTrocasAlertas.missoes} missão(ões) extra(s)
                      </strong>{' '}
                      na Página 2. As trocas já impressas em azul na Página 1 já estão na grade — marque a caixa somente se precisar <strong className="text-slate-200">aplicar manualmente</strong> uma troca que não foi lançada na Página 1.
                    </p>
                    {consolidado.regrasObservacoes.map((reg) => (
                      <label
                        key={reg.id}
                        className={`flex items-start gap-2.5 bg-[#15192d] border rounded px-3 py-2 text-xs ${
                          reg.incompleta
                            ? 'border-amber-500/45 cursor-default'
                            : 'border-[#2e3559] cursor-pointer hover:bg-[#1b213d]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={reg.ativo}
                          disabled={Boolean(reg.incompleta)}
                          onChange={(e) =>
                            setRegrasAtivas((prev) => ({
                              ...prev,
                              [reg.id]: e.target.checked,
                            }))
                          }
                          className="mt-0.5 accent-indigo-500 cursor-pointer disabled:opacity-40"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                reg.tipo === 'MISSAO'
                                  ? 'bg-emerald-900/70 text-emerald-300'
                                  : 'bg-indigo-900/70 text-indigo-200'
                              }`}
                            >
                              {reg.tipo} • Obs. {reg.numeroObs || '-'}
                            </span>
                            {reg.incompleta && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-950/80 border border-amber-500/50 text-amber-300">
                                2º PM ausente no PDF (conferir)
                              </span>
                            )}
                            <span className="text-[11px] font-semibold text-amber-300">
                              Datas em {MESES_ABREV[mes - 1]}:{' '}
                              {reg.datasRelevantesIso.map(formatarDataBr).join(', ')}
                            </span>
                            <span className="text-[10px] text-slate-500 ml-auto">
                              {reg.arquivoOrigem}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                            {reg.textoOriginal}
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </>
            )}

            {abaAuditoria === 'conflitos' && (
              <>
                {consolidado.conflitos.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Nenhum conflito detectado entre a escala prevista na Página 1 e os afastamentos/folgas da Página 2.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {consolidado.conflitos.map((conf) => (
                      <div
                        key={conf.id}
                        className="flex flex-wrap items-center justify-between gap-2 bg-[#15192d] border border-rose-500/30 rounded px-3 py-1.5 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-rose-300 mr-2">
                            {formatarDataBr(conf.dataIso)}
                          </span>
                          <span className="font-bold text-white">{conf.policialLabel}</span>
                          <p className="text-[11px] text-slate-300 mt-0.5">
                            Pág. 1: <span className="text-slate-400">{conf.escalaPrevista}</span>{' '}
                            → Pág. 2 prevaleceu:{' '}
                            <span className="text-amber-300 font-semibold">
                              {conf.afastamentoPag2}
                            </span>
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-rose-950/80 border border-rose-500/40 text-rose-200 font-bold text-[11px]">
                          Código: {conf.codigoAplicado || '(em branco)'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {abaAuditoria === 'justificativas' && (
              <>
                {linhasComJustificativa.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Nenhuma justificativa gerada automaticamente na coluna OBSERVAÇÃO para {MESES_NOMES[mes - 1]}/{ano}.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {linhasComJustificativa.map((l) => (
                      <div
                        key={l.reBase}
                        className="flex flex-wrap items-center justify-between gap-2 bg-[#15192d] border border-emerald-500/30 rounded px-3 py-1.5 text-xs"
                      >
                        <span className="font-bold text-white whitespace-nowrap">
                          {l.postoGrad} {l.re} {l.nome}
                        </span>
                        <span className="text-[11px] font-semibold text-emerald-300 text-right">
                          {l.observacao}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Painel de Conferência Pré-Exportação (Grade Editável) */}
      <div
        ref={previaRef}
        className="bg-[#15192d] border border-[#2e3559] rounded-lg p-3 flex flex-col gap-2.5 flex-1 min-h-[380px]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-xs font-bold text-white uppercase tracking-wide">
              Prévia Editável — {MESES_ABREV[mes - 1]}/{ano} ({linhasFiltradas.length}
              {linhasFiltradas.length !== consolidado.linhas.length
                ? ` de ${consolidado.linhas.length}`
                : ''}{' '}
              policiais)
            </h3>
            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <span className="bg-[#0f1322] border border-[#2e3559] rounded px-2 py-0.5">
                Soma 1/2 DA: <strong className="text-amber-300">{resumoTotais.somaMeiaDA}</strong>
              </span>
              <span className="bg-[#0f1322] border border-[#2e3559] rounded px-2 py-0.5">
                Soma AA: <strong className="text-emerald-300">{resumoTotais.somaAA}</strong>
              </span>
            </div>

            {/* Filtros rápidos da Prévia Editável */}
            {consolidado.linhas.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'todos', label: `Todos (${consolidado.linhas.length})`, cor: 'bg-[#222744] text-white' },
                    { id: 'dd', label: `Com DD (${contadoresPrevia.comDd})`, cor: 'bg-sky-600 text-white' },
                    { id: 'os', label: `Com OS (${contadoresPrevia.comOs})`, cor: 'bg-emerald-600 text-white' },
                    { id: 'folga', label: `Com Folga (${contadoresPrevia.comFolga})`, cor: 'bg-purple-600 text-white' },
                    { id: 'alerta', label: `Alertas (${contadoresPrevia.comAlerta})`, cor: 'bg-rose-600 text-white' },
                  ] as const
                ).map((chip) => {
                  const ativo = !focoPoliciaisPrevia && filtroRapidoPrevia === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        setFocoPoliciaisPrevia(null);
                        setFiltroRapidoPrevia(chip.id);
                      }}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                        ativo
                          ? chip.cor
                          : 'bg-[#0f1322] text-slate-300 border border-[#252c4a] hover:bg-[#222744]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            )}

            {focoPoliciaisPrevia && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-sky-950/90 border border-sky-400/60 text-[11px] font-semibold text-sky-200">
                Foco: {focoPoliciaisPrevia.label}
                <button
                  type="button"
                  onClick={() => setFocoPoliciaisPrevia(null)}
                  className="text-sky-300 hover:text-white underline text-[10px] cursor-pointer"
                >
                  Mostrar todos
                </button>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Legenda de Cores Oficiais + Marcadores DD/OS/Folga */}
            <div className="hidden 2xl:flex items-center gap-2 text-[10px] text-slate-300 mr-1">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#CCCCFF] inline-block" /> Sáb/Dom
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#FF9900] inline-block" /> Férias (F)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#FFFF00] inline-block" /> LP/LTS/DS/CV
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#FF6666] inline-block" /> Sem reg.
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs border-2 border-sky-400 inline-block" /> DD (SIPA)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs border-2 border-emerald-400 inline-block" /> OS Aprov.
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs border-2 border-purple-400 inline-block" /> Folga ADM
              </span>
            </div>

            {totalEdicoesManuais > 0 && (
              <button
                type="button"
                onClick={() => {
                  setEdicoesManuais({});
                  setObservacoesManuais({});
                  onNotificar('Edições manuais da grade revertidas.', 'aviso');
                }}
                className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-amber-950/60 hover:bg-amber-900/60 text-amber-200 border border-amber-500/40 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Desfazer edições ({totalEdicoesManuais})
              </button>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={buscaEfetivo}
                onChange={(e) => setBuscaEfetivo(e.target.value)}
                placeholder="Filtrar nome, RE ou posto..."
                className="bg-[#0f1322] border border-[#2e3559] rounded pl-8 pr-2.5 py-1 text-xs text-white placeholder:text-slate-500 outline-none focus:border-[#ff7043] w-52"
              />
            </div>
          </div>
        </div>

        {consolidado.linhas.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4 bg-[#0f1322]/60 border border-dashed border-[#2e3559] rounded-md">
            <FileSpreadsheet className="w-10 h-10 text-slate-600 mb-2" />
            <p className="text-sm font-semibold text-slate-300">
              Nenhuma frequência consolidada ainda
            </p>
            <p className="text-xs text-slate-500 max-w-lg mt-1">
              Anexe as Escalas Operacionais semanais em PDF e clique em{' '}
              <strong className="text-[#ff7043]">Processar Escalas</strong> para preencher a grade editável e auditar divergências antes de exportar o Excel.
            </p>
          </div>
        ) : (
          <div className="flex-1 overflow-auto border border-[#2e3559] rounded-md bg-[#0f1322]">
            <table className="w-full border-collapse text-[11px]">
              <thead className="sticky top-0 z-20 bg-[#222744] text-slate-200">
                <tr>
                  <th className="sticky left-0 z-30 bg-[#222744] border border-[#2e3559] px-2 py-1.5 text-center font-bold min-w-[84px]">
                    POSTO/GRAD
                  </th>
                  <th className="sticky left-[84px] z-30 bg-[#222744] border border-[#2e3559] px-2 py-1.5 text-center font-bold min-w-[78px]">
                    RE
                  </th>
                  <th className="sticky left-[162px] z-30 bg-[#222744] border border-[#2e3559] px-2 py-1.5 text-left font-bold min-w-[130px]">
                    NOME
                  </th>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((dia) => {
                    const ativo = dia <= totalDiasMes;
                    const fds = ativo && isFimDeSemana(ano, mes, dia);
                    return (
                      <th
                        key={dia}
                        className={`border border-[#2e3559] px-0.5 py-1 text-center font-bold min-w-[30px] ${
                          !ativo
                            ? 'bg-[#121629] text-slate-600'
                            : fds
                            ? 'bg-[#CCCCFF] text-slate-950'
                            : 'bg-[#222744] text-slate-200'
                        }`}
                      >
                        {String(dia).padStart(2, '0')}
                      </th>
                    );
                  })}
                  <th className="border border-[#2e3559] px-2 py-1.5 text-center font-bold bg-[#1d2547] text-amber-300 min-w-[52px]">
                    1/2 DA
                  </th>
                  <th className="border border-[#2e3559] px-2 py-1.5 text-center font-bold bg-[#1d2547] text-emerald-300 min-w-[44px]">
                    AA
                  </th>
                  <th className="border border-[#2e3559] px-2 py-1.5 text-left font-bold min-w-[210px]">
                    OBSERVAÇÃO
                  </th>
                </tr>
              </thead>
              <tbody>
                {linhasFiltradas.map((linha, rowIdx) => {
                  const isSargento = /\bSGT\b/i.test(linha.postoGrad);
                  const isCabo = /\bCB\b/i.test(linha.postoGrad);
                  const idBgClass = linha.isOficial
                    ? 'bg-[#99CCFF] text-slate-950 font-bold'
                    : linha.isAdidoCprv
                    ? 'bg-[#FF8080] text-slate-950 font-bold'
                    : isSargento
                    ? 'bg-[#F4B8B8] text-slate-950 font-semibold'
                    : isCabo
                    ? 'bg-[#EAEAEA] text-slate-950'
                    : 'bg-[#15192d] text-slate-200';

                  const DIAS_SEMANA_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

                  return (
                    <tr key={linha.reBase} className="hover:brightness-110">
                      <td
                        className={`sticky left-0 z-10 border border-[#2e3559] px-1.5 py-0.5 text-center whitespace-nowrap ${idBgClass}`}
                      >
                        {linha.postoGrad}
                      </td>
                      <td
                        className={`sticky left-[84px] z-10 border border-[#2e3559] px-1.5 py-0.5 text-center font-bold whitespace-nowrap ${idBgClass}`}
                      >
                        {linha.re}
                      </td>
                      <td
                        className={`sticky left-[162px] z-10 border border-[#2e3559] px-2 py-0.5 text-left whitespace-nowrap ${idBgClass}`}
                      >
                        <div className="flex items-center gap-1">
                          <span>{linha.nome}</span>
                          {linha.isNovoNoMes && (
                            <span
                              className="px-1 rounded bg-sky-600 text-white text-[9px] font-bold"
                              title="Policial novo não constante na planilha base"
                            >
                              NOVO
                            </span>
                          )}
                        </div>
                      </td>

                      {Array.from({ length: 31 }, (_, i) => i + 1).map((dia) => {
                        const ativo = dia <= totalDiasMes;
                        if (!ativo) {
                          return (
                            <td
                              key={dia}
                              className="border border-[#2e3559] bg-[#0c0f1d] text-center text-slate-700"
                            />
                          );
                        }
                        const fds = isFimDeSemana(ano, mes, dia);
                        const codigo = linha.dias[dia] ?? '';
                        const manualKey = `${linha.reBase}_${dia}`;
                        const isManual = edicoesManuais[manualKey] !== undefined;
                        const isAmareloEspecial = Boolean(linha.diasDestaqueAmarelo?.[dia]);
                        const isAlertaAusencia = Boolean(linha.diasAlertaAusencia?.[dia]);
                        const origemDia = linha.diasOrigem?.[dia];
                        const detalhesDia = linha.diasDetalhes?.[dia] || [];
                        const diaSemana = DIAS_SEMANA_CURTO[new Date(ano, mes - 1, dia).getDay()];
                        const dataCurta = `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano} (${diaSemana})`;
                        const posVertical = rowIdx < 3 ? 'top-full mt-1.5' : 'bottom-full mb-1.5';
                        const posHorizontal =
                          dia <= 6
                            ? 'left-0'
                            : dia >= 24
                            ? 'right-0'
                            : 'left-1/2 -translate-x-1/2';

                        return (
                          <td
                            key={dia}
                            className="relative group hover:z-40 border border-[#2e3559] p-0"
                          >
                            <select
                              aria-label={`${linha.nome} dia ${dia}`}
                              value={codigo}
                              onChange={(e) =>
                                handleAlterarCelula(
                                  linha.reBase,
                                  dia,
                                  e.target.value as CodigoFrequencia
                                )
                              }
                              className={getCellStyleClasses(
                                codigo,
                                fds,
                                isManual,
                                isAmareloEspecial,
                                isAlertaAusencia,
                                origemDia
                              )}
                            >
                              {CODIGOS_DISPONIVEIS.map((opt) => (
                                <option
                                  key={opt || 'vazio'}
                                  value={opt}
                                  className="bg-[#15192d] text-white"
                                >
                                  {opt === '' ? '—' : opt}
                                </option>
                              ))}
                            </select>

                            <div
                              className={`hidden group-hover:block group-focus-within:hidden pointer-events-none absolute ${posVertical} ${posHorizontal} z-50 w-72 max-w-[290px] rounded-md border border-[#3e4a7a] bg-[#0b1021]/95 px-2.5 py-2 text-left shadow-xl backdrop-blur-sm`}
                            >
                              <div className="flex items-center justify-between gap-2 border-b border-[#263056] pb-1 mb-1.5">
                                <span className="font-bold text-slate-100 truncate">
                                  {linha.nome} • {dataCurta}
                                </span>
                                <span
                                  className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    isAlertaAusencia && codigo === ''
                                      ? 'bg-red-500/25 text-red-200 border border-red-400/50'
                                      : codigo === 'F'
                                      ? 'bg-orange-500/25 text-orange-200 border border-orange-400/50'
                                      : isAmareloEspecial
                                      ? 'bg-yellow-400/25 text-yellow-200 border border-yellow-400/50'
                                      : 'bg-slate-700/80 text-slate-100'
                                  }`}
                                >
                                  {codigo === '' ? 'VAZIO' : codigo}
                                </span>
                              </div>
                              {detalhesDia.length > 0 ? (
                                <ul className="space-y-1 text-[10px] leading-snug text-slate-200 whitespace-normal">
                                  {detalhesDia.map((det, idx) => (
                                    <li key={idx} className="flex items-start gap-1.5">
                                      <span className="text-[#ff7043] font-bold">•</span>
                                      <span>{det}</span>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-[10px] text-slate-400 whitespace-normal">
                                  {codigo === 'A'
                                    ? 'Folga / Sem serviço previsto neste dia.'
                                    : linha.isAdidoCprv
                                    ? linha.observacao || 'Adido externo.'
                                    : 'Sem observação registrada para este dia.'}
                                </p>
                              )}
                            </div>
                          </td>
                        );
                      })}

                      <td className="border border-[#2e3559] px-1.5 py-0.5 text-center font-bold text-amber-300 bg-[#182040]">
                        {linha.meiaDA}
                      </td>
                      <td className="border border-[#2e3559] px-1.5 py-0.5 text-center font-bold text-emerald-300 bg-[#182040]">
                        {linha.aa}
                      </td>
                      <td className="border border-[#2e3559] p-0 bg-[#121629]">
                        <input
                          type="text"
                          value={linha.observacao}
                          onChange={(e) =>
                            setObservacoesManuais((prev) => ({
                              ...prev,
                              [linha.reBase]: e.target.value.toUpperCase(),
                            }))
                          }
                          placeholder="—"
                          className="w-full h-7 px-2 bg-transparent text-[11px] font-bold text-slate-200 uppercase outline-none focus:bg-[#1e2647]"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
