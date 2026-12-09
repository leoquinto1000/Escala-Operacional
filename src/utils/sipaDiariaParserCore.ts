import * as XLSX from 'xlsx';
import type { DiariaSipaRegistro } from '../types/frequencia';
import { chaveReSemZeros, formatarReLimpo, normalizarReBase } from './frequenciaEngine';
import type { PdfPageLayout, PdfTextItem } from './pdfEscalaParserCore';

export interface ResultadoParseSipa {
  registros: DiariaSipaRegistro[];
  totalLinhasBrutas: number;
  duplicadasRemovidas: number;
}

function normHeader(str: string): string {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[º°]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function extrairOpmCodigo(opmRaw: string): string {
  const m = (opmRaw || '').match(/\b(\d{6,10})\b/);
  return m ? m[1] : '';
}

function formatarIso(ano: number, mes: number, dia: number): string {
  if (ano < 2000 || ano > 2100 || mes < 1 || mes > 12 || dia < 1 || dia > 31) return '';
  const dt = new Date(ano, mes - 1, dia);
  if (dt.getFullYear() !== ano || dt.getMonth() !== mes - 1 || dt.getDate() !== dia) return '';
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function parseDataSipa(
  valor: unknown,
  diaFallback?: unknown,
  mesFallback?: unknown,
  anoFallback?: unknown
): string {
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return formatarIso(valor.getFullYear(), valor.getMonth() + 1, valor.getDate());
  }
  if (typeof valor === 'number' && Number.isFinite(valor) && valor > 20000 && valor < 90000) {
    const parsed = XLSX.SSF.parse_date_code(valor);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return formatarIso(parsed.y, parsed.m, parsed.d);
    }
  }
  const str = String(valor ?? '').trim();
  if (str) {
    // DD/MM/YYYY or DD/MM/YYYY HH:mm
    const mBr = str.match(/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
    if (mBr) {
      const d = parseInt(mBr[1], 10);
      const m = parseInt(mBr[2], 10);
      let y = parseInt(mBr[3], 10);
      if (y < 100) y += 2000;
      const iso = formatarIso(y, m, d);
      if (iso) return iso;
    }
    // YYYY-MM-DD
    const mIso = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (mIso) {
      const iso = formatarIso(parseInt(mIso[1], 10), parseInt(mIso[2], 10), parseInt(mIso[3], 10));
      if (iso) return iso;
    }
    // Numeric string representing Excel serial date
    if (/^\d{5}(?:\.\d+)?$/.test(str)) {
      const num = parseFloat(str);
      const parsed = XLSX.SSF.parse_date_code(num);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        return formatarIso(parsed.y, parsed.m, parsed.d);
      }
    }
  }

  // Fallback using Dia / Mês / Ano Deslocamento columns
  const dNum = parseInt(String(diaFallback ?? '').replace(/\D/g, ''), 10);
  const mNum = parseInt(String(mesFallback ?? '').replace(/\D/g, ''), 10);
  let yNum = parseInt(String(anoFallback ?? '').replace(/\D/g, ''), 10);
  if (yNum > 0 && yNum < 100) yNum += 2000;
  if (dNum && mNum && yNum) {
    return formatarIso(yNum, mNum, dNum);
  }
  return '';
}

function limparNomeFavorecido(raw: string): string {
  return (raw || '').replace(/\s+/g, ' ').trim();
}

function formatarValorCell(v: unknown): string {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number' && Number.isFinite(v)) {
    return v.toFixed(2).replace('.', ',');
  }
  return String(v).trim();
}

/**
 * Deduplica registros SIPA estritamente por (reBase + dataDeslocamentoIso).
 * Um policial pode pedir vários dias distintos, mas nunca dois registros no mesmo dia.
 */
export function deduplicarRegistrosSipa(
  brutos: DiariaSipaRegistro[]
): ResultadoParseSipa {
  const mapa = new Map<string, DiariaSipaRegistro>();
  let totalLinhasBrutas = 0;

  for (const reg of brutos) {
    if (!reg.reBase || !reg.dataDeslocamentoIso) continue;
    totalLinhasBrutas++;
    const key = `${chaveReSemZeros(reg.reBase)}_${reg.dataDeslocamentoIso}`;
    const existente = mapa.get(key);
    if (!existente) {
      mapa.set(key, { ...reg, id: key });
    } else {
      // Preserva os metadados mais completos sem duplicar o dia
      mapa.set(key, {
        ...existente,
        re: existente.re || reg.re,
        nomeFavorecido:
          reg.nomeFavorecido.length > existente.nomeFavorecido.length
            ? reg.nomeFavorecido
            : existente.nomeFavorecido,
        numeroDiaria: existente.numeroDiaria || reg.numeroDiaria,
        dlcDiaIdf: existente.dlcDiaIdf || reg.dlcDiaIdf,
        opmCodigo: existente.opmCodigo || reg.opmCodigo,
        opmDescricao:
          reg.opmDescricao.length > existente.opmDescricao.length
            ? reg.opmDescricao
            : existente.opmDescricao,
        destino: existente.destino || reg.destino,
        tipoDiaria: existente.tipoDiaria || reg.tipoDiaria,
        motivo: reg.motivo.length > existente.motivo.length ? reg.motivo : existente.motivo,
        statusAtual: existente.statusAtual || reg.statusAtual,
        valor: existente.valor || reg.valor,
      });
    }
  }

  const registros = Array.from(mapa.values()).sort(
    (a, b) =>
      a.dataDeslocamentoIso.localeCompare(b.dataDeslocamentoIso) ||
      a.reBase.localeCompare(b.reBase)
  );

  return {
    registros,
    totalLinhasBrutas,
    duplicadasRemovidas: Math.max(0, totalLinhasBrutas - registros.length),
  };
}

/**
 * Mescla uma lista nova de registros SIPA com uma lista existente,
 * mantendo a unicidade absoluta por (reBase + dataDeslocamentoIso).
 */
export function mesclarRegistrosSipa(
  atuais: DiariaSipaRegistro[],
  novos: DiariaSipaRegistro[]
): { registros: DiariaSipaRegistro[]; adicionados: number; ignoradosDuplicados: number } {
  const mapa = new Map<string, DiariaSipaRegistro>();
  for (const r of atuais) {
    const key = `${chaveReSemZeros(r.reBase)}_${r.dataDeslocamentoIso}`;
    mapa.set(key, { ...r, id: key });
  }
  let adicionados = 0;
  let ignoradosDuplicados = 0;

  for (const novo of novos) {
    if (!novo.reBase || !novo.dataDeslocamentoIso) continue;
    const key = `${chaveReSemZeros(novo.reBase)}_${novo.dataDeslocamentoIso}`;
    if (mapa.has(key)) {
      // Atualiza metadados caso o novo relatório tenha status mais atual, mas nunca duplica o dia
      const anterior = mapa.get(key)!;
      mapa.set(key, {
        ...anterior,
        statusAtual: novo.statusAtual || anterior.statusAtual,
        destino: novo.destino || anterior.destino,
        motivo: novo.motivo.length > anterior.motivo.length ? novo.motivo : anterior.motivo,
        opmCodigo: novo.opmCodigo || anterior.opmCodigo,
        opmDescricao: novo.opmDescricao || anterior.opmDescricao,
        numeroDiaria: novo.numeroDiaria || anterior.numeroDiaria,
        valor: novo.valor || anterior.valor,
        arquivoOrigem: novo.arquivoOrigem || anterior.arquivoOrigem,
      });
      ignoradosDuplicados++;
    } else {
      mapa.set(key, { ...novo, id: key });
      adicionados++;
    }
  }

  const registros = Array.from(mapa.values()).sort(
    (a, b) =>
      a.dataDeslocamentoIso.localeCompare(b.dataDeslocamentoIso) ||
      a.reBase.localeCompare(b.reBase)
  );

  return { registros, adicionados, ignoradosDuplicados };
}

function lerWorkbookSipaResiliente(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string
): XLSX.WorkBook {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const lower = fileName.toLowerCase();

  // Detecta CSV/TSV ou HTML-salvo-como-XLS e decodifica UTF-8 com fallback Windows-1252 (acentos do SIPA)
  const ehCsv = lower.endsWith('.csv') || lower.endsWith('.txt');
  const cabecalhoAscii = new TextDecoder('ascii', { fatal: false })
    .decode(bytes.subarray(0, Math.min(bytes.length, 512)))
    .trimStart()
    .toLowerCase();
  const ehHtmlTabela =
    cabecalhoAscii.startsWith('<html') ||
    cabecalhoAscii.startsWith('<!doctype') ||
    cabecalhoAscii.includes('<table');

  if (ehCsv || ehHtmlTabela) {
    let texto = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    if (texto.includes('\uFFFD')) {
      try {
        texto = new TextDecoder('windows-1252').decode(bytes);
      } catch {
        // fallback mantém texto UTF-8
      }
    }
    return XLSX.read(texto, { type: 'string', cellDates: false });
  }

  return XLSX.read(bytes, { type: 'array', cellDates: false });
}

/**
 * Lê relatório SIPA exportado em planilha Excel (.xlsx, .xls, HTML-.xls) ou CSV (.csv).
 */
export function parseSipaFromWorkbookBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string
): ResultadoParseSipa {
  const wb = lerWorkbookSipaResiliente(buffer, fileName);
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    return { registros: [], totalLinhasBrutas: 0, duplicadasRemovidas: 0 };
  }
  const sheet = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

  let headerRowIdx = -1;
  const colIdx: Record<string, number> = {};

  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const normCells = row.map((c) => normHeader(String(c ?? '')));
    const ehColRe = (c: string) =>
      c === 're' ||
      c === 'r.e.' ||
      c === 'r e' ||
      c === 're favorecido' ||
      c === 're servidor' ||
      c === 're policial';
    const ehColDataDesl = (c: string) =>
      c.includes('data deslocamento') ||
      c.includes('dt deslocamento') ||
      c.includes('data de deslocamento') ||
      c === 'deslocamento';
    const ehColOpm = (c: string) =>
      c === 'opm' ||
      c === 'cod opm' ||
      c === 'codigo opm' ||
      c === 'opm favorecido' ||
      c.includes('opm origem');

    const temRe = normCells.some(ehColRe);
    const temDataDesl = normCells.some(ehColDataDesl);
    const temOpm = normCells.some(ehColOpm);
    if ((temRe && temDataDesl) || (temDataDesl && temOpm) || (temRe && temOpm)) {
      headerRowIdx = i;
      normCells.forEach((h, idx) => {
        if (!h) return;
        if (h.includes('dlcdiaidf')) colIdx.dlcDiaIdf = idx;
        else if (
          h.includes('n diaria') ||
          h.includes('no diaria') ||
          h.includes('num diaria') ||
          h.includes('numero diaria') ||
          h === 'diaria'
        )
          colIdx.numeroDiaria = idx;
        else if (ehColDataDesl(h)) colIdx.dataDeslocamento = idx;
        else if (h.includes('dia deslocamento')) colIdx.diaDeslocamento = idx;
        else if (h.includes('mes deslocamento')) colIdx.mesDeslocamento = idx;
        else if (h.includes('ano deslocamento')) colIdx.anoDeslocamento = idx;
        else if (h.includes('data partida') && colIdx.dataPartida === undefined) colIdx.dataPartida = idx;
        else if (ehColOpm(h)) colIdx.opm = idx;
        else if (ehColRe(h)) colIdx.re = idx;
        else if (
          h.includes('nome favorecido') ||
          h === 'favorecido' ||
          h === 'nome' ||
          h.includes('beneficiario') ||
          h.includes('servidor')
        )
          colIdx.nomeFavorecido = idx;
        else if (h === 'destino' || h.includes('municipio destino')) colIdx.destino = idx;
        else if (h.includes('tipo diaria')) colIdx.tipoDiaria = idx;
        else if (h === 'motivo' || h.includes('finalidade')) colIdx.motivo = idx;
        else if (h.includes('status atual') || h === 'status' || h === 'situacao')
          colIdx.statusAtual = idx;
        else if (h === 'valor' || h.includes('valor diaria')) colIdx.valor = idx;
      });
      break;
    }
  }

  if (headerRowIdx < 0) {
    throw new Error(
      `Cabeçalho do relatório SIPA não reconhecido em "${fileName}". Certifique-se de que a planilha contém as colunas RE e Data Deslocamento.`
    );
  }

  const brutos: DiariaSipaRegistro[] = [];

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const reRaw = colIdx.re !== undefined ? String(row[colIdx.re] ?? '').trim() : '';
    const reBase = normalizarReBase(reRaw);
    if (!reBase || !/^\d{4,6}$/.test(reBase)) continue;

    const dataIso = parseDataSipa(
      colIdx.dataDeslocamento !== undefined ? row[colIdx.dataDeslocamento] : '',
      colIdx.diaDeslocamento !== undefined ? row[colIdx.diaDeslocamento] : undefined,
      colIdx.mesDeslocamento !== undefined ? row[colIdx.mesDeslocamento] : undefined,
      colIdx.anoDeslocamento !== undefined ? row[colIdx.anoDeslocamento] : undefined
    ) || parseDataSipa(colIdx.dataPartida !== undefined ? row[colIdx.dataPartida] : '');

    if (!dataIso) continue;

    const opmDescricao = colIdx.opm !== undefined ? String(row[colIdx.opm] ?? '').trim() : '';
    const opmCodigo = extrairOpmCodigo(opmDescricao);

    brutos.push({
      id: `${reBase}_${dataIso}`,
      reBase,
      re: formatarReLimpo(reRaw),
      nomeFavorecido:
        colIdx.nomeFavorecido !== undefined
          ? limparNomeFavorecido(String(row[colIdx.nomeFavorecido] ?? ''))
          : '',
      dataDeslocamentoIso: dataIso,
      numeroDiaria:
        colIdx.numeroDiaria !== undefined ? String(row[colIdx.numeroDiaria] ?? '').trim() : '',
      dlcDiaIdf: colIdx.dlcDiaIdf !== undefined ? String(row[colIdx.dlcDiaIdf] ?? '').trim() : '',
      opmCodigo,
      opmDescricao,
      destino: colIdx.destino !== undefined ? String(row[colIdx.destino] ?? '').trim() : '',
      tipoDiaria: colIdx.tipoDiaria !== undefined ? String(row[colIdx.tipoDiaria] ?? '').trim() : '',
      motivo: colIdx.motivo !== undefined ? String(row[colIdx.motivo] ?? '').trim() : '',
      statusAtual:
        colIdx.statusAtual !== undefined ? String(row[colIdx.statusAtual] ?? '').trim() : '',
      valor: colIdx.valor !== undefined ? formatarValorCell(row[colIdx.valor]) : '',
      arquivoOrigem: fileName,
    });
  }

  return deduplicarRegistrosSipa(brutos);
}

// ============================================================================
// PDF SIPA Parser (suporta página única OU múltiplas faixas horizontais do Excel)
// ============================================================================

interface PdfRowGrouped {
  y: number;
  items: PdfTextItem[];
}

function agruparLinhasPdf(page: PdfPageLayout, tolY = 4): PdfRowGrouped[] {
  const sorted = [...page.items].sort((a, b) =>
    Math.abs(a.y - b.y) <= tolY ? a.x - b.x : a.y - b.y
  );
  const rows: PdfRowGrouped[] = [];
  for (const item of sorted) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(last.y - item.y) <= tolY) {
      last.items.push(item);
    } else {
      rows.push({ y: item.y, items: [item] });
    }
  }
  for (const r of rows) {
    r.items.sort((a, b) => a.x - b.x);
  }
  return rows;
}

interface ColBound {
  key: string;
  xStart: number;
  xEnd: number;
}

function mapearColunasHeaderPdf(headerRow: PdfRowGrouped): ColBound[] {
  const cols: Array<{ key: string; x: number }> = [];
  for (const it of headerRow.items) {
    const h = normHeader(it.str);
    let key = '';
    if (h.includes('dlcdiaidf')) key = 'dlcDiaIdf';
    else if (h.includes('n diaria') || h.includes('no diaria')) key = 'numeroDiaria';
    else if (h.includes('data deslocamento')) key = 'dataDeslocamento';
    else if (h.includes('dia deslocamento')) key = 'diaDeslocamento';
    else if (h.includes('mes deslocamento')) key = 'mesDeslocamento';
    else if (h.includes('ano deslocamento')) key = 'anoDeslocamento';
    else if (h.includes('data partida')) key = 'dataPartida';
    else if (h.includes('data saida')) key = 'dataSaida';
    else if (h.includes('data chegada')) key = 'dataChegada';
    else if (h === 'opm') key = 'opm';
    else if (h === 'cpf') key = 'cpf';
    else if (h === 're') key = 're';
    else if (h.includes('nome favorecido')) key = 'nomeFavorecido';
    else if (h === 'destino') key = 'destino';
    else if (h.includes('tipo diaria')) key = 'tipoDiaria';
    else if (h === 'motivo') key = 'motivo';
    else if (h.includes('status atual')) key = 'statusAtual';
    else if (h === 'valor') key = 'valor';
    else if (h.includes('cofin')) key = 'cofin';
    else if (h === 'ne') key = 'ne';
    else if (h === 'nl') key = 'nl';
    else if (h === 'pd') key = 'pd';
    else if (h === 'uge') key = 'uge';
    else if (h === 'seq') key = 'seq';
    else if (h === 'aprovador') key = 'aprovador';
    else if (h === 'ob' || h.includes('data ob') || h === 'funcao' || h.includes('data aprovacao'))
      key = 'ignorar';

    if (key) {
      cols.push({ key, x: it.x });
    }
  }
  cols.sort((a, b) => a.x - b.x);
  return cols.map((c, idx) => ({
    key: c.key,
    xStart: idx === 0 ? -Infinity : (cols[idx - 1].x + c.x) / 2,
    xEnd: idx === cols.length - 1 ? Infinity : (c.x + cols[idx + 1].x) / 2,
  }));
}

function extrairCelulasLinhaPdf(row: PdfRowGrouped, cols: ColBound[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const it of row.items) {
    // Escolhe a coluna cujo intervalo contém o ponto inicial x (melhor que cx quando o texto transborda à direita)
    let matched = cols.find((c) => it.x >= c.xStart && it.x < c.xEnd);
    if (!matched && cols.length > 0) {
      // Fallback: coluna mais próxima de it.x
      matched = cols.reduce((best, c) =>
        Math.abs(it.x - (Number.isFinite(c.xStart) ? c.xStart : 0)) <
        Math.abs(it.x - (Number.isFinite(best.xStart) ? best.xStart : 0))
          ? c
          : best
      );
    }
    if (!matched || matched.key === 'ignorar') continue;
    result[matched.key] = result[matched.key] ? `${result[matched.key]} ${it.str}` : it.str;
  }
  return result;
}

interface ParsedBandPage {
  rows: Array<{ y: number; data: Record<string, string> }>;
  keys: Set<string>;
}

function parseBandPage(page: PdfPageLayout): ParsedBandPage | null {
  const rows = agruparLinhasPdf(page, 4);
  let headerIdx = -1;
  let cols: ColBound[] = [];

  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const mapped = mapearColunasHeaderPdf(rows[i]);
    const relevant = mapped.filter((c) => c.key !== 'ignorar');
    if (relevant.length >= 2) {
      headerIdx = i;
      cols = mapped;
      break;
    }
  }

  if (headerIdx < 0) return null;
  const keys = new Set(cols.map((c) => c.key));
  const dataRows: Array<{ y: number; data: Record<string, string> }> = [];

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    const textoLinha = row.items.map((it) => it.str).join(' ').trim();
    if (!textoLinha || /^p[aá]gina\s+\d+/i.test(textoLinha)) continue;
    const data = extrairCelulasLinhaPdf(row, cols);
    if (Object.keys(data).length > 0) {
      data._raw = textoLinha;
      dataRows.push({ y: row.y, data });
    }
  }

  return { rows: dataRows, keys };
}

/**
 * Lê relatório SIPA em PDF (tanto layout em página única quanto impressão horizontal em 5 faixas do Excel).
 */
export function parseSipaFromPdfPages(
  pages: PdfPageLayout[],
  fileName: string
): ResultadoParseSipa {
  const datasPages: ParsedBandPage[] = [];
  const opmRePages: ParsedBandPage[] = [];
  const nomePages: ParsedBandPage[] = [];
  const statusPages: ParsedBandPage[] = [];
  const singlePages: ParsedBandPage[] = [];

  for (const page of pages) {
    const parsed = parseBandPage(page);
    if (!parsed) continue;
    const hasDatas = parsed.keys.has('dataDeslocamento') || parsed.keys.has('dlcDiaIdf');
    const hasOpmRe = parsed.keys.has('re') || parsed.keys.has('opm');
    const hasNome = parsed.keys.has('nomeFavorecido') || parsed.keys.has('destino');
    const hasStatus = parsed.keys.has('statusAtual') || parsed.keys.has('valor');

    if (hasDatas && hasOpmRe) {
      singlePages.push(parsed);
    } else if (hasDatas) {
      datasPages.push(parsed);
    } else if (hasOpmRe) {
      opmRePages.push(parsed);
    } else if (hasNome) {
      nomePages.push(parsed);
    } else if (hasStatus) {
      statusPages.push(parsed);
    }
  }

  const combinedRows: Array<Record<string, string>> = [];

  if (singlePages.length > 0) {
    for (const sp of singlePages) {
      for (const r of sp.rows) {
        combinedRows.push(r.data);
      }
    }
  } else {
    const numChunks = Math.max(datasPages.length, opmRePages.length);
    for (let c = 0; c < numChunks; c++) {
      const pDatas = datasPages[c];
      const pOpmRe = opmRePages[c];
      const pNome = nomePages[c];
      const pStatus = statusPages[c];
      if (!pDatas || !pOpmRe) continue;

      const findRowByYOrIndex = (
        band: ParsedBandPage | undefined,
        targetY: number,
        idx: number
      ): Record<string, string> => {
        if (!band) return {};
        const byY = band.rows.find((r) => Math.abs(r.y - targetY) <= 5);
        if (byY) return byY.data;
        return band.rows[idx]?.data || {};
      };

      for (let i = 0; i < pDatas.rows.length; i++) {
        const base = pDatas.rows[i];
        const opmReData = findRowByYOrIndex(pOpmRe, base.y, i);
        const nomeData = findRowByYOrIndex(pNome, base.y, i);
        const statusData = findRowByYOrIndex(pStatus, base.y, i);
        const merged: Record<string, string> = {
          ...base.data,
          ...opmReData,
          ...nomeData,
          ...statusData,
          _rawDatas: base.data._raw || '',
          _rawOpmRe: opmReData._raw || '',
        };
        combinedRows.push(merged);
      }
    }
  }

  const brutos: DiariaSipaRegistro[] = [];

  for (const row of combinedRows) {
    let reRaw = (row.re || '').trim();
    let reBase = normalizarReBase(reRaw);
    if (!reBase || !/^\d{4,6}$/.test(reBase)) {
      const mReFallback = (row._rawOpmRe || row._raw || '').match(/\b(\d{5,6}-[\dA-Za-z])\b/);
      if (mReFallback) {
        reRaw = mReFallback[1];
        reBase = normalizarReBase(reRaw);
      }
    }
    if (!reBase || !/^\d{4,6}$/.test(reBase)) continue;

    let dataIso =
      parseDataSipa(
        row.dataDeslocamento,
        row.diaDeslocamento,
        row.mesDeslocamento,
        row.anoDeslocamento
      ) || parseDataSipa(row.dataPartida);
    if (!dataIso) {
      const mDataFallback = (row._rawDatas || row._raw || '').match(/\b(\d{2}\/\d{2}\/\d{4})\b/);
      if (mDataFallback) {
        dataIso = parseDataSipa(mDataFallback[1]);
      }
    }
    if (!dataIso) continue;

    let opmDescricao = (row.opm || '').trim();
    let opmCodigo = extrairOpmCodigo(opmDescricao);
    if (!opmCodigo) {
      const mOpmFallback = (row._rawOpmRe || row._raw || '').match(/\b(\d{9})\s*-\s*([^\d]{3,40})/);
      if (mOpmFallback) {
        opmCodigo = mOpmFallback[1];
        if (!opmDescricao) opmDescricao = `${mOpmFallback[1]} - ${mOpmFallback[2].trim()}`;
      }
    }

    brutos.push({
      id: `${chaveReSemZeros(reBase)}_${dataIso}`,
      reBase,
      re: formatarReLimpo(reRaw),
      nomeFavorecido: limparNomeFavorecido(row.nomeFavorecido || ''),
      dataDeslocamentoIso: dataIso,
      numeroDiaria: (row.numeroDiaria || '').trim(),
      dlcDiaIdf: (row.dlcDiaIdf || '').trim(),
      opmCodigo,
      opmDescricao,
      destino: (row.destino || '').trim(),
      tipoDiaria: (row.tipoDiaria || '').trim(),
      motivo: (row.motivo || '').trim(),
      statusAtual: (row.statusAtual || '').trim(),
      valor: (row.valor || '').trim(),
      arquivoOrigem: fileName,
    });
  }

  return deduplicarRegistrosSipa(brutos);
}
