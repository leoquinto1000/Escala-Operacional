import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import type {
  AlocacaoPagina1,
  AfastamentoPdf,
  CategoriaAfastamentoPdf,
  MissaoExtraPdf,
  PolicialIdentificacao,
  ResultadoExtracaoPdf,
  TrocaObservacaoPdf,
} from '../src/types/frequencia';

interface PdfTextItem {
  x: number;
  y: number;
  w: number;
  cx: number;
  str: string;
}

const MESES_MAP: Record<string, number> = {
  jan: 1,
  fev: 2,
  mar: 3,
  abr: 4,
  mai: 5,
  jun: 6,
  jul: 7,
  ago: 8,
  set: 9,
  out: 10,
  nov: 11,
  dez: 12,
};

const RANK_PATTERN =
  '(?:1[º°ª]?\\s*Ten|2[º°ª]?\\s*Ten|Ten[\\s-]*Cel|Cel|Maj|Cap|Asp(?:\\s*Of)?|Sub[\\s-]*Ten|Subten|1[º°ª]?\\s*Sgt|2[º°ª]?\\s*Sgt|3[º°ª]?\\s*Sgt|Cb|Sd)';

const RE_PATTERN = '(\\d{2,3}\\.?\\d{3}\\s*-\\s*[0-9A-Za-z]|\\d{5,6}-[0-9A-Za-z])';

const PM_REGEX_GLOBAL = new RegExp(
  `(${RANK_PATTERN})\\s*(?:(?:\\d[º°ª]?\\s*Cl|2Cl)\\s*)?PM(?:\\s*\\d[º°ª]?\\s*Cl|\\s*2Cl)?\\s+${RE_PATTERN}\\s+([A-Za-zÀ-ÿ0-9.'-]+(?:\\s+[A-Za-zÀ-ÿ0-9.'-]+){0,3})`,
  'gi'
);

const PM_REGEX_LINE = new RegExp(
  `^\\*?\\s*(${RANK_PATTERN})\\s*(?:(?:\\d[º°ª]?\\s*Cl|2Cl)\\s*)?PM(?:\\s*\\d[º°ª]?\\s*Cl|\\s*2Cl)?\\s+${RE_PATTERN}\\s+(.+)$`,
  'i'
);

function normalizarRePdf(raw: string): string {
  return raw.replace(/\./g, '').replace(/\s+/g, '').toUpperCase();
}

function limparNomeGuerra(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, '') // remove (Enc), (M), (Aux), (Enc/M)
    .replace(/\b(?:Enc|Aux|M)\)/gi, '') // remove typo "Enc)" without opening paren
    .replace(/[*]+/g, '')
    .replace(/[,.;:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizarPosto(raw: string): string {
  const s = raw
    .replace(/\s+/g, ' ')
    .replace(/[°ª]/g, 'º')
    .replace(/-/g, ' ')
    .trim();
  if (/^1º?\s*ten/i.test(s)) return '1º Ten PM';
  if (/^2º?\s*ten/i.test(s)) return '2º Ten PM';
  if (/^ten\s*cel/i.test(s)) return 'Ten Cel PM';
  if (/^cel/i.test(s)) return 'Cel PM';
  if (/^maj/i.test(s)) return 'Maj PM';
  if (/^cap/i.test(s)) return 'Cap PM';
  if (/^asp/i.test(s)) return 'Asp Of PM';
  if (/^sub\s*ten/i.test(s) || /^subten/i.test(s)) return 'Subten PM';
  if (/^1º?\s*sgt/i.test(s)) return '1º Sgt PM';
  if (/^2º?\s*sgt/i.test(s)) return '2º Sgt PM';
  if (/^3º?\s*sgt/i.test(s)) return '3º Sgt PM';
  if (/^cb/i.test(s)) return 'Cb PM';
  if (/^sd/i.test(s)) return 'Sd PM';
  return `${s} PM`;
}

function isValidCalendarDate(ano: number, mes: number, dia: number): boolean {
  if (ano < 2000 || ano > 2099 || mes < 1 || mes > 12 || dia < 1 || dia > 31) return false;
  const dt = new Date(ano, mes - 1, dia);
  return dt.getFullYear() === ano && dt.getMonth() === mes - 1 && dt.getDate() === dia;
}

function formatIso(ano: number, mes: number, dia: number): string {
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function extrairIntervaloHorario(texto: string): {
  textoOriginal: string;
  duracaoHoras: number;
} | null {
  // Matches: 08h00 às 18h00, 08h00 as 18h00, 04h45min às 17h, 16h45min ás 05h, 07:45 - 20:00, 11h às 23h
  const m = texto.match(
    /(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*(?:min)?\s*(?:às|as|ás|a|-|–)\s*(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*(?:min)?/i
  );
  if (!m) return null;
  const h1 = parseInt(m[1], 10);
  const m1 = m[2] ? parseInt(m[2], 10) : 0;
  const h2 = parseInt(m[3], 10);
  const m2 = m[4] ? parseInt(m[4], 10) : 0;
  if (h1 > 24 || h2 > 24 || m1 >= 60 || m2 >= 60) return null;

  const startMin = h1 * 60 + m1;
  let endMin = h2 * 60 + m2;
  if (endMin <= startMin) {
    endMin += 24 * 60;
  }
  const duracaoHoras = (endMin - startMin) / 60;
  return {
    textoOriginal: m[0].replace(/\s+/g, ' ').trim(),
    duracaoHoras,
  };
}

function calcularCodigoPorHoras(horas: number): 0 | 1 | 2 | 3 {
  if (horas < 8) return 0;
  if (horas < 12) return 1;
  if (horas < 18) return 2;
  return 3;
}

function extrairOpmCabecalho(itemsP1: PdfTextItem[], yMax: number): string {
  const topItems = itemsP1
    .filter((it) => it.y < yMax)
    .sort((a, b) => (Math.abs(a.y - b.y) <= 3 ? a.x - b.x : a.y - b.y));

  const linhas: Array<{ y: number; text: string }> = [];
  for (const it of topItems) {
    const ultima = linhas[linhas.length - 1];
    if (ultima && Math.abs(ultima.y - it.y) <= 3) {
      ultima.text = `${ultima.text} ${it.str}`.replace(/\s+/g, ' ').trim();
    } else {
      linhas.push({ y: it.y, text: it.str });
    }
  }

  for (const l of linhas) {
    const txt = l.text;
    if (/POL[IÍ]CIA MILITAR|ESCALA DE SERVI/i.test(txt)) continue;
    // Match lines like "CPRv - 4º BPRv - 1ª Cia - 1º Pel" or "4º BPRv / 1ª Cia / 2º Pel" or "12º BPM/I - 2ª Cia"
    if (/(BPRv|BPM|Cia|Pel|CPRv|CPChq|CPA|BAEP)/i.test(txt)) {
      const limpo = txt
        .replace(/^CPRv\s*[-/–]\s*/i, '')
        .replace(/\s*[-–/]\s*/g, ' / ')
        .replace(/\s+/g, ' ')
        .trim();
      if (limpo.length >= 4) {
        return limpo;
      }
    }
  }
  return '';
}

function parseDataCabecalho(token: string, anoFallback: number): string | null {
  const limpo = token.trim();
  if (!limpo) return null;

  // 1. DD-mmm-YY(YY) / DD/mmm/YY(YY) / DD.mmm.YY(YY) / DD mmm YY(YY) / DDMMMYY (e.g. 1-nov-26, 03AGO25, 15/ago/2026)
  const mText = limpo.match(
    /(?:^|\b)(\d{1,2})\s*[-/.]?\s*(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*(?:\s*[-/.]?\s*(\d{2,4}))?(?:\b|$)/i
  );
  if (mText) {
    const dia = parseInt(mText[1], 10);
    const mes = MESES_MAP[mText[2].toLowerCase()];
    let ano = mText[3] ? parseInt(mText[3], 10) : anoFallback;
    if (ano < 100) ano += 2000;
    if (mes && isValidCalendarDate(ano, mes, dia)) {
      return formatIso(ano, mes, dia);
    }
  }

  // 2. DD/MM/YY(YY) or DD-MM-YY(YY) or DD.MM.YY(YY)
  const mNumFull = limpo.match(/(?:^|\b)(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:\b|$)/);
  if (mNumFull) {
    const dia = parseInt(mNumFull[1], 10);
    const mes = parseInt(mNumFull[2], 10);
    let ano = parseInt(mNumFull[3], 10);
    if (ano < 100) ano += 2000;
    if (isValidCalendarDate(ano, mes, dia)) {
      return formatIso(ano, mes, dia);
    }
  }

  // 3. DD/MM without year (only when token is strictly a date or weekday + date, e.g. "03/08" or "DOM 03/08")
  const mNumShort = limpo.match(
    /^(?:(?:dom|seg|ter|qua|qui|sex|sab|sáb)[a-zç.-]*\s*[-–:]?\s*)?(\d{1,2})\/(\d{1,2})$/i
  );
  if (mNumShort) {
    const dia = parseInt(mNumShort[1], 10);
    const mes = parseInt(mNumShort[2], 10);
    // Avoid mistaking post codes like 330/1 or 360/1 for dates (dia must be 1..31 and mes 1..12)
    if (isValidCalendarDate(anoFallback, mes, dia) && !(dia > 31)) {
      return formatIso(anoFallback, mes, dia);
    }
  }

  return null;
}

function parseDataBarra(token: string, anoFallback: number): string | null {
  // Handles normal DD/MM/YYYY, DD/MM/YY, DD-MM-YYYY, and typos like 18/011/26
  const limpo = token.replace(/\s+/g, '').trim();
  if (!limpo || limpo.includes('*')) return null;
  const m = limpo.match(/^(\d{1,2})[-/.]0?(\d{1,2})[-/.](\d{2,4})$/);
  if (!m) return null;
  const dia = parseInt(m[1], 10);
  const mes = parseInt(m[2], 10);
  let ano = parseInt(m[3], 10);
  if (ano < 100) ano += 2000;
  if (!ano) ano = anoFallback;
  if (!isValidCalendarDate(ano, mes, dia)) return null;
  return formatIso(ano, mes, dia);
}

function parseDataCurtaTexto(
  diaStr: string,
  mesStr: string,
  anoStr: string | undefined,
  anoFallback: number
): string | null {
  const dia = parseInt(diaStr, 10);
  const mes = MESES_MAP[mesStr.toLowerCase().slice(0, 3)];
  if (!mes || dia < 1 || dia > 31) return null;
  let ano = anoStr ? parseInt(anoStr, 10) : anoFallback;
  if (ano < 100) ano += 2000;
  if (!isValidCalendarDate(ano, mes, dia)) return null;
  return formatIso(ano, mes, dia);
}

function inferirAnoDoDocumento(itemsP1: PdfTextItem[], fileName: string, anoFallback: number): number {
  // 1. Check scale number like "Nº 031/411/25" or "044/411/26"
  for (const it of itemsP1) {
    if (it.y > 180) continue;
    const mNum = it.str.match(/N[º°]?\s*\d{2,4}\/\d{2,4}\/(\d{2,4})/i);
    if (mNum) {
      let y = parseInt(mNum[1], 10);
      if (y < 100) y += 2000;
      if (y >= 2020 && y <= 2040) return y;
    }
  }

  // 2. Check explicit dates in top header of Page 1
  for (const it of itemsP1) {
    if (it.y > 220) continue;
    const mDate = it.str.match(
      /\b\d{1,2}\s*[-/.]\s*(?:jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez|\d{1,2})\s*[-/.]\s*(\d{2,4})\b/i
    );
    if (mDate) {
      let y = parseInt(mDate[1], 10);
      if (y < 100) y += 2000;
      if (y >= 2020 && y <= 2040) return y;
    }
  }

  // 3. Check filename hints like "01AGO25", ".08.25", "2025"
  const fnDate = fileName.match(
    /(?:JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)(\d{2,4})/i
  );
  if (fnDate) {
    let y = parseInt(fnDate[1], 10);
    if (y < 100) y += 2000;
    if (y >= 2020 && y <= 2040) return y;
  }
  const fnNum = fileName.match(/\.\d{2}\.(\d{2})\b/);
  if (fnNum) {
    const y = 2000 + parseInt(fnNum[1], 10);
    if (y >= 2020 && y <= 2040) return y;
  }

  return anoFallback;
}

function extrairDatasTexto(texto: string, anoFallback: number): string[] {
  const datas: string[] = [];

  // Multi-day pattern: "Nos dias 09,13,17,21,25 e 29OUT26" or "03,11,15,19,23,27 e 31DEZ26"
  const multiRegex =
    /((?:\d{1,2}\s*,\s*)+\d{1,2}(?:\s*e\s*\d{1,2})?)\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)(\d{2,4})?/gi;
  let mm: RegExpExecArray | null;
  const consumedRanges: Array<[number, number]> = [];
  while ((mm = multiRegex.exec(texto)) !== null) {
    consumedRanges.push([mm.index, mm.index + mm[0].length]);
    const nums = mm[1].match(/\d{1,2}/g) || [];
    for (const n of nums) {
      const iso = parseDataCurtaTexto(n, mm[2], mm[3], anoFallback);
      if (iso) datas.push(iso);
    }
  }

  // Range pattern: "De 09 à 15NOV" or "De 09 a 15NOV26"
  const rangeRegex =
    /\bde\s+(\d{1,2})\s*(?:a|à|até)\s*(\d{1,2})\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)(\d{2,4})?/gi;
  let rm: RegExpExecArray | null;
  while ((rm = rangeRegex.exec(texto)) !== null) {
    consumedRanges.push([rm.index, rm.index + rm[0].length]);
    const d1 = parseInt(rm[1], 10);
    const d2 = parseInt(rm[2], 10);
    for (let d = d1; d <= d2; d++) {
      const iso = parseDataCurtaTexto(String(d), rm[3], rm[4], anoFallback);
      if (iso) datas.push(iso);
    }
  }

  // Single short dates: "08NOV26", "14NOV26", "30NOV26"
  const singleRegex =
    /\b(\d{1,2})\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)(\d{2,4})?\b/gi;
  let sm: RegExpExecArray | null;
  while ((sm = singleRegex.exec(texto)) !== null) {
    const insideConsumed = consumedRanges.some(([a, b]) => sm!.index >= a && sm!.index < b);
    if (insideConsumed) continue;
    const iso = parseDataCurtaTexto(sm[1], sm[2], sm[3], anoFallback);
    if (iso) datas.push(iso);
  }

  // Slash dates: 14/11/2026 or 14/08/25
  const slashRegex = /\b(\d{1,2}\/0?\d{1,2}\/\d{2,4})\b/g;
  let sl: RegExpExecArray | null;
  while ((sl = slashRegex.exec(texto)) !== null) {
    const iso = parseDataBarra(sl[1], anoFallback);
    if (iso) datas.push(iso);
  }

  return Array.from(new Set(datas));
}

function extrairPoliciaisTexto(texto: string): PolicialIdentificacao[] {
  const encontrados: PolicialIdentificacao[] = [];
  const regex = new RegExp(PM_REGEX_GLOBAL.source, 'gi');
  let m: RegExpExecArray | null;
  while ((m = regex.exec(texto)) !== null) {
    let nomeBruto = m[3];
    // Trim common trailing Portuguese verbs/conjunctions that follow war names in observations
    nomeBruto = nomeBruto
      .replace(
        /\s+(?:troca|inverte|fica|permanece|cumpre|participa|participam|se|e|a|o|com|adido|adida|em|no|na|nos|nas|à)\b.*$/i,
        ''
      )
      .trim();
    const nome = limparNomeGuerra(nomeBruto);
    if (nome) {
      encontrados.push({
        postoGrad: normalizarPosto(m[1]),
        re: normalizarRePdf(m[2]),
        nome,
      });
    }
  }
  return encontrados;
}

function classificarCategoriaAfastamento(
  tipoRaw: string,
  secaoAtual: string
): CategoriaAfastamentoPdf {
  const norm = tipoRaw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (norm.includes('sobrestamento')) return 'SOBRESTAMENTO';
  if (norm.includes('ferias')) return 'FERIAS';
  if (norm.includes('licenca premio') || norm.includes('licenca-premio') || norm === 'lp') {
    return 'LP';
  }
  if (norm.includes('lts') || norm.includes('tratamento de saude')) return 'LTS';
  if (norm.includes('convalesc')) return 'CONVALESCENCA';
  if (norm.includes('luto')) return 'LUTO';
  if (norm.includes('folga') || norm.includes('dispensa')) return 'FOLGA';
  if (norm.includes('disposi')) return 'DISPOSICAO';
  if (norm.includes('falta')) return 'FS';
  if (norm.includes('cep')) return 'CURSO_LONGO';
  if (
    norm.includes('eap') ||
    norm.includes('fuzil') ||
    norm.includes('sat') ||
    norm.includes('habilit') ||
    norm.includes('estagio') ||
    norm.includes('curso') ||
    secaoAtual === 'CURSOS'
  ) {
    return 'CURSO_CURTO';
  }
  return 'OUTRO';
}

async function extrairItensPagina(
  page: pdfjsLib.PDFPageProxy
): Promise<{ width: number; height: number; items: PdfTextItem[] }> {
  const vp = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const items: PdfTextItem[] = [];

  for (const raw of content.items) {
    if (!('str' in raw)) continue;
    const str = raw.str.replace(/\s+/g, ' ').trim();
    if (!str) continue;
    const x = raw.transform[4];
    const y = vp.height - raw.transform[5];
    const w = raw.width || str.length * 4;
    items.push({ x, y, w, cx: x + w / 2, str });
  }

  return { width: vp.width, height: vp.height, items };
}

function extrairLinhaAfastamentoFlexivel(
  cells: PdfTextItem[],
  anoDoc: number
): {
  pm: PolicialIdentificacao;
  tipo: string;
  dataInicioIso: string;
  dataTerminoIso: string;
} | null {
  const sorted = [...cells].sort((a, b) => a.x - b.x);
  const fullText = sorted.map((c) => c.str).join(' ');

  // Extract PM from left side of the row
  const pms = extrairPoliciaisTexto(fullText);
  if (pms.length === 0) return null;

  // Find date tokens anywhere in the row (from right to left, typically Início and Término)
  const dateCells: Array<{ idx: number; x: number; iso: string }> = [];
  for (let i = 0; i < sorted.length; i++) {
    const tokens = sorted[i].str.split(/\s+/);
    for (const tk of tokens) {
      const iso = parseDataBarra(tk, anoDoc) || parseDataCabecalho(tk, anoDoc);
      if (iso) {
        dateCells.push({ idx: i, x: sorted[i].x, iso });
      }
    }
  }

  if (dateCells.length === 0) return null;

  const dataInicioIso = dateCells[0].iso;
  const dataTerminoIso = dateCells.length >= 2 ? dateCells[dateCells.length - 1].iso : dataInicioIso;
  const firstDateX = dateCells[0].x;

  // Locate where the PM text ends so we can cleanly isolate the "Tipo" column between PM and first date
  const pmRegex = new RegExp(PM_REGEX_GLOBAL.source, 'i');
  const mPm = fullText.match(pmRegex);
  let pmText = '';
  let tipoText = '';

  // Prefer column-based separation using cells strictly before the first date
  const nonDateCells = sorted.filter((c) => c.x < firstDateX - 2);
  if (nonDateCells.length >= 2) {
    // Find first cell (or prefix of cells) that completes the PM regex
    let acc = '';
    let splitIdx = 0;
    for (let i = 0; i < nonDateCells.length; i++) {
      acc = acc ? `${acc} ${nonDateCells[i].str}` : nonDateCells[i].str;
      if (PM_REGEX_LINE.test(acc)) {
        pmText = acc;
        splitIdx = i + 1;
        // Include next cell only if it looks like part of war name (adjacent & no large X gap)
        if (
          splitIdx < nonDateCells.length &&
          nonDateCells[splitIdx].x - (nonDateCells[i].x + nonDateCells[i].w) < 8 &&
          !/^(ferias|férias|licen|lts|conval|folga|cep|eap|luto|sobrest|disp|a\s+dispos)/i.test(
            nonDateCells[splitIdx].str
          )
        ) {
          pmText = `${pmText} ${nonDateCells[splitIdx].str}`;
          splitIdx++;
        }
        break;
      }
    }
    tipoText = nonDateCells
      .slice(splitIdx)
      .map((c) => c.str)
      .join(' ')
      .trim();
  }

  // Fallback: slice between end of PM match and first date string
  if (!tipoText && mPm && mPm.index !== undefined) {
    const afterPm = fullText.slice(mPm.index + mPm[0].length);
    const strippedDates = afterPm
      .replace(/\b\d{1,2}[-/.]0?\d{1,2}[-/.]\d{2,4}\b/g, '')
      .replace(/[*]+/g, '')
      .trim();
    tipoText = strippedDates;
  }

  if (!tipoText) return null;

  // Re-extract clean PM from pmText if available so war name doesn't absorb "Tipo" words
  const pmCleanMatch = (pmText || fullText).match(PM_REGEX_LINE);
  const pmFinal: PolicialIdentificacao = pmCleanMatch
    ? {
        postoGrad: normalizarPosto(pmCleanMatch[1]),
        re: normalizarRePdf(pmCleanMatch[2]),
        nome: limparNomeGuerra(pmCleanMatch[3]),
      }
    : pms[0];

  return {
    pm: pmFinal,
    tipo: tipoText,
    dataInicioIso,
    dataTerminoIso,
  };
}

export async function extrairEscalaPdfLocal(params: {
  pdfBuffer: Buffer;
  fileName: string;
  mes: number;
  ano: number;
}): Promise<ResultadoExtracaoPdf> {
  const { pdfBuffer, fileName, ano } = params;
  const data = new Uint8Array(pdfBuffer);
  const doc = await pdfjsLib.getDocument({
    data,
    useSystemFonts: true,
    disableFontFace: true,
  }).promise;

  let opm = '';
  let numeroEscala = '';
  const datasSemanaIso: string[] = [];
  const alocacoesPagina1: AlocacaoPagina1[] = [];
  const afastamentosPagina2: AfastamentoPdf[] = [];
  const trocasEInversoes: TrocaObservacaoPdf[] = [];
  const missoesExtras: MissaoExtraPdf[] = [];
  const adidosExternos: PolicialIdentificacao[] = [];

  let anoDocumento = ano;

  // =========================================================================
  // PÁGINA 1 — GRADE OPERACIONAL (ADMINISTRAÇÃO, DIURNO E NOTURNO)
  // =========================================================================
  if (doc.numPages >= 1) {
    const p1 = await extrairItensPagina(await doc.getPage(1));
    const items = p1.items;

    if (items.length < 10) {
      throw new Error(
        `O PDF "${fileName}" não possui texto selecionável (parece ser uma imagem escaneada). Troque o MOTOR no topo para "IA Gemini (API)" para fazer leitura visual deste arquivo.`
      );
    }

    anoDocumento = inferirAnoDoDocumento(items, fileName, ano);

    // Número da escala
    for (const it of items) {
      const m = it.str.match(/N[º°]?\s*(\d{2,4}\/\d{2,4}\/\d{2,4})/i);
      if (m) {
        numeroEscala = m[1];
        break;
      }
    }

    // Encontrar cabeçalho de datas (até 7 colunas) na faixa superior da página
    const maxHeaderY = Math.max(180, p1.height * 0.35);
    const rawDateCandidates: Array<{ x: number; cx: number; y: number; iso: string }> = [];
    for (const it of items) {
      if (it.y > maxHeaderY) continue;
      const iso = parseDataCabecalho(it.str, anoDocumento);
      if (iso) {
        rawDateCandidates.push({ x: it.x, cx: it.cx, y: it.y, iso });
      }
    }

    // Agrupar por linha horizontal (tolerância y <= 8px) e escolher a linha com mais datas distintas
    const dateRows: Array<Array<{ x: number; cx: number; y: number; iso: string }>> = [];
    for (const cand of rawDateCandidates.sort((a, b) => a.y - b.y)) {
      const row = dateRows.find((r) => Math.abs(r[0].y - cand.y) <= 8);
      if (row) {
        row.push(cand);
      } else {
        dateRows.push([cand]);
      }
    }

    let dateCandidates: Array<{ x: number; cx: number; y: number; iso: string }> = [];
    for (const r of dateRows) {
      // Deduplicate by iso within the same row
      const uniqueByIso = new Map<string, { x: number; cx: number; y: number; iso: string }>();
      for (const c of r) {
        if (!uniqueByIso.has(c.iso)) uniqueByIso.set(c.iso, c);
      }
      const list = Array.from(uniqueByIso.values());
      if (list.length > dateCandidates.length) {
        dateCandidates = list;
      }
    }
    dateCandidates.sort((a, b) => a.cx - b.cx);

    if (dateCandidates.length === 0) {
      const amostra = items
        .filter((it) => it.y <= maxHeaderY)
        .slice(0, 12)
        .map((it) => it.str)
        .join(' | ');
      throw new Error(
        `Não foi possível localizar o cabeçalho de datas na Página 1 de "${fileName}". Trecho lido: "${amostra.slice(0, 140)}". Tente trocar o MOTOR para "IA Gemini (API)".`
      );
    }

    for (const dc of dateCandidates) {
      datasSemanaIso.push(dc.iso);
    }

    // Atualizar anoDocumento com o ano predominante das colunas de datas reais
    const firstYear = parseInt(datasSemanaIso[0].split('-')[0], 10);
    if (firstYear >= 2020 && firstYear <= 2040) {
      anoDocumento = firstYear;
    }

    const yHeaderDatas = dateCandidates.reduce((acc, c) => acc + c.y, 0) / dateCandidates.length;
    opm = extrairOpmCabecalho(items, yHeaderDatas);

    const colCenters = dateCandidates.map((d) => d.cx);
    const colSpacing =
      colCenters.length >= 2
        ? (colCenters[colCenters.length - 1] - colCenters[0]) / (colCenters.length - 1)
        : 78;
    const gridMinX = colCenters.length > 0 ? colCenters[0] - colSpacing * 0.52 : 170;

    // Âncoras verticais de turno e limite inferior (Diagrama)
    const yAdminHeader =
      items.find(
        (it) =>
          it.y >= yHeaderDatas &&
          it.x < gridMinX + 40 &&
          it.str.toUpperCase().includes('ADMINISTRA')
      )?.y ?? yHeaderDatas + 10;

    const yDiurno =
      items.find(
        (it) =>
          it.y > yHeaderDatas &&
          it.x < gridMinX + 20 &&
          /\bDIURNO\b/i.test(it.str)
      )?.y ?? yAdminHeader + 25;

    const yNoturno =
      items.find(
        (it) =>
          it.y > yDiurno &&
          it.x < gridMinX + 20 &&
          /\bNOTURNO\b/i.test(it.str)
      )?.y ?? yDiurno + 180;

    const yFimGrade =
      items.find(
        (it) => it.y > yDiurno && it.str.toUpperCase().includes('DIAGRAMA DE DISTRIBUI')
      )?.y ?? p1.height - 60;

    const yGridTop = Math.min(yAdminHeader - 3, yHeaderDatas + 5);

    // Rótulos de horários impressos na coluna esquerda (ou cabeçalho de Administração)
    const horariosLabels: Array<{ y: number; texto: string; duracaoHoras: number }> = [];
    for (const it of items) {
      if (it.y < yHeaderDatas || it.y >= yFimGrade) continue;
      if (it.x >= gridMinX && it.y >= yDiurno) continue;
      const parsedHor = extrairIntervaloHorario(it.str);
      if (parsedHor) {
        horariosLabels.push({
          y: it.y,
          texto: parsedHor.textoOriginal,
          duracaoHoras: parsedHor.duracaoHoras,
        });
      }
    }
    horariosLabels.sort((a, b) => a.y - b.y);

    // Rótulos de postos à esquerda (entre x=0 e gridMinX)
    const postosLabels = items
      .filter(
        (it) =>
          it.x < gridMinX &&
          it.y >= yGridTop &&
          it.y < yFimGrade &&
          !/^(Horário|EQUIPES)/i.test(it.str) &&
          !extrairIntervaloHorario(it.str)
      )
      .sort((a, b) => a.y - b.y);

    const encontrarPostoEHorario = (
      y: number,
      turno: 'ADMINISTRACAO' | 'DIURNO' | 'NOTURNO',
      textoCelula: string
    ) => {
      // 1. Verificar se a própria célula traz um horário explícito
      const horarioInline = extrairIntervaloHorario(textoCelula);

      // 2. Localizar posto mais próximo dentro do turno
      let postoNome = 'ADMINISTRAÇÃO';
      if (turno !== 'ADMINISTRACAO') {
        const candidatosPosto = postosLabels.filter((lbl) =>
          turno === 'DIURNO'
            ? lbl.y >= yDiurno && lbl.y < yNoturno
            : lbl.y >= yNoturno && lbl.y < yFimGrade
        );
        let melhorPosto = candidatosPosto[0];
        let menorDistPosto = Infinity;
        for (const c of candidatosPosto) {
          const d = Math.abs(c.y - y);
          if (d < menorDistPosto) {
            menorDistPosto = d;
            melhorPosto = c;
          }
        }
        postoNome = melhorPosto ? melhorPosto.str.replace(/[*]+/g, '').trim() : 'OPERACIONAL';
      }

      if (horarioInline) {
        return {
          posto: postoNome,
          horario: horarioInline.textoOriginal,
          codigoCalculado: calcularCodigoPorHoras(horarioInline.duracaoHoras),
        };
      }

      // 3. Localizar o horário impresso na coluna "Horário" mais próximo dentro do mesmo turno
      const candidatosHor = horariosLabels.filter((h) =>
        turno === 'ADMINISTRACAO'
          ? h.y < yDiurno
          : turno === 'DIURNO'
          ? h.y >= yDiurno && h.y < yNoturno
          : h.y >= yNoturno && h.y < yFimGrade
      );

      if (candidatosHor.length > 0) {
        let melhorHor = candidatosHor[0];
        let menorDistHor = Infinity;
        for (const h of candidatosHor) {
          const d = Math.abs(h.y - y);
          if (d < menorDistHor) {
            menorDistHor = d;
            melhorHor = h;
          }
        }
        return {
          posto: postoNome,
          horario: melhorHor.texto,
          codigoCalculado: calcularCodigoPorHoras(melhorHor.duracaoHoras),
        };
      }

      // Fallback apenas se o PDF não imprimir coluna de horário
      const horarioPadrao =
        turno === 'ADMINISTRACAO'
          ? '08h00 às 18h00'
          : turno === 'DIURNO'
          ? '07h45min às 20h'
          : '17h45min às 06h';
      const durPadrao = extrairIntervaloHorario(horarioPadrao)?.duracaoHoras ?? 12;
      return {
        posto: postoNome,
        horario: horarioPadrao,
        codigoCalculado: calcularCodigoPorHoras(durPadrao),
      };
    };

    // Agrupar itens por coluna de data + linha vertical (tolerância y <= 2.8px)
    // Isso garante leitura mesmo quando um PDF divide "Cb PM", "121672-4" e "Adelmo" em fragmentos separados.
    const itemsPorColuna: Array<Array<PdfTextItem>> = colCenters.map(() => []);
    for (const it of items) {
      if (it.y < yGridTop || it.y >= yFimGrade) continue;
      if (it.cx < gridMinX) continue;

      let bestCol = -1;
      let bestDist = Infinity;
      for (let c = 0; c < colCenters.length; c++) {
        const dist = Math.abs(it.cx - colCenters[c]);
        if (dist < bestDist) {
          bestDist = dist;
          bestCol = c;
        }
      }
      if (bestCol < 0 || bestDist > colSpacing * 0.65) continue;
      itemsPorColuna[bestCol].push(it);
    }

    for (let colIdx = 0; colIdx < itemsPorColuna.length; colIdx++) {
      const dataIso = datasSemanaIso[colIdx];
      if (!dataIso) continue;

      const colItems = itemsPorColuna[colIdx].sort((a, b) =>
        Math.abs(a.y - b.y) <= 2.8 ? a.x - b.x : a.y - b.y
      );

      // Agrupar itens da mesma linha dentro desta coluna
      const linhasCelula: Array<{ y: number; text: string }> = [];
      for (const it of colItems) {
        const ultima = linhasCelula[linhasCelula.length - 1];
        if (ultima && Math.abs(ultima.y - it.y) <= 2.8) {
          ultima.text = `${ultima.text} ${it.str}`.replace(/\s+/g, ' ').trim();
        } else {
          linhasCelula.push({ y: it.y, text: it.str });
        }
      }

      for (const linha of linhasCelula) {
        const upper = linha.text.toUpperCase();
        if (
          upper === 'X-X-X' ||
          upper === 'ACUMULA' ||
          upper.startsWith('CGP II') ||
          upper.startsWith('CGP TOR') ||
          upper.startsWith('SUBSETOR')
        ) {
          continue;
        }

        // Tenta match de linha inteira primeiro (preserva nomes compostos); se não casar, tenta global
        const matchLinha = linha.text.match(PM_REGEX_LINE);
        const policiaisNaLinha: PolicialIdentificacao[] = matchLinha
          ? [
              {
                postoGrad: normalizarPosto(matchLinha[1]),
                re: normalizarRePdf(matchLinha[2]),
                nome: limparNomeGuerra(matchLinha[3]),
              },
            ]
          : extrairPoliciaisTexto(linha.text);

        if (policiaisNaLinha.length === 0) continue;

        const turno: 'ADMINISTRACAO' | 'DIURNO' | 'NOTURNO' =
          linha.y < yDiurno ? 'ADMINISTRACAO' : linha.y < yNoturno ? 'DIURNO' : 'NOTURNO';

        const { posto, horario, codigoCalculado } = encontrarPostoEHorario(
          linha.y,
          turno,
          linha.text
        );

        // NOTA: extraímos TODAS as datas da Página 1 (sem descartar outros meses/anos).
        // O filtro por competência (Mês/Ano) acontece no motor de consolidação no frontend,
        // permitindo trocar Mês/Ano instantaneamente sem perder dados ou reprocessar PDFs.
        for (const pm of policiaisNaLinha) {
          alocacoesPagina1.push({
            postoGrad: pm.postoGrad,
            re: pm.re,
            nome: pm.nome,
            dataIso,
            turno,
            postoServico: posto,
            horario,
            codigoCalculado,
          });
        }
      }
    }
  }

  // =========================================================================
  // PÁGINA 2 — AFASTAMENTOS, CURSOS, FOLGAS E OBSERVAÇÕES NUMERADAS
  // =========================================================================
  if (doc.numPages >= 2) {
    const p2 = await extrairItensPagina(await doc.getPage(2));
    const items = p2.items;

    // Detectar divisão X entre tabela da esquerda e coluna de Observações à direita
    const obsAnchor = items.find((it) => /^0?1\s*[-.]/.test(it.str) && it.x > p2.width * 0.25);
    const obsSplitX = obsAnchor ? obsAnchor.x - 6 : p2.width * 0.34;

    // -----------------------------------------------------------------------
    // 2A. Lado Esquerdo: Quadros de Afastamentos
    // -----------------------------------------------------------------------
    const leftItems = items
      .filter((it) => it.x < obsSplitX)
      .sort((a, b) => (Math.abs(a.y - b.y) <= 3.2 ? a.x - b.x : a.y - b.y));

    const linhasEsq: Array<{ y: number; cells: PdfTextItem[] }> = [];
    for (const it of leftItems) {
      const ultima = linhasEsq[linhasEsq.length - 1];
      if (ultima && Math.abs(ultima.y - it.y) <= 3.2) {
        ultima.cells.push(it);
      } else {
        linhasEsq.push({ y: it.y, cells: [it] });
      }
    }

    let secaoAtual = 'FERIAS_LP';
    for (const row of linhasEsq) {
      row.cells.sort((a, b) => a.x - b.x);
      const textoCompleto = row.cells.map((c) => c.str).join(' ');
      const upper = textoCompleto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase();

      if (upper.includes('JUNDIAI') || upper.includes('ISADORA PERESTRELO')) break;
      if (upper.includes('RESTRICAO MEDICA')) {
        secaoAtual = 'RESTRICAO';
        continue;
      }
      if (upper.includes('VIATURAS')) {
        secaoAtual = 'VIATURAS';
        continue;
      }
      if (upper.includes('AFASTAMENTOS MEDICOS')) {
        secaoAtual = 'MEDICOS';
        continue;
      }
      if (upper.includes('CURSOS E ESTAGIOS')) {
        secaoAtual = 'CURSOS';
        continue;
      }
      if (upper.includes('OUTROS AFASTAMENTOS')) {
        secaoAtual = 'OUTROS';
        continue;
      }
      if (upper.includes('FERIAS / LICENCA')) {
        secaoAtual = 'FERIAS_LP';
        continue;
      }
      if (secaoAtual === 'VIATURAS' || secaoAtual === 'RESTRICAO') continue;
      if (upper.startsWith('POLICIAL') && upper.includes('TIPO')) continue;

      const parsedRow = extrairLinhaAfastamentoFlexivel(row.cells, anoDocumento);
      if (!parsedRow) continue;

      const categoria = classificarCategoriaAfastamento(parsedRow.tipo, secaoAtual);

      afastamentosPagina2.push({
        postoGrad: parsedRow.pm.postoGrad,
        re: parsedRow.pm.re,
        nome: parsedRow.pm.nome,
        categoria,
        tipoDescricao: parsedRow.tipo,
        dataInicioIso: parsedRow.dataInicioIso,
        dataTerminoIso: parsedRow.dataTerminoIso,
      });
    }

    // -----------------------------------------------------------------------
    // 2B. Lado Direito: Observações Numeradas (01..35)
    // -----------------------------------------------------------------------
    const rightItems = items
      .filter((it) => it.x >= obsSplitX && it.y > 55 && it.y < p2.height - 85)
      .sort((a, b) => (Math.abs(a.y - b.y) <= 3.0 ? a.x - b.x : a.y - b.y));

    const linhasDir: Array<{ y: number; text: string }> = [];
    for (const it of rightItems) {
      const ultima = linhasDir[linhasDir.length - 1];
      if (ultima && Math.abs(ultima.y - it.y) <= 3.0) {
        ultima.text = `${ultima.text} ${it.str}`.replace(/\s+/g, ' ').trim();
      } else {
        linhasDir.push({ y: it.y, text: it.str });
      }
    }

    const observacoes: Array<{ numero: string; texto: string }> = [];
    for (const linha of linhasDir) {
      const m = linha.text.match(/^(\d{1,2})\s*[-.]\s*(.+)$/);
      if (m) {
        observacoes.push({
          numero: m[1].padStart(2, '0'),
          texto: linha.text,
        });
      } else if (
        observacoes.length > 0 &&
        !/^(BRUNO|AFONSO|ISADORA|Cap PM|1[º°] Ten|Sd PM Aux|OBSERVA)/i.test(linha.text)
      ) {
        observacoes[observacoes.length - 1].texto += ` ${linha.text}`;
      }
    }

    for (const obs of observacoes) {
      const norm = obs.texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

      // 1. Adidos externos fixos (EM/P2, EM/P4, EM/SetCor, CPRv)
      if (
        (norm.includes('adido ao') ||
          norm.includes('adida ao') ||
          norm.includes('disposicao do em')) &&
        (norm.includes('em/p2') ||
          norm.includes('em/p4') ||
          norm.includes('em/setcor') ||
          norm.includes('cprv'))
      ) {
        const pms = extrairPoliciaisTexto(obs.texto);
        for (const pm of pms) {
          adidosExternos.push(pm);
        }
        continue;
      }

      // 2. Trocas e Inversões de Serviço
      if (norm.includes('troca') || norm.includes('inverte')) {
        const pms = extrairPoliciaisTexto(obs.texto);
        if (pms.length >= 2) {
          const idxComp = norm.indexOf('compensac');
          const parteTroca = idxComp >= 0 ? obs.texto.slice(0, idxComp) : obs.texto;
          const parteComp = idxComp >= 0 ? obs.texto.slice(idxComp) : '';

          const datasTrocaIso = extrairDatasTexto(parteTroca, anoDocumento);
          const datasComp = parteComp ? extrairDatasTexto(parteComp, anoDocumento) : [];
          const dataCompensacaoIso = datasComp[0] || undefined;

          if (datasTrocaIso.length > 0 || dataCompensacaoIso) {
            trocasEInversoes.push({
              numeroObs: obs.numero,
              textoOriginal: obs.texto,
              tipo: norm.includes('inverte') ? 'INVERSAO' : 'TROCA',
              pmA: pms[0],
              pmB: pms[1],
              datasTrocaIso,
              dataCompensacaoIso,
            });
          }
        }
        continue;
      }

      // 3. Missões Extras (Motorista de Oficial, ENEM, Campeonato Desportivo, CCO AutoBan especial ou qualquer obs com horário)
      const horarioObs = extrairIntervaloHorario(obs.texto);
      if (
        norm.includes('motorista') ||
        norm.includes('enem') ||
        norm.includes('campeonato') ||
        norm.includes('escolta') ||
        norm.includes('cco autoban') ||
        (horarioObs && (norm.includes('cumpre') || norm.includes('escala') || norm.includes('turno')))
      ) {
        const pms = extrairPoliciaisTexto(obs.texto);
        const datas = extrairDatasTexto(obs.texto, anoDocumento).sort();
        if (pms.length > 0 && datas.length > 0) {
          const codigoSugerido: 0 | 1 | 2 | 3 = horarioObs
            ? calcularCodigoPorHoras(horarioObs.duracaoHoras)
            : norm.includes('enem')
            ? 2
            : 1;
          let obsResumo = 'MISSÃO EXTRA';
          if (norm.includes('motorista')) obsResumo = 'MOTORISTA OFICIAL';
          else if (norm.includes('enem')) obsResumo = 'ESCOLTA ENEM';
          else if (norm.includes('campeonato')) obsResumo = 'CAMPEONATO DESPORTIVO PM';

          missoesExtras.push({
            numeroObs: obs.numero,
            textoOriginal: obs.texto,
            policiais: pms,
            dataInicioIso: datas[0],
            dataTerminoIso: datas[datas.length - 1],
            codigoSugerido,
            observacao: obsResumo,
          });
        }
      }
    }
  }

  return {
    arquivoNome: fileName,
    opm: opm || undefined,
    numeroEscala,
    periodoInicioIso: datasSemanaIso[0] || '',
    periodoFimIso: datasSemanaIso[datasSemanaIso.length - 1] || '',
    datasSemanaIso,
    alocacoesPagina1,
    afastamentosPagina2,
    trocasEInversoes,
    missoesExtras,
    adidosExternos,
  };
}
