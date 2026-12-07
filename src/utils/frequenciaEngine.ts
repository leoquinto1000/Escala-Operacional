import {
  CodigoFrequencia,
  ConflitoEscalaAfastamento,
  ConsolidacaoFrequenciaResultado,
  DivergenciaRE,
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

export function calcularTotaisLinha(
  dias: Record<number, CodigoFrequencia>,
  totalDiasMes: number
): { meiaDA: number; aa: number } {
  let c1 = 0;
  let c2 = 0;
  let c3 = 0;
  for (let d = 1; d <= totalDiasMes; d++) {
    const val = dias[d];
    if (val === '1') c1++;
    else if (val === '2') c2++;
    else if (val === '3') c3++;
  }
  return {
    meiaDA: c1 * 1 + c2 * 2 + c3 * 3,
    aa: c1 + c2 + c3,
  };
}

function ehCodigoServico(c: CodigoFrequencia): boolean {
  return c === '0' || c === '1' || c === '2' || c === '3';
}

function adicionarObservacaoUnica(obsList: string[], novaObs: string) {
  const limpa = novaObs.replace(/\s+/g, ' ').trim().toUpperCase();
  if (!limpa) return;
  const jaExiste = obsList.some(
    (item) => item === limpa || item.includes(limpa) || limpa.includes(item)
  );
  if (!jaExiste) {
    obsList.push(limpa);
  }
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
  } = params;

  const totalDiasMes = diasNoMes(mes, ano);
  const temPlanilhaBase = planilhaBase.length > 0;

  // 1. Track permanent external adidos & officers appearing on Page 1
  const adidosExternosSet = new Set<string>();
  const ativosPagina1Set = new Set<string>();

  for (const ext of extracoes) {
    for (const adido of ext.adidosExternos || []) {
      const rb = normalizarReBase(adido.re);
      if (rb) adidosExternosSet.add(rb);
    }
    for (const aloc of ext.alocacoesPagina1 || []) {
      const parsed = parseIsoDate(aloc.dataIso);
      if (!parsed || parsed.mes !== mes || parsed.ano !== ano) continue;
      const rb = normalizarReBase(aloc.re);
      if (rb) ativosPagina1Set.add(rb);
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
      if (afast.categoria === 'SOBRESTAMENTO') continue;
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

  // 4. Initialize day matrices and observation trackers
  const diasPorPm = new Map<string, Record<number, CodigoFrequencia>>();
  const obsPorPm = new Map<string, string[]>();
  const turnosPag1PorPmDia = new Map<
    string,
    { codigo: number; detalhes: string[]; arquivo: string }
  >();

  for (const entry of ativosMap.values()) {
    const dias: Record<number, CodigoFrequencia> = {};
    for (let d = 1; d <= 31; d++) {
      if (d > totalDiasMes) {
        dias[d] = '';
      } else {
        dias[d] = entry.isAdidoCprv ? '' : 'A';
      }
    }
    diasPorPm.set(entry.reBase, dias);

    const obsList: string[] = [];
    if (entry.isAdidoCprv) {
      adicionarObservacaoUnica(obsList, entry.obsBaseContinua || 'ADIDO AO CPRV');
    } else if (entry.obsBaseContinua && entry.origemArquivos.size === 0) {
      adicionarObservacaoUnica(obsList, entry.obsBaseContinua);
    }
    obsPorPm.set(entry.reBase, obsList);
  }

  // 5. Apply Page 1 shifts (deduplicated across weekly PDFs)
  const alocacoesVistas = new Set<string>();
  for (const ext of extracoes) {
    for (const aloc of ext.alocacoesPagina1 || []) {
      const parsed = parseIsoDate(aloc.dataIso);
      if (!parsed || parsed.mes !== mes || parsed.ano !== ano) continue;
      const reBase = normalizarReBase(aloc.re);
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
          detalhes: [detalhe],
          arquivo: ext.arquivoNome,
        });
      } else {
        // Double shift in the same day (e.g., Diurno + Noturno) upgrades to 3 (>=18h <24h)
        const novoCodigo = Math.min(3, atual.codigo + codNum);
        atual.codigo = novoCodigo;
        atual.detalhes.push(detalhe);
      }
    }
  }

  for (const [pmDiaKey, info] of turnosPag1PorPmDia.entries()) {
    const [reBase, diaStr] = pmDiaKey.split('_');
    const dia = parseInt(diaStr, 10);
    const dias = diasPorPm.get(reBase);
    if (!dias) continue;
    dias[dia] = String(info.codigo) as CodigoFrequencia;
  }

  // 6. Apply Page 2 Afastamentos (OVERRIDES Page 1) and record conflicts
  const conflitosMap = new Map<string, ConflitoEscalaAfastamento>();
  // Priority order so stronger statuses win if multiple Page 2 rows overlap on the same day
  const prioridadeCategoria: Record<string, number> = {
    SOBRESTAMENTO: 0,
    OUTRO: 1,
    CURSO_CURTO: 2,
    FOLGA: 3,
    DISPOSICAO: 4,
    LUTO: 5,
    CONVALESCENCA: 6,
    FS: 7,
    FERIAS: 8,
    LP: 9,
    LTS: 10,
    CURSO_LONGO: 11,
  };

  interface AfastamentoComOrigem {
    reBase: string;
    categoria: string;
    tipoDescricao: string;
    dataInicioIso: string;
    dataTerminoIso: string;
    arquivoOrigem: string;
  }

  const afastamentosColetados: AfastamentoComOrigem[] = [];
  const afastDedup = new Set<string>();

  for (const ext of extracoes) {
    for (const af of ext.afastamentosPagina2 || []) {
      if (af.categoria === 'SOBRESTAMENTO') continue;
      const reBase = normalizarReBase(af.re);
      if (!ativosMap.has(reBase)) continue;
      const dKey = `${reBase}|${af.categoria}|${af.dataInicioIso}|${af.dataTerminoIso}`;
      if (afastDedup.has(dKey)) continue;
      afastDedup.add(dKey);
      afastamentosColetados.push({
        reBase,
        categoria: af.categoria,
        tipoDescricao: af.tipoDescricao,
        dataInicioIso: af.dataInicioIso,
        dataTerminoIso: af.dataTerminoIso,
        arquivoOrigem: ext.arquivoNome,
      });
    }
  }

  // Sort ascending by priority so higher priority overwrites lower priority cleanly
  afastamentosColetados.sort(
    (a, b) => (prioridadeCategoria[a.categoria] || 0) - (prioridadeCategoria[b.categoria] || 0)
  );

  for (const af of afastamentosColetados) {
    const entry = ativosMap.get(af.reBase);
    const dias = diasPorPm.get(af.reBase);
    const obsList = obsPorPm.get(af.reBase);
    if (!entry || !dias || !obsList || entry.isAdidoCprv) continue;

    const diasAfetados = iterarDiasNoMes(af.dataInicioIso, af.dataTerminoIso, mes, ano);
    if (diasAfetados.length === 0) continue;

    let novoCodigo: CodigoFrequencia = 'A';
    let geraConflitoComPag1 = true;

    switch (af.categoria) {
      case 'FERIAS':
        novoCodigo = 'F';
        break;
      case 'LP':
        novoCodigo = 'LP';
        break;
      case 'LTS':
        novoCodigo = 'LTS';
        adicionarObservacaoUnica(obsList, `LTS ATÉ ${formatarDataCurtaObs(af.dataTerminoIso)}`);
        break;
      case 'FS':
        novoCodigo = 'FS';
        break;
      case 'CONVALESCENCA':
        novoCodigo = 'A';
        adicionarObservacaoUnica(
          obsList,
          `CONVAL ${formatarDataCurtaObs(af.dataInicioIso)} A ${formatarDataCurtaObs(af.dataTerminoIso)}`
        );
        break;
      case 'LUTO':
        novoCodigo = 'A';
        adicionarObservacaoUnica(obsList, 'LUTO');
        break;
      case 'DISPOSICAO':
        novoCodigo = 'A';
        adicionarObservacaoUnica(
          obsList,
          `${af.tipoDescricao.toUpperCase()} (${formatarDataCurtaObs(af.dataInicioIso)} A ${formatarDataCurtaObs(af.dataTerminoIso)})`
        );
        break;
      case 'FOLGA':
        novoCodigo = 'A';
        break;
      case 'CURSO_CURTO':
        novoCodigo = '1';
        geraConflitoComPag1 = false;
        break;
      case 'CURSO_LONGO': {
        novoCodigo = '';
        const descUpper = af.tipoDescricao.toUpperCase();
        const labelCurso = descUpper.includes('CEP') ? 'CEP POL ROD' : descUpper;
        adicionarObservacaoUnica(
          obsList,
          `${labelCurso} ATÉ ${formatarDataCurtaObs(af.dataTerminoIso)}`
        );
        break;
      }
      default:
        novoCodigo = 'A';
        break;
    }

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

      dias[dia] = novoCodigo;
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
          // Escalas semanais geralmente já imprimem a troca em azul na Pág. 1;
          // iniciar desmarcado evita inverter duas vezes (o conferidor marca apenas se a Pág. 1 não refletir a troca).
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
          ativo: regrasAtivas[sig] ?? false,
          missaoDados: missao,
        });
      }
    }
  }

  const regrasObservacoes = Array.from(regrasMap.values()).sort((a, b) =>
    (a.datasRelevantesIso[0] || '').localeCompare(b.datasRelevantesIso[0] || '')
  );

  // Apply active rules
  for (const regra of regrasObservacoes) {
    if (!regra.ativo) continue;

    if ((regra.tipo === 'TROCA' || regra.tipo === 'INVERSAO') && regra.trocaDados) {
      const reA = normalizarReBase(regra.trocaDados.pmA.re);
      const reB = normalizarReBase(regra.trocaDados.pmB.re);
      const diasA = diasPorPm.get(reA);
      const diasB = diasPorPm.get(reB);
      if (!diasA || !diasB) continue;

      for (const dataIso of regra.datasRelevantesIso) {
        const parsed = parseIsoDate(dataIso);
        if (!parsed || parsed.mes !== mes || parsed.ano !== ano) continue;
        const d = parsed.dia;
        const codA = diasA[d];
        const codB = diasB[d];

        // Invert service code and 'A' when one is scheduled and the other is off
        if ((ehCodigoServico(codA) && codB === 'A') || (codA === 'A' && ehCodigoServico(codB))) {
          diasA[d] = codB;
          diasB[d] = codA;
        }
      }
    } else if (regra.tipo === 'MISSAO' && regra.missaoDados) {
      const codMissao = String(
        Math.max(0, Math.min(3, Number(regra.missaoDados.codigoSugerido) || 1))
      ) as CodigoFrequencia;

      for (const pm of regra.missaoDados.policiais || []) {
        const reBase = normalizarReBase(pm.re);
        const dias = diasPorPm.get(reBase);
        const obsList = obsPorPm.get(reBase);
        if (!dias) continue;

        for (const dataIso of regra.datasRelevantesIso) {
          const parsed = parseIsoDate(dataIso);
          if (!parsed || parsed.mes !== mes || parsed.ano !== ano) continue;
          const atual = dias[parsed.dia];
          // Do not overwrite Férias, LP, LTS, or blank (long course)
          if (atual === 'F' || atual === 'LP' || atual === 'LTS' || atual === '') continue;
          dias[parsed.dia] = codMissao;
        }

        if (obsList && regra.missaoDados.observacao) {
          const obsUpper = regra.missaoDados.observacao.toUpperCase();
          if (
            obsUpper.includes('ENEM') ||
            obsUpper.includes('CAMPEONATO') ||
            obsUpper.includes('MOTORISTA')
          ) {
            adicionarObservacaoUnica(obsList, obsUpper);
          }
        }
      }
    }
  }

  // 8. Build final rows with manual overrides & live totals
  const linhas: LinhaFrequenciaMensal[] = [];

  for (const entry of ativosMap.values()) {
    const dias = { ...(diasPorPm.get(entry.reBase) || {}) };

    for (let d = 1; d <= totalDiasMes; d++) {
      const manualKey = `${entry.reBase}_${d}`;
      if (edicoesManuais[manualKey] !== undefined) {
        dias[d] = edicoesManuais[manualKey];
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

    const obsAuto = (obsPorPm.get(entry.reBase) || []).join(' / ');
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
      meiaDA,
      aa,
      observacao: observacaoFinal,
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
