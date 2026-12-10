import {
  AdidoExternoPdf,
  AlteracaoDiaOS,
  CodigoFrequencia,
  ConflitoEscalaAfastamento,
  ConsolidacaoFrequenciaResultado,
  DiariaSipaRegistro,
  DivergenciaRE,
  LancamentoExtraManual,
  LinhaFrequenciaMensal,
  OrigemCelulaDia,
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

export function chaveReSemZeros(re: string): string {
  const rb = normalizarReBase(re);
  if (!rb) return '';
  return rb.replace(/^0+/, '') || rb;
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
  diariasSipa?: DiariaSipaRegistro[];
  alteracoesFolgasAprovadas?: AlteracaoDiaOS[];
  alteracoesOsAprovadas?: AlteracaoDiaOS[];
  detalhesOsInformativos?: Array<{ reBase: string; dia: number; texto: string }>;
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
    diariasSipa = [],
    alteracoesFolgasAprovadas = [],
    alteracoesOsAprovadas = [],
    detalhesOsInformativos = [],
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

  const normalizarNomeChave = (n: string) =>
    (n || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z0-9\s]/gi, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();

  const construirMapaNomeUnico = (mapa: Map<string, RosterEntry>) => {
    const contagem = new Map<string, number>();
    const lookup = new Map<string, string>();
    const add = (chave: string, reBase: string) => {
      if (!chave) return;
      contagem.set(chave, (contagem.get(chave) || 0) + 1);
      lookup.set(chave, reBase);
    };
    for (const entry of mapa.values()) {
      const chave = normalizarNomeChave(entry.nome);
      if (!chave) continue;
      add(chave, entry.reBase);
      const compacta = chave.replace(/\s+/g, '');
      if (compacta && compacta !== chave) {
        add(compacta, entry.reBase);
      }
    }
    for (const [chave, qtd] of contagem.entries()) {
      if (qtd > 1) lookup.delete(chave);
    }
    return lookup;
  };

  const contarDiferencasDigitos = (a: string, b: string): number => {
    if (a.length !== 6 || b.length !== 6) return Infinity;
    let diffs = 0;
    for (let i = 0; i < 6; i++) {
      if (a[i] !== b[i]) diffs++;
    }
    return diffs;
  };

  const reTypoAliases = new Map<string, string>();

  // Pass A: fontes autoritativas (Planilha Base + Página 1 das escalas)
  for (const ext of extracoes) {
    for (const aloc of ext.alocacoesPagina1 || []) {
      const parsed = parseIsoDate(aloc.dataIso);
      if (!parsed || parsed.mes !== mes || parsed.ano !== ano) continue;
      registrarDoPdf(aloc.postoGrad, aloc.re, aloc.nome, ext.arquivoNome, true);
    }
  }

  let nomeUnicoRoster = construirMapaNomeUnico(roster);

  const registrarComDeteccaoTypoRe = (
    postoGrad: string,
    re: string,
    nome: string,
    arquivoNome: string,
    permitirMesmoSeAdido = false
  ) => {
    const rb = normalizarReBase(re);
    if (!rb) return;
    if (!roster.has(rb)) {
      const aliasExistente = reTypoAliases.get(rb);
      if (aliasExistente && roster.has(aliasExistente)) {
        roster.get(aliasExistente)!.origemArquivos.add(arquivoNome);
        return;
      }
      if (nome) {
        const chave = normalizarNomeChave(nome);
        const candReBase =
          nomeUnicoRoster.get(chave) || nomeUnicoRoster.get(chave.replace(/\s+/g, ''));
        if (candReBase && contarDiferencasDigitos(rb, candReBase) === 1) {
          reTypoAliases.set(rb, candReBase);
          roster.get(candReBase)?.origemArquivos.add(arquivoNome);
          return;
        }
      }
    }
    registrarDoPdf(postoGrad, re, nome, arquivoNome, permitirMesmoSeAdido);
  };

  // Pass B1: afastamentos da Página 2 (férias, CEP, curso EEF, folgas, etc.)
  for (const ext of extracoes) {
    for (const afast of ext.afastamentosPagina2 || []) {
      const fimParaFiltro =
        afast.terminoIndeterminado &&
        (afast.categoria === 'CURSO_LONGO' ||
          afast.categoria === 'CONVALESCENCA' ||
          afast.categoria === 'LTS' ||
          afast.categoria === 'DISPOSICAO')
          ? ultimoDiaMesIso
          : afast.dataTerminoIso;
      const diasAfetados = iterarDiasNoMes(afast.dataInicioIso, fimParaFiltro, mes, ano);
      if (diasAfetados.length === 0) continue;
      registrarComDeteccaoTypoRe(afast.postoGrad, afast.re, afast.nome, ext.arquivoNome, false);
    }
  }

  // Atualizar mapa de nomes únicos incluindo policiais que só apareceram na Página 2 (ex.: férias/CEP mês inteiro)
  nomeUnicoRoster = construirMapaNomeUnico(roster);

  // Pass B2: observações numeradas (trocas, inversões, missões extras, regime 5x2)
  for (const ext of extracoes) {
    for (const troca of ext.trocasEInversoes || []) {
      const datas = [...(troca.datasTrocaIso || []), ...(troca.datasCompensacaoIso || [])];
      if (troca.dataCompensacaoIso) datas.push(troca.dataCompensacaoIso);
      const temDataNoMes = datas.some((d) => {
        const p = parseIsoDate(d);
        return p && p.mes === mes && p.ano === ano;
      });
      if (!temDataNoMes) continue;
      registrarComDeteccaoTypoRe(
        troca.pmA.postoGrad,
        troca.pmA.re,
        troca.pmA.nome,
        ext.arquivoNome,
        false
      );
      registrarComDeteccaoTypoRe(
        troca.pmB.postoGrad,
        troca.pmB.re,
        troca.pmB.nome,
        ext.arquivoNome,
        false
      );
    }

    for (const missao of ext.missoesExtras || []) {
      const diasMissao = iterarDiasNoMes(missao.dataInicioIso, missao.dataTerminoIso, mes, ano);
      if (diasMissao.length === 0) continue;
      for (const pm of missao.policiais || []) {
        registrarComDeteccaoTypoRe(pm.postoGrad, pm.re, pm.nome, ext.arquivoNome, false);
      }
    }

    for (const reg5x2 of ext.regimes5x2 || []) {
      const fimEfetivo = reg5x2.dataTerminoIso || ultimoDiaMesIso;
      const diasReg = iterarDiasNoMes(reg5x2.dataInicioIso, fimEfetivo, mes, ano);
      if (diasReg.length === 0) continue;
      for (const pm of reg5x2.policiais || []) {
        registrarComDeteccaoTypoRe(pm.postoGrad, pm.re, pm.nome, ext.arquivoNome, true);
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

  // 4. Build name->reBase lookup for missing-RE rows & 1-digit RE typos, track per-PDF presence, and initialize matrices
  const nomeParaReBase = construirMapaNomeUnico(ativosMap);

  const resolverReBase = (re: string, nome?: string): string => {
    const rb = normalizarReBase(re);
    if (rb) {
      const aliased = reTypoAliases.get(rb);
      if (aliased) return aliased;
      if (!ativosMap.has(rb) && nome) {
        const chave = normalizarNomeChave(nome);
        const candReBase =
          nomeParaReBase.get(chave) || nomeParaReBase.get(chave.replace(/\s+/g, ''));
        if (candReBase && contarDiferencasDigitos(rb, candReBase) === 1) {
          reTypoAliases.set(rb, candReBase);
          return candReBase;
        }
      }
      return rb;
    }
    if (!nome) return '';
    const chave = normalizarNomeChave(nome);
    return nomeParaReBase.get(chave) || nomeParaReBase.get(chave.replace(/\s+/g, '')) || '';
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
    const diasAntesDispPorPm = new Map<string, number[]>();
    for (const aloc of ext.alocacoesPagina1 || []) {
      const rb = resolverReBase(aloc.re, aloc.nome);
      if (rb) pmsNoPdf.add(rb);
    }
    for (const af of ext.afastamentosPagina2 || []) {
      const rb = resolverReBase(af.re, af.nome);
      if (!rb) continue;
      if (af.categoria === 'DISPOSICAO' && af.terminoIndeterminado) {
        // Na semana em que inicia a disposição/adido ao TOR, dias anteriores ao início ficam cobertos ('A')
        const inicioSemana = ext.datasSemanaIso?.[0];
        if (inicioSemana && af.dataInicioIso > inicioSemana) {
          const diasAntes: number[] = [];
          for (const iso of ext.datasSemanaIso || []) {
            if (iso < af.dataInicioIso) {
              const p = parseIsoDate(iso);
              if (p && p.mes === mes && p.ano === ano) diasAntes.push(p.dia);
            }
          }
          if (diasAntes.length > 0) {
            const lista = diasAntesDispPorPm.get(rb) || [];
            diasAntesDispPorPm.set(rb, [...lista, ...diasAntes]);
          }
        }
        continue;
      }
      pmsNoPdf.add(rb);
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
    for (const adido of ext.adidosExternos || []) {
      const rb = resolverReBase(adido.re, adido.nome);
      if (rb && adidosNoMeioDoMes.has(rb) && adido.dataInicioIso) {
        const inicioSemana = ext.datasSemanaIso?.[0];
        if (!inicioSemana || adido.dataInicioIso >= inicioSemana) {
          pmsNoPdf.add(rb);
        }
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
    for (const [rb, diasAntes] of diasAntesDispPorPm.entries()) {
      let setDias = diasCobertosPorPm.get(rb);
      if (!setDias) {
        setDias = new Set<number>();
        diasCobertosPorPm.set(rb, setDias);
      }
      for (const d of diasAntes) {
        setDias.add(d);
      }
    }
  }

  const diasPorPm = new Map<string, Record<number, CodigoFrequencia>>();
  const amareloPorPm = new Map<string, Record<number, boolean>>();
  const alertaAusenciaPorPm = new Map<string, Record<number, boolean>>();
  const detalhesPorPm = new Map<string, Record<number, string[]>>();
  const origemPorPm = new Map<string, Record<number, OrigemCelulaDia>>();
  const obsPorPm = new Map<string, ObservacaoEvento[]>();
  const turnosPag1PorPmDia = new Map<
    string,
    { codigo: number; turnos: Set<string>; detalhes: string[]; arquivo: string }
  >();

  const marcarOrigemDia = (reBase: string, dia: number, origem: OrigemCelulaDia) => {
    if (dia < 1 || dia > totalDiasMes) return;
    let mapa = origemPorPm.get(reBase);
    if (!mapa) {
      mapa = {};
      origemPorPm.set(reBase, mapa);
    }
    mapa[dia] = origem;
  };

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
    origemPorPm.set(entry.reBase, {});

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
        const reBase = resolverReBase(pm.re, pm.nome);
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
    DIARIA_DILIGENCIA: 4,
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
      const reBase = resolverReBase(rest.re, rest.nome);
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
      const reBase = resolverReBase(af.re, af.nome);
      if (!ativosMap.has(reBase)) continue;

      // Proteção defensiva: códigos compostos de restrição médica (ex.: "LP - OU - SP") nunca são Licença-Prêmio
      const tipoAfNorm = (af.tipoDescricao || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
      if (
        af.categoria === 'LP' &&
        !tipoAfNorm.includes('licenca') &&
        /^[a-z]{2,3}(?:\s*[-–\/,;]\s*[a-z]{2,3})+$/.test(tipoAfNorm)
      ) {
        if (af.dataInicioIso) {
          const lista = restricoesPorPm.get(reBase) || [];
          if (!lista.includes(af.dataInicioIso)) {
            lista.push(af.dataInicioIso);
            lista.sort();
          }
          restricoesPorPm.set(reBase, lista);
        }
        continue;
      }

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

  const afastamentosColetadosBrutos = Array.from(afastamentosPorChave.values());

  // Reclassificar "Férias Sobrestadas (XX dias)" quando o período está totalmente contido em outra Férias maior do mesmo PM
  const afastamentosColetados: AfastamentoComOrigem[] = [];
  for (const af of afastamentosColetadosBrutos) {
    const descNorm = af.tipoDescricao
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    const contidoEmFeriasMaior =
      af.categoria === 'FERIAS' &&
      descNorm.includes('sobrestad') &&
      afastamentosColetadosBrutos.some(
        (outro) =>
          outro !== af &&
          outro.reBase === af.reBase &&
          outro.categoria === 'FERIAS' &&
          outro.dataInicioIso <= af.dataInicioIso &&
          outro.dataTerminoIso >= af.dataTerminoIso &&
          (outro.dataInicioIso < af.dataInicioIso || outro.dataTerminoIso > af.dataTerminoIso)
      );
    if (contidoEmFeriasMaior) {
      const sKey = `${af.reBase}|${af.dataInicioIso}|${af.dataTerminoIso}|DEF`;
      if (!sobrDedup.has(sKey)) {
        sobrDedup.add(sKey);
        const lista = sobrestamentosPorPm.get(af.reBase) || [];
        lista.push({ ...af, categoria: 'SOBRESTAMENTO' });
        sobrestamentosPorPm.set(af.reBase, lista);
      }
      continue;
    }
    afastamentosColetados.push(af);
  }

  const cepBlankPorPmDia = new Set<string>();
  const sobrestamentosComMudanca = new Set<AfastamentoComOrigem>();

  // Map active Férias, LP and CEP intervals per officer
  const feriasIntervalosPorPm = new Map<string, Array<{ ini: string; fim: string }>>();
  const lpIntervalosPorPm = new Map<string, Array<{ ini: string; fim: string }>>();
  const cepIniciosPorPm = new Map<string, string[]>();
  for (const af of afastamentosColetados) {
    if (af.categoria === 'FERIAS') {
      const lista = feriasIntervalosPorPm.get(af.reBase) || [];
      lista.push({ ini: af.dataInicioIso, fim: af.dataTerminoIso });
      feriasIntervalosPorPm.set(af.reBase, lista);
    } else if (af.categoria === 'LP') {
      const lista = lpIntervalosPorPm.get(af.reBase) || [];
      lista.push({ ini: af.dataInicioIso, fim: af.dataTerminoIso });
      lpIntervalosPorPm.set(af.reBase, lista);
    } else if (af.categoria === 'CURSO_LONGO') {
      const lista = cepIniciosPorPm.get(af.reBase) || [];
      lista.push(af.dataInicioIso);
      cepIniciosPorPm.set(af.reBase, lista);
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

    // Resolver data de término para Convalescença / LTS / Curso Longo sem data final (em branco ou ***)
    let dataTerminoEfetiva = af.dataTerminoIso;
    if (
      (af.categoria === 'CONVALESCENCA' ||
        af.categoria === 'LTS' ||
        af.categoria === 'CURSO_LONGO') &&
      af.terminoIndeterminado
    ) {
      let fimCandidato =
        af.categoria === 'CURSO_LONGO'
          ? ultimoDiaMesIso
          : af.maxPeriodoFimPdf && af.maxPeriodoFimPdf >= af.dataInicioIso
            ? af.maxPeriodoFimPdf
            : ultimoDiaMesIso;

      // Se houver Restrição Médica iniciada após o início da Conval/LTS, encerra a Conval/LTS nessa data
      if (af.categoria !== 'CURSO_LONGO') {
        const restricoes = restricoesPorPm.get(af.reBase) || [];
        const restPosterior = restricoes.find((rIso) => rIso >= af.dataInicioIso);
        if (restPosterior && restPosterior < fimCandidato) {
          fimCandidato = restPosterior;
        }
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

    // Para CEP/Curso Longo com término definido na sexta-feira dentro do mês atual, estender até domingo (+2 dias)
    // caso o policial não esteja escalado na Página 1 no sábado nem no domingo (ex.: 08/05 sex -> 10/05 dom)
    if (af.categoria === 'CURSO_LONGO' && !af.terminoIndeterminado && dataTerminoEfetiva) {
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

    // EAP registrado por erro de digitação com apenas 1 dia na terça-feira (Início === Término)
    // Como o EAP é sempre de terça a sexta (4 dias), estende automaticamente para +3 dias
    // caso o policial não possua turno na Página 1 em quarta, quinta e sexta.
    if (
      af.categoria === 'CURSO_CURTO' &&
      /\beap\b/i.test(af.tipoDescricao) &&
      af.dataInicioIso === dataTerminoEfetiva
    ) {
      const pIniEap = parseIsoDate(af.dataInicioIso);
      if (pIniEap) {
        const dtIniEap = new Date(pIniEap.ano, pIniEap.mes - 1, pIniEap.dia);
        if (dtIniEap.getDay() === 2) {
          let temTurnoNos3Dias = false;
          for (let offset = 1; offset <= 3; offset++) {
            const dtProx = new Date(pIniEap.ano, pIniEap.mes - 1, pIniEap.dia + offset);
            if (
              dtProx.getFullYear() === ano &&
              dtProx.getMonth() + 1 === mes &&
              turnosPag1PorPmDia.has(`${af.reBase}_${dtProx.getDate()}`)
            ) {
              temTurnoNos3Dias = true;
              break;
            }
          }
          if (!temTurnoNos3Dias) {
            const dtSex = new Date(pIniEap.ano, pIniEap.mes - 1, pIniEap.dia + 3);
            dataTerminoEfetiva = `${dtSex.getFullYear()}-${String(dtSex.getMonth() + 1).padStart(2, '0')}-${String(dtSex.getDate()).padStart(2, '0')}`;
          }
        }
      }
    }

    // Disposição contínua em aberto ("A contar de DDMMMAA fica à disposição como motorista / adido ao Pelotão TOR...")
    // Encerra automaticamente na véspera do retorno do policial à Página 1 (caso volte à escala no mês)
    if (af.categoria === 'DISPOSICAO' && af.terminoIndeterminado) {
      let fimDispIso = ultimoDiaMesIso;
      let primeiroDiaPag1Mes = 0;
      for (let d = 1; d <= totalDiasMes; d++) {
        const dIso = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        if (dIso > af.dataInicioIso && turnosPag1PorPmDia.has(`${af.reBase}_${d}`)) {
          primeiroDiaPag1Mes = d;
          const anterior = new Date(ano, mes - 1, d - 1);
          fimDispIso = `${anterior.getFullYear()}-${String(anterior.getMonth() + 1).padStart(2, '0')}-${String(anterior.getDate()).padStart(2, '0')}`;
          break;
        }
      }
      // Se a disposição veio de mês anterior mas o PM já está escalado normalmente no início deste mês (dias 1..4), não gerar alerta falso
      if (af.dataInicioIso < primeiroDiaMesIso && primeiroDiaPag1Mes > 0 && primeiroDiaPag1Mes <= 4) {
        continue;
      }
      const diasDisp =
        fimDispIso >= af.dataInicioIso
          ? iterarDiasNoMes(af.dataInicioIso, fimDispIso, mes, ano)
          : [];
      if (diasDisp.length > 0) {
        const dataBrDisp = formatarDataBr(af.dataInicioIso);
        for (const dia of diasDisp) {
          const atual = dias[dia];
          const ehCepBranco = cepBlankPorPmDia.has(`${af.reBase}_${dia}`);
          if ((atual === 'A' && !amarelo[dia]) || (atual === '' && !ehCepBranco)) {
            dias[dia] = '';
            alerta[dia] = true;
            adicionarDetalheDia(
              af.reBase,
              dia,
              `Obs. Pág. 2 (${af.tipoDescricao}): a contar de ${dataBrDisp} (verificar/preencher carga horária diária)`
            );
          } else {
            adicionarDetalheDia(
              af.reBase,
              dia,
              `Obs. Pág. 2 (${af.tipoDescricao}): a contar de ${dataBrDisp}`
            );
          }
        }
        adicionarObservacaoEvento(
          obsList,
          `${af.tipoDescricao.toUpperCase()} A CONTAR DE ${formatarDataCurtaObs(af.dataInicioIso)}`,
          af.dataInicioIso
        );
      }
      continue;
    }

    // Compensação automática de Férias por Sobrestamento pontual (ex.: 1 dia em Eleições):
    // quando a escala não publica uma nova linha de retomada estendendo o término das férias que terminam neste mês,
    // prorroga o término efetivo em +N dias (desde que o policial não tenha turno na Página 1 nos dias compensados).
    if (af.categoria === 'FERIAS' && dataTerminoEfetiva >= primeiroDiaMesIso && dataTerminoEfetiva <= ultimoDiaMesIso) {
      const sobrs = sobrestamentosPorPm.get(af.reBase) || [];
      const temTipoBNoPeriodo = sobrs.some(
        (s) => s.terminoIndeterminado && s.dataInicioIso >= af.dataInicioIso && s.dataInicioIso <= af.dataTerminoIso
      );
      const jaTemContinuacaoFerias = (feriasIntervalosPorPm.get(af.reBase) || []).some(
        (fInt) => fInt.fim > af.dataTerminoIso && fInt.ini <= af.dataTerminoIso
      );
      if (!temTipoBNoPeriodo && !jaTemContinuacaoFerias) {
        const datasSobrPontuais = new Set<string>();
        for (const sobr of sobrs) {
          if (sobr.terminoIndeterminado) continue;
          const iniS = sobr.dataInicioIso;
          const fimS = sobr.dataTerminoIso || sobr.dataInicioIso;
          if (fimS < af.dataInicioIso || iniS > af.dataTerminoIso) continue;
          const pI = parseIsoDate(iniS < af.dataInicioIso ? af.dataInicioIso : iniS);
          const pF = parseIsoDate(fimS > af.dataTerminoIso ? af.dataTerminoIso : fimS);
          if (!pI || !pF) continue;
          const cur = new Date(pI.ano, pI.mes - 1, pI.dia);
          const end = new Date(pF.ano, pF.mes - 1, pF.dia);
          while (cur <= end) {
            datasSobrPontuais.add(
              `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`
            );
            cur.setDate(cur.getDate() + 1);
          }
        }
        if (datasSobrPontuais.size > 0) {
          const pFim = parseIsoDate(dataTerminoEfetiva);
          if (pFim) {
            const dt = new Date(pFim.ano, pFim.mes - 1, pFim.dia);
            let diasAdicionados = 0;
            while (diasAdicionados < datasSobrPontuais.size) {
              dt.setDate(dt.getDate() + 1);
              const candAno = dt.getFullYear();
              const candMes = dt.getMonth() + 1;
              const candDia = dt.getDate();
              if (candAno === ano && candMes === mes && turnosPag1PorPmDia.has(`${af.reBase}_${candDia}`)) {
                break;
              }
              dataTerminoEfetiva = `${candAno}-${String(candMes).padStart(2, '0')}-${String(candDia).padStart(2, '0')}`;
              diasAdicionados++;
            }
          }
        }
      }
    }

    let diasAfetados = iterarDiasNoMes(af.dataInicioIso, dataTerminoEfetiva, mes, ano);
    if (diasAfetados.length === 0) continue;

    // Sobrestamento de Férias: Tipo A (pontual) e Tipo B (interrupção com Término = ***)
    let feriasInterrompidaTipoB = false;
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
                feriasInterrompidaTipoB = true;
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
          (dataTerminoEfetiva > ultimoDiaMesIso && !feriasInterrompidaTipoB) ||
          af.dataInicioIso < primeiroDiaMesIso
        ) {
          let terminoFeriasObs = dataTerminoEfetiva;
          const outrosFer = feriasIntervalosPorPm.get(af.reBase) || [];
          let estendeu = true;
          while (estendeu) {
            estendeu = false;
            for (const fInt of outrosFer) {
              if (fInt.ini <= terminoFeriasObs && fInt.fim > terminoFeriasObs) {
                terminoFeriasObs = fInt.fim;
                estendeu = true;
              }
            }
          }
          adicionarObservacaoEvento(
            obsList,
            `FÉRIAS ATÉ ${formatarDataCurtaObs(terminoFeriasObs)}`,
            af.dataInicioIso
          );
        }
        break;
      case 'LP':
        novoCodigo = 'LP';
        destacarAmarelo = true;
        if (af.dataTerminoIso > ultimoDiaMesIso || af.dataInicioIso < primeiroDiaMesIso) {
          let terminoLpObs = af.dataTerminoIso;
          const outrosLp = lpIntervalosPorPm.get(af.reBase) || [];
          let estendeuLp = true;
          while (estendeuLp) {
            estendeuLp = false;
            for (const lInt of outrosLp) {
              if (lInt.ini <= terminoLpObs && lInt.fim > terminoLpObs) {
                terminoLpObs = lInt.fim;
                estendeuLp = true;
              }
            }
          }
          adicionarObservacaoEvento(
            obsList,
            `LP ATÉ ${formatarDataCurtaObs(terminoLpObs)}`,
            af.dataInicioIso
          );
        }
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
        adicionarObservacaoEvento(
          obsList,
          `CONVAL ${formatarPeriodoCurtoObs(af.dataInicioIso, dataTerminoEfetiva)}`,
          af.dataInicioIso
        );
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
      case 'DISPOSICAO': {
        const descDispNorm = af.tipoDescricao
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        if (descDispNorm.includes('motorista')) {
          const periodoBr = `${formatarDataBr(af.dataInicioIso)} a ${formatarDataBr(dataTerminoEfetiva)}`;
          for (const dia of diasAfetados) {
            const atual = dias[dia];
            const ehCepBranco = cepBlankPorPmDia.has(`${af.reBase}_${dia}`);
            if ((atual === 'A' && !amarelo[dia]) || (atual === '' && !ehCepBranco)) {
              dias[dia] = '';
              alerta[dia] = true;
              adicionarDetalheDia(
                af.reBase,
                dia,
                `Obs. Pág. 2 (Motorista Oficial): ${periodoBr} (verificar/preencher carga horária diária)`
              );
            } else {
              adicionarDetalheDia(af.reBase, dia, `Obs. Pág. 2 (Motorista Oficial): ${periodoBr}`);
            }
          }
          adicionarObservacaoEvento(
            obsList,
            `MOTORISTA OFICIAL ${formatarPeriodoCurtoObs(af.dataInicioIso, dataTerminoEfetiva)}`,
            af.dataInicioIso
          );
          continue;
        }
        if (descDispNorm.includes('campeonato')) {
          const periodoBr =
            af.dataInicioIso === dataTerminoEfetiva
              ? formatarDataBr(af.dataInicioIso)
              : `${formatarDataBr(af.dataInicioIso)} a ${formatarDataBr(dataTerminoEfetiva)}`;
          for (const dia of diasAfetados) {
            adicionarDetalheDia(af.reBase, dia, `Obs. Pág. 2 (${af.tipoDescricao}): ${periodoBr}`);
          }
          continue;
        }
        novoCodigo = 'A';
        adicionarObservacaoEvento(
          obsList,
          `${af.tipoDescricao.toUpperCase()} (${formatarPeriodoCurtoObs(af.dataInicioIso, af.dataTerminoIso)})`,
          af.dataInicioIso
        );
        break;
      }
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
        if (descCursoNorm.includes('fuzil')) {
          destacarAmarelo = true;
        }
        adicionarObservacaoEvento(
          obsList,
          formatarObsCursoCurto(af.tipoDescricao, af.dataInicioIso, dataTerminoEfetiva),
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
        // Curso externo (CEP / CURSO EEF): células em branco sinalizadas em vermelho durante todo o período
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
          const textoObsLongo = af.terminoIndeterminado
            ? `${labelLongo} A CONTAR DE ${formatarDataCurtaObs(af.dataInicioIso)}`
            : `${labelLongo} ATÉ ${formatarDiaMesCurto(af.dataTerminoIso)}`;
          adicionarObservacaoEvento(obsList, textoObsLongo, af.dataInicioIso);
        }
        break;
      }
      default: {
        novoCodigo = 'A';
        const descOutroNorm = (af.tipoDescricao || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        if (descOutroNorm.includes('gestant') || descOutroNorm.includes('matern')) {
          destacarAmarelo = true;
          adicionarObservacaoEvento(
            obsList,
            `LICENÇA GESTANTE ATÉ ${formatarDataCurtaObs(dataTerminoEfetiva)}`,
            af.dataInicioIso
          );
        }
        break;
      }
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

      const periodoAfBr =
        af.dataInicioIso === dataTerminoEfetiva
          ? formatarDataBr(af.dataInicioIso)
          : `${formatarDataBr(af.dataInicioIso)} a ${formatarDataBr(dataTerminoEfetiva)}`;

      // Curso curto / treinamento / SAT nunca rebaixa um turno operacional maior ('2' ou '3') da Página 1 para '1'
      if (
        af.categoria === 'CURSO_CURTO' &&
        ehCodigoServico(dias[dia]) &&
        ehCodigoServico(novoCodigo) &&
        Number(dias[dia]) > Number(novoCodigo)
      ) {
        adicionarDetalheDia(af.reBase, dia, `Pág. 2 (${af.tipoDescricao}): ${periodoAfBr}`);
        continue;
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
      adicionarDetalheDia(af.reBase, dia, `Pág. 2 (${af.tipoDescricao}): ${periodoAfBr}`);
    }

    const descOutroFinalNorm = (af.tipoDescricao || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    const ehGestanteOuMatern =
      descOutroFinalNorm.includes('gestant') || descOutroFinalNorm.includes('matern');
    if (af.categoria === 'OUTRO' && alterouCelulaAf && af.tipoDescricao.trim() && !ehGestanteOuMatern) {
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
      /(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*(?:min)?\s*(?:às|as|ás|a|-|–|x|×)\s*(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*(?:min)?/i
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
      // Exceção: Sobrestamento Tipo B (***) imediatamente antes de CEP (no mesmo dia ou no dia seguinte, ex.: dom antes de seg)
      // apenas libera as férias para o curso (não força código '1' sem horário explícito).
      const temHorarioExplicito =
        /\d{1,2}\s*(?:h|:)\s*\d{0,2}\s*(?:min)?\s*(?:às|as|ás|a|-|–|x|×)\s*\d{1,2}\s*(?:h|:)/i.test(
          sobr.tipoDescricao
        );
      const pIniSobr = parseIsoDate(sobr.dataInicioIso);
      const diaSeguinteSobrIso = pIniSobr
        ? (() => {
            const dt = new Date(pIniSobr.ano, pIniSobr.mes - 1, pIniSobr.dia + 1);
            return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
          })()
        : '';
      const cepInicios = cepIniciosPorPm.get(reBase) || [];
      const sobrestamentoParaCep =
        Boolean(sobr.terminoIndeterminado) &&
        !temHorarioExplicito &&
        cepInicios.some(
          (cepIni) => cepIni === sobr.dataInicioIso || (diaSeguinteSobrIso && cepIni === diaSeguinteSobrIso)
        );

      const fimAplicacao = sobr.terminoIndeterminado
        ? sobr.dataInicioIso
        : sobr.dataTerminoIso || sobr.dataInicioIso;
      const diasSobr = iterarDiasNoMes(sobr.dataInicioIso, fimAplicacao, mes, ano);

      let alterouDiaSobr = false;
      if (!sobrestamentoParaCep) {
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
      const reA = resolverReBase(troca.pmA.re, troca.pmA.nome);
      const reB = troca.pmB.re ? resolverReBase(troca.pmB.re, troca.pmB.nome) : '';
      if (!reA && !reB) continue;
      const incompleta = !reA || !reB;
      const datasTodas = [...(troca.datasTrocaIso || []), ...(troca.datasCompensacaoIso || [])];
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

      const parOrdenado = [reA || 'INCOMPLETO', reB || 'INCOMPLETO'].sort().join('_');
      const sig = `${troca.tipo}_${parOrdenado}_${datasNoMes.join(',')}`;
      if (!regrasMap.has(sig)) {
        regrasMap.set(sig, {
          id: sig,
          tipo: troca.tipo,
          arquivoOrigem: ext.arquivoNome,
          numeroObs: troca.numeroObs,
          textoOriginal: troca.textoOriginal,
          datasRelevantesIso: datasNoMes,
          ativo: incompleta ? false : (regrasAtivas[sig] ?? false),
          incompleta: incompleta || undefined,
          trocaDados: troca,
        });
      }
    }

    for (const missao of ext.missoesExtras || []) {
      const diasMissao = iterarDiasNoMes(missao.dataInicioIso, missao.dataTerminoIso, mes, ano);
      if (diasMissao.length === 0) continue;

      const resOrdenados = (missao.policiais || [])
        .map((p) => resolverReBase(p.re, p.nome))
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

  const regrasObservacoes = Array.from(regrasMap.values()).sort((a, b) => {
    const prioA = a.tipo === 'TROCA' || a.tipo === 'INVERSAO' ? 0 : 1;
    const prioB = b.tipo === 'TROCA' || b.tipo === 'INVERSAO' ? 0 : 1;
    if (prioA !== prioB) return prioA - prioB;
    return (a.datasRelevantesIso[0] || '').localeCompare(b.datasRelevantesIso[0] || '');
  });

  // Na aplicação sobre a grade: Missões Extras rodam primeiro e Trocas/Inversões de Serviço rodam por último (prioridade máxima)
  const regrasParaAplicacao = [
    ...regrasObservacoes.filter((r) => r.tipo === 'MISSAO'),
    ...regrasObservacoes.filter((r) => r.tipo === 'TROCA' || r.tipo === 'INVERSAO'),
  ];

  // Apply active rules (and attach visual day details for all parsed Page 2 observations)
  for (const regra of regrasParaAplicacao) {
    if ((regra.tipo === 'TROCA' || regra.tipo === 'INVERSAO') && regra.trocaDados) {
      const reA = resolverReBase(regra.trocaDados.pmA.re, regra.trocaDados.pmA.nome);
      const reB = resolverReBase(regra.trocaDados.pmB.re, regra.trocaDados.pmB.nome);
      for (const dataIso of regra.datasRelevantesIso) {
        const parsed = parseIsoDate(dataIso);
        if (!parsed || parsed.mes !== mes || parsed.ano !== ano) continue;
        const detalheObs = `Obs. Pág. 2 (${regra.numeroObs || '-'}): ${regra.textoOriginal}`;
        if (reA) adicionarDetalheDia(reA, parsed.dia, detalheObs);
        if (reB) adicionarDetalheDia(reB, parsed.dia, detalheObs);
      }
    } else if (regra.tipo === 'MISSAO' && regra.missaoDados) {
      for (const pm of regra.missaoDados.policiais || []) {
        const reBase = resolverReBase(pm.re, pm.nome);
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
      const reA = resolverReBase(regra.trocaDados.pmA.re, regra.trocaDados.pmA.nome);
      const reB = resolverReBase(regra.trocaDados.pmB.re, regra.trocaDados.pmB.nome);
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

        if (
          (ehCodigoServico(codA) && (codB === 'A' || codB === '')) ||
          ((codA === 'A' || codA === '') && ehCodigoServico(codB)) ||
          (ehCodigoServico(codA) && ehCodigoServico(codB) && codA !== codB)
        ) {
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
        const reBase = resolverReBase(pm.re, pm.nome);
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
          const ehExpedienteReduzidoZero =
            codMissao === '0' &&
            (obsMissaoNorm.includes('meio expediente') ||
              obsMissaoNorm.includes('alteracao de escala') ||
              obsMissaoNorm.includes('expediente'));
          if (
            atual === 'A' ||
            atual === '' ||
            ehEscolhaManual ||
            ehDiariaDiligencia ||
            ehExpedienteReduzidoZero ||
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

    const obsExtraNorm = (extra.observacao || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    const ehDiariaExtra =
      extra.tipo === 'DIARIA_DILIGENCIA' ||
      ((extra.tipo === '0' || extra.tipo === '1') &&
        (obsExtraNorm.includes('diaria') || obsExtraNorm.includes('diligencia')));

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

      if (ehDiariaExtra) {
        dias[dia] = '0';
        amarelo[dia] = false;
      } else {
        switch (extra.tipo) {
          case 'DIARIA_DILIGENCIA':
            dias[dia] = '0';
            amarelo[dia] = false;
            break;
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
      }
      alerta[dia] = false;
      marcarOrigemDia(reBase, dia, 'EXTRA');
      adicionarDetalheDia(
        reBase,
        dia,
        ehDiariaExtra
          ? `Lançamento Extra (Diária Diligência — cód. 0): ${extra.observacao?.trim() || 'DIÁRIA DILIGÊNCIA'}`
          : `Lançamento Extra (${extra.tipo}): ${extra.observacao?.trim() || 'Sem observação'}`
      );
    }

    if (extra.observacao && extra.observacao.trim()) {
      adicionarObservacaoEvento(obsList, extra.observacao.trim(), extra.dataInicioIso);
    } else if (ehDiariaExtra) {
      const periodo = formatarPeriodoCurtoObs(extra.dataInicioIso, fimIso);
      adicionarObservacaoEvento(obsList, `DIÁRIA DILIGÊNCIA ${periodo}`, extra.dataInicioIso);
    }
  }

  // 7.55 Apply Approved Folgas Semanais ADM alterations (only items explicitly approved by the user)
  for (const alt of alteracoesFolgasAprovadas) {
    const reBase = normalizarReBase(alt.reBase);
    const dias = diasPorPm.get(reBase);
    const amarelo = amareloPorPm.get(reBase);
    const alerta = alertaAusenciaPorPm.get(reBase);
    const obsList = obsPorPm.get(reBase);
    if (!dias || !amarelo || !alerta || !obsList) continue;
    if (alt.dia < 1 || alt.dia > totalDiasMes) continue;

    dias[alt.dia] = alt.codigoDepois;
    if (alt.destacarAmarelo !== undefined) {
      amarelo[alt.dia] = alt.destacarAmarelo;
    } else if (
      alt.codigoDepois === 'LP' ||
      alt.codigoDepois === 'LTS' ||
      alt.codigoDepois === 'DS' ||
      alt.codigoDepois === 'CV'
    ) {
      amarelo[alt.dia] = true;
    } else {
      amarelo[alt.dia] = false;
    }
    if (alt.destacarVermelho !== undefined) {
      alerta[alt.dia] = alt.destacarVermelho;
    } else {
      alerta[alt.dia] = false;
    }
    marcarOrigemDia(reBase, alt.dia, 'FOLGA');
    adicionarDetalheDia(reBase, alt.dia, alt.detalheHover);
    if (alt.observacao && alt.observacao.trim()) {
      adicionarObservacaoEvento(obsList, alt.observacao.trim(), alt.sortKeyObs || alt.dataIso);
    }
  }

  // 7.6 Apply Approved Ordens de Serviço alterations (only items explicitly approved by the user)
  for (const alt of alteracoesOsAprovadas) {
    const reBase = normalizarReBase(alt.reBase);
    const dias = diasPorPm.get(reBase);
    const amarelo = amareloPorPm.get(reBase);
    const alerta = alertaAusenciaPorPm.get(reBase);
    const obsList = obsPorPm.get(reBase);
    if (!dias || !amarelo || !alerta || !obsList) continue;
    if (alt.dia < 1 || alt.dia > totalDiasMes) continue;

    dias[alt.dia] = alt.codigoDepois;
    if (alt.destacarAmarelo !== undefined) {
      amarelo[alt.dia] = alt.destacarAmarelo;
    } else if (
      alt.codigoDepois === 'LP' ||
      alt.codigoDepois === 'LTS' ||
      alt.codigoDepois === 'DS' ||
      alt.codigoDepois === 'CV'
    ) {
      amarelo[alt.dia] = true;
    } else {
      amarelo[alt.dia] = false;
    }
    if (alt.destacarVermelho !== undefined) {
      alerta[alt.dia] = alt.destacarVermelho;
    } else {
      alerta[alt.dia] = false;
    }
    marcarOrigemDia(reBase, alt.dia, 'OS');
    adicionarDetalheDia(reBase, alt.dia, alt.detalheHover);
    if (alt.observacao && alt.observacao.trim()) {
      adicionarObservacaoEvento(obsList, alt.observacao.trim(), alt.sortKeyObs || alt.dataIso);
    }
  }

  // 7.7 Attach informative-only OS details to cell hover tooltips (no code changes)
  for (const infoOs of detalhesOsInformativos) {
    const reBase = normalizarReBase(infoOs.reBase);
    if (!ativosMap.has(reBase)) continue;
    adicionarDetalheDia(reBase, infoOs.dia, infoOs.texto);
  }

  // 7.8 Apply SIPA Diárias Diligências automatically (no approval needed; deduplicated per officer + date)
  const ativosPorSemZeros = new Map<string, string>();
  for (const rb of ativosMap.keys()) {
    ativosPorSemZeros.set(chaveReSemZeros(rb), rb);
  }

  const sipaVistos = new Set<string>();
  const sipaDiasPorPm = new Map<string, string[]>();
  for (const reg of diariasSipa) {
    const reRaw = normalizarReBase(reg.reBase || reg.re);
    const reBase = ativosMap.has(reRaw)
      ? reRaw
      : ativosPorSemZeros.get(chaveReSemZeros(reRaw)) || '';
    if (!reBase || !ativosMap.has(reBase)) continue;
    const parsed = parseIsoDate(reg.dataDeslocamentoIso);
    if (!parsed || parsed.mes !== mes || parsed.ano !== ano) continue;

    const dedupKey = `${reBase}_${reg.dataDeslocamentoIso}`;
    if (sipaVistos.has(dedupKey)) continue;
    sipaVistos.add(dedupKey);

    const dias = diasPorPm.get(reBase);
    const amarelo = amareloPorPm.get(reBase);
    const alerta = alertaAusenciaPorPm.get(reBase);
    if (!dias || !amarelo || !alerta) continue;

    dias[parsed.dia] = '0';
    amarelo[parsed.dia] = false;
    alerta[parsed.dia] = false;
    marcarOrigemDia(reBase, parsed.dia, 'SIPA');

    const partesDetalhe: string[] = [];
    if (reg.numeroDiaria) partesDetalhe.push(reg.numeroDiaria);
    if (reg.destino) partesDetalhe.push(reg.destino);
    if (reg.statusAtual) partesDetalhe.push(reg.statusAtual);
    const cab = partesDetalhe.length > 0 ? ` (${partesDetalhe.join(' • ')})` : '';
    adicionarDetalheDia(
      reBase,
      parsed.dia,
      `SIPA Diária Diligência — cód. 0${cab}: ${reg.motivo || 'Solicitação de Diária Diligência'}`
    );

    const listaDatas = sipaDiasPorPm.get(reBase) || [];
    listaDatas.push(reg.dataDeslocamentoIso);
    sipaDiasPorPm.set(reBase, listaDatas);
  }

  for (const [reBase, datasIso] of sipaDiasPorPm.entries()) {
    const obsList = obsPorPm.get(reBase);
    if (!obsList || datasIso.length === 0) continue;
    const ordenadas = [...datasIso].sort();
    // Agrupa dias consecutivos ou lista datas curtas (ex.: "DIÁRIA DILIGÊNCIA 25 À 26NOV" ou "DIÁRIA DILIGÊNCIA 09NOV26")
    const pFirst = parseIsoDate(ordenadas[0]);
    const pLast = parseIsoDate(ordenadas[ordenadas.length - 1]);
    let ehConsecutivo = ordenadas.length > 1 && Boolean(pFirst && pLast);
    if (ehConsecutivo) {
      for (let i = 1; i < ordenadas.length; i++) {
        const a = parseIsoDate(ordenadas[i - 1])!;
        const b = parseIsoDate(ordenadas[i])!;
        const diffMs =
          new Date(b.ano, b.mes - 1, b.dia).getTime() - new Date(a.ano, a.mes - 1, a.dia).getTime();
        if (Math.round(diffMs / 86400000) !== 1) {
          ehConsecutivo = false;
          break;
        }
      }
    }
    const labelDatas =
      ordenadas.length === 1
        ? formatarDataCurtaObs(ordenadas[0])
        : ehConsecutivo
          ? formatarPeriodoCurtoObs(ordenadas[0], ordenadas[ordenadas.length - 1])
          : ordenadas.map(formatarDataCurtaObs).join(', ');
    adicionarObservacaoEvento(obsList, `DIÁRIA DILIGÊNCIA ${labelDatas}`, ordenadas[0]);
  }

  // 8. Build final rows with manual cell overrides, chronological OBSERVAÇÃO & live totals
  const linhas: LinhaFrequenciaMensal[] = [];

  for (const entry of ativosMap.values()) {
    const dias = { ...(diasPorPm.get(entry.reBase) || {}) };
    const diasDestaqueAmarelo = { ...(amareloPorPm.get(entry.reBase) || {}) };
    const diasAlertaAusencia = { ...(alertaAusenciaPorPm.get(entry.reBase) || {}) };
    const diasOrigem: Record<number, OrigemCelulaDia> = { ...(origemPorPm.get(entry.reBase) || {}) };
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
        const anterior = dias[d];
        const codManual = edicoesManuais[manualKey];
        dias[d] = codManual;
        diasAlertaAusencia[d] = false;
        diasOrigem[d] = 'MANUAL';
        if (codManual === 'LP' || codManual === 'LTS' || codManual === 'DS' || codManual === 'CV') {
          diasDestaqueAmarelo[d] = true;
        } else if (!(codManual === 'A' && anterior === 'A')) {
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
      diasOrigem,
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
