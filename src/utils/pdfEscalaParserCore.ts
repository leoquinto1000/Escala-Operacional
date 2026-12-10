import type {
  AdidoExternoPdf,
  AlocacaoPagina1,
  AfastamentoPdf,
  CategoriaAfastamentoPdf,
  MissaoExtraPdf,
  PolicialIdentificacao,
  Regime5x2Pdf,
  ResultadoExtracaoPdf,
  TrocaObservacaoPdf,
} from '../types/frequencia';

export interface PdfTextItem {
  x: number;
  y: number;
  w: number;
  cx: number;
  str: string;
}

export interface PdfPageLayout {
  width: number;
  height: number;
  items: PdfTextItem[];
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
  `(${RANK_PATTERN})\\s*(?:(?:\\d[º°ª]?\\s*Cl?|2Cl?)\\s*)?(?:PM(?:\\s*\\d[º°ª]?\\s*Cl?|\\s*2Cl?)?\\s+)?${RE_PATTERN}(?:\\s*[-–—]\\s*|\\s+)([A-Za-zÀ-ÿ0-9.'-]+(?:(?!\\s+(?:(?:e|o|a|com)\\s+){0,2}(?:${RANK_PATTERN})\\s*(?:(?:\\d[º°ª]?\\s*Cl?|2Cl?)\\s*)?(?:PM\\b|\\d{5,6}-))\\s+[A-Za-zÀ-ÿ0-9.'-]+){0,3})`,
  'gi'
);

const PM_REGEX_LINE = new RegExp(
  `^\\*?\\s*(${RANK_PATTERN})\\s*(?:(?:\\d[º°ª]?\\s*Cl?|2Cl?)\\s*)?(?:PM(?:\\s*\\d[º°ª]?\\s*Cl?|\\s*2Cl?)?\\s+)?${RE_PATTERN}(?:\\s*[-–—]\\s*|\\s+)(.+)$`,
  'i'
);

const PM_NO_RE_LINE = new RegExp(
  `^\\*?\\s*(${RANK_PATTERN})\\s*(?:(?:\\d[º°ª]?\\s*Cl?|2Cl?)\\s*)?PM(?:\\s*\\d[º°ª]?\\s*Cl?|\\s*2Cl?)?\\s+([A-Za-zÀ-ÿ.'-]{3,}(?:\\s+[A-Za-zÀ-ÿ.'()-]+){0,3})$`,
  'i'
);

function normalizarRePdf(raw: string): string {
  return raw.replace(/\./g, '').replace(/\s+/g, '').toUpperCase();
}

function limparNomeGuerra(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, '') // remove (Enc), (M), (Aux), (Enc/M)
    .replace(/\b(?:Enc|Aux|M)\)/gi, '') // remove typo "Enc)" without opening paren
    .replace(/\*[A-Za-z]\*/g, '') // remove *F* (Feminino) and similar single-letter markers
    .replace(/[*]+/g, '')
    .replace(/^[-–—]+\s*/, '')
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

function ehPostoOficial(postoGrad: string): boolean {
  const norm = (postoGrad || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  if (norm.includes('SUBTEN') || norm.includes('SUB TEN')) return false;
  return (
    norm.includes('CEL') ||
    norm.includes('MAJ') ||
    norm.includes('CAP') ||
    norm.includes('ASP') ||
    /\bTEN\b/.test(norm)
  );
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
  startHour: number;
} | null {
  const m = texto.match(
    /(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*(?:min)?\s*(?:às|as|ás|a|-|–|x|×)\s*(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*(?:min)?/i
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
    startHour: h1,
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
    // Compacta palavras com letras espaçadas típicas de cabeçalhos ("4º B P R v - 1ª C I A/Rv" / "G R U P O T Á T I C O ...")
    const txtCompactado = l.text
      .replace(/\bC\s+O\s+M\s+A\s+N\s+D\s+O\b/gi, 'COMANDO')
      .replace(/\bD\s+E\b/gi, 'DE')
      .replace(/\bP\s+O\s+L\s+I\s+C\s+I\s+A\s+M\s+E\s+N\s+T\s+O\b/gi, 'POLICIAMENTO')
      .replace(/\bR\s+O\s+D\s+O\s+V\s+I\s+[ÁA]\s+R\s+I\s+O\b/gi, 'RODOVIÁRIO')
      .replace(
        /\bG\s*R\s*U\s*P\s*O\s+T\s*[ÁA]\s*T\s*I\s*C\s*O\s+O\s*S\s*T\s*E\s*N\s*S\s*I\s*V\s*O(?:\s+R\s*O\s*D\s*O\s*V\s*I\s*[ÁA]\s*R\s*I\s*O|\s+RODOVI[ÁA]RIO)?\b/gi,
        'TOR'
      )
      .replace(/\bB\s*P\s*R\s*v\b/gi, 'BPRv')
      .replace(/\bC\s*I\s*A\b/gi, 'Cia')
      .replace(/\bP\s*E\s*L\b/gi, 'Pel');
    if (/POL[IÍ]CIA MILITAR|ESCALA\s+(?:DE\s+SERVI|ADMINISTRATIVA|OPERACIONAL)/i.test(txtCompactado)) continue;
    if (/(BPRv|BPM|Cia|Pel|CPRv|CPChq|CPA|BAEP|TOR)/i.test(txtCompactado)) {
      const limpo = txtCompactado
        .replace(/^COMANDO\s+DE\s+POLICIAMENTO\s+RODOVI[ÁA]RIO\s*[-–/]\s*/i, '')
        .replace(/^CPRv\s*[-/–]\s*/i, '')
        .replace(/\s*[-–]\s*/g, ' / ')
        .replace(/\s*\/\s*(?!Rv\b)/gi, ' / ')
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

  // 1. DD-mmm-YY(YY) / DD/mmm/YY(YY) / DD.mmm.YY(YY) / DD mmm YY(YY) / DDMMMYY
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

  // 3. DD/MM without year
  const mNumShort = limpo.match(
    /^(?:(?:dom|seg|ter|qua|qui|sex|sab|sáb)[a-zç.-]*\s*[-–:]?\s*)?(\d{1,2})\/(\d{1,2})$/i
  );
  if (mNumShort) {
    const dia = parseInt(mNumShort[1], 10);
    const mes = parseInt(mNumShort[2], 10);
    if (isValidCalendarDate(anoFallback, mes, dia)) {
      return formatIso(anoFallback, mes, dia);
    }
  }

  return null;
}

function parseDataBarra(token: string, anoFallback: number): string | null {
  const limpo = token.replace(/\s+/g, '').trim();
  if (!limpo || limpo.includes('*')) return null;
  const m = limpo.match(/^(\d{1,2})[-/.]0?(\d{1,2})[-/.](\d{2,6})$/);
  if (!m) return null;
  const dia = parseInt(m[1], 10);
  const mes = parseInt(m[2], 10);
  let ano: number;
  if (m[3].length > 4) {
    // Corrige erro de digitação de 5-6 dígitos no ano (ex.: "14/11/120226" -> 2026)
    const ultimos2 = 2000 + parseInt(m[3].slice(-2), 10);
    ano = ultimos2 >= 2020 && ultimos2 <= 2040 ? ultimos2 : anoFallback;
  } else {
    ano = parseInt(m[3], 10);
    if (ano < 100) ano += 2000;
  }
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
  for (const it of itemsP1) {
    if (it.y > 180) continue;
    const mNum = it.str.match(/N[º°]?\s*\d{2,4}\/\d{2,4}\/(\d{2,4})/i);
    if (mNum) {
      let y = parseInt(mNum[1], 10);
      if (y < 100) y += 2000;
      if (y >= 2020 && y <= 2040) return y;
    }
  }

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
  // Normaliza preposição colada na data (ex.: "EM04DEZ26" -> "EM 04DEZ26")
  const textoNorm = texto.replace(
    /\b(EM|DE|A|À|AT[EÉ])(\d{1,2}(?:JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ))/gi,
    '$1 $2'
  );

  const multiRegex =
    /((?:\d{1,2}\s*,\s*)+\d{1,2}(?:\s*e\s*\d{1,2})?|\d{1,2}\s*e\s*\d{1,2})\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)(\d{2,4})?/gi;
  let mm: RegExpExecArray | null;
  const consumedRanges: Array<[number, number]> = [];
  while ((mm = multiRegex.exec(textoNorm)) !== null) {
    consumedRanges.push([mm.index, mm.index + mm[0].length]);
    const nums = mm[1].match(/\d{1,2}/g) || [];
    for (const n of nums) {
      const iso = parseDataCurtaTexto(n, mm[2], mm[3], anoFallback);
      if (iso) datas.push(iso);
    }
  }

  const rangeRegex =
    /\bde\s+(\d{1,2})\s*(?:a|à|até)\s*(\d{1,2})\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)(\d{2,4})?/gi;
  let rm: RegExpExecArray | null;
  while ((rm = rangeRegex.exec(textoNorm)) !== null) {
    consumedRanges.push([rm.index, rm.index + rm[0].length]);
    const d1 = parseInt(rm[1], 10);
    const d2 = parseInt(rm[2], 10);
    for (let d = d1; d <= d2; d++) {
      const iso = parseDataCurtaTexto(String(d), rm[3], rm[4], anoFallback);
      if (iso) datas.push(iso);
    }
  }

  const singleRegex =
    /\b(\d{1,2})\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)(\d{2,4})?\b/gi;
  let sm: RegExpExecArray | null;
  while ((sm = singleRegex.exec(textoNorm)) !== null) {
    const insideConsumed = consumedRanges.some(([a, b]) => sm!.index >= a && sm!.index < b);
    if (insideConsumed) continue;
    const iso = parseDataCurtaTexto(sm[1], sm[2], sm[3], anoFallback);
    if (iso) datas.push(iso);
  }

  const slashRegex = /\b(\d{1,2}\/0?\d{1,2}\/\d{2,6})\b/g;
  let sl: RegExpExecArray | null;
  while ((sl = slashRegex.exec(textoNorm)) !== null) {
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
    nomeBruto = nomeBruto
      .replace(
        /\s+(?:troca|inverte|trabalha|fica|permanece|cumpre|participa|participam|se|e|a|o|com|adido|adida|em|no|na|nos|nas|à)\b.*$/i,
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

function extrairPoliciaisTextoFlexivel(texto: string): PolicialIdentificacao[] {
  const encontrados: PolicialIdentificacao[] = [];
  const regex = new RegExp(
    `(${RANK_PATTERN})\\s*(?:(?:\\d[º°ª]?\\s*Cl?|2Cl?)\\s*)?PM(?:\\s*\\d[º°ª]?\\s*Cl?|\\s*2Cl?)?\\s+(?:${RE_PATTERN}\\s+)?([A-Za-zÀ-ÿ.'-]+(?:\\s+[A-Za-zÀ-ÿ.'-]+){0,2})`,
    'gi'
  );
  let m: RegExpExecArray | null;
  while ((m = regex.exec(texto)) !== null) {
    let nomeBruto = m[3];
    nomeBruto = nomeBruto
      .replace(/[,;:].*$/, '')
      .replace(
        /\s+(?:troca|inverte|trabalha|fica|permanece|cumpre|participa|participam|se|e|a|o|com|adido|adida|em|no|na|nos|nas|à|para|pelo|pela)\b.*$/i,
        ''
      )
      .trim();
    const nome = limparNomeGuerra(nomeBruto);
    if (nome && nome.length >= 2) {
      encontrados.push({
        postoGrad: normalizarPosto(m[1]),
        re: m[2] ? normalizarRePdf(m[2]) : '',
        nome,
      });
    }
  }
  return encontrados;
}

function classificarCategoriaAfastamento(
  tipoRaw: string,
  secaoAtual: string,
  terminoIndeterminado = false,
  mesmoDia = false
): CategoriaAfastamentoPdf {
  const norm = tipoRaw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  const ehSecaoRestricao = secaoAtual === 'RESTRICAO';
  // Códigos compostos de restrição médica (ex.: "LP - OU - SP", "SN - LP", "LP/OU/SP") nunca são Licença-Prêmio/DS/CV/FS
  const ehListaCodigosRestricao =
    /^[a-z]{2,3}(?:\s*[-–\/,;]\s*[a-z]{2,3})+$/.test(norm.trim()) &&
    !norm.includes('ferias') &&
    !norm.includes('luto') &&
    !norm.includes('lts');
  if (ehListaCodigosRestricao) {
    return 'OUTRO';
  }

  // Gozo/retomada de saldo de férias sobrestadas com início e término definidos (ex.: "Férias (05 dias) sobrestadas 11/05 a 15/05").
  // Quando for 1 dia pontual ("Férias Sobrestadas (01 dias)" ou Início === Término), trata-se de SOBRESTAMENTO (ex.: Eleições).
  const ehUmDiaSobrest = mesmoDia || /\b0?1\s*(?:\(\s*um\s*\)\s*)?dias?\b/.test(norm);
  if (norm.includes('ferias') && norm.includes('sobrestad') && !terminoIndeterminado && !ehUmDiaSobrest) {
    return 'FERIAS';
  }
  if (norm.includes('sobrest')) return 'SOBRESTAMENTO';
  if (norm.includes('ferias')) return 'FERIAS';
  // Na seção de Restrição Médica, a sigla "LP" significa restrição médica (Longa Permanência), NUNCA Licença-Prêmio
  if (
    norm.includes('licenca premio') ||
    norm.includes('licenca-premio') ||
    (!ehSecaoRestricao && /\blp\b/.test(norm))
  ) {
    return 'LP';
  }
  if (norm.includes('patern')) return 'LIC_PATERNIDADE';
  if (norm.includes('nupc') || norm.includes('gala') || norm.includes('casamento')) {
    return 'NUPCIAS';
  }
  if (norm.includes('lts') || norm.includes('tratamento de saude')) return 'LTS';
  if (norm.includes('convalesc') || norm.includes('conval') || (!ehSecaoRestricao && /\bcv\b/.test(norm))) {
    return 'CONVALESCENCA';
  }
  if (norm.includes('luto')) return 'LUTO';
  if (norm.includes('dispensa') || (!ehSecaoRestricao && /\bds\b/.test(norm))) return 'DS';
  if (norm.includes('folga') || norm.includes('compensac')) return 'FOLGA';
  if (norm.includes('disposi')) return 'DISPOSICAO';
  if (norm.includes('falta') || (!ehSecaoRestricao && /\bfs\b/.test(norm))) return 'FS';
  if (norm.includes('paapm')) return 'PAAPM';
  if (norm.includes('diaria') || norm.includes('diligencia')) return 'DIARIA_DILIGENCIA';
  if (
    norm.includes('cep') ||
    norm.includes('curso eef') ||
    /\beef\b/.test(norm) ||
    (norm.includes('curso') && terminoIndeterminado)
  ) {
    return 'CURSO_LONGO';
  }
  if (
    norm.includes('eap') ||
    norm.includes('fuzil') ||
    norm.includes('sat') ||
    norm.includes('habilit') ||
    norm.includes('habilt') ||
    norm.includes('camara tematica') ||
    norm.includes('ain') ||
    norm.includes('estagio') ||
    norm.includes('curso') ||
    secaoAtual === 'CURSOS'
  ) {
    return 'CURSO_CURTO';
  }
  return 'OUTRO';
}

function extrairLinhaAfastamentoFlexivel(
  cells: PdfTextItem[],
  anoDoc: number,
  ultimoPm?: PolicialIdentificacao | null
): {
  pm: PolicialIdentificacao;
  tipo: string;
  dataInicioIso: string;
  dataTerminoIso: string;
  terminoIndeterminado: boolean;
} | null {
  const sorted = [...cells].sort((a, b) => a.x - b.x);
  const fullText = sorted.map((c) => c.str).join(' ');

  const pms = extrairPoliciaisTexto(fullText);

  const fullDateCells: Array<{ idx: number; x: number; iso: string }> = [];
  const fallbackDateCells: Array<{ idx: number; x: number; iso: string }> = [];
  for (let i = 0; i < sorted.length; i++) {
    const tokens = sorted[i].str.trim().split(/\s+/);
    for (const rawTk of tokens) {
      const tk = rawTk.replace(/^[()[\],.;:]+|[()[\],.;:]+$/g, '');
      if (!tk) continue;
      const isoFull = parseDataBarra(tk, anoDoc);
      if (isoFull) {
        fullDateCells.push({ idx: i, x: sorted[i].x, iso: isoFull });
      } else if (tokens.length === 1) {
        // Aceitar data curta/cabeçalho apenas em células exclusivas de data,
        // evitando capturar datas embutidas na descrição (ex.: "Compensação 07/09").
        const isoShort = parseDataCabecalho(tk, anoDoc);
        if (isoShort) {
          fallbackDateCells.push({ idx: i, x: sorted[i].x, iso: isoShort });
        }
      }
    }
  }
  const dateCells = fullDateCells.length > 0 ? fullDateCells : fallbackDateCells;

  if (dateCells.length === 0) return null;

  let dataInicioIso = dateCells[0].iso;
  let dataTerminoIso = dateCells.length >= 2 ? dateCells[dateCells.length - 1].iso : dataInicioIso;
  if (dateCells.length >= 2 && dataInicioIso > dataTerminoIso) {
    // Corrige erro de digitação no ano (ex.: Início 14/07/2027 e Término 28/07/2026)
    const [y1, m1, d1] = dataInicioIso.split('-').map(Number);
    const [y2, m2, d2] = dataTerminoIso.split('-').map(Number);
    if (y1 > y2 && isValidCalendarDate(y2, m1, d1) && formatIso(y2, m1, d1) <= dataTerminoIso) {
      dataInicioIso = formatIso(y2, m1, d1);
    } else if (
      y1 !== anoDoc &&
      isValidCalendarDate(anoDoc, m1, d1) &&
      formatIso(anoDoc, m1, d1) <= dataTerminoIso
    ) {
      dataInicioIso = formatIso(anoDoc, m1, d1);
    } else if (
      y2 !== anoDoc &&
      isValidCalendarDate(anoDoc, m2, d2) &&
      dataInicioIso <= formatIso(anoDoc, m2, d2)
    ) {
      dataTerminoIso = formatIso(anoDoc, m2, d2);
    }
  }
  const firstDateX = dateCells[0].x;
  const textoAposInicio = sorted
    .filter((c) => c.x > firstDateX + 2)
    .map((c) => c.str)
    .join(' ');
  const temAsteriscoTermino =
    dateCells.length < 2 &&
    (/\*{2,}/.test(textoAposInicio) ||
      /\*{2,}/.test(sorted[dateCells[0].idx]?.str || '') ||
      /\bindeterminad/i.test(textoAposInicio));

  const pmRegex = new RegExp(PM_REGEX_GLOBAL.source, 'i');
  const mPm = fullText.match(pmRegex);
  let pmText = '';
  let tipoText = '';

  const nonDateCells = sorted.filter((c) => c.x < firstDateX - 2);
  if (pms.length === 0) {
    // 1) Tentar identificar linha com Posto/Grad + PM + Nome SEM RE (ex.: "2º Sgt PM Benavides | Férias (15 dias) | 18/08/2026 | 01/09/2026")
    const tipoInicioRegex =
      /^(?:ferias|férias|licen|lts|conval|folga|compens|cep|eap|luto|sobrest|disp|nupc|patern|camara|câmara|hab|sat|di[aá]ria|dilig|a\s+dispos|treinament|concurso|curso|est[aá]gio|paapm|falta)/i;
    let pmSemRe: PolicialIdentificacao | null = null;
    let tipoSemRe = '';

    if (nonDateCells.length >= 2) {
      let acc = '';
      let splitIdx = 0;
      for (let i = 0; i < nonDateCells.length; i++) {
        if (i > 0 && tipoInicioRegex.test(nonDateCells[i].str)) break;
        acc = acc ? `${acc} ${nonDateCells[i].str}` : nonDateCells[i].str;
        const mNoRe = acc.match(PM_NO_RE_LINE);
        if (mNoRe) {
          pmSemRe = {
            postoGrad: normalizarPosto(mNoRe[1]),
            re: '',
            nome: limparNomeGuerra(mNoRe[2]),
          };
          splitIdx = i + 1;
          if (
            splitIdx < nonDateCells.length &&
            nonDateCells[splitIdx].x - (nonDateCells[i].x + nonDateCells[i].w) < 8 &&
            !tipoInicioRegex.test(nonDateCells[splitIdx].str)
          ) {
            pmSemRe.nome = limparNomeGuerra(`${pmSemRe.nome} ${nonDateCells[splitIdx].str}`);
            splitIdx++;
          }
          break;
        }
      }
      if (pmSemRe && pmSemRe.nome) {
        tipoSemRe = nonDateCells
          .slice(splitIdx)
          .map((c) => c.str)
          .join(' ')
          .replace(/[*]+/g, '')
          .trim();
      }
    }

    if (pmSemRe && pmSemRe.nome && tipoSemRe) {
      const tipoNormSemRe = tipoSemRe
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      const ehUmDiaExplicito = /\b0?1\s*(?:\(\s*um\s*\)\s*)?dia\b/i.test(tipoNormSemRe);
      const ehMedicoSemTermino =
        dateCells.length === 1 &&
        (tipoNormSemRe.includes('conval') || tipoNormSemRe.includes('lts'));
      return {
        pm: pmSemRe,
        tipo: tipoSemRe,
        dataInicioIso,
        dataTerminoIso,
        terminoIndeterminado: (temAsteriscoTermino && !ehUmDiaExplicito) || ehMedicoSemTermino,
      };
    }

    // 2) Linha de continuação sem nome do PM repetido -> herda ultimoPm
    if (!ultimoPm) return null;
    tipoText = nonDateCells
      .map((c) => c.str)
      .join(' ')
      .replace(/[*]+/g, '')
      .trim();
    const tipoNorm = tipoText
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (
      !tipoText ||
      !/(sobrest|ferias|licen|lts|conval|folga|compens|cep|eap|luto|disp|nupc|patern|camara|hab|sat|disposi|falta|eleic)/.test(
        tipoNorm
      )
    ) {
      return null;
    }
    const ehUmDiaExplicito = /\b0?1\s*(?:\(\s*um\s*\)\s*)?dia\b/i.test(tipoNorm);
    return {
      pm: ultimoPm,
      tipo: tipoText,
      dataInicioIso,
      dataTerminoIso,
      terminoIndeterminado: temAsteriscoTermino && !ehUmDiaExplicito,
    };
  }

  if (nonDateCells.length >= 2) {
    let acc = '';
    let splitIdx = 0;
    for (let i = 0; i < nonDateCells.length; i++) {
      acc = acc ? `${acc} ${nonDateCells[i].str}` : nonDateCells[i].str;
      if (PM_REGEX_LINE.test(acc)) {
        pmText = acc;
        splitIdx = i + 1;
        if (
          splitIdx < nonDateCells.length &&
          nonDateCells[splitIdx].x - (nonDateCells[i].x + nonDateCells[i].w) < 8 &&
          !/^(ferias|férias|licen|lts|conval|folga|compens|cep|eap|luto|sobrest|disp|nupc|patern|camara|câmara|hab|sat|di[aá]ria|dilig|a\s+dispos)/i.test(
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

  if (!tipoText && mPm && mPm.index !== undefined) {
    const afterPm = fullText.slice(mPm.index + mPm[0].length);
    const strippedDates = afterPm
      .replace(/\b\d{1,2}[-/.]0?\d{1,2}[-/.]\d{2,4}\b/g, '')
      .replace(/[*]+/g, '')
      .trim();
    tipoText = strippedDates;
  }

  if (!tipoText) return null;

  const pmCleanMatch = (pmText || fullText).match(PM_REGEX_LINE);
  const pmFinal: PolicialIdentificacao = pmCleanMatch
    ? {
        postoGrad: normalizarPosto(pmCleanMatch[1]),
        re: normalizarRePdf(pmCleanMatch[2]),
        nome: limparNomeGuerra(pmCleanMatch[3]),
      }
    : pms[0];

  const tipoNormFinal = tipoText
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const ehUmDiaExplicito = /\b0?1\s*(?:\(\s*um\s*\)\s*)?dia\b/i.test(tipoNormFinal);
  const ehMedicoSemTermino =
    dateCells.length === 1 &&
    (tipoNormFinal.includes('conval') || tipoNormFinal.includes('lts'));

  return {
    pm: pmFinal,
    tipo: tipoText,
    dataInicioIso,
    dataTerminoIso,
    terminoIndeterminado: (temAsteriscoTermino || ehMedicoSemTermino) && !ehUmDiaExplicito,
  };
}

function processarObservacoesNumeradas(params: {
  observacoes: Array<{ numero: string; texto: string }>;
  anoDocumento: number;
  datasSemanaIso: string[];
  afastamentosPagina2: AfastamentoPdf[];
  trocasEInversoes: TrocaObservacaoPdf[];
  missoesExtras: MissaoExtraPdf[];
  regimes5x2: Regime5x2Pdf[];
  adidosExternos: AdidoExternoPdf[];
}): void {
  const {
    observacoes,
    anoDocumento,
    datasSemanaIso,
    afastamentosPagina2,
    trocasEInversoes,
    missoesExtras,
    regimes5x2,
    adidosExternos,
  } = params;

  const mesDocRef = datasSemanaIso[0] ? parseInt(datasSemanaIso[0].slice(5, 7), 10) : 0;
  const corrigirAnoTypoObs = (iso: string): string => {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d || y === anoDocumento || Math.abs(y - anoDocumento) !== 1) return iso;
    const ehViradaAno =
      (mesDocRef === 1 && m === 12 && y === anoDocumento - 1) ||
      (mesDocRef === 12 && m === 1 && y === anoDocumento + 1);
    if (ehViradaAno) return iso;
    return isValidCalendarDate(anoDocumento, m, d) ? formatIso(anoDocumento, m, d) : iso;
  };

  for (const obs of observacoes) {
    const norm = obs.texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

    // Adido ao Pelotão TOR permanece ativo no pelotão (NÃO entra em adidosExternos),
    // mas registra disposição em aberto para sinalizar conferência da escala TOR nos dias sem escala na Pág. 1
    const ehAdidoTor =
      norm.includes('pelotao tor') ||
      norm.includes('pel tor') ||
      /\badid[oa]s?\s+ao\s+tor\b/.test(norm);

    if (ehAdidoTor && /\badid[oa]s?\b/.test(norm)) {
      const pms = extrairPoliciaisTexto(obs.texto);
      const datas = extrairDatasTexto(obs.texto, anoDocumento).sort();
      if (pms.length > 0 && datas.length > 0) {
        for (const pm of pms) {
          afastamentosPagina2.push({
            postoGrad: pm.postoGrad,
            re: pm.re,
            nome: pm.nome,
            categoria: 'DISPOSICAO',
            tipoDescricao: 'Adido ao Pelotão TOR',
            dataInicioIso: datas[0],
            dataTerminoIso: datas[0],
            terminoIndeterminado: true,
          });
        }
      }
      continue;
    }

    if (
      !ehAdidoTor &&
      (/\badid[oa]s?\s+ao\b/.test(norm) ||
        norm.includes('disposicao do em') ||
        norm.includes('disposicao do cprv')) &&
      (/\bem[\s/]*(?:p[\s/]*[1-6]|setcor)\b/.test(norm) || norm.includes('cprv'))
    ) {
      const pms = extrairPoliciaisTexto(obs.texto);
      if (pms.length > 0) {
        const datas = extrairDatasTexto(obs.texto, anoDocumento).sort();
        const mDestino = obs.texto.match(/\b(EM[\s/]*(?:P[\s/]*[1-6]|SetCor)|CPRv)\b/i);
        const destino = mDestino
          ? mDestino[1]
              .replace(/\s+/g, '/')
              .replace(/\/+/g, '/')
              .toUpperCase()
              .replace(/P\/([1-6])/g, 'P$1')
          : norm.includes('cprv')
            ? 'CPRV'
            : 'EM';
        adidosExternos.push({
          ...pms[0],
          dataInicioIso: datas[0],
          destino,
          textoOriginal: obs.texto,
        });
      }
      continue;
    }

    // Sobrestamento mencionado apenas nas Observações numeradas
    if (norm.includes('sobrest')) {
      const pms = extrairPoliciaisTexto(obs.texto);
      const datas = extrairDatasTexto(obs.texto, anoDocumento).sort();
      if (pms.length > 0 && datas.length > 0) {
        const ehUmDia = /\b0?1\s*(?:\(\s*um\s*\)\s*)?dia\b/i.test(norm);
        const indeterminado =
          !ehUmDia &&
          datas.length === 1 &&
          (/\*{2,}/.test(obs.texto) ||
            norm.includes('indeterminad') ||
            norm.includes('a contar'));
        for (const pm of pms) {
          afastamentosPagina2.push({
            postoGrad: pm.postoGrad,
            re: pm.re,
            nome: pm.nome,
            categoria: 'SOBRESTAMENTO',
            tipoDescricao: obs.texto,
            dataInicioIso: datas[0],
            dataTerminoIso: datas[datas.length - 1],
            terminoIndeterminado: indeterminado || undefined,
          });
        }
      }
      continue;
    }

    // Regime 5x2 (08h às 18h): segunda a sexta = 1, sáb/dom = A
    if (/\b5\s*[x×]\s*2\b/.test(norm)) {
      const pms = extrairPoliciaisTexto(obs.texto);
      const datas = extrairDatasTexto(obs.texto, anoDocumento).sort();
      if (pms.length > 0 && datas.length > 0) {
        regimes5x2.push({
          numeroObs: obs.numero,
          textoOriginal: obs.texto,
          policiais: pms,
          dataInicioIso: datas[0],
          dataTerminoIso: datas.length >= 2 ? datas[datas.length - 1] : undefined,
        });
      }
      continue;
    }

    if (
      (norm.includes('troca') || norm.includes('inverte') || norm.includes('trabalha no lugar')) &&
      !norm.includes('deverao ser solicitadas') &&
      !norm.includes('antecedencia')
    ) {
      let pms = extrairPoliciaisTexto(obs.texto);
      if (pms.length < 2) {
        const flex = extrairPoliciaisTextoFlexivel(obs.texto);
        if (flex.length > pms.length) pms = flex;
      }
      if (pms.length >= 1) {
        const idxComp = norm.indexOf('compensac');
        const parteTroca = idxComp >= 0 ? obs.texto.slice(0, idxComp) : obs.texto;
        const parteComp = idxComp >= 0 ? obs.texto.slice(idxComp) : '';

        const datasTrocaIso = Array.from(
          new Set(extrairDatasTexto(parteTroca, anoDocumento).map(corrigirAnoTypoObs))
        );
        const datasComp = Array.from(
          new Set((parteComp ? extrairDatasTexto(parteComp, anoDocumento) : []).map(corrigirAnoTypoObs))
        );
        const dataCompensacaoIso = datasComp[0] || undefined;
        const datasCompensacaoIso = datasComp.length > 0 ? datasComp : undefined;

        if (datasTrocaIso.length > 0 || dataCompensacaoIso) {
          trocasEInversoes.push({
            numeroObs: obs.numero,
            textoOriginal: obs.texto,
            tipo: norm.includes('inverte') ? 'INVERSAO' : 'TROCA',
            pmA: pms[0],
            pmB: pms[1] || { postoGrad: '', re: '', nome: '(2º PM não informado no PDF)' },
            datasTrocaIso,
            dataCompensacaoIso,
            datasCompensacaoIso,
          });
        }
      }
      continue;
    }

    const horarioObs = extrairIntervaloHorario(obs.texto);
    if (
      norm.includes('motorista') ||
      norm.includes('enem') ||
      norm.includes('eleic') ||
      norm.includes('campeonato') ||
      norm.includes('escolta') ||
      norm.includes('camara tematica') ||
      norm.includes('habilit') ||
      norm.includes('habilt') ||
      norm.includes('diaria') ||
      norm.includes('diligencia') ||
      norm.includes('cco autoban') ||
      norm.includes('curso') ||
      norm.includes('estagio') ||
      norm.includes('instruc') ||
      norm.includes('treinamento') ||
      norm.includes('simposio') ||
      norm.includes('seminario') ||
      norm.includes('congresso') ||
      /\beap\b/.test(norm) ||
      /\bsat\b/.test(norm) ||
      (horarioObs &&
        (norm.includes('cumpre') ||
          norm.includes('escala') ||
          norm.includes('turno') ||
          norm.includes('servico') ||
          norm.includes('operac') ||
          norm.includes('missao') ||
          norm.includes('apoio') ||
          norm.includes('expediente') ||
          norm.includes('reuniao')))
    ) {
      // Quando a observação diz "motorista do [Oficial]", não capturar o oficial conduzido
      const textoParaPms = norm.includes('motorista')
        ? obs.texto.replace(/\bmotorista\s+d[oa]s?\b.*$/i, '')
        : obs.texto;
      let pms = extrairPoliciaisTexto(textoParaPms);
      if (pms.length === 0) {
        const allPms = extrairPoliciaisTexto(obs.texto);
        pms = norm.includes('motorista') ? allPms.slice(0, 1) : allPms;
      }
      const datas = extrairDatasTexto(obs.texto, anoDocumento).sort();
      if (pms.length > 0 && datas.length > 0) {
        // Observação de motorista de oficial sem horário explícito:
        // seja em aberto ("A contar de...") ou em período fechado ("De 09 à 15NOV..."),
        // a carga horária diária varia (1, 2 ou A), então sinaliza para conferência em vez de forçar '1' todos os dias.
        if (
          norm.includes('motorista') &&
          !horarioObs &&
          ((norm.includes('a contar') && datas.length === 1) || datas.length >= 2)
        ) {
          const ehEmAberto = norm.includes('a contar') && datas.length === 1;
          for (const pm of pms) {
            afastamentosPagina2.push({
              postoGrad: pm.postoGrad,
              re: pm.re,
              nome: pm.nome,
              categoria: 'DISPOSICAO',
              tipoDescricao: 'Motorista Oficial',
              dataInicioIso: datas[0],
              dataTerminoIso: ehEmAberto ? datas[0] : datas[datas.length - 1],
              terminoIndeterminado: ehEmAberto || undefined,
            });
          }
          continue;
        }

        // Campeonato Desportivo sem horário explícito: não gera turno operacional '1' (mantém A / turno Pág. 1 com dica visual)
        if (norm.includes('campeonato') && !horarioObs) {
          for (const pm of pms) {
            afastamentosPagina2.push({
              postoGrad: pm.postoGrad,
              re: pm.re,
              nome: pm.nome,
              categoria: 'DISPOSICAO',
              tipoDescricao: 'Campeonato Desportivo PM',
              dataInicioIso: datas[0],
              dataTerminoIso: datas[datas.length - 1],
            });
          }
          continue;
        }

        const ehDiariaDiligencia = norm.includes('diaria') || norm.includes('diligencia');
        const ehMeioExpedienteSemHorario = !horarioObs && /\bmeio\s+expediente\b/.test(norm);
        const codigoSugerido: 0 | 1 | 2 | 3 =
          ehDiariaDiligencia || ehMeioExpedienteSemHorario
            ? 0
            : horarioObs
            ? calcularCodigoPorHoras(horarioObs.duracaoHoras)
            : norm.includes('enem')
            ? 2
            : 1;
        let obsResumo = 'MISSÃO EXTRA';
        if (ehDiariaDiligencia && norm.includes('camara tematica')) {
          obsResumo = 'DIÁRIA DILIGÊNCIA CAMARA TEMATICA';
        } else if (ehDiariaDiligencia) {
          obsResumo = 'DIÁRIA DILIGÊNCIA';
        } else if (norm.includes('motorista')) obsResumo = 'MOTORISTA OFICIAL';
        else if (norm.includes('enem')) obsResumo = 'ESCOLTA ENEM';
        else if (norm.includes('eleic')) obsResumo = 'ELEIÇÃO';
        else if (norm.includes('campeonato')) obsResumo = 'CAMPEONATO DESPORTIVO PM';
        else if (norm.includes('camara tematica')) obsResumo = 'CAMARA TEMATICA';
        else if (norm.includes('habilit')) {
          if (/\bain\b/.test(norm)) obsResumo = 'HABILITAÇÃO AIN';
          else if (norm.includes('fuzil')) obsResumo = 'HABILITAÇÃO FUZIL';
          else if (norm.includes('taser')) obsResumo = 'HABILITAÇÃO TASER';
          else if (norm.includes('radar')) obsResumo = 'HABILITAÇÃO RADAR';
          else if (norm.includes('etilomet')) obsResumo = 'HABILITAÇÃO ETILÔMETRO';
          else obsResumo = 'HABILITAÇÃO';
        } else if (/\beap\b/.test(norm)) obsResumo = 'EAP';
        else if (/\bsat\b/.test(norm)) obsResumo = 'SAT';
        else if (norm.includes('simposio')) {
          obsResumo = norm.includes('tatico') ? 'SIMPÓSIO TÁTICO' : 'SIMPÓSIO';
        } else if (norm.includes('seminario')) obsResumo = 'SEMINÁRIO';
        else if (norm.includes('congresso')) obsResumo = 'CONGRESSO';
        else if (norm.includes('escolta')) obsResumo = 'ESCOLTA';
        else if (norm.includes('cco autoban')) obsResumo = 'CCO AUTOBAN';
        else if (norm.includes('operac')) obsResumo = 'OPERAÇÃO';
        else if (norm.includes('instruc')) obsResumo = 'INSTRUÇÃO';
        else if (norm.includes('treinamento')) obsResumo = 'TREINAMENTO';
        else if (norm.includes('estagio')) obsResumo = 'ESTÁGIO';
        else if (norm.includes('curso')) obsResumo = 'CURSO';
        else if (norm.includes('reuniao')) obsResumo = 'REUNIÃO';
        else if (norm.includes('apoio')) obsResumo = 'APOIO OPERACIONAL';
        else if (norm.includes('expediente')) obsResumo = 'EXPEDIENTE';
        else if (
          norm.includes('cumpre') ||
          norm.includes('turno') ||
          norm.includes('escala') ||
          norm.includes('servico')
        ) {
          obsResumo = 'ALTERAÇÃO DE ESCALA';
        }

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

export function parseEscalaFromPages(params: {
  pages: PdfPageLayout[];
  fileName: string;
  ano: number;
}): ResultadoExtracaoPdf {
  const { pages, fileName, ano } = params;

  let opm = '';
  let numeroEscala = '';
  const datasSemanaIso: string[] = [];
  const alocacoesPagina1: AlocacaoPagina1[] = [];
  const afastamentosPagina2: AfastamentoPdf[] = [];
  const restricoesMedicas: AfastamentoPdf[] = [];
  const trocasEInversoes: TrocaObservacaoPdf[] = [];
  const missoesExtras: MissaoExtraPdf[] = [];
  const regimes5x2: Regime5x2Pdf[] = [];
  const adidosExternos: AdidoExternoPdf[] = [];

  let anoDocumento = ano;
  let ehEscalaAdministrativa = false;
  const indicesAlocacaoFallback = new Set<number>();

  // =========================================================================
  // PÁGINA 1 — GRADE OPERACIONAL (ADMINISTRAÇÃO, DIURNO E NOTURNO)
  // =========================================================================
  if (pages.length >= 1) {
    const p1 = pages[0];
    const items = p1.items;

    if (items.length < 10) {
      throw new Error(
        `O PDF "${fileName}" não possui texto selecionável (parece ser uma imagem escaneada). Troque o MOTOR no topo para "IA Gemini (API)" para fazer leitura visual deste arquivo.`
      );
    }

    anoDocumento = inferirAnoDoDocumento(items, fileName, ano);

    const maxHeaderY = Math.max(180, p1.height * 0.35);

    const itensOrdenadosY = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
    for (const it of itensOrdenadosY) {
      if (it.y > maxHeaderY) continue;
      const m = it.str.match(
        /N[º°]?\s*(?:[0-9A-Za-zº°ª]+\s*[-–]\s*)?(\d{2,4}\/\d{2,4}\/\d{2,4})/i
      );
      if (m) {
        numeroEscala = m[1];
        break;
      }
    }
    if (!numeroEscala) {
      for (const it of itensOrdenadosY) {
        const m = it.str.match(
          /N[º°]?\s*(?:[0-9A-Za-zº°ª]+\s*[-–]\s*)?(\d{2,4}\/\d{2,4}\/\d{2,4})/i
        );
        if (m) {
          numeroEscala = m[1];
          break;
        }
      }
    }

    const rawDateCandidates: Array<{ x: number; cx: number; y: number; iso: string }> = [];
    for (const it of items) {
      if (it.y > maxHeaderY) continue;
      if (/PER[IÍ]ODO/i.test(it.str)) continue;
      const iso = parseDataCabecalho(it.str, anoDocumento);
      if (iso) {
        rawDateCandidates.push({ x: it.x, cx: it.cx, y: it.y, iso });
      }
    }

    const dateRows: Array<Array<{ x: number; cx: number; y: number; iso: string }>> = [];
    for (const cand of rawDateCandidates.sort((a, b) => a.y - b.y)) {
      const row = dateRows.find((r) => Math.abs(r[0].y - cand.y) <= 4.5);
      if (row) {
        row.push(cand);
      } else {
        dateRows.push([cand]);
      }
    }

    let dateCandidates: Array<{ x: number; cx: number; y: number; iso: string }> = [];
    for (const r of dateRows) {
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

    const textoTopoCabecalho = items
      .filter((it) => it.y < yHeaderDatas)
      .sort((a, b) => (Math.abs(a.y - b.y) <= 3 ? a.x - b.x : a.y - b.y))
      .map((it) => it.str)
      .join(' ');

    // =========================================================================
    // MODELO ESPECIAL: ESCALA PELOTÃO TOR (1 PÁGINA PAISAGEM COM TUDO UNIFICADO)
    // =========================================================================
    const ehEscalaTor =
      /GRUPO\s*T[ÁA]TICO\s*OSTENSIVO|G\s*R\s*U\s*P\s*O\s+T\s*[ÁA]\s*T\s*I\s*C\s*O/i.test(
        textoTopoCabecalho
      ) ||
      items.some((it) => /\bVTR\s+TOR\b/i.test(it.str)) ||
      (pages.length === 1 &&
        /\bTOR\b/i.test(fileName) &&
        items.some((it) => /\bCMT\s+DE\s+PELOT/i.test(it.str)));

    if (ehEscalaTor) {
      const policialAfastHeader = items.find(
        (it) =>
          it.y > yHeaderDatas + 40 &&
          it.y < p1.height * 0.7 &&
          /^POLICIAL$/i.test(it.str) &&
          it.x < p1.width * 0.35
      );
      const yAfastHeader = policialAfastHeader?.y ?? p1.height * 0.43;

      const viaturasHeader = items.find(
        (it) =>
          Math.abs(it.y - yAfastHeader) <= 8 && /VIATURAS\s+A\s+DISPOSI/i.test(it.str)
      );
      const xAfastMaxX = viaturasHeader ? viaturasHeader.x - 15 : p1.width * 0.54;

      const sidebarAfastItems = items.filter(
        (it) =>
          it.y > yAfastHeader &&
          it.x < (policialAfastHeader?.x ?? 150) - 5 &&
          /^(AFASTAMENTOS|CURSOS\s+E\s+EST[ÁA]GIOS|DISPENSAS|OUTROS)$/i.test(it.str)
      );
      const maxSidebarRight = sidebarAfastItems.reduce(
        (max, it) => Math.max(max, it.x + it.w),
        0
      );
      const xAfastMinX = maxSidebarRight > 0 ? maxSidebarRight + 3 : 112;

      const obsHeader = items.find(
        (it) =>
          it.y > yAfastHeader + 30 && /OBSERVA[ÇC][ÕO]ES\s+E\s+ALTERA/i.test(it.str)
      );
      const yObsHeader = obsHeader?.y ?? p1.height * 0.58;

      const restrHeader = items.find(
        (it) => it.y > yObsHeader + 15 && /RESTRI[ÇC][ÃA]O\s+SERVI/i.test(it.str)
      );
      const yRestrHeader = restrHeader?.y ?? p1.height * 0.7;

      const policialEstagioHeader = items.find(
        (it) =>
          it.y > yObsHeader &&
          it.y < yRestrHeader &&
          /^POLICIAL$/i.test(it.str) &&
          it.x > p1.width * 0.5
      );
      const controleEstagioHeader = items.find(
        (it) =>
          Math.abs(it.y - yObsHeader) <= 10 && /CONTROLE\s+EST[ÁA]GIO/i.test(it.str)
      );
      const xObsMaxX = policialEstagioHeader
        ? policialEstagioHeader.x - 35
        : controleEstagioHeader
          ? controleEstagioHeader.x - 105
          : p1.width * 0.63;

      const footerItem = items.find(
        (it) =>
          it.y > yRestrHeader + 10 &&
          /(?:Aux\.?\s*Adm|Escalante|Comandante|QUARTEL\s+EM)/i.test(it.str)
      );
      const yFooter = footerItem ? footerItem.y - 12 : p1.height - 50;

      // 1) Grade superior: VTR TOR (com horários dinâmicos por coluna; Oficiais / CMT DE PELOTÃO são ignorados pois constam em outras planilhas)
      const cmtPelItem = items.find(
        (it) =>
          it.y > yHeaderDatas &&
          it.y < yAfastHeader &&
          /CMT\s+DE\s+PELOT/i.test(it.str)
      );

      const primeiroSubHeaderEquipe = items
        .filter(
          (it) =>
            it.cx >= gridMinX &&
            it.y > (cmtPelItem?.y ?? yHeaderDatas + 15) + 3 &&
            it.y < yAfastHeader - 2 &&
            Boolean(extrairIntervaloHorario(it.str))
        )
        .sort((a, b) => a.y - b.y)[0];
      const yCmtBottom = primeiroSubHeaderEquipe
        ? primeiroSubHeaderEquipe.y - 2
        : (cmtPelItem?.y ?? yHeaderDatas + 20) + 10;

      const itemsPorColunaTor: PdfTextItem[][] = colCenters.map(() => []);
      for (const it of items) {
        if (it.y <= yHeaderDatas + 8 || it.y >= yAfastHeader - 2) continue;
        if (it.cx < gridMinX) continue;
        let bestCol = 0;
        let bestDist = Infinity;
        for (let c = 0; c < colCenters.length; c++) {
          const dist = Math.abs(it.cx - colCenters[c]);
          if (dist < bestDist) {
            bestDist = dist;
            bestCol = c;
          }
        }
        if (bestDist <= colSpacing * 0.65) {
          itemsPorColunaTor[bestCol].push(it);
        }
      }

      for (let colIdx = 0; colIdx < colCenters.length; colIdx++) {
        const dataIso = datasSemanaIso[colIdx];
        if (!dataIso) continue;

        const colItems = itemsPorColunaTor[colIdx].sort((a, b) =>
          Math.abs(a.y - b.y) <= 2.8 ? a.x - b.x : a.y - b.y
        );

        const linhasCelula: Array<{ y: number; text: string }> = [];
        for (const it of colItems) {
          const ultima = linhasCelula[linhasCelula.length - 1];
          if (ultima && Math.abs(ultima.y - it.y) <= 2.8) {
            ultima.text = `${ultima.text} ${it.str}`.replace(/\s+/g, ' ').trim();
          } else {
            linhasCelula.push({ y: it.y, text: it.str });
          }
        }

        let horarioAtual: { textoOriginal: string; duracaoHoras: number; startHour: number } | null =
          null;
        let equipeAtual = 'VTR TOR';

        for (const linha of linhasCelula) {
          const txt = linha.text.trim();
          const upper = txt.toUpperCase();
          if (
            !txt ||
            /^\*+$/.test(txt) ||
            upper === 'X-X-X' ||
            /^(DOMINGO|SEGUNDA|TER[CÇ]A|QUARTA|QUINTA|SEXTA|S[ÁA]BADO)/i.test(txt)
          ) {
            continue;
          }

          // Linha CMT DE PELOTÃO (Oficiais) é ignorada na escala TOR
          if (linha.y < yCmtBottom) {
            continue;
          }

          // Sub-cabeçalho de horário/equipe dentro da coluna (ex.: "05h45min às 18h00min- EQUIPE II")
          const horSub = extrairIntervaloHorario(txt);
          if (horSub && !PM_REGEX_LINE.test(txt) && !PM_NO_RE_LINE.test(txt)) {
            horarioAtual = horSub;
            const mEq = txt.match(/EQUIPE\s+[IVX0-9/]+/i);
            equipeAtual = mEq ? `VTR TOR (${mEq[0].toUpperCase()})` : 'VTR TOR';
            continue;
          }

          const matchLinha = txt.match(PM_REGEX_LINE);
          let pmsVtr: PolicialIdentificacao[] = matchLinha
            ? [
                {
                  postoGrad: normalizarPosto(matchLinha[1]),
                  re: normalizarRePdf(matchLinha[2]),
                  nome: limparNomeGuerra(matchLinha[3]),
                },
              ]
            : extrairPoliciaisTexto(txt);

          if (pmsVtr.length === 0) {
            const matchSemRe = txt.match(PM_NO_RE_LINE);
            if (matchSemRe && !/\d{4,}/.test(matchSemRe[2])) {
              const nomeLimpo = limparNomeGuerra(matchSemRe[2]);
              if (nomeLimpo.length >= 3 && !/^(EQUIPE|VIATURA|VTR|X-X-X)/i.test(nomeLimpo)) {
                pmsVtr = [
                  {
                    postoGrad: normalizarPosto(matchSemRe[1]),
                    re: '',
                    nome: nomeLimpo,
                  },
                ];
              }
            }
          }

          if (pmsVtr.length === 0) continue;

          const turnoTor: 'DIURNO' | 'NOTURNO' = horarioAtual
            ? horarioAtual.startHour < 11
              ? 'DIURNO'
              : 'NOTURNO'
            : 'DIURNO';
          const codigoTor = horarioAtual
            ? calcularCodigoPorHoras(horarioAtual.duracaoHoras)
            : 2;

          for (const pm of pmsVtr) {
            if (ehPostoOficial(pm.postoGrad)) continue;
            alocacoesPagina1.push({
              postoGrad: pm.postoGrad,
              re: pm.re,
              nome: pm.nome,
              dataIso,
              turno: turnoTor,
              postoServico: equipeAtual,
              horario: horarioAtual?.textoOriginal || '12h',
              codigoCalculado: codigoTor,
            });
          }
        }
      }

      // 2) Quadro AFASTAMENTOS / CURSOS E ESTÁGIOS / DISPENSAS / OUTROS (meio-esquerda)
      const afastItemsTor = items
        .filter(
          (it) =>
            it.y > yAfastHeader + 2 &&
            it.y < yObsHeader - 2 &&
            it.x >= xAfastMinX &&
            it.x < xAfastMaxX
        )
        .sort((a, b) => (Math.abs(a.y - b.y) <= 3.0 ? a.x - b.x : a.y - b.y));

      const linhasAfastTor: Array<{ y: number; cells: PdfTextItem[] }> = [];
      for (const it of afastItemsTor) {
        const ultima = linhasAfastTor[linhasAfastTor.length - 1];
        if (ultima && Math.abs(ultima.y - it.y) <= 3.0) {
          ultima.cells.push(it);
        } else {
          linhasAfastTor.push({ y: it.y, cells: [it] });
        }
      }

      for (const row of linhasAfastTor) {
        const textoLinha = row.cells.map((c) => c.str).join(' ').trim();
        if (!textoLinha || /^[\s*]+$/.test(textoLinha)) continue;

        const parsedRow = extrairLinhaAfastamentoFlexivel(row.cells, anoDocumento, null);
        if (!parsedRow || ehPostoOficial(parsedRow.pm.postoGrad)) continue;

        const tipoLimpo = parsedRow.tipo
          .replace(/FOLGA\s+ELEI[^\s]*/i, 'FOLGA ELEIÇÃO')
          .trim();
        const mesmoDiaRow = parsedRow.dataInicioIso === parsedRow.dataTerminoIso;
        const categoria = classificarCategoriaAfastamento(
          tipoLimpo,
          'TOR',
          parsedRow.terminoIndeterminado,
          mesmoDiaRow
        );

        afastamentosPagina2.push({
          postoGrad: parsedRow.pm.postoGrad,
          re: parsedRow.pm.re,
          nome: parsedRow.pm.nome,
          categoria,
          tipoDescricao: tipoLimpo,
          dataInicioIso: parsedRow.dataInicioIso,
          dataTerminoIso: parsedRow.dataTerminoIso,
          terminoIndeterminado: parsedRow.terminoIndeterminado || undefined,
        });
      }

      // 3) Quadro OBSERVAÇÕES E ALTERAÇÕES (inferior-esquerda)
      const obsItemsTor = items
        .filter(
          (it) =>
            it.y > yObsHeader + 2 &&
            it.y < yRestrHeader - 2 &&
            it.x < xObsMaxX
        )
        .sort((a, b) => (Math.abs(a.y - b.y) <= 3.0 ? a.x - b.x : a.y - b.y));

      const linhasObsTor: Array<{ y: number; text: string }> = [];
      for (const it of obsItemsTor) {
        const ultima = linhasObsTor[linhasObsTor.length - 1];
        if (ultima && Math.abs(ultima.y - it.y) <= 3.0) {
          ultima.text = `${ultima.text} ${it.str}`.replace(/\s+/g, ' ').trim();
        } else {
          linhasObsTor.push({ y: it.y, text: it.str });
        }
      }

      const observacoesTor: Array<{ numero: string; texto: string }> = [];
      for (const linha of linhasObsTor) {
        const m = linha.text.match(/^\s*\**\s*(\d{1,2})\s*[-–.]\s*(.+)$/);
        if (m) {
          observacoesTor.push({
            numero: m[1].padStart(2, '0'),
            texto: linha.text.replace(/^\s*\*+\s*/, ''),
          });
        } else if (
          observacoesTor.length > 0 &&
          !/^(OBSERVA|RESTRI|POLICIAL|\*{2,})/i.test(linha.text)
        ) {
          observacoesTor[observacoesTor.length - 1].texto += ` ${linha.text}`;
        }
      }

      processarObservacoesNumeradas({
        observacoes: observacoesTor,
        anoDocumento,
        datasSemanaIso,
        afastamentosPagina2,
        trocasEInversoes,
        missoesExtras,
        regimes5x2,
        adidosExternos,
      });

      // 4) Quadro RESTRIÇÃO SERVIÇO (rodapé-esquerda)
      const restrItemsTor = items
        .filter(
          (it) =>
            it.y > yRestrHeader + 2 &&
            it.y < yFooter &&
            it.x < xObsMaxX
        )
        .sort((a, b) => (Math.abs(a.y - b.y) <= 3.0 ? a.x - b.x : a.y - b.y));

      const linhasRestrTor: Array<{ y: number; cells: PdfTextItem[] }> = [];
      for (const it of restrItemsTor) {
        const ultima = linhasRestrTor[linhasRestrTor.length - 1];
        if (ultima && Math.abs(ultima.y - it.y) <= 3.0) {
          ultima.cells.push(it);
        } else {
          linhasRestrTor.push({ y: it.y, cells: [it] });
        }
      }

      for (const row of linhasRestrTor) {
        const textoLinha = row.cells.map((c) => c.str).join(' ').trim();
        if (!textoLinha || /^[\s*]+$/.test(textoLinha)) continue;
        const parsedRestr = extrairLinhaAfastamentoFlexivel(row.cells, anoDocumento, null);
        if (!parsedRestr || ehPostoOficial(parsedRestr.pm.postoGrad)) continue;
        restricoesMedicas.push({
          postoGrad: parsedRestr.pm.postoGrad,
          re: parsedRestr.pm.re,
          nome: parsedRestr.pm.nome,
          categoria: 'OUTRO',
          tipoDescricao: parsedRestr.tipo,
          dataInicioIso: parsedRestr.dataInicioIso,
          dataTerminoIso: parsedRestr.dataTerminoIso,
          terminoIndeterminado: parsedRestr.terminoIndeterminado || undefined,
        });
      }

      // Garante que nenhum Oficial entre na contagem do TOR a partir de observações
      const afastSemOficiais = afastamentosPagina2.filter((a) => !ehPostoOficial(a.postoGrad));
      const trocasSemOficiais = trocasEInversoes.filter(
        (t) => !ehPostoOficial(t.pmA.postoGrad) && !ehPostoOficial(t.pmB.postoGrad)
      );
      const missoesSemOficiais = missoesExtras
        .map((m) => ({
          ...m,
          policiais: m.policiais.filter((p) => !ehPostoOficial(p.postoGrad)),
        }))
        .filter((m) => m.policiais.length > 0);
      const regimesSemOficiais = regimes5x2
        .map((r) => ({
          ...r,
          policiais: r.policiais.filter((p) => !ehPostoOficial(p.postoGrad)),
        }))
        .filter((r) => r.policiais.length > 0);

      return {
        arquivoNome: fileName,
        opm: opm || '4º BPRv / 1ª Cia / TOR',
        numeroEscala,
        periodoInicioIso: datasSemanaIso[0] || '',
        periodoFimIso: datasSemanaIso[datasSemanaIso.length - 1] || '',
        datasSemanaIso,
        alocacoesPagina1,
        afastamentosPagina2: afastSemOficiais,
        restricoesMedicas,
        trocasEInversoes: trocasSemOficiais,
        missoesExtras: missoesSemOficiais,
        regimes5x2: regimesSemOficiais,
        adidosExternos: adidosExternos.filter((a) => !ehPostoOficial(a.postoGrad)),
      };
    }

    const diurnoItem = items.find(
      (it) =>
        it.y > yHeaderDatas &&
        it.x < gridMinX + 20 &&
        /\bDIURNO\b/i.test(it.str)
    );

    const noturnoItem = items.find(
      (it) =>
        it.y > (diurnoItem?.y ?? yHeaderDatas) &&
        it.x < gridMinX + 20 &&
        /\bNOTURNO\b/i.test(it.str)
    );

    const temIndicadorAdmGrade = items.some(
      (it) =>
        it.x < gridMinX + 20 &&
        it.y >= yHeaderDatas - 5 &&
        (/\bAUX\.?\s*ADM/i.test(it.str) ||
          /\bENCARREGADO\s+DA\s+ADM/i.test(it.str) ||
          /\bCMT\s+CIA\b/i.test(it.str))
    );

    ehEscalaAdministrativa =
      !diurnoItem &&
      !noturnoItem &&
      (/ESCALA\s+(?:DE\s+SERVI[CÇ]O\s+)?ADMINISTRATIVA|ESCALA\s+DA\s+ADMINISTRA/i.test(
        textoTopoCabecalho
      ) ||
        /ESCALA[_\s-]*ADM\b/i.test(fileName) ||
        temIndicadorAdmGrade);

    const yAdminHeader =
      items.find(
        (it) =>
          it.y >= yHeaderDatas &&
          it.x < gridMinX + 40 &&
          it.str.toUpperCase().includes('ADMINISTRA')
      )?.y ?? yHeaderDatas + 10;

    const yFimGrade =
      items.find(
        (it) =>
          it.y > (diurnoItem?.y ?? yHeaderDatas + 20) &&
          it.str.toUpperCase().includes('DIAGRAMA DE DISTRIBUI')
      )?.y ?? p1.height - 60;

    const yDiurno = ehEscalaAdministrativa
      ? yFimGrade
      : (diurnoItem?.y ?? yAdminHeader + 25);

    const yNoturno = ehEscalaAdministrativa
      ? yFimGrade
      : (noturnoItem?.y ?? yDiurno + 180);

    const yGridTop = Math.min(yAdminHeader - 3, yHeaderDatas + 5);

    // Extrai eventuais horários impressos no cabeçalho de cada coluna (ex.: "SEGUNDA-FEIRA 07h00x18h00")
    const horarioPorColuna: Array<{ texto: string; duracaoHoras: number } | null> =
      colCenters.map(() => null);
    for (let c = 0; c < colCenters.length; c++) {
      const headerColItems = items
        .filter(
          (it) =>
            it.y >= yHeaderDatas - 4 &&
            it.y <= yHeaderDatas + 32 &&
            it.cx >= gridMinX &&
            Math.abs(it.cx - colCenters[c]) <= colSpacing * 0.55
        )
        .sort((a, b) => (Math.abs(a.y - b.y) <= 2.8 ? a.x - b.x : a.y - b.y));

      const linhasHeaderCol: Array<{ y: number; text: string }> = [];
      for (const it of headerColItems) {
        const ultima = linhasHeaderCol[linhasHeaderCol.length - 1];
        if (ultima && Math.abs(ultima.y - it.y) <= 2.8) {
          ultima.text = `${ultima.text} ${it.str}`.replace(/\s+/g, ' ').trim();
        } else {
          linhasHeaderCol.push({ y: it.y, text: it.str });
        }
      }

      for (const lh of linhasHeaderCol) {
        if (PM_REGEX_LINE.test(lh.text) || PM_NO_RE_LINE.test(lh.text)) continue;
        const parsedHor = extrairIntervaloHorario(lh.text);
        if (parsedHor) {
          horarioPorColuna[c] = {
            texto: parsedHor.textoOriginal,
            duracaoHoras: parsedHor.duracaoHoras,
          };
          break;
        }
        if (/\bmeio\s+expediente\b/i.test(lh.text)) {
          horarioPorColuna[c] = {
            texto: 'MEIO EXPEDIENTE (<8h)',
            duracaoHoras: 4,
          };
          break;
        }
      }
    }

    const horariosLabels: Array<{ y: number; texto: string; duracaoHoras: number }> = [];
    for (const it of items) {
      if (it.y < yHeaderDatas || it.y >= yFimGrade) continue;
      if (ehEscalaAdministrativa && it.x >= gridMinX) continue;
      if (!ehEscalaAdministrativa && it.x >= gridMinX && it.y >= yDiurno) continue;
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

    const postosLabels = items
      .filter(
        (it) =>
          it.x < gridMinX &&
          it.y >= yGridTop &&
          it.y < yFimGrade &&
          !/^(Horário|EQUIPES|FUN[ÇC][ÃA]O)/i.test(it.str) &&
          !extrairIntervaloHorario(it.str)
      )
      .sort((a, b) => a.y - b.y);

    const encontrarPostoEHorario = (
      y: number,
      turno: 'ADMINISTRACAO' | 'DIURNO' | 'NOTURNO',
      textoCelula: string,
      colIdx: number
    ) => {
      const horarioInline = extrairIntervaloHorario(textoCelula);

      let postoNome = 'ADMINISTRAÇÃO';
      if (turno !== 'ADMINISTRACAO' || ehEscalaAdministrativa) {
        const candidatosPosto = postosLabels.filter((lbl) =>
          ehEscalaAdministrativa
            ? lbl.y >= yHeaderDatas + 15 && lbl.y < yFimGrade
            : turno === 'DIURNO'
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
        postoNome = melhorPosto
          ? melhorPosto.str.replace(/[*]+/g, '').trim()
          : ehEscalaAdministrativa
          ? 'ADMINISTRAÇÃO'
          : 'OPERACIONAL';
      }

      if (horarioInline) {
        return {
          posto: postoNome,
          horario: horarioInline.textoOriginal,
          codigoCalculado: calcularCodigoPorHoras(horarioInline.duracaoHoras),
          usouFallbackPadrao: false,
        };
      }

      if (/\bmeio\s+expediente\b/i.test(textoCelula)) {
        return {
          posto: postoNome,
          horario: 'MEIO EXPEDIENTE (<8h)',
          codigoCalculado: 0 as const,
          usouFallbackPadrao: false,
        };
      }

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
          usouFallbackPadrao: false,
        };
      }

      const horCol = horarioPorColuna[colIdx];
      if (horCol) {
        return {
          posto: postoNome,
          horario: horCol.texto,
          codigoCalculado: calcularCodigoPorHoras(horCol.duracaoHoras),
          usouFallbackPadrao: false,
        };
      }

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
        usouFallbackPadrao: true,
      };
    };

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

        const matchLinha = linha.text.match(PM_REGEX_LINE);
        let policiaisNaLinha: PolicialIdentificacao[] = matchLinha
          ? [
              {
                postoGrad: normalizarPosto(matchLinha[1]),
                re: normalizarRePdf(matchLinha[2]),
                nome: limparNomeGuerra(matchLinha[3]),
              },
            ]
          : extrairPoliciaisTexto(linha.text);

        // Fallback para linha na Página 1 sem número de RE digitado (ex.: "Sd PM 2ª Cl Domingues")
        if (policiaisNaLinha.length === 0) {
          const matchSemRe = linha.text.match(PM_NO_RE_LINE);
          if (matchSemRe && !/\d{4,}/.test(matchSemRe[2])) {
            const nomeLimpo = limparNomeGuerra(matchSemRe[2]);
            if (nomeLimpo.length >= 3 && !/^(SUBSETOR|ACUMULA|CGP|X-X-X|DIURNO|NOTURNO)/i.test(nomeLimpo)) {
              policiaisNaLinha = [
                {
                  postoGrad: normalizarPosto(matchSemRe[1]),
                  re: '',
                  nome: nomeLimpo,
                },
              ];
            }
          }
        }

        if (policiaisNaLinha.length === 0) continue;

        const turno: 'ADMINISTRACAO' | 'DIURNO' | 'NOTURNO' =
          linha.y < yDiurno ? 'ADMINISTRACAO' : linha.y < yNoturno ? 'DIURNO' : 'NOTURNO';

        const { posto, horario, codigoCalculado, usouFallbackPadrao } = encontrarPostoEHorario(
          linha.y,
          turno,
          linha.text,
          colIdx
        );

        for (const pm of policiaisNaLinha) {
          const idxAloc = alocacoesPagina1.length;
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
          if (usouFallbackPadrao) {
            indicesAlocacaoFallback.add(idxAloc);
          }
        }
      }
    }
  }

  // =========================================================================
  // PÁGINA 2 — AFASTAMENTOS, CURSOS, FOLGAS E OBSERVAÇÕES NUMERADAS
  // =========================================================================
  if (pages.length >= 2) {
    const p2 = pages[1];
    const items = p2.items;

    const obsAnchor = items.find((it) => /^0?1\s*[-.]/.test(it.str) && it.x > p2.width * 0.25);
    const obsSplitX = obsAnchor ? obsAnchor.x - 6 : p2.width * 0.34;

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
    let ultimoPmSecao: PolicialIdentificacao | null = null;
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
        ultimoPmSecao = null;
        continue;
      }
      if (upper.includes('VIATURAS')) {
        secaoAtual = 'VIATURAS';
        ultimoPmSecao = null;
        continue;
      }
      if (upper.includes('AFASTAMENTOS MEDICOS')) {
        secaoAtual = 'MEDICOS';
        ultimoPmSecao = null;
        continue;
      }
      if (upper.includes('CURSOS E ESTAGIOS')) {
        secaoAtual = 'CURSOS';
        ultimoPmSecao = null;
        continue;
      }
      if (upper.includes('OUTROS AFASTAMENTOS')) {
        secaoAtual = 'OUTROS';
        ultimoPmSecao = null;
        continue;
      }
      if (upper.includes('FERIAS / LICENCA')) {
        secaoAtual = 'FERIAS_LP';
        ultimoPmSecao = null;
        continue;
      }
      if (secaoAtual === 'VIATURAS') continue;
      if (upper.startsWith('POLICIAL') && upper.includes('TIPO')) continue;

      const parsedRow = extrairLinhaAfastamentoFlexivel(row.cells, anoDocumento, ultimoPmSecao);
      if (!parsedRow) {
        const pmsNaLinha = extrairPoliciaisTexto(textoCompleto);
        if (pmsNaLinha.length > 0) {
          ultimoPmSecao = pmsNaLinha[0];
        }
        continue;
      }

      ultimoPmSecao = parsedRow.pm;

      const mesmoDiaRow = parsedRow.dataInicioIso === parsedRow.dataTerminoIso;

      if (secaoAtual === 'RESTRICAO') {
        const catRest = classificarCategoriaAfastamento(
          parsedRow.tipo,
          'RESTRICAO',
          parsedRow.terminoIndeterminado,
          mesmoDiaRow
        );
        // Se um afastamento real escrito por extenso (ex.: Convalescença ou LTS) foi digitado por engano no quadro de Restrição Médica,
        // registrar em afastamentosPagina2. Siglas de restrição médica como "LP", "LP - OU - SP", "SN" ficam sempre em restricoesMedicas.
        if (
          catRest === 'CONVALESCENCA' ||
          catRest === 'LTS' ||
          catRest === 'FERIAS' ||
          catRest === 'LP' ||
          catRest === 'DS' ||
          catRest === 'LUTO' ||
          catRest === 'NUPCIAS' ||
          catRest === 'LIC_PATERNIDADE'
        ) {
          afastamentosPagina2.push({
            postoGrad: parsedRow.pm.postoGrad,
            re: parsedRow.pm.re,
            nome: parsedRow.pm.nome,
            categoria: catRest,
            tipoDescricao: parsedRow.tipo,
            dataInicioIso: parsedRow.dataInicioIso,
            dataTerminoIso: parsedRow.dataTerminoIso,
            terminoIndeterminado: parsedRow.terminoIndeterminado || undefined,
          });
        } else {
          restricoesMedicas.push({
            postoGrad: parsedRow.pm.postoGrad,
            re: parsedRow.pm.re,
            nome: parsedRow.pm.nome,
            categoria: 'OUTRO',
            tipoDescricao: parsedRow.tipo,
            dataInicioIso: parsedRow.dataInicioIso,
            dataTerminoIso: parsedRow.dataTerminoIso,
            terminoIndeterminado: parsedRow.terminoIndeterminado || undefined,
          });
        }
        continue;
      }

      const categoria = classificarCategoriaAfastamento(
        parsedRow.tipo,
        secaoAtual,
        parsedRow.terminoIndeterminado,
        mesmoDiaRow
      );

      // Se um Sobrestamento declara múltiplos dias no texto (ex.: "Sobrestamento 09 (nove) dia"),
      // mas o Término foi digitado igual ao Início por erro de digitação (em vez de ***), tratar como Tipo B (interrupção).
      const sobrestamentoMultiDiaMesmoDia =
        categoria === 'SOBRESTAMENTO' &&
        mesmoDiaRow &&
        !parsedRow.terminoIndeterminado &&
        /\b0?(?:[2-9]|[1-9]\d)\s*(?:\([^)]+\)\s*)?dias?\b/i.test(parsedRow.tipo);

      afastamentosPagina2.push({
        postoGrad: parsedRow.pm.postoGrad,
        re: parsedRow.pm.re,
        nome: parsedRow.pm.nome,
        categoria,
        tipoDescricao: parsedRow.tipo,
        dataInicioIso: parsedRow.dataInicioIso,
        dataTerminoIso: parsedRow.dataTerminoIso,
        terminoIndeterminado:
          parsedRow.terminoIndeterminado || sobrestamentoMultiDiaMesmoDia || undefined,
      });
    }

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
      const m = linha.text.match(/^\s*\**\s*(\d{1,2})\s*[-–.]\s*(.+)$/);
      if (m) {
        observacoes.push({
          numero: m[1].padStart(2, '0'),
          texto: linha.text.replace(/^\s*\*+\s*/, ''),
        });
      } else if (
        observacoes.length > 0 &&
        !/^(BRUNO|AFONSO|ISADORA|Cap PM|1[º°] Ten|Sd PM Aux|OBSERVA)/i.test(linha.text)
      ) {
        observacoes[observacoes.length - 1].texto += ` ${linha.text}`;
      }
    }

    processarObservacoesNumeradas({
      observacoes,
      anoDocumento,
      datasSemanaIso,
      afastamentosPagina2,
      trocasEInversoes,
      missoesExtras,
      regimes5x2,
      adidosExternos,
    });

    // Em Escala Administrativa, se alguma alocação da Página 1 usou fallback padrão (sem horário no cabeçalho/célula),
    // aproveita eventual observação geral do tipo "Todo efetivo cumpre escala de serviço das XXh às YYh".
    if (ehEscalaAdministrativa && indicesAlocacaoFallback.size > 0) {
      for (const obs of observacoes) {
        const normObs = obs.texto
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        if (!/\btodo\s+(?:o\s+)?efetivo\b/.test(normObs)) continue;
        const horGlobal = extrairIntervaloHorario(obs.texto);
        if (!horGlobal) continue;
        const codGlobal = calcularCodigoPorHoras(horGlobal.duracaoHoras);
        for (const idx of indicesAlocacaoFallback) {
          if (alocacoesPagina1[idx]) {
            alocacoesPagina1[idx].horario = horGlobal.textoOriginal;
            alocacoesPagina1[idx].codigoCalculado = codGlobal;
          }
        }
        break;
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
    restricoesMedicas,
    trocasEInversoes,
    missoesExtras,
    regimes5x2,
    adidosExternos,
  };
}
