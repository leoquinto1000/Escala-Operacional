import type {
  AlteracaoDiaOS,
  AvaliacaoFolgaAdm,
  CodigoFrequencia,
  FolgaAdmItem,
  LinhaFrequenciaMensal,
  StatusAprovacaoOS,
  TipoFolgaAdm,
} from '../types/frequencia';
import type { PdfPageLayout, PdfTextItem } from './pdfEscalaParserCore';
import {
  calcularTotaisLinha,
  chaveReSemZeros,
  formatarDataBr,
  formatarDiaMesCurto,
  normalizarPatente,
  normalizarReBase,
  parseIsoDate,
} from './frequenciaEngine';

const RANK_PATTERN =
  '(?:1[º°ª]?\\s*Ten|2[º°ª]?\\s*Ten|Ten[\\s-]*Cel|Cel|Maj|Cap|Asp(?:\\s*Of)?|Sub[\\s-]*Ten|Subten|1[º°ª]?\\s*Sgt|2[º°ª]?\\s*Sgt|3[º°ª]?\\s*Sgt|Cb|Sd)';

// Aceita RE completo ("132436-5"), RE sem dígito verificador ("193822-") ou sem hífen ("132436")
const RE_FOLGA_PATTERN = '(\\d{2,3}\\.?\\d{3}\\s*-\\s*[0-9A-Za-z]?|\\d{5,6}(?:-[0-9A-Za-z]?)?)';

const PM_FOLGA_LINE = new RegExp(
  `^\\*?\\s*(${RANK_PATTERN})\\s*(?:(?:\\d[º°ª]?\\s*Cl?|2Cl?)\\s*)?PM(?:\\s*\\d[º°ª]?\\s*Cl?|\\s*2Cl?)?\\s+(?:${RE_FOLGA_PATTERN}\\s+)?([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ.'\\s-]{1,})$`,
  'i'
);

const HORARIO_FOLGA_REGEX =
  /(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*(?:min)?\s*(?:às|as|ás|a|-|–|x|×)\s*(\d{1,2})(?:\s*(?:h|:)\s*(\d{2})?\s*(?:min)?)?/i;

function normalizarTextoSimples(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function limparNomeGuerraFolga(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, '')
    .replace(/[*]+/g, '')
    .replace(/[,.;:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizarReFolga(raw: string): string {
  const limpo = raw.replace(/\./g, '').replace(/\s+/g, '').toUpperCase();
  return limpo.endsWith('-') ? limpo.slice(0, -1) : limpo;
}

function isValidDate(ano: number, mes: number, dia: number): boolean {
  if (ano < 2000 || ano > 2099 || mes < 1 || mes > 12 || dia < 1 || dia > 31) return false;
  const dt = new Date(ano, mes - 1, dia);
  return dt.getFullYear() === ano && dt.getMonth() === mes - 1 && dt.getDate() === dia;
}

function parseDataCabecalhoFolga(token: string, anoFallback: number): string | null {
  const limpo = token.trim();
  if (!limpo) return null;
  const mFull = limpo.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (mFull) {
    const d = parseInt(mFull[1], 10);
    const m = parseInt(mFull[2], 10);
    let y = parseInt(mFull[3], 10);
    if (y < 100) y += 2000;
    if (isValidDate(y, m, d)) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  const mShort = limpo.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (mShort) {
    const d = parseInt(mShort[1], 10);
    const m = parseInt(mShort[2], 10);
    if (isValidDate(anoFallback, m, d)) {
      return `${anoFallback}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  return null;
}

function extrairNumeroEscalaFolga(items: PdfTextItem[], fileName: string): string {
  const topo = items
    .filter((it) => it.y < 140)
    .sort((a, b) => (Math.abs(a.y - b.y) <= 3 ? a.x - b.x : a.y - b.y))
    .map((it) => it.str)
    .join(' ');
  const mTopo = topo.match(/N[º°]?\s*(\d{2,4}\/\d{2,4}(?:\/\d{2,4})?)/i);
  if (mTopo) return mTopo[1];
  const mFile = fileName.match(/(\d{2,4}[./]\d{2}[./]\d{2,4})/);
  if (mFile) return mFile[1];
  return fileName.replace(/\.pdf$/i, '');
}

function construirSecoesEsquerda(
  items: PdfTextItem[],
  gridMinX: number,
  yStart: number,
  yEnd: number
): Array<{ y: number; label: string }> {
  const left = items
    .filter(
      (it) =>
        it.cx < gridMinX &&
        it.y > yStart &&
        it.y < yEnd &&
        !/^(SE[ÇC][ÃA]O|,)$/i.test(it.str.trim())
    )
    .sort((a, b) => a.y - b.y);

  const grupos: Array<{ ySum: number; count: number; yLast: number; parts: string[] }> = [];
  for (const it of left) {
    const ult = grupos[grupos.length - 1];
    if (ult && it.y - ult.yLast <= 12) {
      ult.ySum += it.y;
      ult.count += 1;
      ult.yLast = it.y;
      ult.parts.push(it.str.trim());
    } else {
      grupos.push({ ySum: it.y, count: 1, yLast: it.y, parts: [it.str.trim()] });
    }
  }

  return grupos.map((g) => ({
    y: g.ySum / g.count,
    label: g.parts.join(' ').replace(/\s+/g, ' ').trim(),
  }));
}

function classificarDetalheFolga(linhasDetalhe: string[]): {
  tipo: TipoFolgaAdm;
  horarioFolga?: string;
  motivoExtra?: string;
  codigoSugerido: CodigoFrequencia;
} {
  const textoUnido = linhasDetalhe.join(' ').replace(/\s+/g, ' ').trim();
  const norm = normalizarTextoSimples(textoUnido);

  const mHor = textoUnido.match(HORARIO_FOLGA_REGEX);
  const temIntegral = /\bintegral\b/i.test(norm);

  let tipo: TipoFolgaAdm;
  let horarioFolga: string | undefined;

  if (mHor && !temIntegral) {
    tipo = 'MEIO_EXPEDIENTE';
    const h1 = mHor[1].padStart(2, '0');
    const min1 = mHor[2] ? mHor[2] : '';
    const h2 = mHor[3].padStart(2, '0');
    const min2 = mHor[4] ? mHor[4] : '';
    horarioFolga = `${h1}h${min1} às ${h2}h${min2}`;
  } else if (temIntegral) {
    tipo = 'INTEGRAL';
  } else if (norm.includes('meio') || norm.includes('meia')) {
    tipo = 'MEIO_EXPEDIENTE';
  } else {
    // Sem horário explícito e sem "meio": assume folga integral
    tipo = 'INTEGRAL';
  }

  // Extrai motivo complementar removendo "Integral" e o intervalo de horário principal
  let resto = textoUnido
    .replace(/\bintegral\b/gi, ' ')
    .replace(HORARIO_FOLGA_REGEX, ' ')
    .replace(/\*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  resto = resto.replace(/^[-–,;:+/\s]+|[-–,;:+/\s]+$/g, '').trim();

  return {
    tipo,
    horarioFolga,
    motivoExtra: resto || undefined,
    codigoSugerido: tipo === 'INTEGRAL' ? 'A' : '0',
  };
}

export function parseFolgaAdmFromPages(params: {
  pages: PdfPageLayout[];
  fileName: string;
  ano: number;
}): { numeroEscala: string; itens: FolgaAdmItem[] } {
  const { pages, fileName, ano } = params;
  const itens: FolgaAdmItem[] = [];
  let numeroEscalaDoc = '';

  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    const page = pages[pIdx];
    const items = page.items;
    if (items.length < 5) continue;

    if (!numeroEscalaDoc) {
      numeroEscalaDoc = extrairNumeroEscalaFolga(items, fileName);
    }

    const maxHeaderY = Math.max(180, page.height * 0.35);
    const rawDateCands: Array<{ x: number; cx: number; y: number; iso: string }> = [];
    for (const it of items) {
      if (it.y > maxHeaderY) continue;
      const iso = parseDataCabecalhoFolga(it.str, ano);
      if (iso) {
        rawDateCands.push({ x: it.x, cx: it.cx, y: it.y, iso });
      }
    }

    const dateRows: Array<Array<{ x: number; cx: number; y: number; iso: string }>> = [];
    for (const c of rawDateCands.sort((a, b) => a.y - b.y)) {
      const row = dateRows.find((r) => Math.abs(r[0].y - c.y) <= 8);
      if (row) row.push(c);
      else dateRows.push([c]);
    }

    let dateCols: Array<{ x: number; cx: number; y: number; iso: string }> = [];
    for (const r of dateRows) {
      const uniq = new Map<string, { x: number; cx: number; y: number; iso: string }>();
      for (const c of r) {
        if (!uniq.has(c.iso)) uniq.set(c.iso, c);
      }
      const list = Array.from(uniq.values());
      if (list.length > dateCols.length) dateCols = list;
    }
    dateCols.sort((a, b) => a.cx - b.cx);

    if (dateCols.length === 0) continue;

    const yHeaderDatas = dateCols.reduce((acc, c) => acc + c.y, 0) / dateCols.length;
    const colCenters = dateCols.map((c) => c.cx);
    const colSpacing =
      colCenters.length >= 2
        ? (colCenters[colCenters.length - 1] - colCenters[0]) / (colCenters.length - 1)
        : 120;
    const gridMinX = colCenters[0] - colSpacing * 0.52;

    const yFooter =
      items.find(
        (it) =>
          it.y > yHeaderDatas + 40 &&
          /QUARTEL\s+EM\s+JUNDIA|ISADORA\s+PERESTRELO|RODRIGO\s+FERREIRA|AFONSO\s+PINHEIRO/i.test(
            it.str
          )
      )?.y ?? page.height - 80;

    const secoes = construirSecoesEsquerda(items, gridMinX, yHeaderDatas + 8, yFooter);

    const encontrarSecao = (y: number): string => {
      if (secoes.length === 0) return 'ADM';
      let melhor = secoes[0];
      let menor = Infinity;
      for (const s of secoes) {
        const d = Math.abs(s.y - y);
        if (d < menor) {
          menor = d;
          melhor = s;
        }
      }
      return melhor.label;
    };

    const itemsPorColuna: PdfTextItem[][] = colCenters.map(() => []);
    for (const it of items) {
      if (it.y <= yHeaderDatas + 10 || it.y >= yFooter) continue;
      if (it.cx < gridMinX) continue;
      if (/^(SEGUNDA|TER[ÇC]A|QUARTA|QUINTA|SEXTA|S[ÁA]BADO|DOMINGO)(-FEIRA)?$/i.test(it.str.trim())) {
        continue;
      }

      let bestCol = -1;
      let bestDist = Infinity;
      for (let c = 0; c < colCenters.length; c++) {
        const dist = Math.abs(it.cx - colCenters[c]);
        if (dist < bestDist) {
          bestDist = dist;
          bestCol = c;
        }
      }
      if (bestCol < 0 || bestDist > colSpacing * 0.55) continue;
      itemsPorColuna[bestCol].push(it);
    }

    for (let colIdx = 0; colIdx < itemsPorColuna.length; colIdx++) {
      const dataIso = dateCols[colIdx].iso;
      const colItems = itemsPorColuna[colIdx].sort((a, b) =>
        Math.abs(a.y - b.y) <= 2.8 ? a.x - b.x : a.y - b.y
      );

      const linhasCol: Array<{ y: number; text: string }> = [];
      for (const it of colItems) {
        const ult = linhasCol[linhasCol.length - 1];
        if (ult && Math.abs(ult.y - it.y) <= 2.8) {
          ult.text = `${ult.text} ${it.str}`.replace(/\s+/g, ' ').trim();
        } else {
          linhasCol.push({ y: it.y, text: it.str });
        }
      }

      interface BlocoPm {
        y: number;
        postoGrad: string;
        re: string;
        reBase: string;
        nome: string;
        linhaPm: string;
        detalhes: string[];
      }

      const blocos: BlocoPm[] = [];
      for (const ln of linhasCol) {
        const mPm = ln.text.match(PM_FOLGA_LINE);
        if (mPm) {
          const postoGrad = normalizarPatente(mPm[1]);
          const reLimpo = mPm[2] ? normalizarReFolga(mPm[2]) : '';
          const nomeLimpo = limparNomeGuerraFolga(mPm[3]);
          if (nomeLimpo.length >= 2) {
            blocos.push({
              y: ln.y,
              postoGrad,
              re: reLimpo,
              reBase: normalizarReBase(reLimpo),
              nome: nomeLimpo,
              linhaPm: ln.text,
              detalhes: [],
            });
            continue;
          }
        }
        if (blocos.length > 0) {
          blocos[blocos.length - 1].detalhes.push(ln.text);
        }
      }

      for (const b of blocos) {
        const { tipo, horarioFolga, motivoExtra, codigoSugerido } = classificarDetalheFolga(
          b.detalhes
        );
        const secao = encontrarSecao(b.y);
        const nomeKey = normalizarTextoSimples(b.nome).replace(/\s+/g, '_');
        const id = `${fileName}__${dataIso}__${b.reBase || 'SEMRE'}__${nomeKey}__${tipo}`;
        const textoOriginal = [b.linhaPm, ...b.detalhes].join(' — ');

        itens.push({
          id,
          numeroEscala: numeroEscalaDoc,
          arquivoOrigem: fileName,
          secao,
          dataIso,
          postoGrad: b.postoGrad,
          re: b.re,
          reBase: b.reBase,
          nome: b.nome,
          tipo,
          horarioFolga,
          motivoExtra,
          textoOriginal,
          codigoSugerido,
        });
      }
    }
  }

  return { numeroEscala: numeroEscalaDoc, itens };
}

export function mesclarFolgasAdm(
  atuais: FolgaAdmItem[],
  novos: FolgaAdmItem[]
): { itens: FolgaAdmItem[]; adicionados: number; atualizados: number } {
  const mapa = new Map<string, FolgaAdmItem>();
  for (const item of atuais) {
    mapa.set(item.id, item);
  }
  let adicionados = 0;
  let atualizados = 0;
  for (const item of novos) {
    if (mapa.has(item.id)) atualizados++;
    else adicionados++;
    mapa.set(item.id, item);
  }
  const lista = Array.from(mapa.values()).sort(
    (a, b) =>
      a.dataIso.localeCompare(b.dataIso) ||
      a.nome.localeCompare(b.nome, 'pt-BR') ||
      a.arquivoOrigem.localeCompare(b.arquivoOrigem)
  );
  return { itens: lista, adicionados, atualizados };
}

function nomesCompativeis(nomeA: string, nomeB: string): boolean {
  const a = normalizarTextoSimples(nomeA);
  const b = normalizarTextoSimples(nomeB);
  if (!a || !b) return false;
  if (a === b) return true;
  // Prefixo de pelo menos 4 letras (ex.: "Assolan" vs "Assolant")
  if (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a))) return true;
  const tokA = a.split(' ').filter((t) => t.length >= 3);
  const tokB = b.split(' ').filter((t) => t.length >= 3);
  return tokA.some((ta) =>
    tokB.some(
      (tb) =>
        ta === tb ||
        (ta.length >= 4 && tb.length >= 4 && (ta.startsWith(tb) || tb.startsWith(ta)))
    )
  );
}

function gerarObservacaoFolgaAdm(item: FolgaAdmItem): string | undefined {
  if (!item.motivoExtra) return undefined;
  const norm = normalizarTextoSimples(item.motivoExtra);
  const diaCurto = formatarDiaMesCurto(item.dataIso);
  if (norm.includes('eleic') || norm.includes('eleoc')) {
    return `FOLGA ELEIÇÃO ${diaCurto}`;
  }
  if (norm.includes('enem')) {
    return `FOLGA ESCOLTA ENEM ${diaCurto}`;
  }
  if (norm.includes('feriado')) {
    return `FOLGA COMP FERIADO ${diaCurto}`;
  }
  if (norm.includes('comp')) {
    return `FOLGA COMPENSAÇÃO ${diaCurto}`;
  }
  return undefined;
}

export function avaliarFolgasAdmContraPrevia(params: {
  itens: FolgaAdmItem[];
  linhasPreviaBase: LinhaFrequenciaMensal[];
  decisoes: Record<string, StatusAprovacaoOS>;
  mes: number;
  ano: number;
  codigosOverride?: Record<string, CodigoFrequencia>;
}): AvaliacaoFolgaAdm[] {
  const { itens, linhasPreviaBase, decisoes, mes, ano, codigosOverride = {} } = params;

  const porReBase = new Map<string, LinhaFrequenciaMensal>();
  const porSemZeros = new Map<string, LinhaFrequenciaMensal>();
  for (const l of linhasPreviaBase) {
    porReBase.set(l.reBase, l);
    porSemZeros.set(chaveReSemZeros(l.reBase), l);
  }

  const buscarPorNomeUnico = (nomePdf: string): LinhaFrequenciaMensal | null => {
    const matches = linhasPreviaBase.filter((l) => nomesCompativeis(l.nome, nomePdf));
    return matches.length === 1 ? matches[0] : null;
  };

  const totalDiasMes = new Date(ano, mes, 0).getDate();
  const avaliacoes: AvaliacaoFolgaAdm[] = [];

  for (const item of itens) {
    const status: StatusAprovacaoOS = decisoes[item.id] ?? 'pendente';
    const parsed = parseIsoDate(item.dataIso);
    const chaveOverride = `${item.id}_codigo`;

    if (!parsed || parsed.mes !== mes || parsed.ano !== ano) {
      avaliacoes.push({
        item,
        status,
        classificacao: 'FORA_DO_MES',
        dia: parsed?.dia || 0,
        codigoAntes: '',
        codigoDepois: item.codigoSugerido,
        deltaMeiaDA: 0,
        deltaAA: 0,
        detalheHover: '',
        chaveOverride,
        avisos: [],
      });
      continue;
    }

    const avisos: string[] = [];
    let linhaMatch: LinhaFrequenciaMensal | undefined;
    let avisoTypo: string | undefined;

    // 1. Tenta casar por RE
    const porRe =
      (item.reBase && porReBase.get(item.reBase)) ||
      (item.reBase && porSemZeros.get(chaveReSemZeros(item.reBase))) ||
      undefined;

    if (porRe) {
      if (nomesCompativeis(porRe.nome, item.nome)) {
        linhaMatch = porRe;
      } else {
        // RE no PDF de folga pertence a OUTRO policial da prévia (ex.: RE copiado errado na planilha de folgas)!
        const porNome = buscarPorNomeUnico(item.nome);
        if (porNome) {
          linhaMatch = porNome;
          avisoTypo = `RE divergente no PDF (${item.re || item.reBase}, de ${porRe.nome}) — associado por nome a ${porNome.postoGrad} ${porNome.re} ${porNome.nome}`;
          avisos.push(avisoTypo);
        } else {
          // O nome não existe na prévia: não aplicar no policial errado!
          linhaMatch = undefined;
        }
      }
    } else {
      // Sem RE ou RE não encontrado: tenta casar por nome de guerra único na prévia
      const porNome = buscarPorNomeUnico(item.nome);
      if (porNome) {
        linhaMatch = porNome;
        if (item.reBase) {
          avisoTypo = `RE ${item.re || item.reBase} não encontrado na prévia — associado por nome a ${porNome.re} ${porNome.nome}`;
          avisos.push(avisoTypo);
        }
      }
    }

    if (!linhaMatch) {
      avaliacoes.push({
        item,
        status,
        classificacao: 'FORA_DA_PREVIA',
        dia: parsed.dia,
        codigoAntes: '',
        codigoDepois: item.codigoSugerido,
        deltaMeiaDA: 0,
        deltaAA: 0,
        detalheHover: '',
        chaveOverride,
        avisos,
      });
      continue;
    }

    const dia = parsed.dia;
    const codigoAntes = linhaMatch.dias[dia] ?? '';
    const codigoDepois: CodigoFrequencia =
      codigosOverride[chaveOverride] !== undefined
        ? codigosOverride[chaveOverride]
        : item.codigoSugerido;

    if (
      codigoAntes === 'F' ||
      codigoAntes === 'LP' ||
      codigoAntes === 'LTS' ||
      codigoAntes === 'CV' ||
      codigoAntes === 'DS'
    ) {
      avisos.push(
        `Atenção: na prévia já consta afastamento "${codigoAntes}" no dia ${formatarDataBr(item.dataIso)}. Confira antes de aprovar.`
      );
    }

    const antesTot = calcularTotaisLinha(linhaMatch.dias, totalDiasMes);
    const diasSim = { ...linhaMatch.dias, [dia]: codigoDepois };
    const depoisTot = calcularTotaisLinha(diasSim, totalDiasMes);

    const tipoTexto =
      item.tipo === 'INTEGRAL'
        ? 'Folga Integral'
        : `Meio Expediente (${item.horarioFolga || '<8h'})`;
    const motivoStr = item.motivoExtra ? ` • ${item.motivoExtra}` : '';
    const detalheHover = `Escala de Folgas ADM ${item.numeroEscala} (${item.secao}): ${tipoTexto}${motivoStr} → cód. ${codigoDepois || 'em branco'}`;
    const observacao = gerarObservacaoFolgaAdm(item);

    const policialLabel = `${linhaMatch.postoGrad} ${linhaMatch.re} ${linhaMatch.nome}`;
    const alteracao: AlteracaoDiaOS = {
      reBase: linhaMatch.reBase,
      policialLabel,
      dia,
      dataIso: item.dataIso,
      codigoAntes,
      codigoDepois,
      destacarAmarelo: false,
      destacarVermelho: false,
      detalheHover,
      observacao,
      sortKeyObs: item.dataIso,
      chaveOverride,
    };

    avaliacoes.push({
      item,
      status,
      classificacao: 'IMPACTO_PREVIA',
      policialCasado: {
        reBase: linhaMatch.reBase,
        label: policialLabel,
        avisoTypo,
      },
      dia,
      codigoAntes,
      codigoDepois,
      deltaMeiaDA: depoisTot.meiaDA - antesTot.meiaDA,
      deltaAA: depoisTot.aa - antesTot.aa,
      detalheHover,
      observacao,
      chaveOverride,
      avisos,
      alteracao,
    });
  }

  return avaliacoes;
}
