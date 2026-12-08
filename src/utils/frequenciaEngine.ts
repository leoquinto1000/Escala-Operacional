import {
  AdidoExternoPdf,
  CodigoFrequencia,
  ConflitoEscalaAfastamento,
  ConsolidacaoFrequenciaResultado,
  DivergenciaRE,
  LancamentoExtraManual,
  LinhaFrequenciaMensal,
  PolicialNovoDetectado,
  RegistroPlanilhaBase,
  RegraObservacaoAuditavel,
  ResultadoExtracaoPdf,
} from '../types/frequencia';

export const MESES_ABREV = [
  'JAN',
  'FEV',
  'MAR',
  'ABR',
  'MAI',
  'JUN',
  'JUL',
  'AGO',
  'SET',
  'OUT',
  'NOV',
  'DEZ',
] as const;

export const MESES_NOMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const CODIGOS_DISPONIVEIS: CodigoFrequencia[] = [
  '2',
  '1',
  '3',
  '0',
  'A',
  'DS',
  'CV',
  'F',
  'LP',
  'LTS',
  'FS',
  '',
];

export function diasNoMes(mes: number, ano: number): number {
  return new Date(ano, mes, 0).getDate();
}

export function isFimDeSemana(ano: number, mes: number, dia: number): boolean {
  const dow = new Date(ano, mes - 1, dia).getDay();
  return dow === 0 || dow === 6;
}

export function normalizarReBase(re: string): string {
  const limpo = (re || '').trim().toUpperCase().replace(/\./g, '').replace(/\s+/g, '');
  if (!limpo) return '';
  const antesTraco = limpo.split('-')[0];
  const somenteDigitos = antesTraco.replace(/\D/g, '');
  if (somenteDigitos.length >= 5) {
    return somenteDigitos.slice(0, 6);
  }
  const todosDigitos = limpo.replace(/\D/g, '');
  return todosDigitos.slice(0, 6) || limpo;
}

export function formatarReLimpo(re: string): string {
  return (re || '').trim().toUpperCase().replace(/\s+/g, '');
}

export function normalizarPatente(postoGrad: string): string {
  const raw = (postoGrad || '').replace(/\s+/g, ' ').trim();
  if (!raw) return 'Sd PM';
  const norm = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  if (norm.includes('TEN CEL')) return 'Ten Cel PM';
  if (norm.includes('CEL')) return 'Cel PM';
  if (norm.includes('MAJ')) return 'Maj PM';
  if (norm.includes('CAP')) return 'Cap PM';
  if (norm.includes('1') && norm.includes('TEN')) return '1º Ten PM';
  if (norm.includes('2') && norm.includes('TEN')) return '2º Ten PM';
  if (norm.includes('TEN')) return '1º Ten PM';
  if (norm.includes('ASP')) return 'Asp Of PM';
  if (norm.includes('SUBTEN')) return 'Subten PM';
  if (norm.includes('1') && norm.includes('SGT')) return '1º Sgt PM';
  if (norm.includes('2') && norm.includes('SGT')) return '2º Sgt PM';
  if (norm.includes('3') && norm.includes('SGT')) return '3º Sgt PM';
  if (norm.includes('SGT')) return '3º Sgt PM';
  if (norm.includes('CB')) return 'Cb PM';
  if (norm.includes('SD')) return 'Sd PM';
  return raw;
}

export function getOrdemPatente(postoGrad: string): number {
  const norm = (postoGrad || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  if (norm.includes('TEN CEL')) return 2;
  if (norm.includes('CEL')) return 1;
  if (norm.includes('MAJ')) return 3;
  if (norm.includes('CAP')) return 4;
  if (norm.includes('1') && norm.includes('TEN')) return 5;
  if (norm.includes('2') && norm.includes('TEN')) return 6;
  if (norm.includes('TEN')) return 5;
  if (norm.includes('ASP')) return 7;
  if (norm.includes('SUBTEN')) return 8;
  if (norm.includes('1') && norm.includes('SGT')) return 9;
  if (norm.includes('2') && norm.includes('SGT')) return 10;
  if (norm.includes('3') && norm.includes('SGT')) return 11;
  if (norm.includes('SGT')) return 11;
  if (norm.includes('CB')) return 12;
  if (norm.includes('SD')) return 13;
  return 99;
}

export function isPatenteOficial(postoGrad: string): boolean {
  const ordem = getOrdemPatente(postoGrad);
  return ordem >= 1 && ordem <= 7;
}

export function compararPoliciais(
  a: { postoGrad: string; reBase: string; nome: string },
  b: { postoGrad: string; reBase: string; nome: string }
): number {
  const diffPatente = getOrdemPatente(a.postoGrad) - getOrdemPatente(b.postoGrad);
  if (diffPatente !== 0) return diffPatente;

  const numA = parseInt(a.reBase.replace(/\D/g, ''), 10) || 0;
  const numB = parseInt(b.reBase.replace(/\D/g, ''), 10) || 0;
  if (numA !== numB) return numA - numB;

  return a.nome.localeCompare(b.nome, 'pt-BR');
}

export function parseIsoDate(iso: string): { ano: number; mes: number; dia: number } | null {
  if (!iso || typeof iso !== 'string') return null;
  const match = iso.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return null;
  const ano = parseInt(match[1], 10);
  const mes = parseInt(match[2], 10);
  const dia = parseInt(match[3], 10);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  const check = new Date(ano, mes - 1, dia);
  if (check.getFullYear() !== ano || check.getMonth() !== mes - 1 || check.getDate() !== dia) {
    return null;
  }
  return { ano, mes, dia };
}

export function formatarDataCurtaObs(iso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  const dd = String(parsed.dia).padStart(2, '0');
  const mesAbrev = MESES_ABREV[parsed.mes - 1];
  const yy = String(parsed.ano).slice(-2);
  return `${dd}${mesAbrev}${yy}`;
}

export function formatarDataBr(iso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  return `${String(parsed.dia).padStart(2, '0')}/${String(parsed.mes).padStart(2, '0')}/${parsed.ano}`;
}

export function iterarDiasNoMes(
  inicioIso: string,
  fimIso: string,
  mes: number,
  ano: number
): number[] {
  const pIni = parseIsoDate(inicioIso);
  const pFim = parseIsoDate(fimIso) || pIni;
  if (!pIni || !pFim) return [];

  const dtIni = new Date(pIni.ano, pIni.mes - 1, pIni.dia);
  const dtFim = new Date(pFim.ano, pFim.mes - 1, pFim.dia);
  if (dtFim < dtIni) return [];

  const mesIni = new Date(ano, mes - 1, 1);
  const mesFim = new Date(ano, mes - 1, diasNoMes(mes, ano));

  const start = dtIni > mesIni ? dtIni : mesIni;
  const end = dtFim < mesFim ? dtFim : mesFim;
  if (start > end) return [];

  const dias: number[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    dias.push(cursor.getDate());
    cursor.setDate(cursor.getDate() + 1);
  }
  return dias;
}

export function formatarDiaMesCurto(iso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  const dd = String(parsed.dia).padStart(2, '0');
  const mesAbrev = MESES_ABREV[parsed.mes - 1];
  return `${dd}${mesAbrev}`;
}

export function formatarPeriodoCurtoObs(iniIso: string, fimIso: string): string {
  const pIni = parseIsoDate(iniIso);
  const pFim = parseIsoDate(fimIso) || pIni;
  if (!pIni || !pFim) return iniIso;
  if (pIni.ano === pFim.ano && pIni.mes === pFim.mes && pIni.dia === pFim.dia) {
    return formatarDataCurtaObs(iniIso);
  }
  const dd1 = String(pIni.dia).padStart(2, '0');
  const dd2 = String(pFim.dia).padStart(2, '0');
  if (pIni.ano === pFim.ano && pIni.mes === pFim.mes) {
    return `${dd1} À ${dd2}${MESES_ABREV[pIni.mes - 1]}`;
  }
  return `${dd1}${MESES_ABREV[pIni.mes - 1]} A ${dd2}${MESES_ABREV[pFim.mes - 1]}`;
}

function formatarObsCursoCurto(tipoDescricao: string, iniIso: string, fimIso: string): string {
  const norm = tipoDescricao
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const periodo = formatarPeriodoCurtoObs(iniIso, fimIso);
  if (norm.includes('camara tematica')) return `CAMARA TEMATICA ${periodo}`;
  if (norm.includes('ain')) return `HABILITAÇÃO AIN ${periodo}`;
  if (norm.includes('fuzil')) return `HABILITAÇÃO FUZIL ${periodo}`;
  if (norm.includes('eap')) return `EAP ${periodo}`;
  if (norm.includes('sat')) return `SAT ${periodo}`;
  const limpo = tipoDescricao.replace(/\s+/g, ' ').trim().toUpperCase();
  return `${limpo} ${periodo}`;
}

export function calcularTotaisLinha(
  dias: Record<number, CodigoFrequencia>,
  totalDiasMes: number
): { meiaDA: number; aa: number } {
  let c0 = 0;
  let c1 = 0;
  let c2 = 0;
  let c3 = 0;
  for (let d = 1; d <= totalDiasMes; d++) {
    const val = dias[d];
    if (val === '0') c0++;
    else if (val === '1') c1++;
    else if (val === '2') c2++;
    else if (val === '3') c3++;
  }
  return {
    meiaDA: c1 * 1 + c2 * 2 + c3 * 3,
    aa: c0 + c1 + c2 + c3,
  };
}

function ehCodigoServico(c: CodigoFrequencia): boolean {
  return c === '0' || c === '1' || c === '2' || c === '3';
}

interface ObservacaoEvento {
  sortKey: string;
  texto: string;
}

function adicionarObservacaoEvento(
  obsList: ObservacaoEvento[],
  novaObs: string,
  sortKey = '9999-99-99'
) {
  const limpa = novaObs.replace(/\s+/g, ' ').trim().toUpperCase();
  if (!limpa) return;
  const existente = obsList.find(
    (item) => item.texto === limpa || item.texto.includes(limpa) || limpa.includes(item.texto)
  );
  if (existente) {
    if (limpa.length > existente.texto.length) {
      existente.texto = limpa;
    }
    if (sortKey < existente.sortKey) {
      existente.sortKey = sortKey;
    }
    return;
  }
  obsList.push({ sortKey, texto: limpa });
}

export interface ConsolidacaoParams {
  mes: number;
  ano: number;
  extracoes: ResultadoExtracaoPdf[];
  planilhaBase: RegistroPlanilhaBase[];
  decisoesRE: Record<string, 'base' | 'pdf'>;
  novosConfirmados: Record<string, boolean>;
  regrasAtivas: Record<string, boolean>;
  edicoesManuais: Record<string, CodigoFrequencia>; // key: `${reBase}_${dia}`
  observacoesManuais: Record<string, string>; // key: reBase
  lancamentosExtras?: LancamentoExtraManual[];
}

interface RosterEntry {
  reBase: string;
  postoGrad: string;
  reBasePlanilha?: string;
  rePdf?: string;
  rePdfArquivos: Set<string>;
  nome: string;
  origemBase: boolean;
  origemArquivos: Set<string>;
  isAdidoCprv: boolean;
  obsBaseContinua: string;
}

export function consolidarFrequenciaMensal(
  params: ConsolidacaoParams
): ConsolidacaoFrequenciaResultado {
  const {
    mes,
    ano,
    extracoes,
    planilhaBase,
    decisoesRE,
    novosConfirmados,
    regrasAtivas,
    edicoesManuais,
    observacoesManuais,
    lancamentosExtras = [],
  } = params;

  const totalDiasMes = diasNoMes(mes, ano);
  const temPlanilhaBase = planilhaBase.length > 0;
  const primeiroDiaMesIso = `${ano}-${String(mes).padStart(2, '0')}-01`;
  const ultimoDiaMesIso = `${ano}-${String(mes).padStart(2, '0')}-${String(totalDiasMes).padStart(2, '0')}`;

  // 1. Track external adidos by start date & officers appearing on Page 1
  const adidosPorRe = new Map<string, AdidoExternoPdf>();
  const ativosPagina1Set = new Set<string>();

  for (const ext of extracoes) {
    for (const adido of ext.adidosExternos || []) {
      const rb = normalizarReBase(adido.re);
      if (!rb) continue;
      const atual = adidosPorRe.get(rb);
      if (!atual) {
        adidosPorRe.set(rb, adido);
      } else {
        const atualTemData = Boolean(atual.dataInicioIso);
        const novoTemData = Boolean(adido.dataInicioIso);
        if (
          (!atualTemData && novoTemData) ||
          (atualTemData && novoTemData && (adido.dataInicioIso || '') < (atual.dataInicioIso || ''))
        ) {
          adidosPorRe.set(rb, {
            ...adido,
            destino: adido.destino || atual.destino,
            textoOriginal: adido.textoOriginal || atual.textoOriginal,
          });
        } else if (!atual.destino && adido.destino) {
          adidosPorRe.set(rb, { ...atual, destino: adido.destino });
        }
      }
    }
    for (const aloc of ext.alocacoesPagina1 || []) {
      const parsed = parseIsoDate(aloc.dataIso);
      if (!parsed || parsed.mes !== mes || parsed.ano !== ano) continue;
      const rb = normalizarReBase(aloc.re);
      if (rb) ativosPagina1Set.add(rb);
    }
  }

  // Only exclude officers who were ALREADY adido before/on day 1 of the month.
  // Mid-month adidos stay active in the pelotão grid and get flagged from dataInicioIso onwards;
  // future-month adidos (dataInicioIso > ultimoDiaMesIso) are ignored for this month.
  const adidosExternosSet = new Set<string>();
  const adidosNoMeioDoMes = new Map<string, AdidoExternoPdf>();
  for (const [rb, adido] of adidosPorRe.entries()) {
    if (!adido.dataInicioIso || adido.dataInicioIso <= primeiroDiaMesIso) {
      adidosExternosSet.add(rb);
    } else if (adido.dataInicioIso <= ultimoDiaMesIso) {
      adidosNoMeioDoMes.set(rb, adido);
    }
  }

  // 2. Build master roster map
  const roster = new Map<string, RosterEntry>();

  for (const reg of planilhaBase) {
    const reBase = normalizarReBase(reg.re);
    if (!reBase) continue;
    roster.set(reBase, {
      reBase,
      postoGrad: normalizarPatente(reg.postoGrad),
      reBasePlanilha: formatarReLimpo(reg.re),
      rePdfArquivos: new Set<string>(),
      nome: reg.nome.trim(),
      origemBase: true,
      origemArquivos: new Set<string>(),
      isAdidoCprv: Boolean(reg.isAdidoCprv),
      obsBaseContinua: reg.observacaoContinua || '',
    });
  }

  const registrarDoPdf = (
    postoGrad: string,
    re: string,
    nome: string,
    arquivoNome: string,
    permitirMesmoSeAdido = false
  ) => {
    const reBase = normalizarReBase(re);
    if (!reBase) return;
    const reLimpo = formatarReLimpo(re);
    const existente = roster.get(reBase);

    if (existente) {
      existente.origemArquivos.add(arquivoNome);
      if (!existente.rePdf && reLimpo) {
        existente.rePdf = reLimpo;
      }
      if (reLimpo) {
        existente.rePdfArquivos.add(arquivoNome);
      }
      return;
    }

    // Filter out permanent external adidos (items 06..20) not in base spreadsheet and not on Page 1
    if (!permitirMesmoSeAdido && adidosExternosSet.has(reBase) && !ativosPagina1Set.has(reBase)) {
      return;
    }

    roster.set(reBase, {
      reBase,
      postoGrad: normalizarPatente(postoGrad),
      rePdf: reLimpo,
      rePdfArquivos: new Set<string>([arquivoNome]),
      nome: (nome || '').trim() || reLimpo,
      origemBase: false,
      origemArquivos: new Set<string>([arquivoNome]),
      isAdidoCprv: false,
      obsBaseContinua: '',
    });
  };

  for (const ext of extracoes) {
    for (const aloc of ext.alocacoesPagina1 || []) {
      const parsed = parseIsoDate(aloc.dataIso);
      if (!parsed || parsed.mes !== mes || parsed.ano !== ano) continue;
      registrarDoPdf(aloc.postoGrad, aloc.re, aloc.nome, ext.arquivoNome, true);
    }

    for (const afast of ext.afastamentosPagina2 || []) {
      const diasAfetados = iterarDiasNoMes(afast.dataInicioIso, afast.dataTerminoIso, mes, ano);
      if (diasAfetados.length === 0) continue;
      registrarDoPdf(afast.postoGrad, afast.re, afast.nome, ext.arquivoNome, false);
    }

    for (const troca of ext.trocasEInversoes || []) {
      const datas = [...(troca.datasTrocaIso || [])];
      if (troca.dataCompensacaoIso) datas.push(troca.dataCompensacaoIso);
      const temDataNoMes = datas.some((d) => {
        const p = parseIsoDate(d);
        return p && p.mes === mes && p.ano === ano;
      });
      if (!temDataNoMes) continue;
      registrarDoPdf(troca.pmA.postoGrad, troca.pmA.re, troca.pmA.nome, ext.arquivoNome, false);
      registrarDoPdf(troca.pmB.postoGrad, troca.pmB.re, troca.pmB.nome, ext.arquivoNome, false);
    }

    for (const missao of ext.missoesExtras || []) {
      const diasMissao = iterarDiasNoMes(missao.dataInicioIso, missao.dataTerminoIso, mes, ano);
      if (diasMissao.length === 0) continue;
      for (const pm of missao.policiais || []) {
        registrarDoPdf(pm.postoGrad, pm.re, pm.nome, ext.arquivoNome, false);
      }
    }

    for (const reg5x2 of ext.regimes5x2 || []) {
      const fimEfetivo = reg5x2.dataTerminoIso || ultimoDiaMesIso;
      const diasReg = iterarDiasNoMes(reg5x2.dataInicioIso, fimEfetivo, mes, ano);
      if (diasReg.length === 0) continue;
      for (const pm of reg5x2.policiais || []) {
        registrarDoPdf(pm.postoGrad, pm.re, pm.nome, ext.arquivoNome, true);
      }
    }
  }

  for (const extra of lancamentosExtras) {
    const diasExtra = iterarDiasNoMes(
      extra.dataInicioIso,
      extra.dataTerminoIso || extra.dataInicioIso,
      mes,
      ano
    );
    if (diasExtra.length === 0) continue;
    registrarDoPdf(extra.postoGrad, extra.re, extra.nome, 'Lançamento Extra Manual', true);
  }

  // 3. Detect RE digit divergences & new officers
  const divergenciasRE: DivergenciaRE[] = [];
  const policiaisNovos: PolicialNovoDetectado[] = [];

  for (const entry of roster.values()) {
    if (
      entry.reBasePlanilha &&
      entry.rePdf &&
      entry.reBasePlanilha.toUpperCase() !== entry.rePdf.toUpperCase()
    ) {
      divergenciasRE.push({
        reBase: entry.reBase,
        postoGrad: entry.postoGrad,
        nome: entry.nome,
        rePlanilhaBase: entry.reBasePlanilha,
        rePdf: entry.rePdf,
        arquivosPdf: Array.from(entry.rePdfArquivos),
        escolhido: decisoesRE[entry.reBase] ?? 'base',
      });
    }

    if (temPlanilhaBase && !entry.origemBase) {
      policiaisNovos.push({
        reBase: entry.reBase,
        postoGrad: entry.postoGrad,
        re: entry.rePdf || entry.reBase,
        nome: entry.nome,
        origemArquivos: Array.from(entry.origemArquivos),
        confirmado: novosConfirmados[entry.reBase] ?? true,
      });
    }
  }

  divergenciasRE.sort(compararPoliciais);
  policiaisNovos.sort(compararPoliciais);

  // Filter active roster based on confirmed new officers
  const ativosMap = new Map<string, RosterEntry>();
  for (const entry of roster.values()) {
    if (temPlanilhaBase && !entry.origemBase && novosConfirmados[entry.reBase] === false) {
      continue;
    }
    ativosMap.set(entry.reBase, entry);
  }

  // 4. Build name->reBase lookup for missing-RE Page 1 rows, track per-PDF presence, and initialize matrices
  const normalizarNomeChave = (n: string) =>
    (n || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z0-9\s]/gi, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();

  const nomeContagem = new Map<string, number>();
  const nomeParaReBase = new Map<string, string>();
  for (const entry of ativosMap.values()) {
    const chave = normalizarNomeChave(entry.nome);
    if (!chave) continue;
    nomeContagem.set(chave, (nomeContagem.get(chave) || 0) + 1);
    nomeParaReBase.set(chave, entry.reBase);
  }
  for (const [chave, qtd] of nomeContagem.entries()) {
    if (qtd > 1) nomeParaReBase.delete(chave);
  }

  const resolverReBase = (re: string, nome?: string): string => {
    const rb = normalizarReBase(re);
    if (rb) return rb;
    return nome ? nomeParaReBase.get(normalizarNomeChave(nome)) || '' : '';
  };

  // Dias de semanas cobertas em que cada policial efetivamente apareceu no PDF (Pág. 1 ou Pág. 2)
  const diasCobertosPorPm = new Map<string, Set<number>>();
  for (const ext of extracoes) {
    const diasSemanaNoMes: number[] = [];
    for (const iso of ext.datasSemanaIso || []) {
      const p = parseIsoDate(iso);
      if (p && p.mes === mes && p.ano === ano) {
        diasSemanaNoMes.push(p.dia);
      }
    }
    if (diasSemanaNoMes.length === 0) continue;

    const pmsNoPdf = new Set<string>();
    for (const aloc of ext.alocacoesPagina1 || []) {
      const rb = resolverReBase(aloc.re, aloc.nome);
      if (rb) pmsNoPdf.add(rb);
    }
    for (const af of ext.afastamentosPagina2 || []) {
      const rb = resolverReBase(af.re, af.nome);
      if (rb) pmsNoPdf.add(rb);
    }
    for (const troca of ext.trocasEInversoes || []) {
      const rbA = resolverReBase(troca.pmA.re, troca.pmA.nome);
      const rbB = resolverReBase(troca.pmB.re, troca.pmB.nome);
      if (rbA) pmsNoPdf.add(rbA);
      if (rbB) pmsNoPdf.add(rbB);
    }
    for (const missao of ext.missoesExtras || []) {
      for (const pm of missao.policiais || []) {
        const rb = resolverReBase(pm.re, pm.nome);
        if (rb) pmsNoPdf.add(rb);
      }
    }
    for (const reg5x2 of ext.regimes5x2 || []) {
      for (const pm of reg5x2.policiais || []) {
        const rb = resolverReBase(pm.re, pm.nome);
        if (rb) pmsNoPdf.add(rb);
      }
    }

    for (const rb of pmsNoPdf) {
      let setDias = diasCobertosPorPm.get(rb);
      if (!setDias) {
        setDias = new Set<number>();
        diasCobertosPorPm.set(rb, setDias);
      }
      for (const d of diasSemanaNoMes) {
        setDias.add(d);
      }
    }
  }

  const diasPorPm = new Map<string, Record<number, CodigoFrequencia>>();
  const amareloPorPm = new Map<string, Record<number, boolean>>();
  const alertaAusenciaPorPm = new Map<string, Record<number, boolean>>();
  const detalhesPorPm = new Map<string, Record<number, string[]>>();
  const obsPorPm = new Map<string, ObservacaoEvento[]>();
  const turnosPag1PorPmDia = new Map<
    string,
    { codigo: number; turnos: Set<string>; detalhes: string[]; arquivo: string }
  >();

  const adicionarDetalheDia = (reBase: string, dia: number, texto: string) => {
    const limpo = texto.replace(/\s+/g, ' ').trim();
    if (!limpo || dia < 1 || dia > totalDiasMes) return;
    let mapa = detalhesPorPm.get(reBase);
    if (!mapa) {
      mapa = {};
      detalhesPorPm.set(reBase, mapa);
    }
    const lista = mapa[dia] || [];
    if (!lista.includes(limpo)) {
      lista.push(limpo);
      mapa[dia] = lista;
    }
  };

  for (const entry of ativosMap.values()) {
    const dias: Record<number, CodigoFrequencia> = {};
    const alertaAusencia: Record<number, boolean> = {};
    const diasCobertos = diasCobertosPorPm.get(entry.reBase);

    for (let d = 1; d <= 31; d++) {
      if (d > totalDiasMes) {
        dias[d] = '';
      } else if (entry.isAdidoCprv) {
        dias[d] = '';
      } else if (diasCobertos?.has(d)) {
        dias[d] = 'A';
      } else {
        // Não apareceu em nenhum lugar na semana/data -> célula vazia sinalizada em vermelho
        dias[d] = '';
        alertaAusencia[d] = true;
      }
    }
    diasPorPm.set(entry.reBase, dias);
    amareloPorPm.set(entry.reBase, {});
    alertaAusenciaPorPm.set(entry.reBase, alertaAusencia);
    detalhesPorPm.set(entry.reBase, {});

    const obsList: ObservacaoEvento[] = [];
    if (entry.isAdidoCprv) {
      adicionarObservacaoEvento(obsList, entry.obsBaseContinua || 'ADIDO AO CPRV', '0000-00-00');
    } else if (entry.obsBaseContinua && entry.origemArquivos.size === 0) {
      adicionarObservacaoEvento(obsList, entry.obsBaseContinua, '0000-00-00');
    }
    obsPorPm.set(entry.reBase, obsList);
  }

  // 5. Apply Page 1 shifts (deduplicated across weekly PDFs; resolve missing RE by war name)
  const alocacoesVistas = new Set<string>();
  for (const ext of extracoes) {
    for (const aloc of ext.alocacoesPagina1 || []) {
      const parsed = parseIsoDate(aloc.dataIso);
      if (!parsed || parsed.mes !== mes || parsed.ano !== ano) continue;
      const reBase = resolverReBase(aloc.re, aloc.nome);
      const entry = ativosMap.get(reBase);
      if (!entry || entry.isAdidoCprv) continue;

      const dedupKey = `${reBase}|${aloc.dataIso}|${aloc.turno}|${aloc.postoServico.toUpperCase()}`;
      if (alocacoesVistas.has(dedupKey)) continue;
      alocacoesVistas.add(dedupKey);

      const pmDiaKey = `${reBase}_${parsed.dia}`;
      const atual = turnosPag1PorPmDia.get(pmDiaKey);
      const codNum = Math.max(0, Math.min(3, Number(aloc.codigoCalculado) || 0));
      const detalhe = `${aloc.turno} - ${aloc.postoServico} (${aloc.horario || 'cód ' + codNum})`;

      if (!atual) {
        turnosPag1PorPmDia.set(pmDiaKey, {
          codigo: codNum,
          turnos: new Set<string>([aloc.turno]),
          detalhes: [detalhe],
          arquivo: ext.arquivoNome,
        });
      } else {
        // Only sum codes when working distinct shifts on the same day (e.g., Diurno + Noturno);
        // duplicate listing within the same shift (e.g., two DIURNO posts) keeps the max code.
        if (atual.turnos.has(aloc.turno)) {
          atual.codigo = Math.max(atual.codigo, codNum);
        } else {
          atual.turnos.add(aloc.turno);
          atual.codigo = Math.min(3, atual.codigo + codNum);
        }
        atual.detalhes.push(detalhe);
      }
    }
  }

  for (const [pmDiaKey, info] of turnosPag1PorPmDia.entries()) {
    const [reBase, diaStr] = pmDiaKey.split('_');
    const dia = parseInt(diaStr, 10);
    const dias = diasPorPm.get(reBase);
    const alerta = alertaAusenciaPorPm.get(reBase);
    if (!dias) continue;
    dias[dia] = String(info.codigo) as CodigoFrequencia;
    if (alerta) alerta[dia] = false;
    adicionarDetalheDia(reBase, dia, `Escala Pág. 1: ${info.detalhes.join(' + ')}`);
  }

  // 5.5 Apply Regime 5x2 (08h às 18h) from Page 2 numbered observations
  // Runs before Page 2 leaves/folgas so folgas, férias, DS, etc. naturally prevail
  for (const ext of extracoes) {
    for (const reg5x2 of ext.regimes5x2 || []) {
      const fimEfetivo = reg5x2.dataTerminoIso || ultimoDiaMesIso;
      const diasReg = iterarDiasNoMes(reg5x2.dataInicioIso, fimEfetivo, mes, ano);
      if (diasReg.length === 0) continue;

      for (const pm of reg5x2.policiais || []) {
        const reBase = normalizarReBase(pm.re);
        const entry = ativosMap.get(reBase);
        const dias = diasPorPm.get(reBase);
        const alerta = alertaAusenciaPorPm.get(reBase);
        const obsList = obsPorPm.get(reBase);
        if (!entry || !dias || entry.isAdidoCprv) continue;

        let alterou5x2 = false;
        for (const dia of diasReg) {
          const novoCod: CodigoFrequencia = isFimDeSemana(ano, mes, dia) ? 'A' : '1';
          if (dias[dia] !== novoCod || Boolean(alerta?.[dia])) {
            alterou5x2 = true;
          }
          dias[dia] = novoCod;
          if (alerta) alerta[dia] = false;
          adicionarDetalheDia(
            reBase,
            dia,
            `Regime 5x2 (Obs. ${reg5x2.numeroObs || '-'}): ${reg5x2.textoOriginal}`
          );
        }

        if (alterou5x2 && obsList) {
          const texto5x2 = reg5x2.dataTerminoIso
            ? `REGIME 5X2 ${formatarPeriodoCurtoObs(reg5x2.dataInicioIso, reg5x2.dataTerminoIso)}`
            : `REGIME 5X2 A CONTAR DE ${formatarDataCurtaObs(reg5x2.dataInicioIso)}`;
          adicionarObservacaoEvento(obsList, texto5x2, reg5x2.dataInicioIso);
        }
      }
    }
  }

  // 6. Apply Page 2 Afastamentos (OVERRIDES Page 1), honoring Sobrestamento Tipo A and Tipo B
  const conflitosMap = new Map<string, ConflitoEscalaAfastamento>();
  // Priority order so stronger statuses win if multiple Page 2 rows overlap on the same day
  const prioridadeCategoria: Record<string, number> = {
    SOBRESTAMENTO: 0,
    OUTRO: 1,
    PAAPM: 2,
    CURSO_CURTO: 2,
    FOLGA: 3,
    DISPOSICAO: 4,
    DS: 5,
    LUTO: 6,
    NUPCIAS: 6,
    LIC_PATERNIDADE: 6,
    CONVALESCENCA: 7,
    FS: 8,
    FERIAS: 9,
    LP: 10,
    LTS: 11,
    CURSO_LONGO: 12,
  };

  interface AfastamentoComOrigem {
    reBase: string;
    categoria: string;
    tipoDescricao: string;
    dataInicioIso: string;
    dataTerminoIso: string;
    terminoIndeterminado?: boolean;
    maxPeriodoFimPdf?: string;
    arquivoOrigem: string;
  }

  const restricoesPorPm = new Map<string, string[]>();
  for (const ext of extracoes) {
    for (const rest of ext.restricoesMedicas || []) {
      const reBase = normalizarReBase(rest.re);
      if (!reBase || !rest.dataInicioIso) continue;
      const lista = restricoesPorPm.get(reBase) || [];
      if (!lista.includes(rest.dataInicioIso)) {
        lista.push(rest.dataInicioIso);
        lista.sort();
      }
      restricoesPorPm.set(reBase, lista);
    }
  }

  const sobrestamentosPorPm = new Map<string, AfastamentoComOrigem[]>();
  const afastamentosPorChave = new Map<string, AfastamentoComOrigem>();
  const sobrDedup = new Set<string>();
  const categoriasUnificaveisPorInicio = new Set([
    'FERIAS',
    'LP',
    'LTS',
    'CONVALESCENCA',
    'CURSO_LONGO',
    'PAAPM',
  ]);

  for (const ext of extracoes) {
    for (const af of ext.afastamentosPagina2 || []) {
      const reBase = normalizarReBase(af.re);
      if (!ativosMap.has(reBase)) continue;

      if (af.categoria === 'SOBRESTAMENTO') {
        const sKey = `${reBase}|${af.dataInicioIso}|${af.dataTerminoIso}|${af.terminoIndeterminado ? 'IND' : 'DEF'}`;
        if (sobrDedup.has(sKey)) continue;
        sobrDedup.add(sKey);
        const lista = sobrestamentosPorPm.get(reBase) || [];
        lista.push({
          reBase,
          categoria: af.categoria,
          tipoDescricao: af.tipoDescricao,
          dataInicioIso: af.dataInicioIso,
          dataTerminoIso: af.dataTerminoIso,
          terminoIndeterminado: Boolean(af.terminoIndeterminado),
          maxPeriodoFimPdf: ext.periodoFimIso || undefined,
          arquivoOrigem: ext.arquivoNome,
        });
        sobrestamentosPorPm.set(reBase, lista);
        continue;
      }

      const dKey = categoriasUnificaveisPorInicio.has(af.categoria)
        ? `${reBase}|${af.categoria}|${af.dataInicioIso}`
        : `${reBase}|${af.categoria}|${af.dataInicioIso}|${af.dataTerminoIso}`;

      const existente = afastamentosPorChave.get(dKey);
      if (existente) {
        if (ext.periodoFimIso && (!existente.maxPeriodoFimPdf || ext.periodoFimIso > existente.maxPeriodoFimPdf)) {
          existente.maxPeriodoFimPdf = ext.periodoFimIso;
        }
        if (existente.terminoIndeterminado && !af.terminoIndeterminado) {
          existente.dataTerminoIso = af.dataTerminoIso;
          existente.terminoIndeterminado = false;
          existente.arquivoOrigem = ext.arquivoNome;
        } else if (!af.terminoIndeterminado && af.dataTerminoIso > existente.dataTerminoIso) {
          existente.dataTerminoIso = af.dataTerminoIso;
          existente.arquivoOrigem = ext.arquivoNome;
        }
        continue;
      }

      afastamentosPorChave.set(dKey, {
        reBase,
        categoria: af.categoria,
        tipoDescricao: af.tipoDescricao,
        dataInicioIso: af.dataInicioIso,
        dataTerminoIso: af.dataTerminoIso,
        terminoIndeterminado: Boolean(af.terminoIndeterminado),
        maxPeriodoFimPdf: ext.periodoFimIso || undefined,
        arquivoOrigem: ext.arquivoNome,
      });
    }
  }

  const afastamentosColetados = Array.from(afastamentosPorChave.values());
  const cepBlankPorPmDia = new Set<string>();
  const sobrestamentosComMudanca = new Set<AfastamentoComOrigem>();

  // Map active Férias intervals per officer so CEP overlapping Férias triggers "SOBRESTADO CEP"
  const feriasIntervalosPorPm = new Map<string, Array<{ ini: string; fim: string }>>();
  for (const af of afastamentosColetados) {
    if (af.categoria === 'FERIAS') {
      const lista = feriasIntervalosPorPm.get(af.reBase) || [];
      lista.push({ ini: af.dataInicioIso, fim: af.dataTerminoIso });
      feriasIntervalosPorPm.set(af.reBase, lista);
    }
  }

  // Sort ascending by priority so higher priority overwrites lower priority cleanly
  afastamentosColetados.sort(
    (a, b) => (prioridadeCategoria[a.categoria] || 0) - (prioridadeCategoria[b.categoria] || 0)
  );

  for (const af of afastamentosColetados) {
    const entry = ativosMap.get(af.reBase);
    const dias = diasPorPm.get(af.reBase);
    const amarelo = amareloPorPm.get(af.reBase);
    const alerta = alertaAusenciaPorPm.get(af.reBase);
    const obsList = obsPorPm.get(af.reBase);
    if (!entry || !dias || !amarelo || !alerta || !obsList || entry.isAdidoCprv) continue;

    // Resolver data de término para Convalescença / LTS sem data final (em branco ou ***)
    let dataTerminoEfetiva = af.dataTerminoIso;
    if (
      (af.categoria === 'CONVALESCENCA' || af.categoria === 'LTS') &&
      af.terminoIndeterminado
    ) {
      let fimCandidato = af.maxPeriodoFimPdf && af.maxPeriodoFimPdf >= af.dataInicioIso
        ? af.maxPeriodoFimPdf
        : ultimoDiaMesIso;

      // Se houver Restrição Médica iniciada após o início da Conval/LTS, encerra a Conval/LTS nessa data
      const restricoes = restricoesPorPm.get(af.reBase) || [];
      const restPosterior = restricoes.find((rIso) => rIso >= af.dataInicioIso);
      if (restPosterior && restPosterior < fimCandidato) {
        fimCandidato = restPosterior;
      }

      // Nunca sobrescrever dia em que o policial já voltou a ser escalado na Página 1
      for (let d = 1; d <= totalDiasMes; d++) {
        const dIso = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        if (dIso > af.dataInicioIso && dIso <= fimCandidato && turnosPag1PorPmDia.has(`${af.reBase}_${d}`)) {
          const anterior = new Date(ano, mes - 1, d - 1);
          const antIso = `${anterior.getFullYear()}-${String(anterior.getMonth() + 1).padStart(2, '0')}-${String(anterior.getDate()).padStart(2, '0')}`;
          if (antIso >= af.dataInicioIso) {
            fimCandidato = antIso;
          }
          break;
        }
      }

      dataTerminoEfetiva = fimCandidato;
    }

    // Para CEP/Curso Longo que termina na sexta-feira dentro do mês atual, estender até domingo (+2 dias)
    // caso o policial não esteja escalado na Página 1 no sábado nem no domingo (ex.: 08/05 sex -> 10/05 dom)
    if (af.categoria === 'CURSO_LONGO' && dataTerminoEfetiva) {
      const pFimCep = parseIsoDate(dataTerminoEfetiva);
      if (pFimCep && pFimCep.ano === ano && pFimCep.mes === mes) {
        const dtFimCep = new Date(pFimCep.ano, pFimCep.mes - 1, pFimCep.dia);
        if (dtFimCep.getDay() === 5) {
          const dtSab = new Date(pFimCep.ano, pFimCep.mes - 1, pFimCep.dia + 1);
          const dtDom = new Date(pFimCep.ano, pFimCep.mes - 1, pFimCep.dia + 2);
          const sabTemTurno =
            dtSab.getFullYear() === ano &&
            dtSab.getMonth() + 1 === mes &&
            turnosPag1PorPmDia.has(`${af.reBase}_${dtSab.getDate()}`);
          const domTemTurno =
            dtDom.getFullYear() === ano &&
            dtDom.getMonth() + 1 === mes &&
            turnosPag1PorPmDia.has(`${af.reBase}_${dtDom.getDate()}`);
          if (!sabTemTurno && !domTemTurno) {
            dataTerminoEfetiva = `${dtDom.getFullYear()}-${String(dtDom.getMonth() + 1).padStart(2, '0')}-${String(dtDom.getDate()).padStart(2, '0')}`;
          }
        }
      }
    }

    let diasAfetados = iterarDiasNoMes(af.dataInicioIso, dataTerminoEfetiva, mes, ano);
    if (diasAfetados.length === 0) continue;

    // Sobrestamento de Férias: Tipo A (pontual) e Tipo B (interrupção com Término = ***)
    if (af.categoria === 'FERIAS') {
      const sobrs = sobrestamentosPorPm.get(af.reBase) || [];
      if (sobrs.length > 0) {
        diasAfetados = diasAfetados.filter((dia) => {
          const dataIso = `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
          for (const sobr of sobrs) {
            const fimSobr = sobr.dataTerminoIso || sobr.dataInicioIso;
            if (sobr.terminoIndeterminado) {
              // Tipo B: interrompe apenas o período de férias que já estava em curso na data do sobrestamento
              // (nunca interrompe uma retomada futura de férias iniciada após o sobrestamento)
              if (
                sobr.dataInicioIso >= af.dataInicioIso &&
                sobr.dataInicioIso <= af.dataTerminoIso &&
                dataIso >= sobr.dataInicioIso
              ) {
                sobrestamentosComMudanca.add(sobr);
                adicionarDetalheDia(af.reBase, dia, `Sobrestamento de férias: ${sobr.tipoDescricao}`);
                return false;
              }
            } else {
              // Tipo A: remove 'F' na(s) data(s) exata(s) do sobrestamento
              if (
                fimSobr >= af.dataInicioIso &&
                sobr.dataInicioIso <= af.dataTerminoIso &&
                dataIso >= sobr.dataInicioIso &&
                dataIso <= fimSobr
              ) {
                sobrestamentosComMudanca.add(sobr);
                adicionarDetalheDia(af.reBase, dia, `Sobrestamento de férias: ${sobr.tipoDescricao}`);
                return false;
              }
            }
          }
          return true;
        });
      }
      if (diasAfetados.length === 0) continue;
    }

    let novoCodigo: CodigoFrequencia = 'A';
    let destacarAmarelo = false;
    let destacarVermelho = false;
    let geraConflitoComPag1 = true;

    switch (af.categoria) {
      case 'FERIAS':
        novoCodigo = 'F';
        if (
          af.dataTerminoIso > ultimoDiaMesIso ||
          af.dataInicioIso < `${ano}-${String(mes).padStart(2, '0')}-01`
        ) {
          adicionarObservacaoEvento(
            obsList,
            `FÉRIAS ATÉ ${formatarDataCurtaObs(af.dataTerminoIso)}`,
            af.dataInicioIso
          );
        }
        break;
      case 'LP':
        novoCodigo = 'LP';
        destacarAmarelo = true;
        break;
      case 'LTS':
        novoCodigo = 'LTS';
        destacarAmarelo = true;
        adicionarObservacaoEvento(
          obsList,
          `LTS ATÉ ${formatarDataCurtaObs(dataTerminoEfetiva)}`,
          af.dataInicioIso
        );
        break;
      case 'DS':
        novoCodigo = 'DS';
        destacarAmarelo = true;
        adicionarObservacaoEvento(
          obsList,
          `DS ${formatarPeriodoCurtoObs(af.dataInicioIso, af.dataTerminoIso)}`,
          af.dataInicioIso
        );
        break;
      case 'FS':
        novoCodigo = 'FS';
        break;
      case 'CONVALESCENCA':
        novoCodigo = 'CV';
        destacarAmarelo = true;
        break;
      case 'NUPCIAS':
        novoCodigo = 'A';
        destacarAmarelo = true;
        adicionarObservacaoEvento(obsList, 'NUPCIAIS', af.dataInicioIso);
        break;
      case 'LIC_PATERNIDADE':
        novoCodigo = 'A';
        destacarAmarelo = true;
        adicionarObservacaoEvento(obsList, 'LIC PATERNIDADE', af.dataInicioIso);
        break;
      case 'LUTO':
        novoCodigo = 'A';
        destacarAmarelo = true;
        adicionarObservacaoEvento(obsList, 'LUTO', af.dataInicioIso);
        break;
      case 'DISPOSICAO':
        novoCodigo = 'A';
        adicionarObservacaoEvento(
          obsList,
          `${af.tipoDescricao.toUpperCase()} (${formatarPeriodoCurtoObs(af.dataInicioIso, af.dataTerminoIso)})`,
          af.dataInicioIso
        );
        break;
      case 'FOLGA':
        novoCodigo = 'A';
        adicionarObservacaoEvento(
          obsList,
          `${(af.tipoDescricao.trim() || 'FOLGA MENSAL').toUpperCase()} ${formatarPeriodoCurtoObs(af.dataInicioIso, dataTerminoEfetiva)}`,
          af.dataInicioIso
        );
        break;
      case 'PAAPM':
        // PAAPM: Seg/Qua/Sex = 1, Ter/Qui/Sáb/Dom = A + observação "PAAPM ATÉ DDMMM"
        geraConflitoComPag1 = false;
        adicionarObservacaoEvento(
          obsList,
          `PAAPM ATÉ ${formatarDiaMesCurto(af.dataTerminoIso)}`,
          af.dataInicioIso
        );
        for (const dia of diasAfetados) {
          const dow = new Date(ano, mes - 1, dia).getDay();
          dias[dia] = dow === 1 || dow === 3 || dow === 5 ? '1' : 'A';
          amarelo[dia] = false;
          alerta[dia] = false;
          adicionarDetalheDia(
            af.reBase,
            dia,
            `Pág. 2 (${af.tipoDescricao}): ${formatarDataBr(af.dataInicioIso)} a ${formatarDataBr(dataTerminoEfetiva)}`
          );
        }
        continue;
      case 'CURSO_CURTO': {
        novoCodigo = '1';
        geraConflitoComPag1 = false;
        const descCursoNorm = af.tipoDescricao
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        if (descCursoNorm.includes('habilit')) {
          destacarAmarelo = true;
        }
        adicionarObservacaoEvento(
          obsList,
          formatarObsCursoCurto(af.tipoDescricao, af.dataInicioIso, af.dataTerminoIso),
          af.dataInicioIso
        );
        break;
      }
      case 'DIARIA_DILIGENCIA': {
        // Diária diligência: sempre código 0 (0 em 1/2 DA, +1 em AA), substituindo turno 1/2/3
        novoCodigo = '0';
        geraConflitoComPag1 = false;
        const descLimpa = (af.tipoDescricao || 'DIÁRIA DILIGÊNCIA').replace(/\s+/g, ' ').trim().toUpperCase();
        const periodo = formatarPeriodoCurtoObs(af.dataInicioIso, af.dataTerminoIso);
        const label = descLimpa.includes('DIÁRIA') || descLimpa.includes('DIARIA') || descLimpa.includes('DILIG')
          ? `${descLimpa} ${periodo}`
          : `DIÁRIA DILIGÊNCIA ${periodo}`;
        adicionarObservacaoEvento(obsList, label, af.dataInicioIso);
        break;
      }
      case 'CURSO_LONGO': {
        // Curso externo (CEP): células em branco sinalizadas em vermelho durante todo o período
        novoCodigo = '';
        destacarVermelho = true;
        const descUpper = af.tipoDescricao.toUpperCase();
        const feriasPm = feriasIntervalosPorPm.get(af.reBase) || [];
        const sobrestouFerias = feriasPm.some(
          (f) => af.dataInicioIso >= f.ini && af.dataInicioIso <= f.fim
        );
        if (sobrestouFerias && descUpper.includes('CEP')) {
          adicionarObservacaoEvento(obsList, 'SOBRESTADO CEP', af.dataInicioIso);
        } else {
          const labelLongo = descUpper.includes('CEP') ? 'CEP' : descUpper;
          adicionarObservacaoEvento(
            obsList,
            `${labelLongo} ATÉ ${formatarDiaMesCurto(af.dataTerminoIso)}`,
            af.dataInicioIso
          );
        }
        break;
      }
      default:
        novoCodigo = 'A';
        break;
    }

    let alterouCelulaAf = false;

    for (const dia of diasAfetados) {
      const pmDiaKey = `${af.reBase}_${dia}`;
      const pag1Info = turnosPag1PorPmDia.get(pmDiaKey);
      if (geraConflitoComPag1 && pag1Info) {
        const dataIso = `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
        const conflitoId = `${af.reBase}_${dataIso}`;
        conflitosMap.set(conflitoId, {
          id: conflitoId,
          reBase: af.reBase,
          policialLabel: `${entry.postoGrad} ${entry.reBasePlanilha || entry.rePdf || entry.reBase} ${entry.nome}`,
          dataIso,
          escalaPrevista: pag1Info.detalhes.join(' + '),
          afastamentoPag2: `${af.tipoDescricao} (${formatarDataBr(af.dataInicioIso)} a ${formatarDataBr(af.dataTerminoIso)})`,
          codigoAplicado: novoCodigo,
          arquivoOrigem: af.arquivoOrigem,
        });
      }

      if (
        dias[dia] !== novoCodigo ||
        Boolean(amarelo[dia]) !== destacarAmarelo ||
        Boolean(alerta[dia]) !== destacarVermelho
      ) {
        alterouCelulaAf = true;
      }

      dias[dia] = novoCodigo;
      amarelo[dia] = destacarAmarelo;
      alerta[dia] = destacarVermelho;
      if (af.categoria === 'CURSO_LONGO' && novoCodigo === '') {
        cepBlankPorPmDia.add(pmDiaKey);
      } else {
        cepBlankPorPmDia.delete(pmDiaKey);
      }
      const periodoAfBr =
        af.dataInicioIso === dataTerminoEfetiva
          ? formatarDataBr(af.dataInicioIso)
          : `${formatarDataBr(af.dataInicioIso)} a ${formatarDataBr(dataTerminoEfetiva)}`;
      adicionarDetalheDia(af.reBase, dia, `Pág. 2 (${af.tipoDescricao}): ${periodoAfBr}`);
    }

    if (af.categoria === 'OUTRO' && alterouCelulaAf && af.tipoDescricao.trim()) {
      adicionarObservacaoEvento(
        obsList,
        `${af.tipoDescricao.trim().toUpperCase()} ${formatarPeriodoCurtoObs(af.dataInicioIso, dataTerminoEfetiva)}`,
        af.dataInicioIso
      );
    }
  }

  // 6.5 Considerar trabalhado ('1' ou código pelo horário) quando o Sobrestamento constar apenas na Página 2
  const inferirCodigoSobrestamento = (tipoDescricao: string): CodigoFrequencia => {
    const m = tipoDescricao.match(
      /(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*(?:min)?\s*(?:às|as|ás|a|-|–)\s*(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*(?:min)?/i
    );
    if (m) {
      const h1 = parseInt(m[1], 10);
      const m1 = m[2] ? parseInt(m[2], 10) : 0;
      const h2 = parseInt(m[3], 10);
      const m2 = m[4] ? parseInt(m[4], 10) : 0;
      if (h1 <= 24 && h2 <= 24 && m1 < 60 && m2 < 60) {
        const startMin = h1 * 60 + m1;
        let endMin = h2 * 60 + m2;
        if (endMin <= startMin) endMin += 24 * 60;
        const horas = (endMin - startMin) / 60;
        if (horas < 8) return '0';
        if (horas < 12) return '1';
        if (horas < 18) return '2';
        return '3';
      }
    }
    return '1';
  };

  for (const [reBase, sobrs] of sobrestamentosPorPm.entries()) {
    const entry = ativosMap.get(reBase);
    const dias = diasPorPm.get(reBase);
    const amarelo = amareloPorPm.get(reBase);
    const alerta = alertaAusenciaPorPm.get(reBase);
    const obsList = obsPorPm.get(reBase);
    if (!entry || !dias || !amarelo || !alerta || !obsList || entry.isAdidoCprv) continue;

    for (const sobr of sobrs) {
      const codSobr = inferirCodigoSobrestamento(sobr.tipoDescricao);
      // Tipo A (pontual): todos os dias do sobrestamento; Tipo B (***): dia de início quando não estiver na Pág. 1
      const fimAplicacao = sobr.terminoIndeterminado
        ? sobr.dataInicioIso
        : sobr.dataTerminoIso || sobr.dataInicioIso;
      const diasSobr = iterarDiasNoMes(sobr.dataInicioIso, fimAplicacao, mes, ano);

      let alterouDiaSobr = false;
      for (const dia of diasSobr) {
        const temTurnoPag1 = turnosPag1PorPmDia.has(`${reBase}_${dia}`);
        const ehCep = cepBlankPorPmDia.has(`${reBase}_${dia}`);
        const ehCelulaLivre =
          dias[dia] === 'A' ||
          dias[dia] === 'F' ||
          (dias[dia] === '' && Boolean(alerta[dia]) && !ehCep);
        if (!temTurnoPag1 && ehCelulaLivre && !amarelo[dia]) {
          dias[dia] = codSobr;
          amarelo[dia] = false;
          alerta[dia] = false;
          alterouDiaSobr = true;
          adicionarDetalheDia(reBase, dia, `Sobrestamento (cód. ${codSobr}): ${sobr.tipoDescricao}`);
        }
      }

      const gerouMudancaSobr = alterouDiaSobr || sobrestamentosComMudanca.has(sobr);
      const descNorm = sobr.tipoDescricao
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

      if (descNorm.includes('eleic') && (diasSobr.length > 0 || gerouMudancaSobr)) {
        adicionarObservacaoEvento(
          obsList,
          `ELEIÇÃO ${formatarPeriodoCurtoObs(sobr.dataInicioIso, fimAplicacao)}`,
          sobr.dataInicioIso
        );
      } else if (
        gerouMudancaSobr &&
        !descNorm.includes('cep') &&
        !obsList.some((o) => o.texto.includes('SOBRESTADO CEP'))
      ) {
        const textoSobr = sobr.terminoIndeterminado
          ? `SOBRESTAMENTO A CONTAR DE ${formatarDataCurtaObs(sobr.dataInicioIso)}`
          : `SOBRESTAMENTO ${formatarPeriodoCurtoObs(sobr.dataInicioIso, fimAplicacao)}`;
        adicionarObservacaoEvento(obsList, textoSobr, sobr.dataInicioIso);
      }
    }
  }

  // 7. Collect, deduplicate, and apply auditable Page 2 observation rules (Swaps, Inversions, Extra Missions)
  const regrasMap = new Map<string, RegraObservacaoAuditavel>();

  for (const ext of extracoes) {
    for (const troca of ext.trocasEInversoes || []) {
      const reA = normalizarReBase(troca.pmA.re);
      const reB = normalizarReBase(troca.pmB.re);
      const datasTodas = [...(troca.datasTrocaIso || [])];
      if (troca.dataCompensacaoIso) datasTodas.push(troca.dataCompensacaoIso);

      const datasNoMes = Array.from(
        new Set(
          datasTodas.filter((d) => {
            const p = parseIsoDate(d);
            return p && p.mes === mes && p.ano === ano;
          })
        )
      ).sort();

      if (datasNoMes.length === 0) continue;

      const parOrdenado = [reA, reB].sort().join('_');
      const sig = `${troca.tipo}_${parOrdenado}_${datasNoMes.join(',')}`;
      if (!regrasMap.has(sig)) {
        regrasMap.set(sig, {
          id: sig,
          tipo: troca.tipo,
          arquivoOrigem: ext.arquivoNome,
          numeroObs: troca.numeroObs,
          textoOriginal: troca.textoOriginal,
          datasRelevantesIso: datasNoMes,
          ativo: regrasAtivas[sig] ?? false,
          trocaDados: troca,
        });
      }
    }

    for (const missao of ext.missoesExtras || []) {
      const diasMissao = iterarDiasNoMes(missao.dataInicioIso, missao.dataTerminoIso, mes, ano);
      if (diasMissao.length === 0) continue;

      const resOrdenados = (missao.policiais || [])
        .map((p) => normalizarReBase(p.re))
        .filter(Boolean)
        .sort()
        .join('_');
      const datasNoMes = diasMissao.map(
        (d) => `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      );
      const sig = `MISSAO_${resOrdenados}_${missao.dataInicioIso}_${missao.dataTerminoIso}`;
      if (!regrasMap.has(sig)) {
        regrasMap.set(sig, {
          id: sig,
          tipo: 'MISSAO',
          arquivoOrigem: ext.arquivoNome,
          numeroObs: missao.numeroObs,
          textoOriginal: missao.textoOriginal,
          datasRelevantesIso: datasNoMes,
          ativo: regrasAtivas[sig] ?? true,
          missaoDados: missao,
        });
      }
    }
  }

  const regrasObservacoes = Array.from(regrasMap.values()).sort((a, b) =>
    (a.datasRelevantesIso[0] || '').localeCompare(b.datasRelevantesIso[0] || '')
  );

  // Apply active rules (and attach visual day details for all parsed Page 2 observations)
  for (const regra of regrasObservacoes) {
    if ((regra.tipo === 'TROCA' || regra.tipo === 'INVERSAO') && regra.trocaDados) {
      const reA = normalizarReBase(regra.trocaDados.pmA.re);
      const reB = normalizarReBase(regra.trocaDados.pmB.re);
      for (const dataIso of regra.datasRelevantesIso) {
        const parsed = parseIsoDate(dataIso);
        if (!parsed || parsed.mes !== mes || parsed.ano !== ano) continue;
        const detalheObs = `Obs. Pág. 2 (${regra.numeroObs || '-'}): ${regra.textoOriginal}`;
        if (reA) adicionarDetalheDia(reA, parsed.dia, detalheObs);
        if (reB) adicionarDetalheDia(reB, parsed.dia, detalheObs);
      }
    } else if (regra.tipo === 'MISSAO' && regra.missaoDados) {
      for (const pm of regra.missaoDados.policiais || []) {
        const reBase = normalizarReBase(pm.re);
        if (!reBase) continue;
        for (const dataIso of regra.datasRelevantesIso) {
          const parsed = parseIsoDate(dataIso);
          if (!parsed || parsed.mes !== mes || parsed.ano !== ano) continue;
          adicionarDetalheDia(
            reBase,
            parsed.dia,
            `Obs. Pág. 2 (${regra.numeroObs || '-'}): ${regra.textoOriginal}`
          );
        }
      }
    }

    if (!regra.ativo) continue;

    if ((regra.tipo === 'TROCA' || regra.tipo === 'INVERSAO') && regra.trocaDados) {
      const reA = normalizarReBase(regra.trocaDados.pmA.re);
      const reB = normalizarReBase(regra.trocaDados.pmB.re);
      const diasA = diasPorPm.get(reA);
      const diasB = diasPorPm.get(reB);
      const obsA = obsPorPm.get(reA);
      const obsB = obsPorPm.get(reB);
      if (!diasA || !diasB) continue;

      const datasAlteradas: string[] = [];

      for (const dataIso of regra.datasRelevantesIso) {
        const parsed = parseIsoDate(dataIso);
        if (!parsed || parsed.mes !== mes || parsed.ano !== ano) continue;
        const d = parsed.dia;
        const codA = diasA[d];
        const codB = diasB[d];

        if ((ehCodigoServico(codA) && codB === 'A') || (codA === 'A' && ehCodigoServico(codB))) {
          diasA[d] = codB;
          diasB[d] = codA;
          datasAlteradas.push(dataIso);
        }
      }

      if (datasAlteradas.length > 0) {
        const prefixo = regra.tipo === 'INVERSAO' ? 'INVERSÃO DE SERVIÇO' : 'TROCA DE SERVIÇO';
        const datasTexto = datasAlteradas.map((iso) => formatarDataCurtaObs(iso)).join(' E ');
        const textoTroca = `${prefixo} ${datasTexto}`;
        if (obsA) adicionarObservacaoEvento(obsA, textoTroca, datasAlteradas[0]);
        if (obsB) adicionarObservacaoEvento(obsB, textoTroca, datasAlteradas[0]);
      }
    } else if (regra.tipo === 'MISSAO' && regra.missaoDados) {
      const obsMissaoNorm = `${regra.missaoDados.observacao || ''} ${regra.textoOriginal || ''}`
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      const ehDiariaDiligencia =
        obsMissaoNorm.includes('diaria') || obsMissaoNorm.includes('diligencia');
      const codNum = ehDiariaDiligencia ? 0 : Number(regra.missaoDados.codigoSugerido);
      const codMissao = String(
        Number.isFinite(codNum) ? Math.max(0, Math.min(3, codNum)) : 1
      ) as CodigoFrequencia;

      for (const pm of regra.missaoDados.policiais || []) {
        const reBase = normalizarReBase(pm.re);
        const dias = diasPorPm.get(reBase);
        const amarelo = amareloPorPm.get(reBase);
        const alerta = alertaAusenciaPorPm.get(reBase);
        const obsList = obsPorPm.get(reBase);
        if (!dias) continue;

        let aplicouMissao = false;

        for (const dataIso of regra.datasRelevantesIso) {
          const parsed = parseIsoDate(dataIso);
          if (!parsed || parsed.mes !== mes || parsed.ano !== ano) continue;
          const atual = dias[parsed.dia];
          const ehBrancoIntencional =
            atual === '' && (!alerta?.[parsed.dia] || cepBlankPorPmDia.has(`${reBase}_${parsed.dia}`));
          if (atual === 'F' || atual === 'LP' || atual === 'LTS' || atual === 'DS' || atual === 'CV' || ehBrancoIntencional) {
            continue;
          }
          const ehEscolhaManual = regrasAtivas[regra.id] === true;
          if (
            atual === 'A' ||
            atual === '' ||
            ehEscolhaManual ||
            ehDiariaDiligencia ||
            (ehCodigoServico(atual) && Number(codMissao) > Number(atual))
          ) {
            const mudou = atual !== codMissao || Boolean(alerta?.[parsed.dia]);
            dias[parsed.dia] = codMissao;
            if (amarelo) amarelo[parsed.dia] = false;
            if (alerta) alerta[parsed.dia] = false;
            if (mudou) aplicouMissao = true;
          }
        }

        const obsBase = (regra.missaoDados.observacao || 'MISSÃO EXTRA').trim().toUpperCase();
        const ehCursoOuHabilitacao =
          ehDiariaDiligencia ||
          obsBase.includes('HABILITA') ||
          obsBase.includes('CURSO') ||
          obsBase.includes('ESTÁGIO') ||
          obsBase.includes('ESTAGIO') ||
          obsBase.includes('INSTRUÇ') ||
          obsBase.includes('INSTRUC') ||
          obsBase.includes('TREINAMENTO') ||
          obsBase.includes('CAMARA TEMATICA') ||
          /\b(?:EAP|SAT)\b/.test(obsBase);

        if ((aplicouMissao || ehCursoOuHabilitacao) && obsList) {
          const periodo = formatarPeriodoCurtoObs(
            regra.missaoDados.dataInicioIso,
            regra.missaoDados.dataTerminoIso
          );
          const textoObs = /\d/.test(obsBase) ? obsBase : `${obsBase} ${periodo}`;
          adicionarObservacaoEvento(obsList, textoObs, regra.missaoDados.dataInicioIso);
        }
      }
    }
  }

  // 7.25 Apply mid-month external adidos (ex.: "A contar de 13JUN26 fica adido ao EM/SetCor")
  // Keeps any real Page 1 shift or Page 2 leave intact, clears spurious weekly 'A' days from dataInicioIso onwards
  // to empty + red alert for conference, and logs the transfer in OBSERVAÇÃO & per-day hover tooltip.
  for (const [reBase, adido] of adidosNoMeioDoMes.entries()) {
    if (!adido.dataInicioIso) continue;
    const dias = diasPorPm.get(reBase);
    const amarelo = amareloPorPm.get(reBase);
    const alerta = alertaAusenciaPorPm.get(reBase);
    const obsList = obsPorPm.get(reBase);
    if (!dias || !amarelo || !alerta || !obsList) continue;

    const destino = (adido.destino || 'EM').toUpperCase();
    const dataBr = formatarDataBr(adido.dataInicioIso);
    const diasAdido = iterarDiasNoMes(adido.dataInicioIso, ultimoDiaMesIso, mes, ano);

    for (const d of diasAdido) {
      const atual = dias[d];
      const ehCepBranco = cepBlankPorPmDia.has(`${reBase}_${d}`);
      if ((atual === 'A' && !amarelo[d]) || (atual === '' && !ehCepBranco)) {
        dias[d] = '';
        alerta[d] = true;
        adicionarDetalheDia(
          reBase,
          d,
          `Adido ao ${destino} a contar de ${dataBr} (verificar frequência externa)`
        );
      } else {
        adicionarDetalheDia(reBase, d, `Obs. Pág. 2: Adido ao ${destino} a contar de ${dataBr}`);
      }
    }

    adicionarObservacaoEvento(
      obsList,
      `ADIDO AO ${destino} A CONTAR DE ${formatarDataCurtaObs(adido.dataInicioIso)}`,
      adido.dataInicioIso
    );
  }

  // 7.5 Apply user-added Extra Entries (events not present in the PDF schedules)
  for (const extra of lancamentosExtras) {
    const reBase = normalizarReBase(extra.reBase || extra.re);
    const dias = diasPorPm.get(reBase);
    const amarelo = amareloPorPm.get(reBase);
    const alerta = alertaAusenciaPorPm.get(reBase);
    const obsList = obsPorPm.get(reBase);
    if (!dias || !amarelo || !alerta || !obsList) continue;

    const fimIso = extra.dataTerminoIso || extra.dataInicioIso;
    const diasAfetados = iterarDiasNoMes(extra.dataInicioIso, fimIso, mes, ano);
    if (diasAfetados.length === 0) continue;

    for (const dia of diasAfetados) {
      const atual = dias[dia];
      const ehBrancoIntencional =
        atual === '' && (!alerta[dia] || cepBlankPorPmDia.has(`${reBase}_${dia}`));
      const temAfastamentoForte =
        atual === 'F' ||
        atual === 'LP' ||
        atual === 'LTS' ||
        atual === 'DS' ||
        atual === 'CV' ||
        atual === 'FS' ||
        ehBrancoIntencional;
      if (!extra.sobrescrever && temAfastamentoForte) continue;

      switch (extra.tipo) {
        case 'REGIME_5X2':
          dias[dia] = isFimDeSemana(ano, mes, dia) ? 'A' : '1';
          amarelo[dia] = false;
          break;
        case 'A_AMARELO':
          dias[dia] = 'A';
          amarelo[dia] = true;
          break;
        case 'DS':
        case 'CV':
        case 'LP':
        case 'LTS':
          dias[dia] = extra.tipo;
          amarelo[dia] = true;
          break;
        case 'BRANCO':
          dias[dia] = '';
          amarelo[dia] = false;
          break;
        default:
          dias[dia] = extra.tipo;
          amarelo[dia] = false;
          break;
      }
      alerta[dia] = false;
      adicionarDetalheDia(
        reBase,
        dia,
        `Lançamento Extra (${extra.tipo}): ${extra.observacao?.trim() || 'Sem observação'}`
      );
    }

    if (extra.observacao && extra.observacao.trim()) {
      adicionarObservacaoEvento(obsList, extra.observacao.trim(), extra.dataInicioIso);
    }
  }

  // 8. Build final rows with manual cell overrides, chronological OBSERVAÇÃO & live totals
  const linhas: LinhaFrequenciaMensal[] = [];

  for (const entry of ativosMap.values()) {
    const dias = { ...(diasPorPm.get(entry.reBase) || {}) };
    const diasDestaqueAmarelo = { ...(amareloPorPm.get(entry.reBase) || {}) };
    const diasAlertaAusencia = { ...(alertaAusenciaPorPm.get(entry.reBase) || {}) };
    const rawDetalhes = detalhesPorPm.get(entry.reBase) || {};
    const diasDetalhes: Record<number, string[]> = {};
    for (let d = 1; d <= totalDiasMes; d++) {
      if (rawDetalhes[d] && rawDetalhes[d].length > 0) {
        diasDetalhes[d] = [...rawDetalhes[d]];
      }
    }

    for (let d = 1; d <= totalDiasMes; d++) {
      const manualKey = `${entry.reBase}_${d}`;
      if (edicoesManuais[manualKey] !== undefined) {
        const codManual = edicoesManuais[manualKey];
        dias[d] = codManual;
        diasAlertaAusencia[d] = false;
        if (codManual === 'LP' || codManual === 'LTS' || codManual === 'DS' || codManual === 'CV') {
          diasDestaqueAmarelo[d] = true;
        } else if (codManual !== 'A') {
          diasDestaqueAmarelo[d] = false;
        }
        diasDetalhes[d] = [...(diasDetalhes[d] || []), 'Editado manualmente na grade'];
      } else if (diasAlertaAusencia[d] && (!diasDetalhes[d] || diasDetalhes[d].length === 0)) {
        diasDetalhes[d] = ['Sem registro nas escalas PDF enviadas (verificar)'];
      }
    }

    // Choose RE according to divergence resolution
    let reFinal = entry.reBasePlanilha || entry.rePdf || entry.reBase;
    if (
      entry.reBasePlanilha &&
      entry.rePdf &&
      entry.reBasePlanilha.toUpperCase() !== entry.rePdf.toUpperCase()
    ) {
      const decisao = decisoesRE[entry.reBase] ?? 'base';
      reFinal = decisao === 'pdf' ? entry.rePdf : entry.reBasePlanilha;
    }

    const eventosOrdenados = [...(obsPorPm.get(entry.reBase) || [])].sort((a, b) =>
      a.sortKey.localeCompare(b.sortKey)
    );
    const justificativasAuto = eventosOrdenados.map((e) => e.texto);
    const obsAuto = justificativasAuto.join(' / ');
    const observacaoFinal =
      observacoesManuais[entry.reBase] !== undefined
        ? observacoesManuais[entry.reBase].toUpperCase()
        : obsAuto;

    const { meiaDA, aa } = calcularTotaisLinha(dias, totalDiasMes);

    linhas.push({
      reBase: entry.reBase,
      postoGrad: entry.postoGrad,
      re: reFinal,
      nome: entry.nome,
      dias,
      diasDestaqueAmarelo,
      diasAlertaAusencia,
      diasDetalhes,
      meiaDA,
      aa,
      observacao: observacaoFinal,
      justificativasAuto,
      isOficial: isPatenteOficial(entry.postoGrad),
      isAdidoCprv: entry.isAdidoCprv || observacaoFinal.includes('ADIDO AO CPRV'),
      isNovoNoMes: temPlanilhaBase && !entry.origemBase,
      origemBase: entry.origemBase,
    });
  }

  linhas.sort(compararPoliciais);

  const conflitos = Array.from(conflitosMap.values()).sort((a, b) =>
    a.dataIso.localeCompare(b.dataIso) || a.policialLabel.localeCompare(b.policialLabel, 'pt-BR')
  );

  return {
    linhas,
    divergenciasRE,
    policiaisNovos,
    regrasObservacoes,
    conflitos,
  };
}
