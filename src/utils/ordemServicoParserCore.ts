import type {
  AlteracaoDiaOS,
  AvaliacaoItemOS,
  CodigoFrequencia,
  ImpactoPolicialOS,
  LinhaFrequenciaMensal,
  OrdemServicoItem,
  OrdemServicoTipoEvento,
  PolicialRefOS,
  ResultadoExtracaoPdf,
  StatusAprovacaoOS,
} from '../types/frequencia';
import {
  calcularTotaisLinha,
  chaveReSemZeros,
  diasNoMes,
  formatarDataBr,
  formatarDataCurtaObs,
  formatarPeriodoCurtoObs,
  formatarReLimpo,
  isFimDeSemana,
  normalizarPatente,
  normalizarReBase,
  parseIsoDate,
} from './frequenciaEngine';
import type { PdfPageLayout, PdfTextItem } from './pdfEscalaParserCore';

const MES_MAP: Record<string, number> = {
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

function normStr(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normNome(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9\s]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

function formatarIso(ano: number, mes: number, dia: number): string {
  if (ano < 2000 || ano > 2100 || mes < 1 || mes > 12 || dia < 1 || dia > 31) return '';
  const dt = new Date(ano, mes - 1, dia);
  if (dt.getFullYear() !== ano || dt.getMonth() !== mes - 1 || dt.getDate() !== dia) return '';
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function adicionarDiasIso(iso: string, offsetDias: number): string {
  const p = parseIsoDate(iso);
  if (!p) return iso;
  const dt = new Date(p.ano, p.mes - 1, p.dia + offsetDias);
  return formatarIso(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

function expandirIntervaloIso(inicioIso: string, qtdDias: number): string[] {
  const dias: string[] = [];
  const total = Math.max(1, Math.min(60, qtdDias));
  for (let i = 0; i < total; i++) {
    const d = adicionarDiasIso(inicioIso, i);
    if (d) dias.push(d);
  }
  return dias;
}

function hashTextoCurto(texto: string): string {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/**
 * Reconstrói cada linha do PDF respeitando espaços reais entre fragmentos
 * (evita quebras de kerning como "1" + "9MAI26" ou "252131" + "-" + "8")
 * e recoloca sobrescritos isolados ("º", "°", "ª") na linha imediatamente abaixo.
 */
function reconstruirLinhasPagina(page: PdfPageLayout, tolY = 4): Array<{ y: number; text: string; items: PdfTextItem[] }> {
  const sorted = [...page.items].sort((a, b) =>
    Math.abs(a.y - b.y) <= tolY ? a.x - b.x : a.y - b.y
  );
  const rows: Array<{ y: number; items: PdfTextItem[] }> = [];
  for (const item of sorted) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(last.y - item.y) <= tolY) {
      last.items.push(item);
    } else {
      rows.push({ y: item.y, items: [item] });
    }
  }

  // Mescla linhas compostas apenas por sobrescritos ordinais ("º", "°", "ª") com a linha logo abaixo
  const mergedRows: Array<{ y: number; items: PdfTextItem[] }> = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const somenteOrdinal = row.items.every((it) => /^[º°ª]+$/.test(it.str.trim()));
    const next = rows[i + 1];
    if (somenteOrdinal && next && Math.abs(next.y - row.y) <= 10) {
      next.items.push(...row.items);
      continue;
    }
    mergedRows.push(row);
  }

  return mergedRows.map((row) => {
    row.items.sort((a, b) => a.x - b.x);
    let text = '';
    for (let i = 0; i < row.items.length; i++) {
      const curr = row.items[i];
      if (i === 0) {
        text = curr.str;
        continue;
      }
      const prev = row.items[i - 1];
      const gap = curr.x - (prev.x + prev.w);
      const colarSemEspaco =
        gap < 1.8 ||
        curr.str === '-' ||
        curr.str === '–' ||
        /^[º°ª]$/.test(curr.str) ||
        prev.str.endsWith('-') ||
        prev.str.endsWith('–') ||
        curr.str.startsWith(',') ||
        curr.str.startsWith(';') ||
        curr.str.startsWith('.');
      text += colarSemEspaco ? curr.str : ` ${curr.str}`;
    }
    return { y: row.y, text: text.replace(/\s+/g, ' ').trim(), items: row.items };
  });
}

function limparTextoNormalizado(texto: string): string {
  return texto
    // Normaliza RE com ponto, barra, travessão ou espaços internos: "116.778-2", "116778 — 2", "170 691-8" -> "170691-8"
    .replace(/\b(\d{2,3})\.(\d{3})\s*[-–—\/]\s*([\dA-Za-z])\b/g, '$1$2-$3')
    .replace(/\b(\d{5,6})\s*[-–—\/]\s*([\dA-Za-z])\b/g, '$1-$2')
    .replace(/\b(\d{2,4})\s+(\d{2,4})\s*[-–—\/]\s*([\dA-Za-z])\b/g, (full, a: string, b: string, c: string) =>
      a.length + b.length === 5 || a.length + b.length === 6 ? `${a}${b}-${c}` : full
    )
    // Corrige colagens de texto justificado em PDFs do Word
    .replace(/\b([123])\s+([º°ª])\s*(Sgt|Ten)/gi, '$1$2 $3')
    .replace(/\b([123][º°ª])(Sgt|Ten)/gi, '$1 $2')
    .replace(/\b(Sgt|Cb|Sd|Ten|Subten|Cap|Maj|Cel)\.?PM\b/gi, '$1 PM')
    .replace(/\b(PM|Sgt|Cb|Sd|Ten|Subten|Cap|Maj|Cel)(\d{5,6}-[\dA-Za-z])\b/gi, '$1 $2')
    .replace(/\b(\d{5,6}-[\dA-Za-z])([A-ZÀ-Ý][a-zà-ÿ])/g, '$1 $2')
    // Corrige quebra de kerning em quantidades de 2 dígitos: "0 2 (dois) dias", "1 5 (quinze) dias"
    .replace(/\b(\d)\s+(\d)\s*\(([a-zà-ÿ\s-]+)\)\s*(dia\s*\(s\)|dias?)\b/gi, '$1$2 ($3) $4')
    .replace(/\b(\d{1,2})\s*\(([a-zà-ÿ\s-]+)\)\s*(dia\s*\(s\)|dias?)\b/gi, '$1 ($2) $3')
    .replace(/\bEm(\d{1,2}[A-Z]{3}\d{2})/gi, 'Em $1')
    // Corrige quebra de kerning em datas precedidas por preposição ("Em 1 9MAI26", "a contar de 2 5MAI26")
    .replace(
      /\b(Em|de|do|da|dia|dias|a|à|ate|até|no|nos)\s+(\d)\s+(\d\s*(?:JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\d{0,4})\b/gi,
      '$1 $2$3'
    )
    .replace(/\bcumpre\s+m\b/gi, 'cumprem')
    .replace(/\s+/g, ' ')
    .trim();
}

function expandirEntreDatasIso(inicioIso: string, fimIso: string): string[] {
  const p1 = parseIsoDate(inicioIso);
  const p2 = parseIsoDate(fimIso);
  if (!p1 || !p2) return [];
  const d1 = new Date(p1.ano, p1.mes - 1, p1.dia);
  const d2 = new Date(p2.ano, p2.mes - 1, p2.dia);
  const diffDias = Math.round((d2.getTime() - d1.getTime()) / 86400000);
  if (diffDias < 0 || diffDias > 60) return [];
  return expandirIntervaloIso(inicioIso, diffDias + 1);
}

function extrairDatasDoTexto(texto: string, anoPadrao: number): string[] {
  const encontradas: string[] = [];
  const add = (iso: string) => {
    if (iso && !encontradas.includes(iso)) encontradas.push(iso);
  };

  let m: RegExpExecArray | null;

  // 0. Listas múltiplas compartilhando mês: "25, 26 e 27MAI26" ou "25, 26, 27 e 28MAI26"
  const reListaMes =
    /\b((?:\d{1,2}\s*,\s*)+\d{1,2})\s+e\s+(\d{1,2})\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\s*(\d{2,4})?\b/gi;
  while ((m = reListaMes.exec(texto)) !== null) {
    const mes = MES_MAP[m[3].toUpperCase()];
    let ano = m[4] ? parseInt(m[4], 10) : anoPadrao;
    if (ano < 100) ano += 2000;
    if (mes) {
      const diasIni = m[1]
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      for (const d of diasIni) add(formatarIso(ano, mes, d));
      add(formatarIso(ano, mes, parseInt(m[2], 10)));
    }
  }

  // 1. Pares compartilhando mês: "28 e 29ABR26", "07 e 08MAI26", "29 e 30MAI26"
  const rePar = /\b(\d{1,2})\s+e\s+(\d{1,2})\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\s*(\d{2,4})?\b/gi;
  while ((m = rePar.exec(texto)) !== null) {
    const d1 = parseInt(m[1], 10);
    const d2 = parseInt(m[2], 10);
    const mes = MES_MAP[m[3].toUpperCase()];
    let ano = m[4] ? parseInt(m[4], 10) : anoPadrao;
    if (ano < 100) ano += 2000;
    if (mes) {
      add(formatarIso(ano, mes, d1));
      add(formatarIso(ano, mes, d2));
    }
  }

  // 2A. Intervalos completos DDMMM(AA) a DDMMM(AA): "25MAI26 a 29MAI26", "30MAI26 a 02JUN26"
  const reRangeCompleto =
    /\b(\d{1,2})\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\s*(\d{2,4})?\s*(?:a|à|ate|até|-|–)\s*(\d{1,2})\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\s*(\d{2,4})?\b/gi;
  while ((m = reRangeCompleto.exec(texto)) !== null) {
    const d1 = parseInt(m[1], 10);
    const mes1 = MES_MAP[m[2].toUpperCase()];
    const d2 = parseInt(m[4], 10);
    const mes2 = MES_MAP[m[5].toUpperCase()];
    let ano2 = m[6] ? parseInt(m[6], 10) : m[3] ? parseInt(m[3], 10) : anoPadrao;
    let ano1 = m[3] ? parseInt(m[3], 10) : ano2;
    if (ano1 < 100) ano1 += 2000;
    if (ano2 < 100) ano2 += 2000;
    if (mes1 && mes2) {
      const iso1 = formatarIso(ano1, mes1, d1);
      const iso2 = formatarIso(ano2, mes2, d2);
      for (const iso of expandirEntreDatasIso(iso1, iso2)) add(iso);
    }
  }

  // 2B. Intervalos curtos: "07 a 09MAI26", "07 à 09MAI26"
  const reRange = /\b(\d{1,2})\s*(?:a|à|às|ate|até)\s*(\d{1,2})\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\s*(\d{2,4})?\b/gi;
  while ((m = reRange.exec(texto)) !== null) {
    const d1 = parseInt(m[1], 10);
    const d2 = parseInt(m[2], 10);
    const mes = MES_MAP[m[3].toUpperCase()];
    let ano = m[4] ? parseInt(m[4], 10) : anoPadrao;
    if (ano < 100) ano += 2000;
    if (mes && d2 >= d1 && d2 - d1 <= 31) {
      for (let d = d1; d <= d2; d++) {
        add(formatarIso(ano, mes, d));
      }
    }
  }

  // 2C. Intervalos com barra: "25/05/2026 a 29/05/2026" ou "25/05 a 29/05"
  const reRangeBarra =
    /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s*(?:a|à|ate|até|-|–)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/gi;
  while ((m = reRangeBarra.exec(texto)) !== null) {
    const d1 = parseInt(m[1], 10);
    const mes1 = parseInt(m[2], 10);
    const d2 = parseInt(m[4], 10);
    const mes2 = parseInt(m[5], 10);
    let ano2 = m[6] ? parseInt(m[6], 10) : m[3] ? parseInt(m[3], 10) : anoPadrao;
    let ano1 = m[3] ? parseInt(m[3], 10) : ano2;
    if (ano1 < 100) ano1 += 2000;
    if (ano2 < 100) ano2 += 2000;
    const iso1 = formatarIso(ano1, mes1, d1);
    const iso2 = formatarIso(ano2, mes2, d2);
    for (const iso of expandirEntreDatasIso(iso1, iso2)) add(iso);
  }

  // 3. Data militar com hora embutida: "290545MAI26" (DD + HHMM + MMM + AA)
  const reMilitar = /\b(\d{2})(\d{4})(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)(\d{2,4})?\b/gi;
  while ((m = reMilitar.exec(texto)) !== null) {
    const d = parseInt(m[1], 10);
    const mes = MES_MAP[m[3].toUpperCase()];
    let ano = m[4] ? parseInt(m[4], 10) : anoPadrao;
    if (ano < 100) ano += 2000;
    if (mes && d >= 1 && d <= 31) {
      add(formatarIso(ano, mes, d));
    }
  }

  // 4. Data padrão DDMMMAA ou DDMMM
  const rePadrao = /\b(\d{1,2})\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\s*(\d{2,4})?\b/gi;
  while ((m = rePadrao.exec(texto)) !== null) {
    const d = parseInt(m[1], 10);
    const mes = MES_MAP[m[2].toUpperCase()];
    let ano = m[3] ? parseInt(m[3], 10) : anoPadrao;
    if (ano < 100) ano += 2000;
    if (mes && d >= 1 && d <= 31) {
      add(formatarIso(ano, mes, d));
    }
  }

  // 5. DD/MM/YYYY, DD/MM/AA, DD.MM.YYYY ou DD-MM-YYYY
  const reBarra = /\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})\b/g;
  while ((m = reBarra.exec(texto)) !== null) {
    const d = parseInt(m[1], 10);
    const mes = parseInt(m[2], 10);
    let ano = parseInt(m[3], 10);
    if (ano < 100) ano += 2000;
    add(formatarIso(ano, mes, d));
  }

  // 6. DD/MM sem ano quando precedido por marcador de data ("em 25/05", "dia 25/05", "a contar de 25/05")
  const reBarraCurta = /\b(?:em|dia|dias|contar\s+de|partir\s+de|ate|até)\s+(\d{1,2})\/(\d{1,2})\b(?!\/)/gi;
  while ((m = reBarraCurta.exec(texto)) !== null) {
    const d = parseInt(m[1], 10);
    const mes = parseInt(m[2], 10);
    if (mes >= 1 && mes <= 12 && d >= 1 && d <= 31) {
      add(formatarIso(anoPadrao, mes, d));
    }
  }

  // 7. Data por extenso ("25 de maio de 2026", "25 de maio")
  const MES_EXTENSO: Record<string, number> = {
    janeiro: 1,
    fevereiro: 2,
    marco: 3,
    abril: 4,
    maio: 5,
    junho: 6,
    julho: 7,
    agosto: 8,
    setembro: 9,
    outubro: 10,
    novembro: 11,
    dezembro: 12,
  };
  const normTextoData = normStr(texto);
  const reExtenso =
    /\b(\d{1,2})\s+de\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+de\s+(\d{2,4}))?\b/gi;
  while ((m = reExtenso.exec(normTextoData)) !== null) {
    const d = parseInt(m[1], 10);
    const mes = MES_EXTENSO[m[2].toLowerCase()];
    let ano = m[3] ? parseInt(m[3], 10) : anoPadrao;
    if (ano < 100) ano += 2000;
    if (mes) add(formatarIso(ano, mes, d));
  }

  return encontradas;
}

function extrairHorarioECodigo(texto: string): {
  horarioTexto?: string;
  codigo?: CodigoFrequencia;
} {
  const reHorario =
    /(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*(?:min)?\s*(?:às|as|ás|a|-|–|x|×)\s*(\d{1,2})(?:\s*(?:h|:)\s*(\d{2})?\s*(?:min)?)?\b/i;
  let m = texto.match(reHorario);
  let h1: number;
  let m1: number;
  let h2: number;
  let m2: number;

  if (m) {
    h1 = parseInt(m[1], 10);
    m1 = m[2] ? parseInt(m[2], 10) : 0;
    h2 = parseInt(m[3], 10);
    m2 = m[4] ? parseInt(m[4], 10) : 0;
  } else {
    // Formato militar 4 dígitos: "das 0545 às 1800" ou "0600 as 1800" ou "0700x1800"
    const reMil = /\b([012]\d)([0-5]\d)\s*(?:h|hs|hrs)?\s*(?:às|as|ás|a|-|–|x|×)\s*([012]\d)([0-5]\d)\s*(?:h|hs|hrs)?\b/i;
    m = texto.match(reMil);
    if (!m) {
      if (/\bmeio\s+expediente\b/i.test(texto)) {
        return { horarioTexto: 'MEIO EXPEDIENTE (<8h)', codigo: '0' };
      }
      return {};
    }
    h1 = parseInt(m[1], 10);
    m1 = parseInt(m[2], 10);
    h2 = parseInt(m[3], 10);
    m2 = parseInt(m[4], 10);
  }

  if (h1 > 24 || h2 > 24 || m1 >= 60 || m2 >= 60) return {};

  const startMin = h1 * 60 + m1;
  let endMin = h2 * 60 + m2;
  if (endMin <= startMin) endMin += 24 * 60;
  const horas = (endMin - startMin) / 60;
  let codigo: CodigoFrequencia = '1';
  if (horas < 8) codigo = '0';
  else if (horas < 12) codigo = '1';
  else if (horas < 18) codigo = '2';
  else codigo = '3';

  return {
    horarioTexto: m[0].replace(/\s+/g, ' ').trim(),
    codigo,
  };
}

const PALAVRAS_NUMEROS_DIAS: Record<string, number> = {
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
  treze: 13,
  quatorze: 14,
  catorze: 14,
  quinze: 15,
  dezesseis: 16,
  dezessete: 17,
  dezoito: 18,
  dezenove: 19,
  vinte: 20,
  trinta: 30,
  quarenta: 40,
  cinquenta: 50,
  sessenta: 60,
};

/**
 * Extrai a quantidade explícita de dias mencionada na OS:
 * - "02 (dois) dias", "02(dois) dias", "02 - (dois) dias", "05 dias", "03 dia(s)"
 * - "dois (02) dias", "três (3) dias" (extenso antes do número entre parênteses)
 * - "dois dias", "cinco dias", "vinte e cinco dias" (somente por extenso)
 * Retorna null quando não houver quantidade explícita no texto.
 */
function extrairQuantidadeDiasExplicita(texto: string): number | null {
  const textoLimpo = limparTextoNormalizado(texto);

  // 1. Número em dígitos seguido de opcional "(extenso)" e "dia(s)" / "dias"
  const mDig = textoLimpo.match(
    /\b(\d{1,2})\s*(?:[-–]\s*)?(?:\([^)]{1,40}\)\s*)?(?:[-–]\s*)?(?:dia\s*\(s\)|dias?)\b/i
  );
  if (mDig) {
    const n = parseInt(mDig[1], 10);
    if (n >= 1 && n <= 60) return n;
  }

  // 2. Extenso seguido de "(02)" ou "(2)" e "dias" (ex.: "dois (02) dias", "três (3) dias")
  const norm = normStr(textoLimpo);
  const mExtComDig = norm.match(
    /\b(?:[a-z]+(?:\s+e\s+[a-z]+)?)\s*\(\s*(\d{1,2})\s*\)\s*(?:dia\s*\(s\)|dias?)\b/i
  );
  if (mExtComDig) {
    const n = parseInt(mExtComDig[1], 10);
    if (n >= 1 && n <= 60) return n;
  }

  // 3. Composto por extenso ("vinte e um dias", "trinta e dois dias")
  const mComp = norm.match(
    /\b(vinte|trinta|quarenta|cinquenta)\s+e\s+(um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove)\s+(?:dia\s*\(s\)|dias?)\b/i
  );
  if (mComp) {
    const n =
      (PALAVRAS_NUMEROS_DIAS[mComp[1].toLowerCase()] || 0) +
      (PALAVRAS_NUMEROS_DIAS[mComp[2].toLowerCase()] || 0);
    if (n >= 1 && n <= 60) return n;
  }

  // 4. Número simples escrito somente por extenso ("por cinco dias", "fica dois dias")
  const mExt = norm.match(
    /\b(um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|sessenta)\s+(?:dia\s*\(s\)|dias?)\b/i
  );
  if (mExt) {
    const n = PALAVRAS_NUMEROS_DIAS[mExt[1].toLowerCase()];
    if (n >= 1 && n <= 60) return n;
  }

  return null;
}

/**
 * Localiza a data explicitamente marcada como início ("a contar de ...", "a partir de ...", "com início em ...").
 */
function extrairDataInicioAContarDe(texto: string, anoPadrao: number): string | null {
  const m = texto.match(
    /\b(?:a\s+contar\s+d[eo](?:\s+dia)?|a\s+partir\s+d[eo](?:\s+dia)?|com\s+in[ií]cio\s+(?:em|no\s+dia)|iniciando(?:-se)?\s+(?:em|no\s+dia))\s+([^,;.\n]{4,35})/i
  );
  if (!m) return null;
  const datas = extrairDatasDoTexto(m[1], anoPadrao);
  return datas[0] || null;
}

/**
 * Localiza uma data de término separada no texto ("até 28MAI26", "com término em 28/05/2026").
 */
function extrairDataTerminoExplicita(texto: string, anoPadrao: number): string | null {
  const m = texto.match(
    /\b(?:at[eé](?:\s+o\s+dia)?|com\s+t[eé]rmino\s+(?:em|no\s+dia)|findando(?:-se)?\s+(?:em|no\s+dia))\s+([^,;.\n]{4,35})/i
  );
  if (!m) return null;
  const datas = extrairDatasDoTexto(m[1], anoPadrao);
  return datas[0] || null;
}

/**
 * Resolve todas as datas de um evento de OS respeitando fielmente:
 * 1) Quantidade explícita de dias ("02 (dois) dias a contar de 25MAI26" -> 25/05 e 26/05)
 * 2) Intervalo explícito início..término ("a contar de 25MAI26 ... até 28MAI26" -> 25, 26, 27, 28/05)
 * 3) Lista/intervalo de datas já extraído do texto.
 */
function resolverDatasPeriodoOS(
  texto: string,
  datasExtraidas: string[],
  anoPadrao: number
): string[] {
  const dataInicioMarcada = extrairDataInicioAContarDe(texto, anoPadrao);
  const dataInicio = dataInicioMarcada || datasExtraidas[0];
  if (!dataInicio) return [];

  const qtdExplicita = extrairQuantidadeDiasExplicita(texto);
  if (qtdExplicita !== null) {
    // Se não há "a contar de" / "a partir de" e o texto já listou exatamente a mesma quantidade de datas (ex.: "Em 10 e 15MAI26, frui 02 dias"), preserva as datas explícitas
    if (!dataInicioMarcada && datasExtraidas.length === qtdExplicita) {
      return Array.from(new Set(datasExtraidas)).sort();
    }
    return expandirIntervaloIso(dataInicio, qtdExplicita);
  }

  const dataFimMarcada = extrairDataTerminoExplicita(texto, anoPadrao);
  if (dataFimMarcada && dataFimMarcada >= dataInicio) {
    const expandido = expandirEntreDatasIso(dataInicio, dataFimMarcada);
    if (expandido.length > 0) return expandido;
  }

  return Array.from(new Set(datasExtraidas)).sort();
}

const STOP_PALAVRAS_NOME = new Set([
  'FICA',
  'FICAM',
  'FICANDO',
  'FRUI',
  'FRUEM',
  'CUMPRE',
  'CUMPREM',
  'TROCA',
  'TROCAM',
  'INVERTE',
  'INVERTEM',
  'PERMUTA',
  'FOLGA',
  'FOLGAM',
  'COMPOE',
  'COMPOEM',
  'DEVERA',
  'DEVERAO',
  'ASSUME',
  'ASSUMEM',
  'TRABALHA',
  'TRABALHAM',
  'REALIZA',
  'REALIZAM',
  'JUNTAMENTE',
  'PARA',
  'NO',
  'NA',
  'NOS',
  'NAS',
  'EM',
  'DAS',
  'DOS',
  'DEVIDO',
  'COMO',
  'DO',
  'DA',
  'COM',
  'POR',
  'AO',
  'AOS',
  'A',
  'O',
  'E',
  'OU',
  'QUE',
  'SERA',
  'ESTA',
  'ESTAO',
  'SUBSTITUICAO',
  'COMPENSACAO',
  'HORARIO',
  'ESCALA',
  'SERVICO',
  'EQUIPE',
  'EQUIPES',
  'OPERACAO',
  'DISPENSADO',
  'DISPENSADA',
  'DISPENSADOS',
  'EXCLUIDO',
  'EXCLUIDA',
  'ADIDO',
  'ADIDA',
  'MOTORISTA',
  'CONVALESCENCA',
  'CONVALESCENCIA',
  'CONVAL',
  'ATESTADO',
  'MEDICA',
  'MEDICO',
  'FERIAS',
  'LUTO',
  'CCO',
  'TOR',
  'BOP',
  'AUX',
  'ADM',
  'CMT',
  'PM',
  'FEM',
  'MASC',
  'RE',
]);

function limparNomeGuerra(bruto: string): string {
  const tokens = (bruto || '')
    .replace(/^[\s\-–—\/:,;.()]+/, '')
    .replace(/[,;:.()\/–—]/g, ' ')
    .replace(/\s+-\s+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

  const validos: string[] = [];
  for (const tok of tokens) {
    const n = normNome(tok);
    if (!n) break;
    // Para antes de patentes/REs ou verbos de ação
    if (
      STOP_PALAVRAS_NOME.has(n) ||
      /^\d/.test(n) ||
      /^(?:SD|SDS|CB|CBS|SGT|SGTS|SUBTEN|ST|TEN|TENS|CAP|MAJ|CEL|PM|FEM|MASC|1CL|2CL)$/.test(n)
    ) {
      break;
    }
    // Palavra totalmente minúscula (exceto conectores "de/da/do" quando já há 1 palavra) encerra o nome
    if (tok === tok.toLowerCase()) {
      if (validos.length > 0 && /^(?:de|da|do|dos|das)$/.test(tok)) {
        validos.push(tok);
        continue;
      }
      break;
    }
    validos.push(tok);
    if (validos.length >= 4) break;
  }

  while (
    validos.length > 0 &&
    /^(?:de|da|do|dos|das)$/i.test(validos[validos.length - 1])
  ) {
    validos.pop();
  }

  return validos.join(' ').trim();
}

/**
 * Extrai policiais (com RE, com RE avulso sem patente repetida, ou somente por Patente + Nome)
 * de um trecho de texto de OS.
 */
function extrairPoliciaisDoTrecho(trecho: string): PolicialRefOS[] {
  const encontrados: PolicialRefOS[] = [];
  const chavesVistas = new Set<string>();
  const resVistos = new Set<string>();

  const PATENTE_PART =
    '(?:(?:1|2|3)\\s*[º°ªo\\.]?\\s*(?:Ten[\\s\\-]*Cel|Ten\\.?|Tens\\.?|Sgt\\.?|Sgts\\.?)|Ten[\\s\\-]*Cel\\.?|Cel\\.?|Maj\\.?|Cap\\.?|Asp\\.?(?:\\s*Of\\.?)?|Sub[\\s\\-]*Ten\\.?|Subten\\.?|ST|Sgts?\\.?|Cbs?\\.?|Sds?\\.?)(?:\\s+PM)?(?:\\s+Fem\\.?)?(?:\\s+(?:1|2)[ªº°]?\\s*Cl\\.?)?';

  const intervalosUsados: Array<[number, number]> = [];
  const jaNoIntervalo = (pos: number) =>
    intervalosUsados.some(([a, b]) => pos >= a - 2 && pos <= b + 2);

  // 1. Patente + (opcional "RE"/"nº") + RE (com ou sem dígito verificador)
  const reComRe = new RegExp(
    `\\b(${PATENTE_PART})(?:\\s+(?:R\\.?E\\.?|n[º°]))?\\s+(\\d{5,6}-[\\dA-Za-z]|\\d{6})(?!\\d)`,
    'gi'
  );
  const matchesComRe: Array<{
    start: number;
    end: number;
    postoGrad: string;
    reLimpo: string;
    reBase: string;
  }> = [];

  let m: RegExpExecArray | null;
  while ((m = reComRe.exec(trecho)) !== null) {
    const postoGrad = normalizarPatente(m[1].replace(/\./g, ''));
    const reRaw = m[2];
    const reLimpo = reRaw.includes('-') ? formatarReLimpo(reRaw) : reRaw;
    const reBase = normalizarReBase(reLimpo);
    if (!reBase) continue;
    matchesComRe.push({
      start: m.index,
      end: m.index + m[0].length,
      postoGrad,
      reLimpo,
      reBase,
    });
  }

  for (let i = 0; i < matchesComRe.length; i++) {
    const curr = matchesComRe[i];
    const nextStart = i + 1 < matchesComRe.length ? matchesComRe[i + 1].start : trecho.length;
    const trechoAposRe = trecho.slice(curr.end, nextStart);
    // Tolera separador ", " logo após o RE apenas se antes da primeira vírgula não houver nada (ex.: "116778-2, Ismael")
    const partesSep = trechoAposRe.split(/[;\n]/)[0] || '';
    const antesVirgula = partesSep.split(',')[0] || '';
    const candidatoNome =
      antesVirgula.replace(/[\s\-–—\/]/g, '').length > 0
        ? antesVirgula
        : partesSep.replace(/^[\s,]+/, '').split(',')[0] || '';
    const nome = limparNomeGuerra(candidatoNome);
    const nomeEndOffset = nome
      ? Math.max(0, trechoAposRe.indexOf(nome) + nome.length)
      : 0;

    intervalosUsados.push([curr.start, curr.end + nomeEndOffset]);

    const chave = `${curr.reBase}|${normNome(nome)}`;
    if (!chavesVistas.has(chave)) {
      chavesVistas.add(chave);
      resVistos.add(curr.reBase);
      encontrados.push({
        postoGrad: curr.postoGrad,
        re: curr.reLimpo,
        reBase: curr.reBase,
        nome,
      });
    }
  }

  // 2. RE avulso sem patente repetida na frente (ex.: "os Sgts PM 116778-2 Ismael e 157911-8 Pimentel")
  const reAvulso = /\b(\d{5,6}-[\dA-Za-z])\b/g;
  const matchesAvulsos: Array<{ start: number; end: number; reLimpo: string; reBase: string }> = [];
  while ((m = reAvulso.exec(trecho)) !== null) {
    if (jaNoIntervalo(m.index)) continue;
    const reLimpo = formatarReLimpo(m[1]);
    const reBase = normalizarReBase(reLimpo);
    if (!reBase) continue;
    matchesAvulsos.push({ start: m.index, end: m.index + m[0].length, reLimpo, reBase });
  }

  for (let i = 0; i < matchesAvulsos.length; i++) {
    const curr = matchesAvulsos[i];
    const nextStart =
      i + 1 < matchesAvulsos.length ? matchesAvulsos[i + 1].start : trecho.length;
    const trechoAposRe = trecho.slice(curr.end, nextStart);
    const antesSeparador = trechoAposRe.split(/[,;\n]/)[0] || '';
    const nome = limparNomeGuerra(antesSeparador);
    const nomeEndOffset = nome
      ? Math.max(0, trechoAposRe.indexOf(nome) + nome.length)
      : 0;

    intervalosUsados.push([curr.start, curr.end + nomeEndOffset]);

    const chave = `${curr.reBase}|${normNome(nome)}`;
    if (!chavesVistas.has(chave)) {
      chavesVistas.add(chave);
      resVistos.add(curr.reBase);
      encontrados.push({
        postoGrad: '',
        re: curr.reLimpo,
        reBase: curr.reBase,
        nome,
      });
    }
  }

  // 3. Policiais SEM RE (case-insensitive na patente; aceita Title Case e CAIXA ALTA, ex.: "1º SGT PM ISMAEL", "2º Sgt Amattuzzi")
  const reSemRe = new RegExp(
    `\\b(${PATENTE_PART})\\s+(?:[-–—]\\s*)?([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\\.\\-]*(?:\\s+[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\\.\\-]*){0,2})`,
    'gi'
  );

  while ((m = reSemRe.exec(trecho)) !== null) {
    const start = m.index;
    if (jaNoIntervalo(start)) continue;
    if (/^\d/.test(m[2])) continue;

    // Exige que o primeiro token do nome comece com maiúscula (evita capturar frases como "Sd PM cumpre escala")
    const primeiroToken = m[2].trim().split(/\s+/)[0] || '';
    if (!/^[A-ZÀ-Ý]/.test(primeiroToken)) continue;

    const postoGrad = normalizarPatente(m[1].replace(/\./g, ''));
    const nome = limparNomeGuerra(m[2]);
    if (!nome || nome.length < 2) continue;

    const chave = `|${normNome(nome)}`;
    const jaTemMesmoNomeComRe = encontrados.some(
      (e) => e.nome && normNome(e.nome) === normNome(nome)
    );
    if (!chavesVistas.has(chave) && !jaTemMesmoNomeComRe) {
      chavesVistas.add(chave);
      encontrados.push({ postoGrad, re: '', reBase: '', nome });
    }
  }

  return encontrados;
}

/**
 * Remove apenas o complemento secundário onde o PM citado não é o sujeito principal da alteração
 * (ex.: "compõe equipe com o Sd PM X", "como motorista do 2º Ten PM X", "em substituição a Sd PM X"),
 * parando antes de conectores que introduzem outro sujeito ("e o Sd PM Y") para nunca engolir policiais.
 */
function extrairTrechoSujeitos(texto: string): string {
  // Para em pontuação OU antes de " e (o/a/os/as) <patente>" que introduz novo policial sujeito
  const stopBeforeNextSubject =
    '(?:(?!\\s+e\\s+(?:(?:o|a|os|as)\\s+)?(?:(?:1|2|3)\\s*[º°ª]?\\s*(?:Ten|Sgt)|Sub[\\s\\-]*Ten|Subten|ST|Cap|Maj|Cel|Cbs?|Sds?)\\b)[^,.;\\n])*';
  return texto
    .replace(new RegExp(`\\b(?:e\\s+)?comp[oõ]em?\\s+equipe\\s+com\\b${stopBeforeNextSubject}`, 'gi'), ' ')
    .replace(new RegExp(`\\bcomo\\s+motorista\\s+d[oa]\\b${stopBeforeNextSubject}`, 'gi'), ' ')
    .replace(new RegExp(`\\bem\\s+substitui[cç][aã]o\\s+[àao]+\\b${stopBeforeNextSubject}`, 'gi'), ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function classificarItemNumerado(params: {
  numeroItem: string;
  textoOriginal: string;
  osNumero: string;
  assunto: string;
  arquivoOrigem: string;
  anoPadrao: number;
}): OrdemServicoItem {
  const { numeroItem, osNumero, assunto, arquivoOrigem, anoPadrao } = params;
  const textoLimpo = limparTextoNormalizado(params.textoOriginal);
  const norm = normStr(textoLimpo);
  const id = `os_${hashTextoCurto(`${osNumero}|${numeroItem}|${textoLimpo}`)}`;

  const todasDatas = extrairDatasDoTexto(textoLimpo, anoPadrao);
  const { horarioTexto, codigo: codigoPorHorario } = extrairHorarioECodigo(textoLimpo);

  // 1. TROCA / PERMUTA DE SERVIÇO (prioridade máxima — alteração direta da escala de serviço)
  if (
    /\b(?:faz|realiza|efetua)?\s*troca(?:m|r)?\s+(?:de\s+|o\s+|a\s+|seu\s+|sua\s+)?(?:servi[cç]o|escala|plant[aã]o)\s+com\b|\bem\s+troca\s+(?:de\s+servi[cç]o\s+)?com\b|\bpermuta(?:m|r)?\s+(?:(?:de\s+|o\s+)?(?:servi[cç]o|escala)\s+)?com\b/i.test(
      textoLimpo
    )
  ) {
    const policiais = extrairPoliciaisDoTrecho(textoLimpo);
    const partesComp = textoLimpo.split(/\bcompensa[cç][aã]o\b/i);
    const datasPrincipalIso = extrairDatasDoTexto(partesComp[0] || textoLimpo, anoPadrao);
    const datasCompensacaoIso =
      partesComp.length > 1 ? extrairDatasDoTexto(partesComp.slice(1).join(' '), anoPadrao) : [];

    return {
      id,
      osNumero,
      assunto,
      arquivoOrigem,
      formatoOrigem: 'ALTERACAO',
      numeroItem,
      textoOriginal: textoLimpo,
      tipoEvento: 'TROCA',
      temImpactoPotencial: policiais.length >= 2 && datasPrincipalIso.length > 0,
      policiais,
      pmA: policiais[0],
      pmB: policiais[1],
      datasPrincipalIso,
      datasCompensacaoIso,
      observacaoCurta: 'TROCA DE SERVIÇO (OS)',
    };
  }

  // 2. INVERSÃO DE SERVIÇO
  if (/\binverte(?:m)?\s+(?:de\s+|o\s+)?servi[cç]o\s+com\b|\binvers[aã]o\s+de\s+servi[cç]o\b/i.test(textoLimpo)) {
    const policiais = extrairPoliciaisDoTrecho(textoLimpo);
    return {
      id,
      osNumero,
      assunto,
      arquivoOrigem,
      formatoOrigem: 'ALTERACAO',
      numeroItem,
      textoOriginal: textoLimpo,
      tipoEvento: 'INVERSAO',
      temImpactoPotencial: policiais.length >= 2 && todasDatas.length > 0,
      policiais,
      pmA: policiais[0],
      pmB: policiais[1],
      datasPrincipalIso: todasDatas,
      observacaoCurta: 'INVERSÃO DE SERVIÇO (OS)',
    };
  }

  // 3. CONVALESCENÇA MÉDICA / LTS / ATESTADO / AFASTAMENTO MÉDICO (avaliado ANTES de Adequação para nunca ser sequestrado por menção a substituto)
  const ehConval =
    /\bconvales?cen[cç]i?a\b|\bconval(?:es?c?)?(?:\.|\b)|\batestado\s+medic[oa]\b|\bafastamento\s+medic[oa]\b|\brepouso\s+medic[oa]\b/i.test(
      norm
    );
  const ehLts =
    /\blts\b|\blicenca\s+(?:para\s+tratamento\s+de\s+saude|medica|de\s+saude|saude)\b/i.test(norm);
  if (ehConval || ehLts) {
    const policiais = extrairPoliciaisDoTrecho(extrairTrechoSujeitos(textoLimpo));
    const datas = resolverDatasPeriodoOS(textoLimpo, todasDatas, anoPadrao);
    const codigoAf: CodigoFrequencia = ehLts && !ehConval ? 'LTS' : 'CV';
    const prefixoObs = codigoAf === 'LTS' ? 'LTS' : 'CONVAL';
    const obsCurta =
      datas.length > 0
        ? `${prefixoObs} ${formatarPeriodoCurtoObs(datas[0], datas[datas.length - 1])}`
        : codigoAf === 'LTS'
          ? 'LTS'
          : 'CONVALESCENÇA MÉDICA';

    return {
      id,
      osNumero,
      assunto,
      arquivoOrigem,
      formatoOrigem: 'ALTERACAO',
      numeroItem,
      textoOriginal: textoLimpo,
      tipoEvento: 'CONVALESCENCA',
      temImpactoPotencial: policiais.length > 0 && datas.length > 0,
      policiais,
      datasPrincipalIso: datas,
      codigoSugerido: codigoAf,
      destacarAmarelo: true,
      observacaoCurta: obsCurta,
    };
  }

  // 4. ADEQUAÇÃO / FOLGA EM UM DIA + CUMPRE EM OUTRO (ou CUMPRE EM UM DIA + DISPENSADO EM OUTRO)
  const temFolgaOuDispensa = /\b(?:folga|dispensad[oa]s?)\b/i.test(norm);
  const temCumpreEscala = /\bcumpre(?:m)?\s+(?:escala|servi[cç]o|hor[aá]rio)|dever[aá]\s+cumprir|assume\s+(?:o\s+)?servi[cç]o\b/i.test(norm);
  if (temFolgaOuDispensa && temCumpreEscala) {
    const policiais = extrairPoliciaisDoTrecho(extrairTrechoSujeitos(textoLimpo));
    // Divide o texto no conector entre a parte de folga/dispensa e a parte de cumprimento de serviço
    const idxDispensa = norm.search(/\bficando\s+dispensad[oa]|\be\s+folga\b|\bfolga\s+no\s+dia\b/);
    const idxCumpreDepois = norm.search(/\be\s+cumpre(?:m)?\b|\bcumprindo\s+(?:escala|servi[cç]o)/);

    let datasFolgaIso: string[] = [];
    let datasServicoIso: string[] = [];

    if (idxDispensa > 0) {
      // Padrão OS 029 #6: "Em 27MAI26 Rafaela cumpre escala..., ficando dispensada do serviço do 28MAI26"
      datasServicoIso = extrairDatasDoTexto(textoLimpo.slice(0, idxDispensa), anoPadrao);
      datasFolgaIso = extrairDatasDoTexto(textoLimpo.slice(idxDispensa), anoPadrao);
    } else if (idxCumpreDepois > 0) {
      // Padrão OS 025 #14: "Em 09MAI26 Mesquita folga para adequação de escala, e cumpre escala de serviço no dia 10MAI26"
      datasFolgaIso = extrairDatasDoTexto(textoLimpo.slice(0, idxCumpreDepois), anoPadrao);
      datasServicoIso = extrairDatasDoTexto(textoLimpo.slice(idxCumpreDepois), anoPadrao);
    } else if (todasDatas.length >= 2) {
      datasFolgaIso = [todasDatas[0]];
      datasServicoIso = [todasDatas[1]];
    }

    return {
      id,
      osNumero,
      assunto,
      arquivoOrigem,
      formatoOrigem: 'ALTERACAO',
      numeroItem,
      textoOriginal: textoLimpo,
      tipoEvento: 'ADEQUACAO_TROCA_DIA',
      temImpactoPotencial: policiais.length > 0 && (datasFolgaIso.length > 0 || datasServicoIso.length > 0),
      policiais,
      datasPrincipalIso: Array.from(new Set([...datasFolgaIso, ...datasServicoIso])).sort(),
      datasFolgaIso,
      datasServicoIso,
      codigoSugerido: codigoPorHorario,
      horarioTexto,
      observacaoCurta: 'ADEQUAÇÃO DE ESCALA (OS)',
    };
  }

  // 5. LUTO / NÚPCIAS / LICENÇA PATERNIDADE
  const ehLuto = /\bluto\b/i.test(norm);
  const ehNupcias = /\bnupcias?\b|\bgala\b/i.test(norm);
  const ehLicPatern = /\blicenca\s+paternidade\b/i.test(norm);
  if (ehLuto || ehNupcias || ehLicPatern) {
    const policiais = extrairPoliciaisDoTrecho(extrairTrechoSujeitos(textoLimpo));
    const datas = resolverDatasPeriodoOS(textoLimpo, todasDatas, anoPadrao);
    const labelBase = ehLuto ? 'LUTO' : ehNupcias ? 'NÚPCIAS' : 'LIC PATERNIDADE';
    const obsCurta =
      datas.length > 0
        ? `${labelBase} ${formatarPeriodoCurtoObs(datas[0], datas[datas.length - 1])}`
        : labelBase;
    return {
      id,
      osNumero,
      assunto,
      arquivoOrigem,
      formatoOrigem: 'ALTERACAO',
      numeroItem,
      textoOriginal: textoLimpo,
      tipoEvento: 'LUTO',
      temImpactoPotencial: policiais.length > 0 && datas.length > 0,
      policiais,
      datasPrincipalIso: datas,
      codigoSugerido: 'A',
      destacarAmarelo: true,
      observacaoCurta: obsCurta,
    };
  }

  // 6. DISPENSA DE SERVIÇO (DS)
  if (/\bdispensa\s+(?:de\s+servi[cç]o|recompensa)\b|\bds\b/i.test(norm)) {
    const policiais = extrairPoliciaisDoTrecho(extrairTrechoSujeitos(textoLimpo));
    const datas = resolverDatasPeriodoOS(textoLimpo, todasDatas, anoPadrao);
    const obsCurta =
      datas.length > 0
        ? `DS ${formatarPeriodoCurtoObs(datas[0], datas[datas.length - 1])}`
        : 'DS';
    return {
      id,
      osNumero,
      assunto,
      arquivoOrigem,
      formatoOrigem: 'ALTERACAO',
      numeroItem,
      textoOriginal: textoLimpo,
      tipoEvento: 'DS',
      temImpactoPotencial: policiais.length > 0 && datas.length > 0,
      policiais,
      datasPrincipalIso: datas,
      codigoSugerido: 'DS',
      destacarAmarelo: true,
      observacaoCurta: obsCurta,
    };
  }

  // 7. SOBRESTAMENTO DE FÉRIAS COM SERVIÇO (ex.: OS 029 #2)
  if (/\bsobrestad|\bsobrestamento\b/i.test(norm)) {
    const policiais = extrairPoliciaisDoTrecho(extrairTrechoSujeitos(textoLimpo));
    const datas = resolverDatasPeriodoOS(textoLimpo, todasDatas, anoPadrao);
    const obsCurta =
      datas.length > 0
        ? `SOBRESTAMENTO ${formatarPeriodoCurtoObs(datas[0], datas[datas.length - 1])}`
        : 'SOBRESTAMENTO DE FÉRIAS';
    return {
      id,
      osNumero,
      assunto,
      arquivoOrigem,
      formatoOrigem: 'ALTERACAO',
      numeroItem,
      textoOriginal: textoLimpo,
      tipoEvento: 'SOBRESTAMENTO_SERVICO',
      temImpactoPotencial: policiais.length > 0 && datas.length > 0,
      policiais,
      datasPrincipalIso: datas,
      codigoSugerido: codigoPorHorario || '1',
      horarioTexto,
      observacaoCurta: obsCurta,
    };
  }

  // 7.5 LICENÇA PRÊMIO (LP) OU FÉRIAS REGULAMENTARES EM OS (quando não é sobrestamento nem restrição médica)
  const ehRestricaoMedicaOs = /\brestric(?:ao|oes)\b/i.test(norm);
  const ehLicPremio =
    /\blicenca[\s\-]+premio\b/i.test(norm) ||
    (!ehRestricaoMedicaOs &&
      /\blp\b/i.test(norm) &&
      !/\blp\s*[-–\/]\s*[a-z]{2,3}\b/i.test(norm));
  const ehFeriasGozo =
    /\bferias\b/i.test(norm) &&
    /\b(?:frui|fruem|goz[ao]|entra|inicia|fica(?:m)?\s+(?:\d{1,2}|[a-z]+)\s*(?:\([^)]+\)\s*)?dias?\s+de\s+ferias)\b/i.test(
      norm
    );
  if (ehLicPremio || ehFeriasGozo) {
    const policiais = extrairPoliciaisDoTrecho(extrairTrechoSujeitos(textoLimpo));
    const datas = resolverDatasPeriodoOS(textoLimpo, todasDatas, anoPadrao);
    const codAf: CodigoFrequencia = ehLicPremio ? 'LP' : 'F';
    const obsCurta =
      datas.length > 0
        ? `${ehLicPremio ? 'LP' : 'FÉRIAS'} ${formatarPeriodoCurtoObs(datas[0], datas[datas.length - 1])}`
        : ehLicPremio
          ? 'LP'
          : 'FÉRIAS';
    return {
      id,
      osNumero,
      assunto,
      arquivoOrigem,
      formatoOrigem: 'ALTERACAO',
      numeroItem,
      textoOriginal: textoLimpo,
      tipoEvento: 'CONVALESCENCA',
      temImpactoPotencial: policiais.length > 0 && datas.length > 0,
      policiais,
      datasPrincipalIso: datas,
      codigoSugerido: codAf,
      destacarAmarelo: ehLicPremio,
      observacaoCurta: obsCurta,
    };
  }

  // 8. ADIDO / EXCLUÍDO DO EFETIVO / MOTORISTA DE OFICIAL A CONTAR DE (ex.: OS 024 #1, OS 028 #4, OS 029 #5)
  const ehAdido = /\badid[oa]\s+a[oa]?\b/i.test(norm);
  const ehExcluido = /\bexcluid[oa]\s+do\s+efetivo\b|\bexoneracao\b/i.test(norm);
  const ehMotoristaOficialContinuo =
    /\ba\s+contar\s+de\b/i.test(norm) && /\bmotorista\s+d[oa]\b/i.test(norm);
  if (ehAdido || ehExcluido || ehMotoristaOficialContinuo) {
    const policiais = extrairPoliciaisDoTrecho(extrairTrechoSujeitos(textoLimpo));
    let obsCurta = 'ALTERAÇÃO DE EFETIVO';
    const dtInicio = extrairDataInicioAContarDe(textoLimpo, anoPadrao) || todasDatas[0];
    const dtObs = dtInicio ? formatarDataCurtaObs(dtInicio) : '';
    if (ehExcluido) {
      obsCurta = dtObs ? `EXCLUÍDO DO EFETIVO A CONTAR DE ${dtObs}` : 'EXCLUÍDO DO EFETIVO';
    } else if (ehAdido) {
      const mDest = textoLimpo.match(/\badid[oa]\s+a[oa]?\s+([A-Za-z0-9\/\-\s]{2,25}?)(?:[.,;]|$)/i);
      const dest = mDest ? mDest[1].trim().toUpperCase() : 'EM';
      obsCurta = dtObs ? `ADIDO AO ${dest} A CONTAR DE ${dtObs}` : `ADIDO AO ${dest}`;
    } else {
      obsCurta = dtObs ? `MOTORISTA OFICIAL A CONTAR DE ${dtObs}` : 'MOTORISTA OFICIAL';
    }
    return {
      id,
      osNumero,
      assunto,
      arquivoOrigem,
      formatoOrigem: 'ALTERACAO',
      numeroItem,
      textoOriginal: textoLimpo,
      tipoEvento: 'ADIDO_EXCLUSAO_MOTORISTA',
      temImpactoPotencial: policiais.length > 0 && Boolean(dtInicio),
      policiais,
      datasPrincipalIso: dtInicio ? [dtInicio] : [],
      codigoSugerido: '',
      destacarVermelho: true,
      observacaoCurta: obsCurta,
    };
  }

  // 9. FOLGA MENSAL / DISPENSADO DA ESCALA (ex.: OS 027 #2, #5, #6, OS 028 #5)
  if (/\bfolga\s+mensal\b|\bfolga\s+para\b|\bdispensad[oa]s?\s+d[ao]\s+(?:escala|servi[cç]o)\b/i.test(norm)) {
    const policiais = extrairPoliciaisDoTrecho(extrairTrechoSujeitos(textoLimpo));
    const datas = resolverDatasPeriodoOS(textoLimpo, todasDatas, anoPadrao);
    const ehFolgaMensal = /\bfolga\s+mensal\b/i.test(norm);
    const periodo =
      datas.length > 0
        ? formatarPeriodoCurtoObs(datas[0], datas[datas.length - 1])
        : '';
    const obsCurta = ehFolgaMensal
      ? `FOLGA MENSAL ${periodo}`.trim()
      : `DISPENSADO ESCALA ${periodo}`.trim();

    return {
      id,
      osNumero,
      assunto,
      arquivoOrigem,
      formatoOrigem: 'ALTERACAO',
      numeroItem,
      textoOriginal: textoLimpo,
      tipoEvento: 'FOLGA_DISPENSA',
      temImpactoPotencial: policiais.length > 0 && datas.length > 0,
      policiais,
      datasPrincipalIso: datas,
      codigoSugerido: 'A',
      horarioTexto,
      observacaoCurta: obsCurta,
    };
  }

  // 10. SERVIÇO / OPERAÇÃO / INSTRUÇÃO / PASSAGEM DE COMANDO COM HORÁRIO OU ESCALA EXPLÍCITA
  const ehPassagemComando = /\bsolenidade\b|\bpassagem\s+de\s+comando\b/i.test(norm);
  const ehServicoSemHorarioExplicito =
    /\b(?:cumpre(?:m)?\s+(?:escala|servi[cç]o|hor[aá]rio)|dever[aá]\s+(?:cumprir|assumir)\s+(?:a\s+escala|escala|o\s+servi[cç]o|servi[cç]o|como\s+motorista)|assume(?:m)?\s+(?:o\s+)?(?:servi[cç]o|como\s+motorista)|fica\s+alterada\s+a\s+escala|escalad[oa]s?\s+(?:para|na|no|em)|concorrendo\s+[àa]\s+escala)\b/i.test(
      norm
    );
  const ehServicoExplicito =
    ehPassagemComando ||
    ehServicoSemHorarioExplicito ||
    (Boolean(codigoPorHorario) &&
      /\b(?:cumpre(?:m)?|dever[aá]\s+cumprir|escalad[oa]s?|disposi[cç][aã]o|assume(?:m)?|trabalha(?:m)?|realiza(?:m)?|atua(?:m)?|presta(?:m)?)\b/i.test(
        norm
      ));

  if (ehServicoExplicito) {
    const policiais = extrairPoliciaisDoTrecho(extrairTrechoSujeitos(textoLimpo));
    const datas = resolverDatasPeriodoOS(textoLimpo, todasDatas, anoPadrao);
    if (policiais.length > 0 && datas.length > 0) {
      let obsCurta = '';
      const periodo = formatarPeriodoCurtoObs(datas[0], datas[datas.length - 1]);
      if (ehPassagemComando) obsCurta = `PASSAGEM DE COMANDO ${periodo}`;
      else if (/\bmuralha\s+paulista\b/i.test(norm)) obsCurta = `OP. MURALHA PAULISTA ${periodo}`;
      else if (/\binstru[cç][aã]o\b/i.test(norm)) obsCurta = `INSTRUÇÃO ${periodo}`;
      else if (/\bopera[cç][aã]o\b/i.test(norm)) obsCurta = `OPERAÇÃO ${periodo}`;
      else obsCurta = `ESCALA OS ${osNumero}`;

      const ehExpedienteOuAdm =
        ehPassagemComando ||
        /\b(?:adm|expediente|instru[cç][aã]o|audi[eê]ncia|curso|reuni[aã]o)\b/i.test(norm);
      const codigoDefaultServico: CodigoFrequencia =
        codigoPorHorario || (ehExpedienteOuAdm ? '1' : '2');

      return {
        id,
        osNumero,
        assunto,
        arquivoOrigem,
        formatoOrigem: 'ALTERACAO',
        numeroItem,
        textoOriginal: textoLimpo,
        tipoEvento: 'SERVICO_ESCALA',
        temImpactoPotencial: true,
        policiais,
        datasPrincipalIso: datas,
        codigoSugerido: codigoDefaultServico,
        horarioTexto,
        observacaoCurta: obsCurta,
      };
    }
  }

  // 11. INFORMATIVO (ex.: compõe equipe com, alteração de BOP sem horário, equipes TOR/intermediária sem PM listado)
  const policiaisInfo = extrairPoliciaisDoTrecho(textoLimpo);
  return {
    id,
    osNumero,
    assunto,
    arquivoOrigem,
    formatoOrigem: 'ALTERACAO',
    numeroItem,
    textoOriginal: textoLimpo,
    tipoEvento: 'INFORMATIVO',
    temImpactoPotencial: false,
    policiais: policiaisInfo,
    datasPrincipalIso: todasDatas,
    horarioTexto,
  };
}

function parseEscalaExtraordinariaTabela(params: {
  pages: PdfPageLayout[];
  osNumero: string;
  assunto: string;
  arquivoOrigem: string;
  anoPadrao: number;
}): OrdemServicoItem[] {
  const { pages, osNumero, assunto, arquivoOrigem, anoPadrao } = params;
  const itens: OrdemServicoItem[] = [];
  let rowCounter = 0;

  for (const page of pages) {
    const linhas = reconstruirLinhasPagina(page, 4);
    let headerIdx = -1;
    let colBounds: {
      data: number;
      horario: number;
      local: number;
      policial: number;
      situacao: number;
      vtr: number;
    } | null = null;

    for (let i = 0; i < linhas.length; i++) {
      const lNorm = normStr(linhas[i].text);
      if (lNorm.includes('data') && lNorm.includes('horario') && lNorm.includes('policial')) {
        headerIdx = i;
        const findX = (kw: string, fallback: number) => {
          const found = linhas[i].items.find((it) => normStr(it.str).includes(kw));
          return found ? found.x : fallback;
        };
        colBounds = {
          data: findX('data', 60),
          horario: findX('horario', 120),
          local: findX('local', 190),
          policial: findX('policial', 270),
          situacao: findX('situacao', 445),
          vtr: findX('vtr', 520),
        };
        break;
      }
    }

    if (headerIdx < 0 || !colBounds) continue;

    // Limites médios entre colunas para atribuir cada fragmento de texto
    const xHorMin = (colBounds.data + colBounds.horario) / 2;
    const xLocMin = (colBounds.horario + colBounds.local) / 2;
    const xPolMin = (colBounds.local + colBounds.policial) / 2 - 20; // coluna Policial pode começar à esquerda do título centralizado
    const xSitMin = (colBounds.policial + colBounds.situacao) / 2 + 25;
    const xVtrMin = (colBounds.situacao + colBounds.vtr) / 2;

    interface BlocoTabela {
      dataParts: string[];
      horarioParts: string[];
      localParts: string[];
      policialParts: string[];
      situacaoParts: string[];
      rawRows: string[];
    }

    const blocos: BlocoTabela[] = [];
    let atual: BlocoTabela | null = null;

    for (let r = headerIdx + 1; r < linhas.length; r++) {
      const row = linhas[r];
      const txt = row.text;
      // Encerra ao chegar na assinatura ou rodapé
      if (
        /^_{5,}/.test(txt) ||
        /cap pm comandante|aux adm|policiais militares, sob a prote/i.test(normStr(txt)) ||
        (row.items.length === 1 && row.items[0].x > 260 && !/\d{5,6}/.test(txt) && /^[A-ZÀ-Ý\s\.]{10,}$/.test(txt))
      ) {
        break;
      }

      const dataCols: string[] = [];
      const horCols: string[] = [];
      const locCols: string[] = [];
      const polCols: string[] = [];
      const sitCols: string[] = [];

      for (const it of row.items) {
        if (it.x < xHorMin) dataCols.push(it.str);
        else if (it.x < xLocMin) horCols.push(it.str);
        else if (it.x < xPolMin) locCols.push(it.str);
        else if (it.x < xSitMin) polCols.push(it.str);
        else if (it.x < xVtrMin) sitCols.push(it.str);
      }

      const dataStr = dataCols.join(' ').trim();
      const temNovaData = extrairDatasDoTexto(dataStr, anoPadrao).length > 0;

      if (temNovaData) {
        atual = {
          dataParts: [dataStr],
          horarioParts: horCols.length ? [horCols.join(' ')] : [],
          localParts: locCols.length ? [locCols.join(' ')] : [],
          policialParts: polCols.length ? [polCols.join(' ')] : [],
          situacaoParts: sitCols.length ? [sitCols.join(' ')] : [],
          rawRows: [txt],
        };
        blocos.push(atual);
      } else if (atual) {
        if (horCols.length) atual.horarioParts.push(horCols.join(' '));
        if (locCols.length) atual.localParts.push(locCols.join(' '));
        if (polCols.length) atual.policialParts.push(polCols.join(' '));
        if (sitCols.length) atual.situacaoParts.push(sitCols.join(' '));
        atual.rawRows.push(txt);
      }
    }

    for (const b of blocos) {
      rowCounter++;
      const dataTexto = b.dataParts.join(' ');
      const datas = extrairDatasDoTexto(dataTexto, anoPadrao);
      const horarioTexto = b.horarioParts.join(' ').replace(/\s+/g, ' ').trim();
      const localTexto = b.localParts.join(' ').replace(/\s+/g, ' ').trim();
      const situacaoTexto = b.situacaoParts.join(' ').replace(/\s+/g, ' ').trim();
      const policialTexto = b.policialParts.join(' ; ');
      const policiaisCol = extrairPoliciaisDoTrecho(limparTextoNormalizado(policialTexto));
      const policiaisFull = extrairPoliciaisDoTrecho(limparTextoNormalizado(b.rawRows.join(' ; ')));
      // Mescla eventuais policiais que vazaram além dos limites X da coluna Policial
      const policiais = [...policiaisCol];
      const vistos = new Set(policiais.map((p) => `${p.reBase}|${normNome(p.nome)}`));
      for (const pf of policiaisFull) {
        const k = `${pf.reBase}|${normNome(pf.nome)}`;
        const jaTemRe = pf.reBase && policiais.some((p) => p.reBase === pf.reBase);
        if (!vistos.has(k) && !jaTemRe) {
          vistos.add(k);
          policiais.push(pf);
        }
      }
      const { codigo } = extrairHorarioECodigo(horarioTexto);

      if (datas.length === 0 || policiais.length === 0) continue;

      const textoOriginal = `Escala Extraordinária (${dataTexto} • ${horarioTexto || 'sem horário'} • ${localTexto || 'área Cia'}): ${b.policialParts.join(' / ')}${situacaoTexto ? ` — ${situacaoTexto}` : ''}`;
      const id = `os_ext_${hashTextoCurto(`${osNumero}|${rowCounter}|${textoOriginal}`)}`;

      itens.push({
        id,
        osNumero,
        assunto: assunto || 'Escala Extraordinária',
        arquivoOrigem,
        formatoOrigem: 'ESCALA_EXTRAORDINARIA',
        numeroItem: `Linha ${rowCounter}`,
        textoOriginal,
        tipoEvento: 'SERVICO_ESCALA',
        temImpactoPotencial: true,
        policiais,
        datasPrincipalIso: datas,
        codigoSugerido: codigo || '1',
        horarioTexto,
        localTexto,
        observacaoCurta: `ESCALA EXTRAORDINÁRIA ${formatarPeriodoCurtoObs(datas[0], datas[datas.length - 1])}`,
      });
    }
  }

  return itens;
}

export interface ResultadoParseOrdemServico {
  osNumero: string;
  assunto: string;
  formatoOrigem: 'ALTERACAO' | 'ESCALA_EXTRAORDINARIA';
  itens: OrdemServicoItem[];
}

export function parseOrdemServicoFromPages(params: {
  pages: PdfPageLayout[];
  fileName: string;
  anoPadrao: number;
}): ResultadoParseOrdemServico {
  const { pages, fileName, anoPadrao } = params;
  const textoPag1 = pages[0]
    ? reconstruirLinhasPagina(pages[0], 4)
        .map((l) => l.text)
        .join('\n')
    : '';

  const mOs = textoPag1.match(/ORDEM\s+DE\s+SERVI[CÇ]O\s*N[º°]?\s*([^\n\.]+)/i);
  const osNumero = mOs
    ? mOs[1].replace(/[–—]/g, '-').replace(/\s+/g, '').replace(/\.$/, '').trim()
    : fileName.replace(/\.pdf$/i, '');

  const mAssunto = textoPag1.match(/Assunto:\s*([^\n]+)/i);
  const assunto = mAssunto ? mAssunto[1].replace(/\.$/, '').trim() : 'Ordem de Serviço';

  // Extrai ano de emissão do cabeçalho (ex.: "Jundiaí, 04 de maio de 2026.")
  const mAno = textoPag1.match(/de\s+(20\d{2})\b/i);
  const anoDetectado = mAno ? parseInt(mAno[1], 10) : anoPadrao;

  // Detecta se é Escala Extraordinária em tabela
  const ehTabelaExtra =
    /escala\s+extraordin[aá]ria/i.test(normStr(assunto)) ||
    /data\s+hor[aá]rio\s+local\s+policial/i.test(normStr(textoPag1));

  if (ehTabelaExtra) {
    const itensTabela = parseEscalaExtraordinariaTabela({
      pages,
      osNumero,
      assunto,
      arquivoOrigem: fileName,
      anoPadrao: anoDetectado,
    });
    if (itensTabela.length > 0) {
      return {
        osNumero,
        assunto,
        formatoOrigem: 'ESCALA_EXTRAORDINARIA',
        itens: itensTabela,
      };
    }
  }

  // Formato texto numerado (Alteração na Escala de Serviço) + fallback para OS sem numeração
  const linhasCorpo: string[] = [];
  const linhasAposCabecalho: string[] = [];
  let iniciouCorpo = false;
  let passouCabecalho = false;

  for (const page of pages) {
    const linhas = reconstruirLinhasPagina(page, 4);
    for (const l of linhas) {
      const txt = l.text;
      const n = normStr(txt);
      if (!txt) continue;
      // Ignora cabeçalho/rodapé institucional e assinatura
      if (
        /^_{5,}/.test(txt) ||
        n.includes('policiamilitar.sp.gov.br') ||
        n.includes('nos, policiais militares, sob a protecao') ||
        n.includes('secretaria da seguranca publica') ||
        n.includes('policia militar do estado de sao paulo') ||
        n.includes('aux adm de pess') ||
        n.includes('cap pm comandante') ||
        /^isadora\s+perestrelo/i.test(n) ||
        /^welinton\s+de\s+oliveira/i.test(n)
      ) {
        continue;
      }

      // Interrompe assinatura isolada em caixa alta à direita (x > 280) sem números
      const ehAssinaturaDireita =
        l.items.length > 0 &&
        l.items[0].x > 280 &&
        !/\d/.test(txt) &&
        /^[A-ZÀ-Ý\s\.]{10,}$/.test(txt);

      if (!passouCabecalho) {
        if (/^assunto\s*:/i.test(txt) || /^refer[eê]ncia\s*:/i.test(txt)) {
          passouCabecalho = true;
          continue;
        }
      } else if (!ehAssinaturaDireita && !/^jundia[ií],?\s+\d/i.test(n)) {
        linhasAposCabecalho.push(txt);
      }

      if (!iniciouCorpo) {
        if (/^0?1\s*(?:[.\-–)]\s*|\.\s*)(?:$|[^0-9º°ª])/.test(txt)) {
          iniciouCorpo = true;
          passouCabecalho = true;
          linhasCorpo.push(txt);
        }
        continue;
      }

      if (ehAssinaturaDireita) {
        continue;
      }

      linhasCorpo.push(txt);
    }
  }

  // Agrupa linhas por item numerado "1.", "2.", ..., "25." (aceita "01.", "1)", "1 -", "1.Em", reinício em 1. ou lacuna)
  const blocosItens: Array<{ numero: string; texto: string }> = [];
  let itemAtual: { numero: string; partes: string[] } | null = null;
  let contadorReinicios = 0;

  for (const linha of linhasCorpo) {
    const mNum =
      linha.match(/^0?(\d{1,2})\s*[.\-–)]\s+(.*)$/) ||
      linha.match(/^0?(\d{1,2})\.\s*([A-ZÀ-Ý].*)$/) ||
      linha.match(/^0?(\d{1,2})\.\s*$/);
    if (mNum) {
      const numInt = parseInt(mNum[1], 10);
      const resto = (mNum[2] || '').trim();
      const esperadoMin = itemAtual ? parseInt(itemAtual.numero.replace(/[^0-9]/g, ''), 10) : 0;
      const pareceInicioFraseOS =
        /^(?:Em\b|A\s+contar\b|A\s+partir\b|Nos?\s+dias?\b|No\s+dia\b|Fica(?:m)?\b|De\s+\d|O\s+(?:1|2|3|Sub|Ten|Sgt|Cb|Sd|Cap)|A\s+(?:1|2|3|Sub|Ten|Sgt|Cb|Sd|Cap)|Os\s+(?:Sgt|Cb|Sd|Ten))/i.test(
          resto
        );
      const pareceNovoItemDuplicado = numInt === esperadoMin && pareceInicioFraseOS;
      const pareceReinicioLista = itemAtual !== null && numInt === 1 && pareceInicioFraseOS;
      const sequenciaValida =
        (numInt >= esperadoMin + 1 && numInt <= esperadoMin + 10) ||
        pareceNovoItemDuplicado ||
        pareceReinicioLista;
      if (sequenciaValida) {
        if (itemAtual) {
          blocosItens.push({ numero: itemAtual.numero, texto: itemAtual.partes.join(' ') });
        }
        if (pareceReinicioLista) contadorReinicios++;
        const numeroRotulo =
          contadorReinicios > 0 ? `${numInt}.${contadorReinicios}` : String(numInt);
        itemAtual = { numero: numeroRotulo, partes: resto ? [resto] : [] };
        continue;
      }
    }
    if (itemAtual) {
      itemAtual.partes.push(linha);
    }
  }
  if (itemAtual) {
    blocosItens.push({ numero: itemAtual.numero, texto: itemAtual.partes.join(' ') });
  }

  // Fallback para OS sem numeração ("1.", "2."): agrupa parágrafos após "Assunto:" que contenham datas ou policiais
  if (blocosItens.length === 0 && linhasAposCabecalho.length > 0) {
    const paragrafos: string[][] = [];
    let atualPar: string[] = [];
    for (const linha of linhasAposCabecalho) {
      const iniciaNovoPar =
        atualPar.length > 0 &&
        /^(?:Em\s+\d|A\s+contar\s+d|A\s+partir\s+d|Nos?\s+dias?\s+\d|Fica(?:m)?\s+)/i.test(linha);
      if (iniciaNovoPar) {
        paragrafos.push(atualPar);
        atualPar = [linha];
      } else {
        atualPar.push(linha);
      }
    }
    if (atualPar.length > 0) paragrafos.push(atualPar);

    let idxPar = 0;
    for (const par of paragrafos) {
      const textoPar = limparTextoNormalizado(par.join(' '));
      const temPmOuData =
        extrairPoliciaisDoTrecho(textoPar).length > 0 ||
        extrairDatasDoTexto(textoPar, anoDetectado).length > 0;
      if (temPmOuData) {
        idxPar++;
        blocosItens.push({ numero: String(idxPar), texto: textoPar });
      }
    }
  }

  const itens = blocosItens.map((bloco) =>
    classificarItemNumerado({
      numeroItem: bloco.numero,
      textoOriginal: bloco.texto,
      osNumero,
      assunto,
      arquivoOrigem: fileName,
      anoPadrao: anoDetectado,
    })
  );

  return {
    osNumero,
    assunto,
    formatoOrigem: 'ALTERACAO',
    itens,
  };
}

// ============================================================================
// Resolução de policiais no efetivo do pelotão ativo & simulação Antes -> Depois
// ============================================================================

function distanciaLevenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

function nomesCompativeis(nomeA: string, nomeB: string): boolean {
  const a = normNome(nomeA);
  const b = normNome(nomeB);
  if (!a || !b) return false;
  if (a === b) return true;
  const compactA = a.replace(/\s+/g, '');
  const compactB = b.replace(/\s+/g, '');
  if (compactA === compactB) return true;
  if (compactA.length >= 4 && compactB.length >= 4 && distanciaLevenshtein(compactA, compactB) <= 1) {
    return true;
  }
  const toksA = a.split(' ').filter((t) => t.length >= 3);
  const toksB = b.split(' ').filter((t) => t.length >= 3);
  if (toksA.length === 0 || toksB.length === 0) return false;
  // Todos os tokens do nome menor devem casar (ou ter distância <= 1) no nome maior
  const [menor, maior] = toksA.length <= toksB.length ? [toksA, toksB] : [toksB, toksA];
  return menor.every((t1) =>
    maior.some((t2) => t1 === t2 || (t1.length >= 5 && t2.length >= 5 && distanciaLevenshtein(t1, t2) <= 1))
  );
}

function ehTypoReProximo(reA: string, reB: string): boolean {
  if (!reA || !reB) return false;
  if (chaveReSemZeros(reA) === chaveReSemZeros(reB)) return true;
  if (Math.abs(reA.length - reB.length) > 1) return false;
  if (reA.length < 5 || reB.length < 5) return false;
  if (reA.length === reB.length) {
    let diffs = 0;
    for (let i = 0; i < reA.length; i++) {
      if (reA[i] !== reB[i]) diffs++;
    }
    if (diffs <= 1) return true;
    if (diffs === 2) {
      const sortedA = reA.split('').sort().join('');
      const sortedB = reB.split('').sort().join('');
      if (sortedA === sortedB) return true;
    }
  }
  // Ex.: inversão/omissão de dígitos como 210898 vs 210989, 161778 vs 116778 ou 11678 vs 116778
  return distanciaLevenshtein(reA, reB) <= 2;
}

function resolverPolicialNaPrevia(
  ref: PolicialRefOS,
  linhasPrevia: LinhaFrequenciaMensal[],
  resDuplicadosNoDoc?: Set<string>,
  priorizarTroca?: boolean
): { linha: LinhaFrequenciaMensal; avisoTypo?: string } | null {
  const porRe = new Map<string, LinhaFrequenciaMensal>();
  const porReSemZeros = new Map<string, LinhaFrequenciaMensal>();
  for (const l of linhasPrevia) {
    porRe.set(l.reBase, l);
    porReSemZeros.set(chaveReSemZeros(l.reBase), l);
  }

  // 1. Tentativa por RE exato ou sem zeros à esquerda (com proteção contra RE copiado de outro policial, ex.: OS 025 #2 "Cb PM 146877-4 Elias")
  const candPorRe = ref.reBase
    ? porRe.get(ref.reBase) || porReSemZeros.get(chaveReSemZeros(ref.reBase))
    : undefined;
  if (ref.reBase && candPorRe) {
    if (!ref.nome || nomesCompativeis(ref.nome, candPorRe.nome)) {
      return { linha: candPorRe };
    }
    // RE bateu com policial de nome diferente:
    // a) Se existe outro policial na prévia com o nome citado na OS, trata como RE copiado de colega
    const matchPorNome = encontrarUnicoPorNome(ref, linhasPrevia);
    if (matchPorNome) {
      return {
        linha: matchPorNome,
        avisoTypo: `RE divergente na OS (${ref.re} ${ref.nome}) → associado por nome a ${matchPorNome.re} ${matchPorNome.nome}`,
      };
    }
    // b) Se o RE NÃO apareceu duplicado em outro nome na mesma OS, trata como mesmo policial
    //    citado por primeiro/segundo nome em vez do nome de guerra (ex.: "240732-9 Gustavo" vs "240732-9 Batista")
    if (!resDuplicadosNoDoc?.has(ref.reBase)) {
      return {
        linha: candPorRe,
        avisoTypo: `Mesmo RE (${ref.re}): nome na OS "${ref.nome}" difere de "${candPorRe.nome}" na prévia — conferir.`,
      };
    }
    return null;
  }

  // 2. Tentativa por typo/transposição de RE (ex.: OS 028 #12 "210898-1 Felipe" -> "210989-1 Felipe")
  if (ref.reBase && ref.nome) {
    const candidatos = linhasPrevia.filter(
      (l) => nomesCompativeis(ref.nome, l.nome) && ehTypoReProximo(ref.reBase, l.reBase)
    );
    if (candidatos.length === 1) {
      return {
        linha: candidatos[0],
        avisoTypo: `RE corrigido automaticamente (${ref.re} → ${candidatos[0].re} ${candidatos[0].nome})`,
      };
    }

    // 2.5 Se o RE foi copiado de outro policial na mesma OS, tenta casar pelo nome real + patente
    if (resDuplicadosNoDoc?.has(ref.reBase)) {
      const matchPorNome = encontrarUnicoPorNome(ref, linhasPrevia);
      if (matchPorNome) {
        return {
          linha: matchPorNome,
          avisoTypo: `RE repetido na OS (${ref.re} ${ref.nome}) → associado por nome a ${matchPorNome.re} ${matchPorNome.nome}`,
        };
      }
    }

    // 2.6 Em TROCA/INVERSÃO DE SERVIÇO: prioriza localizar policial do pelotão mesmo com RE muito divergente
    // quando houver correspondência única de nome + patente na prévia (exibindo alerta para conferência)
    if (priorizarTroca && ref.postoGrad) {
      const patRef = normalizarPatente(ref.postoGrad);
      const porNomeEPatente = linhasPrevia.filter(
        (l) => nomesCompativeis(ref.nome, l.nome) && normalizarPatente(l.postoGrad) === patRef
      );
      if (porNomeEPatente.length === 1) {
        return {
          linha: porNomeEPatente[0],
          avisoTypo: `Troca de serviço: RE na OS (${ref.re} ${ref.nome}) divergiu — associado por nome/patente a ${porNomeEPatente[0].re} ${porNomeEPatente[0].nome} (conferir antes de aprovar).`,
        };
      }
    }
  }

  // 3. Tentativa somente por nome de guerra (quando a OS omitiu o RE, ex.: OS 029 #4)
  if (!ref.reBase && ref.nome) {
    const matchNome = encontrarUnicoPorNome(ref, linhasPrevia);
    if (matchNome) {
      return { linha: matchNome };
    }
  }

  return null;
}

function encontrarUnicoPorNome(
  ref: PolicialRefOS,
  linhasPrevia: LinhaFrequenciaMensal[]
): LinhaFrequenciaMensal | null {
  const cands = linhasPrevia.filter((l) => nomesCompativeis(ref.nome, l.nome));
  if (cands.length === 1) return cands[0];
  if (cands.length > 1 && ref.postoGrad) {
    const patRef = normalizarPatente(ref.postoGrad);
    const porPatente = cands.filter((l) => normalizarPatente(l.postoGrad) === patRef);
    if (porPatente.length === 1) return porPatente[0];
  }
  return null;
}

function ehCodigoServico(c: CodigoFrequencia): boolean {
  return c === '0' || c === '1' || c === '2' || c === '3';
}

function labelPolicial(l: LinhaFrequenciaMensal): string {
  return `${l.postoGrad} ${l.re} ${l.nome}`;
}

function normalizarNumeroEscalaCurto(texto: string): string {
  const m = (texto || '').match(/\b(\d{3})\s*[\/.\-]\s*(\d{2})\s*[\/.\-]\s*(\d{2})\b/);
  if (m) return `${m[1]}/${m[2]}/${m[3]}`;
  return '';
}

function dataPertenceEscalaAssunto(
  dataIso: string,
  assunto: string,
  extracoes?: ResultadoExtracaoPdf[]
): boolean | null {
  if (!extracoes || extracoes.length === 0) return null;
  const numAssunto = normalizarNumeroEscalaCurto(assunto);
  if (!numAssunto) return null;
  const extMatch = extracoes.find(
    (e) =>
      normalizarNumeroEscalaCurto(e.numeroEscala) === numAssunto ||
      normalizarNumeroEscalaCurto(e.arquivoNome) === numAssunto
  );
  if (!extMatch) return null;
  return (extMatch.datasSemanaIso || []).includes(dataIso);
}

function trocaJaConstaNaEscalaDaData(
  dataIso: string,
  reA: string,
  reB: string,
  extracoes?: ResultadoExtracaoPdf[]
): boolean {
  if (!extracoes || extracoes.length === 0) return false;
  const ext = extracoes.find((e) => (e.datasSemanaIso || []).includes(dataIso));
  if (!ext) return false;
  return (ext.trocasEInversoes || []).some((t) => {
    const r1 = normalizarReBase(t.pmA.re);
    const r2 = normalizarReBase(t.pmB.re);
    const mesmoPar = (r1 === reA && r2 === reB) || (r1 === reB && r2 === reA);
    if (!mesmoPar) return false;
    const todas = [...(t.datasTrocaIso || []), ...(t.datasCompensacaoIso || [])];
    if (t.dataCompensacaoIso) todas.push(t.dataCompensacaoIso);
    return todas.includes(dataIso);
  });
}

function ehDispensaParcialDeUmTurno(item: OrdemServicoItem): boolean {
  if (item.horarioTexto) return true;
  if (/\b\d{1,2}\s*h\d{0,2}\s*(?:min)?\s*(?:às|as|a|-|–)\s*\d{1,2}\s*h/i.test(item.textoOriginal)) {
    return true;
  }
  if (/\bequipe\s+[""'‘]?[A-Z][""'’]?\b/i.test(item.textoOriginal)) return true;
  if (/\b(?:noturn[oa]|diurn[oa])\b/i.test(item.textoOriginal)) return true;
  return false;
}

/**
 * Avalia todos os itens de Ordens de Serviço da fila compartilhada contra a prévia base do pelotão ativo.
 * - Separa automaticamente: IMPACTO_PELOTAO, INFORMATIVO_PELOTAO, OUTRO_PELOTAO e FORA_DO_MES.
 * - Calcula o diff exato (Antes -> Depois) por dia e o impacto em 1/2 DA e AA para aprovação do usuário.
 */
export function avaliarItensOsContraPrevia(params: {
  itens: OrdemServicoItem[];
  linhasPreviaBase: LinhaFrequenciaMensal[];
  decisoes: Record<string, StatusAprovacaoOS>;
  mes: number;
  ano: number;
  extracoes?: ResultadoExtracaoPdf[];
  codigosOverride?: Record<string, CodigoFrequencia>;
  diasOverride?: Record<string, number>;
}): AvaliacaoItemOS[] {
  const { itens, linhasPreviaBase, decisoes, mes, ano, extracoes, codigosOverride, diasOverride } = params;
  const totalDiasMes = diasNoMes(mes, ano);
  const ultimoDiaMesIso = formatarIso(ano, mes, totalDiasMes);

  const diaNoMes = (iso: string): number | null => {
    const p = parseIsoDate(iso);
    if (!p || p.mes !== mes || p.ano !== ano) return null;
    return p.dia;
  };

  // Detecta REs repetidos com nomes diferentes dentro da mesma OS (típico erro de copiar/colar do redator)
  const resDuplicadosPorOs = new Map<string, Set<string>>();
  const nomesPorOsRe = new Map<string, Set<string>>();
  for (const it of itens) {
    for (const pm of it.policiais || []) {
      if (!pm.reBase || !pm.nome) continue;
      const chave = `${it.osNumero}|${pm.reBase}`;
      const setN = nomesPorOsRe.get(chave) || new Set<string>();
      setN.add(normNome(pm.nome));
      nomesPorOsRe.set(chave, setN);
      if (setN.size >= 2) {
        const dupSet = resDuplicadosPorOs.get(it.osNumero) || new Set<string>();
        dupSet.add(pm.reBase);
        resDuplicadosPorOs.set(it.osNumero, dupSet);
      }
    }
  }

  const escaparRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  return itens.map((itemOriginal) => {
    const status: StatusAprovacaoOS = decisoes[itemOriginal.id] ?? 'pendente';
    const avisos: string[] = [];

    // Autocorrije itens antigos já salvos no navegador caso a redação traga Convalescença/LTS/Atestado/Férias/LP
    // ou quantidade explícita de dias ("02 (dois) dias a contar de ...") sem exigir re-upload do PDF.
    let item = itemOriginal;
    if (
      itemOriginal.formatoOrigem === 'ALTERACAO' &&
      itemOriginal.tipoEvento === 'INFORMATIVO' &&
      itemOriginal.textoOriginal
    ) {
      const reclass = classificarItemNumerado({
        numeroItem: itemOriginal.numeroItem,
        textoOriginal: itemOriginal.textoOriginal,
        osNumero: itemOriginal.osNumero,
        assunto: itemOriginal.assunto,
        arquivoOrigem: itemOriginal.arquivoOrigem,
        anoPadrao: ano,
      });
      if (reclass.tipoEvento !== 'INFORMATIVO') {
        item = { ...reclass, id: itemOriginal.id };
      }
    }

    // Resolve sempre a quantidade exata de dias do texto (e respeita eventual ajuste manual de qtd. de dias)
    let datasPrincipalEfetivas = [...(item.datasPrincipalIso || [])];
    const aceitaExpansaoDias =
      item.tipoEvento === 'CONVALESCENCA' ||
      item.tipoEvento === 'LUTO' ||
      item.tipoEvento === 'DS' ||
      item.tipoEvento === 'FOLGA_DISPENSA' ||
      item.tipoEvento === 'SOBRESTAMENTO_SERVICO' ||
      item.tipoEvento === 'SERVICO_ESCALA';

    if (aceitaExpansaoDias) {
      const datasTexto = extrairDatasDoTexto(item.textoOriginal || '', ano);
      const baseDatas = datasPrincipalEfetivas.length > 0 ? datasPrincipalEfetivas : datasTexto;
      const overrideQtd = diasOverride?.[item.id];
      if (overrideQtd !== undefined && overrideQtd >= 1 && baseDatas.length > 0) {
        const inicioOv =
          extrairDataInicioAContarDe(item.textoOriginal || '', ano) || baseDatas[0];
        datasPrincipalEfetivas = expandirIntervaloIso(inicioOv, overrideQtd);
      } else if (baseDatas.length > 0) {
        const qtdTexto = extrairQuantidadeDiasExplicita(item.textoOriginal || '');
        const fimMarcado = extrairDataTerminoExplicita(item.textoOriginal || '', ano);
        if (qtdTexto !== null || fimMarcado) {
          datasPrincipalEfetivas = resolverDatasPeriodoOS(
            item.textoOriginal || '',
            baseDatas,
            ano
          );
        }
      }
    }

    if (datasPrincipalEfetivas.length > 0) {
      item = { ...item, datasPrincipalIso: datasPrincipalEfetivas };
    }

    // 1. Verifica relevância temporal para o mês/ano ativo
    let relevanteNoMes = false;
    if (item.tipoEvento === 'ADIDO_EXCLUSAO_MOTORISTA') {
      const inicio = datasPrincipalEfetivas[0];
      relevanteNoMes = Boolean(inicio && inicio <= ultimoDiaMesIso);
    } else {
      const todas = [
        ...datasPrincipalEfetivas,
        ...(item.datasCompensacaoIso || []),
        ...(item.datasFolgaIso || []),
        ...(item.datasServicoIso || []),
      ];
      relevanteNoMes = todas.some((iso) => diaNoMes(iso) !== null);
    }

    if (!relevanteNoMes) {
      return {
        item,
        status,
        classificacao: 'FORA_DO_MES',
        policiaisCasados: [],
        alteracoes: [],
        impactosPorPolicial: [],
        avisos,
      };
    }

    // 2. Resolve policiais contra o efetivo do pelotão ativo
    // - policiaisSujeitosMap: sujeitos principais que recebem alteração automática na célula
    // - policiaisCasadosMap: TODOS os policiais da prévia ativa citados em qualquer parte do item (para conferência 100% completa)
    const resDupDoc = resDuplicadosPorOs.get(item.osNumero);
    const ehItemTroca = item.tipoEvento === 'TROCA' || item.tipoEvento === 'INVERSAO';
    const policiaisSujeitosMap = new Map<string, { linha: LinhaFrequenciaMensal; avisoTypo?: string }>();
    const policiaisCasadosMap = new Map<string, { linha: LinhaFrequenciaMensal; avisoTypo?: string }>();
    const resolverNoMapa = (
      ref: PolicialRefOS | undefined,
      incluirComoSujeito: boolean
    ) => {
      if (!ref) return null;
      const res = resolverPolicialNaPrevia(ref, linhasPreviaBase, resDupDoc, ehItemTroca);
      if (res) {
        const jaCasado = policiaisCasadosMap.has(res.linha.reBase);
        if (!jaCasado) {
          policiaisCasadosMap.set(res.linha.reBase, res);
          if (res.avisoTypo && !avisos.includes(res.avisoTypo)) {
            avisos.push(res.avisoTypo);
          }
        }
        if (incluirComoSujeito && !policiaisSujeitosMap.has(res.linha.reBase)) {
          policiaisSujeitosMap.set(res.linha.reBase, res);
        }
      }
      return res?.linha || null;
    };

    // Re-extrai policiais do texto normalizado (sujeitos e texto integral) para resgatar eventuais PMs não capturados antes
    const textoCompletoLimpo = limparTextoNormalizado(item.textoOriginal || '');
    const trechoSujeitoLimpo = limparTextoNormalizado(
      item.tipoEvento === 'TROCA' || item.tipoEvento === 'INVERSAO' || item.tipoEvento === 'INFORMATIVO'
        ? item.textoOriginal
        : extrairTrechoSujeitos(item.textoOriginal)
    );
    const policiaisReextraidos = extrairPoliciaisDoTrecho(trechoSujeitoLimpo);
    const policiaisTextoCompleto =
      textoCompletoLimpo && textoCompletoLimpo !== trechoSujeitoLimpo
        ? extrairPoliciaisDoTrecho(textoCompletoLimpo)
        : [];

    let linhaA = resolverNoMapa(item.pmA, true);
    let linhaB = resolverNoMapa(item.pmB, true);
    for (const pm of item.policiais || []) {
      resolverNoMapa(pm, true);
    }
    for (const pm of policiaisReextraidos) {
      const resolved = resolverNoMapa(pm, true);
      if ((item.tipoEvento === 'TROCA' || item.tipoEvento === 'INVERSAO') && resolved) {
        if (!linhaA) linhaA = resolved;
        else if (!linhaB && resolved.reBase !== linhaA.reBase) linhaB = resolved;
      }
    }

    // Função auxiliar de resgate direto contra a prévia ativa (RE exato 6 dígitos ou nome de guerra único)
    const resgatarDiretoNoTrecho = (trecho: string, incluirComoSujeito: boolean) => {
      if (!trecho) return;
      const trechoNorm = normNome(trecho);
      const trechoSemPontos = trecho.replace(/(\d{2,3})\.(\d{3})/g, '$1$2');
      for (const l of linhasPreviaBase) {
        if (incluirComoSujeito ? policiaisSujeitosMap.has(l.reBase) : policiaisCasadosMap.has(l.reBase)) {
          continue;
        }
        const reBase6 = l.reBase;
        const reSemZero = chaveReSemZeros(reBase6);

        // A) RE numérico exato (6 dígitos) presente no texto (exceto se o RE foi copiado em nomes distintos na mesma OS)
        const temReNoTexto =
          (reBase6.length >= 5 && new RegExp(`(?<!\\d)${escaparRegex(reBase6)}(?!\\d)`).test(trechoSemPontos)) ||
          (reSemZero.length >= 5 && new RegExp(`(?<!\\d)${escaparRegex(reSemZero)}-[\\dA-Za-z]`).test(trechoSemPontos));

        if (temReNoTexto && !resDupDoc?.has(reBase6)) {
          const entry = { linha: l };
          if (!policiaisCasadosMap.has(l.reBase)) policiaisCasadosMap.set(l.reBase, entry);
          if (incluirComoSujeito && !policiaisSujeitosMap.has(l.reBase)) {
            policiaisSujeitosMap.set(l.reBase, entry);
          }
          if (incluirComoSujeito && (item.tipoEvento === 'TROCA' || item.tipoEvento === 'INVERSAO')) {
            if (!linhaA) linhaA = l;
            else if (!linhaB && l.reBase !== linhaA.reBase) linhaB = l;
          }
          continue;
        }

        // B) Nome de guerra único na prévia citado no trecho (somente se não houver outro RE diferente colado a ele)
        const nomeNorm = normNome(l.nome);
        if (nomeNorm.length >= 4 && !STOP_PALAVRAS_NOME.has(nomeNorm)) {
          const reNomeWord = new RegExp(`(?:^|\\s)${escaparRegex(nomeNorm)}(?:$|\\s)`);
          if (reNomeWord.test(trechoNorm)) {
            const reOutroPm = new RegExp(
              `\\b(\\d{5,6})-[\\dA-Za-z]\\s+[^,.;]{0,25}?${escaparRegex(l.nome.split(' ')[0])}`,
              'i'
            );
            const mOutro = trechoSemPontos.match(reOutroPm);
            if (mOutro && chaveReSemZeros(mOutro[1]) !== reSemZero && !ehTypoReProximo(mOutro[1], reBase6)) {
              continue;
            }
            const mesmoNomeNaPrevia = linhasPreviaBase.filter((x) => normNome(x.nome) === nomeNorm);
            if (mesmoNomeNaPrevia.length === 1) {
              const entry = { linha: l };
              if (!policiaisCasadosMap.has(l.reBase)) policiaisCasadosMap.set(l.reBase, entry);
              if (incluirComoSujeito && !policiaisSujeitosMap.has(l.reBase)) {
                policiaisSujeitosMap.set(l.reBase, entry);
              }
              if (incluirComoSujeito && (item.tipoEvento === 'TROCA' || item.tipoEvento === 'INVERSAO')) {
                if (!linhaA) linhaA = l;
                else if (!linhaB && l.reBase !== linhaA.reBase) linhaB = l;
              }
            }
          }
        }
      }
    };

    // 2.A Resgate direto nos sujeitos principais
    resgatarDiretoNoTrecho(trechoSujeitoLimpo, true);

    // 2.B Resgate integral no texto completo (para garantir que NENHUM PM da prévia citado na OS fique invisível)
    for (const pm of policiaisTextoCompleto) {
      resolverNoMapa(pm, false);
    }
    if (textoCompletoLimpo && textoCompletoLimpo !== trechoSujeitoLimpo) {
      resgatarDiretoNoTrecho(textoCompletoLimpo, false);
    }

    const policiaisCasados = Array.from(policiaisCasadosMap.values()).map((v) => ({
      reBase: v.linha.reBase,
      label: labelPolicial(v.linha),
      avisoTypo: v.avisoTypo,
    }));

    if (policiaisCasados.length === 0) {
      return {
        item,
        status,
        classificacao: 'OUTRO_PELOTAO',
        policiaisCasados: [],
        alteracoes: [],
        impactosPorPolicial: [],
        avisos,
      };
    }

    // 3. Simula alterações de célula no mês atual
    const alteracoes: AlteracaoDiaOS[] = [];
    const alteracoesChaves = new Set<string>();
    const detalheBase = `OS ${item.osNumero} (Item ${item.numeroItem}): ${item.textoOriginal}`;

    const pushAlteracao = (
      linha: LinhaFrequenciaMensal,
      dia: number,
      dataIso: string,
      codigoPadraoDepois: CodigoFrequencia,
      opts?: {
        destacarAmarelo?: boolean;
        destacarVermelho?: boolean;
        observacao?: string;
        sortKeyObs?: string;
      }
    ) => {
      const chavePmDia = `${linha.reBase}_${dia}`;
      if (alteracoesChaves.has(chavePmDia)) return;
      const chaveOverride = `${item.id}_${linha.reBase}_${dia}`;
      const temOverride = codigosOverride !== undefined && codigosOverride[chaveOverride] !== undefined;
      const codigoDepois = temOverride ? codigosOverride[chaveOverride] : codigoPadraoDepois;
      const codigoAntes = linha.dias[dia] ?? '';
      const mudouCodigo = codigoAntes !== codigoDepois;
      const mudouAmarelo =
        opts?.destacarAmarelo !== undefined &&
        Boolean(linha.diasDestaqueAmarelo[dia]) !== opts.destacarAmarelo;
      const mudouVermelho =
        opts?.destacarVermelho !== undefined &&
        Boolean(linha.diasAlertaAusencia[dia]) !== opts.destacarVermelho;

      if (!temOverride && !mudouCodigo && !mudouAmarelo && !mudouVermelho) return;

      const amareloFinal = temOverride
        ? codigoDepois === 'LP' || codigoDepois === 'LTS' || codigoDepois === 'DS' || codigoDepois === 'CV'
        : opts?.destacarAmarelo;
      const vermelhoFinal = temOverride ? false : opts?.destacarVermelho;

      alteracoesChaves.add(chavePmDia);
      alteracoes.push({
        reBase: linha.reBase,
        policialLabel: labelPolicial(linha),
        dia,
        dataIso,
        codigoAntes,
        codigoDepois,
        destacarAmarelo: amareloFinal,
        destacarVermelho: vermelhoFinal,
        detalheHover: detalheBase,
        observacao: opts?.observacao,
        sortKeyObs: opts?.sortKeyObs || dataIso,
        chaveOverride,
      });
    };

    if (item.tipoEvento === 'TROCA' || item.tipoEvento === 'INVERSAO') {
      const datasTroca = (item.datasPrincipalIso || []).filter((iso) => diaNoMes(iso) !== null);
      const datasComp = (item.datasCompensacaoIso || []).filter((iso) => diaNoMes(iso) !== null);
      let datasParaAplicar = Array.from(new Set([...datasTroca, ...datasComp])).sort();

      if (linhaA && linhaB && linhaA.reBase !== linhaB.reBase) {
        // Proteção contra dupla troca quando a semana da compensação já foi impressa COM a troca aplicada:
        // Se A e B têm a mesma paridade (serviço/folga) nos dois dias, uma das duas datas já foi aplicada no PDF!
        if (item.tipoEvento === 'TROCA' && datasTroca.length === 1 && datasComp.length === 1) {
          const iso1 = datasTroca[0];
          const iso2 = datasComp[0];
          const d1 = diaNoMes(iso1);
          const d2 = diaNoMes(iso2);
          if (d1 && d2 && d1 !== d2) {
            const a1 = ehCodigoServico(linhaA.dias[d1]);
            const b1 = ehCodigoServico(linhaB.dias[d1]);
            const a2 = ehCodigoServico(linhaA.dias[d2]);
            const b2 = ehCodigoServico(linhaB.dias[d2]);
            if (a1 !== b1 && a2 !== b2 && a1 === a2 && b1 === b2) {
              const compJaNaEscala = trocaJaConstaNaEscalaDaData(iso2, linhaA.reBase, linhaB.reBase, extracoes);
              const trocaJaNaEscala = trocaJaConstaNaEscalaDaData(iso1, linhaA.reBase, linhaB.reBase, extracoes);
              const d1NoAssunto = dataPertenceEscalaAssunto(iso1, item.assunto, extracoes);
              const d2NoAssunto = dataPertenceEscalaAssunto(iso2, item.assunto, extracoes);

              if (trocaJaNaEscala && !compJaNaEscala) {
                datasParaAplicar = [iso2];
                avisos.push(
                  `Dia ${formatarDataBr(iso1)} já estava aplicado na escala semanal — ajustando somente a compensação de ${formatarDataBr(iso2)} (saldo equilibrado).`
                );
              } else if (d2NoAssunto === true && d1NoAssunto === false && !compJaNaEscala) {
                datasParaAplicar = [iso2];
                avisos.push(
                  `Dia ${formatarDataBr(iso1)} já estava aplicado na escala semanal — ajustando somente ${formatarDataBr(iso2)} (saldo equilibrado).`
                );
              } else {
                datasParaAplicar = [iso1];
                avisos.push(
                  `Compensação em ${formatarDataBr(iso2)} já aplicada na escala semanal — ajustando somente ${formatarDataBr(iso1)} (mantém saldo equilibrado).`
                );
              }
            }
          }
        }

        const todasDatasObs = Array.from(new Set([...datasTroca, ...datasComp])).sort();
        const obsTroca = `${item.tipoEvento === 'INVERSAO' ? 'INVERSÃO DE SERVIÇO' : 'TROCA DE SERVIÇO'} ${todasDatasObs.map(formatarDataCurtaObs).join(' E ')}`;
        for (const iso of datasParaAplicar) {
          const d = diaNoMes(iso);
          if (!d) continue;
          const codA = linhaA.dias[d];
          const codB = linhaB.dias[d];
          if (codA !== codB) {
            pushAlteracao(linhaA, d, iso, codB, {
              destacarAmarelo: false,
              destacarVermelho: false,
              observacao: obsTroca,
              sortKeyObs: todasDatasObs[0],
            });
            pushAlteracao(linhaB, d, iso, codA, {
              destacarAmarelo: false,
              destacarVermelho: false,
              observacao: obsTroca,
              sortKeyObs: todasDatasObs[0],
            });
          }
        }
        if (alteracoes.length === 0 && datasParaAplicar.length > 0) {
          avisos.push(
            'Os dois policiais possuem o mesmo código atual na prévia nestas datas — confira se a troca já foi aplicada ou ajuste o código manualmente abaixo.'
          );
        }
        if (
          item.tipoEvento === 'TROCA' &&
          (item.datasCompensacaoIso || []).some((iso) => diaNoMes(iso) === null)
        ) {
          const fora = (item.datasCompensacaoIso || [])
            .filter((iso) => diaNoMes(iso) === null)
            .map(formatarDataBr)
            .join(', ');
          avisos.push(`Compensação fora deste mês (${fora}): ajustado somente o dia dentro do mês atual.`);
        }
      } else if ((linhaA || linhaB) && item.tipoEvento === 'TROCA') {
        // Troca entre um policial deste pelotão e outro policial de outro pelotão
        const linhaAtiva = (linhaA || linhaB)!;
        if (datasTroca.length === 1 && datasComp.length === 1) {
          const iso1 = datasTroca[0];
          const iso2 = datasComp[0];
          const d1 = diaNoMes(iso1);
          const d2 = diaNoMes(iso2);
          if (
            d1 &&
            d2 &&
            d1 !== d2 &&
            ehCodigoServico(linhaAtiva.dias[d1]) === ehCodigoServico(linhaAtiva.dias[d2])
          ) {
            const d2NoAssunto = dataPertenceEscalaAssunto(iso2, item.assunto, extracoes);
            const d1NoAssunto = dataPertenceEscalaAssunto(iso1, item.assunto, extracoes);
            if (d2NoAssunto === true && d1NoAssunto === false) {
              datasParaAplicar = [iso2];
              avisos.push(
                `Dia ${formatarDataBr(iso1)} já aparenta estar aplicado na escala — ajustando somente ${formatarDataBr(iso2)}.`
              );
            } else {
              datasParaAplicar = [iso1];
              avisos.push(
                `Compensação em ${formatarDataBr(iso2)} já aparenta estar aplicada na escala — ajustando somente ${formatarDataBr(iso1)}.`
              );
            }
          }
        }

        const todasDatasObs = Array.from(new Set([...datasTroca, ...datasComp])).sort();
        const obsTroca = `TROCA DE SERVIÇO ${todasDatasObs.map(formatarDataCurtaObs).join(' E ')}`;
        let codPadrao: CodigoFrequencia = '2';
        for (const iso of todasDatasObs) {
          const d = diaNoMes(iso);
          if (d && ehCodigoServico(linhaAtiva.dias[d])) {
            codPadrao = linhaAtiva.dias[d];
            break;
          }
        }
        for (const iso of datasParaAplicar) {
          const d = diaNoMes(iso);
          if (!d) continue;
          const atual = linhaAtiva.dias[d];
          const novo: CodigoFrequencia = ehCodigoServico(atual) ? 'A' : codPadrao;
          pushAlteracao(linhaAtiva, d, iso, novo, {
            destacarAmarelo: false,
            destacarVermelho: false,
            observacao: obsTroca,
            sortKeyObs: todasDatasObs[0],
          });
        }
        avisos.push('O outro policial da troca pertence a outro pelotão; aplicando apenas o ajuste do efetivo atual.');
      }
    } else if (item.tipoEvento === 'ADEQUACAO_TROCA_DIA') {
      for (const { linha } of policiaisSujeitosMap.values()) {
        // Infere o código do turno que o policial deixou de cumprir no dia de folga
        let codigoTurnoRemovido: CodigoFrequencia | undefined;
        for (const iso of item.datasFolgaIso || []) {
          const d = diaNoMes(iso);
          if (d && ehCodigoServico(linha.dias[d])) {
            codigoTurnoRemovido = linha.dias[d];
            break;
          }
        }
        const codigoServicoFinal: CodigoFrequencia =
          item.codigoSugerido || codigoTurnoRemovido || '2';

        const obsParts: string[] = [];
        if ((item.datasFolgaIso || []).length > 0) {
          obsParts.push(`FOLGA ${(item.datasFolgaIso || []).map(formatarDataCurtaObs).join('/')}`);
        }
        if ((item.datasServicoIso || []).length > 0) {
          obsParts.push(`SERVIÇO ${(item.datasServicoIso || []).map(formatarDataCurtaObs).join('/')}`);
        }
        const obsAdequacao = `ADEQUAÇÃO ESCALA (${obsParts.join(' → ')})`;
        const sortKey = item.datasPrincipalIso[0] || ultimoDiaMesIso;

        for (const iso of item.datasFolgaIso || []) {
          const d = diaNoMes(iso);
          if (!d) continue;
          pushAlteracao(linha, d, iso, 'A', {
            destacarAmarelo: false,
            destacarVermelho: false,
            observacao: obsAdequacao,
            sortKeyObs: sortKey,
          });
        }
        for (const iso of item.datasServicoIso || []) {
          const d = diaNoMes(iso);
          if (!d) continue;
          pushAlteracao(linha, d, iso, codigoServicoFinal, {
            destacarAmarelo: false,
            destacarVermelho: false,
            observacao: obsAdequacao,
            sortKeyObs: sortKey,
          });
        }
      }
    } else if (item.tipoEvento === 'ADIDO_EXCLUSAO_MOTORISTA') {
      const inicioIso = item.datasPrincipalIso[0];
      const ehMotorista = normStr(item.textoOriginal).includes('motorista');
      if (inicioIso) {
        const pIni = parseIsoDate(inicioIso);
        const diaInicioMes =
          pIni && pIni.ano === ano && pIni.mes === mes ? pIni.dia : 1;
        for (const { linha } of policiaisSujeitosMap.values()) {
          // Se já está sendo escalado normalmente em dias úteis como motorista (ex.: 1 de seg a sex),
          // não sujar os sábados/domingos ('A') com alerta vermelho.
          let temTurnosAposInicio = false;
          if (ehMotorista) {
            for (let d = diaInicioMes; d <= totalDiasMes; d++) {
              if (ehCodigoServico(linha.dias[d])) {
                temTurnosAposInicio = true;
                break;
              }
            }
          }

          for (let d = diaInicioMes; d <= totalDiasMes; d++) {
            const atual = linha.dias[d];
            if (ehMotorista && temTurnosAposInicio && isFimDeSemana(ano, mes, d)) {
              continue;
            }
            const dataIso = formatarIso(ano, mes, d);
            // Limpa dias 'A' comuns e coloca alerta vermelho para conferência (preserva turnos reais trabalhados ou férias/LP)
            if (atual === 'A' && !linha.diasDestaqueAmarelo[d]) {
              pushAlteracao(linha, d, dataIso, '', {
                destacarAmarelo: false,
                destacarVermelho: true,
                observacao: item.observacaoCurta,
                sortKeyObs: inicioIso,
              });
            }
          }
        }
      }
    } else if (item.tipoEvento !== 'INFORMATIVO' && item.codigoSugerido !== undefined) {
      const datasNoMes = datasPrincipalEfetivas.filter((iso) => diaNoMes(iso) !== null);
      const datasForaMes = datasPrincipalEfetivas.filter((iso) => diaNoMes(iso) === null);
      const dispensaParcial =
        item.tipoEvento === 'FOLGA_DISPENSA' && ehDispensaParcialDeUmTurno(item);
      const servicoSemHorario =
        item.tipoEvento === 'SERVICO_ESCALA' &&
        !item.horarioTexto &&
        item.formatoOrigem !== 'ESCALA_EXTRAORDINARIA';

      if (
        (item.tipoEvento === 'CONVALESCENCA' ||
          item.tipoEvento === 'LUTO' ||
          item.tipoEvento === 'DS' ||
          item.tipoEvento === 'FOLGA_DISPENSA' ||
          item.tipoEvento === 'SOBRESTAMENTO_SERVICO') &&
        datasForaMes.length > 0 &&
        datasPrincipalEfetivas.length > 1
      ) {
        avisos.push(
          `Período total de ${datasPrincipalEfetivas.length} dias (${formatarDataBr(datasPrincipalEfetivas[0])} a ${formatarDataBr(datasPrincipalEfetivas[datasPrincipalEfetivas.length - 1])}): aplicando ${datasNoMes.length} dia(s) neste mês (${datasForaMes.length} dia(s) em outro mês).`
        );
      }

      const periodoEfetivo =
        datasPrincipalEfetivas.length > 0
          ? formatarPeriodoCurtoObs(
              datasPrincipalEfetivas[0],
              datasPrincipalEfetivas[datasPrincipalEfetivas.length - 1]
            )
          : '';
      const obsEvento =
        datasPrincipalEfetivas.length > 0 && item.tipoEvento === 'CONVALESCENCA'
          ? `${
              item.codigoSugerido === 'LTS'
                ? 'LTS'
                : item.codigoSugerido === 'LP'
                  ? 'LP'
                  : item.codigoSugerido === 'F'
                    ? 'FÉRIAS'
                    : 'CONVAL'
            } ${periodoEfetivo}`
          : datasPrincipalEfetivas.length > 0 && item.tipoEvento === 'DS'
            ? `DS ${periodoEfetivo}`
            : datasPrincipalEfetivas.length > 0 && item.tipoEvento === 'LUTO'
              ? `${
                  /nupcia|gala/i.test(normStr(item.textoOriginal))
                    ? 'NÚPCIAS'
                    : /paternidade/i.test(normStr(item.textoOriginal))
                      ? 'LIC PATERNIDADE'
                      : 'LUTO'
                } ${periodoEfetivo}`
              : datasPrincipalEfetivas.length > 0 && item.tipoEvento === 'SOBRESTAMENTO_SERVICO'
                ? `SOBRESTAMENTO ${periodoEfetivo}`
                : item.observacaoCurta;

      let sugeriuServicoSemHorario = false;
      for (const { linha } of policiaisSujeitosMap.values()) {
        for (const iso of datasNoMes) {
          const d = diaNoMes(iso);
          if (!d) continue;
          const chaveOverride = `${item.id}_${linha.reBase}_${d}`;
          const temOverride = codigosOverride !== undefined && codigosOverride[chaveOverride] !== undefined;
          // Quando a OS escala o PM sem informar horário exato, não sobrescreve quem já está de serviço na prévia
          // (aplica sugestão apenas em quem está de folga 'A' ou em branco '')
          if (servicoSemHorario && !temOverride && ehCodigoServico(linha.dias[d])) {
            continue;
          }
          let codNovo = item.codigoSugerido;
          // Se o policial estava de dobra (cód. '3' = Diurno + Noturno) e foi dispensado de apenas 1 turno específico,
          // reduz 3 -> 2 em vez de zerar o dia inteiro para 'A'!
          if (dispensaParcial && linha.dias[d] === '3') {
            codNovo = '2';
            avisos.push(
              `Dobra no dia ${formatarDataBr(iso)} (cód. 3): dispensa parcial de 1 turno altera 3 → 2 (preserva o outro turno).`
            );
          }
          if (servicoSemHorario && !temOverride && linha.dias[d] !== codNovo) {
            sugeriuServicoSemHorario = true;
          }
          pushAlteracao(linha, d, iso, codNovo, {
            destacarAmarelo: Boolean(item.destacarAmarelo),
            destacarVermelho: Boolean(item.destacarVermelho),
            observacao: obsEvento,
            sortKeyObs: datasNoMes[0],
          });
        }
      }
      if (sugeriuServicoSemHorario) {
        avisos.push(
          `OS sem horário explícito: sugerido código "${item.codigoSugerido}" para policiais em folga/vazio (ajuste no seletor se necessário).`
        );
      }
    }

    // 3.5 Aplica eventuais ajustes manuais (codigosOverride) em qualquer policial da prévia citado no item
    // (inclusive em itens informativos, trocas com códigos iguais ou colegas secundários)
    if (codigosOverride) {
      const prefixoItem = `${item.id}_`;
      for (const [chave, codManual] of Object.entries(codigosOverride)) {
        if (!chave.startsWith(prefixoItem)) continue;
        const resto = chave.slice(prefixoItem.length);
        const lastUnderscore = resto.lastIndexOf('_');
        if (lastUnderscore <= 0) continue;
        const reBaseOv = resto.slice(0, lastUnderscore);
        const diaOv = parseInt(resto.slice(lastUnderscore + 1), 10);
        if (Number.isNaN(diaOv) || diaOv < 1 || diaOv > totalDiasMes) continue;
        const entryPm = policiaisCasadosMap.get(reBaseOv);
        if (!entryPm) continue;
        const dataIsoOv = formatarIso(ano, mes, diaOv);
        if (!dataIsoOv) continue;
        pushAlteracao(entryPm.linha, diaOv, dataIsoOv, codManual, {
          observacao: item.observacaoCurta || `OS ${item.osNumero}`,
          sortKeyObs: dataIsoOv,
        });
      }
    }

    // 4. Calcula delta de 1/2 DA e AA por policial afetado
    const impactosPorPolicial: ImpactoPolicialOS[] = [];
    const altPorPm = new Map<string, AlteracaoDiaOS[]>();
    for (const alt of alteracoes) {
      const lista = altPorPm.get(alt.reBase) || [];
      lista.push(alt);
      altPorPm.set(alt.reBase, lista);
    }

    for (const [reBase, mudancas] of altPorPm.entries()) {
      const linha = policiaisCasadosMap.get(reBase)?.linha;
      if (!linha) continue;
      const antes = calcularTotaisLinha(linha.dias, totalDiasMes);
      const diasSimulados: Record<number, CodigoFrequencia> = { ...linha.dias };
      for (const m of mudancas) {
        diasSimulados[m.dia] = m.codigoDepois;
      }
      const depois = calcularTotaisLinha(diasSimulados, totalDiasMes);
      mudancas.sort((a, b) => a.dia - b.dia);
      impactosPorPolicial.push({
        reBase,
        label: labelPolicial(linha),
        deltaMeiaDA: depois.meiaDA - antes.meiaDA,
        deltaAA: depois.aa - antes.aa,
        mudancas,
      });
    }

    const classificacao =
      alteracoes.length > 0 ? 'IMPACTO_PELOTAO' : 'INFORMATIVO_PELOTAO';

    return {
      item,
      status,
      classificacao,
      policiaisCasados,
      alteracoes,
      impactosPorPolicial,
      avisos,
    };
  });
}
