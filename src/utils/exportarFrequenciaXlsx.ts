import ExcelJS from 'exceljs';
import {
  ConsolidacaoFrequenciaResultado,
  LancamentoExtraManual,
  ResultadoExtracaoPdf,
} from '../types/frequencia';
import {
  diasNoMes,
  formatarDataBr,
  isFimDeSemana,
  MESES_ABREV,
  MESES_NOMES,
} from './frequenciaEngine';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF000000' } },
  left: { style: 'thin', color: { argb: 'FF000000' } },
  bottom: { style: 'thin', color: { argb: 'FF000000' } },
  right: { style: 'thin', color: { argb: 'FF000000' } },
};

const fillSolido = (hexSemHash: string): ExcelJS.Fill => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: `FF${hexSemHash}` },
});

const aplicarBordaIntervalo = (
  ws: ExcelJS.Worksheet,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  border: Partial<ExcelJS.Borders> = THIN_BORDER
) => {
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      ws.getCell(r, c).border = border;
    }
  }
};

export interface AssinaturaItem {
  nome: string;
  cargo: string;
}

export interface AssinaturasFrequencia {
  elaborador: AssinaturaItem;
  conferencia: AssinaturaItem;
  comandante: AssinaturaItem;
}

export const ASSINATURAS_PADRAO: AssinaturasFrequencia = {
  elaborador: {
    nome: 'ISADORA PERESTRELO P. GOMES',
    cargo: 'Sd PM Aux Adm de Pessoal',
  },
  conferencia: {
    nome: 'GUSTAVO HENRIQUE BOTELHO',
    cargo: '1º Ten Cmt de Pel',
  },
  comandante: {
    nome: 'AFONSO PINHEIRO CALVI',
    cargo: 'Cap PM Comandante',
  },
};

export interface ExportarFrequenciaParams {
  mes: number;
  ano: number;
  opm?: string;
  assinaturas?: AssinaturasFrequencia;
  resultado: ConsolidacaoFrequenciaResultado;
  extracoes: ResultadoExtracaoPdf[];
  lancamentosExtras?: LancamentoExtraManual[];
}

function derivarCodigoOpm(opm: string): string {
  const m = opm.match(/4[º°]?\s*BPRv.*?(\d)[ª°º]?\s*Cia.*?(\d)[º°]?\s*Pel/i);
  if (m) {
    return `62004${m[1]}${m[2]}00`;
  }
  const mCia = opm.match(/4[º°]?\s*BPRv.*?(\d)[ª°º]?\s*Cia/i);
  if (mCia) {
    return `62004${mCia[1]}000`;
  }
  if (/4[º°]?\s*BPRv/i.test(opm)) {
    return '620041100';
  }
  return '';
}

function formatarSlugOpmArquivo(opm: string): string {
  if (/\bTOR\b/i.test(opm)) return 'TOR';
  const mPel = opm.match(/(\d)[º°]?\s*Pel/i);
  if (mPel) return `${mPel[1]}_Pel`;
  const limpo = opm
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return limpo.slice(0, 24) || 'OPM';
}

export async function exportarFrequenciaXlsx(params: ExportarFrequenciaParams): Promise<string> {
  const { mes, ano, opm, assinaturas, resultado, extracoes, lancamentosExtras = [] } = params;
  const mesAbrev = MESES_ABREV[mes - 1];
  const mesNome = MESES_NOMES[mes - 1];
  const totalDiasMes = diasNoMes(mes, ano);
  const opmFinal = (
    opm ||
    extracoes.find((e) => e.opm && e.opm.trim().length > 0)?.opm ||
    '4º BPRv / 1ª Cia / 1º Pel'
  ).trim();
  const codOpmFinal = derivarCodigoOpm(opmFinal);
  const assinaturasFinal: AssinaturasFrequencia = {
    elaborador: {
      nome: assinaturas?.elaborador?.nome?.trim() || ASSINATURAS_PADRAO.elaborador.nome,
      cargo: assinaturas?.elaborador?.cargo?.trim() || ASSINATURAS_PADRAO.elaborador.cargo,
    },
    conferencia: {
      nome: assinaturas?.conferencia?.nome?.trim() || ASSINATURAS_PADRAO.conferencia.nome,
      cargo: assinaturas?.conferencia?.cargo?.trim() || ASSINATURAS_PADRAO.conferencia.cargo,
    },
    comandante: {
      nome: assinaturas?.comandante?.nome?.trim() || ASSINATURAS_PADRAO.comandante.nome,
      cargo: assinaturas?.comandante?.cargo?.trim() || ASSINATURAS_PADRAO.comandante.cargo,
    },
  };

  const wb = new ExcelJS.Workbook();
  wb.creator = opmFinal;
  wb.created = new Date();

  // =========================================================================
  // ABA 1: Pag_1_2 (Layout Oficial para Impressão)
  // =========================================================================
  const ws = wb.addWorksheet('Pag_1_2', {
    views: [{ showGridLines: true }],
  });

  // Column widths: A(1) margin, B(2) Posto/Grad, C(3) RE, D(4) Nome,
  // E..AI(5..35) Days 1..31, AJ..AK(36..37) 1/2 DA, AL..AM(38..39) AA, AN..AU(40..47) Observação
  ws.getColumn(1).width = 2.2;
  ws.getColumn(2).width = 16.5;
  ws.getColumn(3).width = 12.5;
  ws.getColumn(4).width = 24;
  for (let c = 5; c <= 35; c++) {
    ws.getColumn(c).width = 3.7;
  }
  ws.getColumn(36).width = 3.8;
  ws.getColumn(37).width = 3.8;
  ws.getColumn(38).width = 3.8;
  ws.getColumn(39).width = 3.8;
  for (let c = 40; c <= 47; c++) {
    ws.getColumn(c).width = 5.4;
  }

  ws.getRow(1).height = 8;
  ws.getRow(2).height = 24;
  ws.getRow(3).height = 22;
  ws.getRow(4).height = 24;
  ws.getRow(5).height = 24;
  ws.getRow(6).height = 18;
  ws.getRow(7).height = 18;

  // 1. Cabeçalho Institucional (Linhas 2 a 4, Arial 12 negrito, bordas finas em todas as células)
  ws.mergeCells('B2:B4');
  ws.getCell('B2').value = 'POLÍCIA MILITAR DO ESTADO DE SÃO PAULO';
  ws.getCell('B2').font = { name: 'Arial', size: 12, bold: true };
  ws.getCell('B2').alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

  // Keep C2:I4 merged cleanly as institutional crest spacer inside the framed header
  ws.mergeCells('C2:I4');
  ws.getCell('C2').value = '';

  ws.mergeCells('J2:AU2');
  ws.getCell('J2').value = 'CONTROLE DE FREQUÊNCIA';
  ws.getCell('J2').font = { name: 'Arial', size: 12, bold: true };
  ws.getCell('J2').alignment = { horizontal: 'center', vertical: 'middle' };

  const headerBlocks: Array<{ range: string; text: string }> = [
    { range: 'J3:V3', text: 'OPM' },
    { range: 'J4:V4', text: opmFinal },
    { range: 'W3:AE3', text: 'CÓD OPM' },
    { range: 'W4:AE4', text: codOpmFinal },
    { range: 'AF3:AI3', text: 'MÊS' },
    { range: 'AF4:AI4', text: mesAbrev },
    { range: 'AJ3:AM3', text: 'ANO' },
    { range: 'AJ4:AM4', text: String(ano) },
    { range: 'AN3:AQ3', text: 'Nº DE PÁGINAS' },
    { range: 'AN4:AQ4', text: '1/1' },
    { range: 'AR3:AU3', text: 'PÁGINA Nº' },
    { range: 'AR4:AU4', text: '1' },
  ];

  for (const blk of headerBlocks) {
    ws.mergeCells(blk.range);
    const startCell = blk.range.split(':')[0];
    const cell = ws.getCell(startCell);
    cell.value = blk.text;
    cell.font = { name: 'Arial', size: 12, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  }

  aplicarBordaIntervalo(ws, 2, 2, 4, 47);

  // 2. Legenda Oficial (Linha 5, B5:AU5 mesclado, Arial 9 negrito, centralizado)
  ws.mergeCells('B5:AU5');
  const cellLegenda = ws.getCell('B5');
  cellLegenda.value =
    '"0" INFERIOR A 8H / "1" IGUAL OU SUPERIOR 8H E INFERIOR "12H" / "2" IGUAL OU SUPERIOR 12H E INFERIOR "18H" / "3" IGUAL OU SUPERIOR "18H" OU INFERIOR "24H" / F - FÉRIAS / LP - LICENÇA-PRÊMIO / FS - FALTA AO SERVIÇO / A - DEMAIS AFASTAMENTOS';
  cellLegenda.font = { name: 'Arial', size: 9, bold: true };
  cellLegenda.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  aplicarBordaIntervalo(ws, 5, 2, 5, 47);

  // 3. Cabeçalho da Grade (Linhas 6 e 7)
  const gridHeaders: Array<{ range: string; text: string }> = [
    { range: 'B6:B7', text: 'POSTO/GRAD' },
    { range: 'C6:C7', text: 'RE' },
    { range: 'D6:D7', text: 'NOME' },
    { range: 'E6:AI6', text: 'DIAS DO MÊS' },
    { range: 'AJ6:AK6', text: '1/2' },
    { range: 'AJ7:AK7', text: 'DA' },
    { range: 'AL6:AM7', text: 'AA' },
    { range: 'AN6:AU7', text: 'OBSERVAÇÃO' },
  ];

  for (const gh of gridHeaders) {
    ws.mergeCells(gh.range);
    const startCell = gh.range.split(':')[0];
    const cell = ws.getCell(startCell);
    cell.value = gh.text;
    cell.font = { name: 'Arial', size: 10, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  }

  for (let dia = 1; dia <= 31; dia++) {
    const col = 4 + dia; // E = 5 ... AI = 35
    const cell = ws.getCell(7, col);
    cell.value = dia;
    cell.font = { name: 'Arial', size: 10, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    if (dia <= totalDiasMes && isFimDeSemana(ano, mes, dia)) {
      cell.fill = fillSolido('CCCCFF');
    }
  }

  aplicarBordaIntervalo(ws, 6, 2, 7, 47);

  // 4. Linhas de Policiais (a partir da Linha 8)
  let currentRow = 8;
  for (const linha of resultado.linhas) {
    const r = currentRow;
    ws.getRow(r).height = 17.5;

    const cellPosto = ws.getCell(r, 2);
    cellPosto.value = linha.postoGrad;
    cellPosto.font = { name: 'Arial', size: 10, bold: linha.isOficial };
    cellPosto.alignment = { horizontal: 'center', vertical: 'middle' };

    const cellRe = ws.getCell(r, 3);
    cellRe.value = linha.re;
    cellRe.font = { name: 'Arial', size: 10, bold: true };
    cellRe.alignment = { horizontal: 'center', vertical: 'middle' };

    const cellNome = ws.getCell(r, 4);
    cellNome.value = linha.nome;
    cellNome.font = { name: 'Arial', size: 10, bold: linha.isOficial };
    cellNome.alignment = { horizontal: 'left', vertical: 'middle' };

    // Destaques de cor B:D (Oficial #99CCFF, Adido externo #FF8080, Sargento #F4B8B8, Cabo #EAEAEA, Soldado normal)
    const isSargento = /\bSGT\b/i.test(linha.postoGrad);
    const isCabo = /\bCB\b/i.test(linha.postoGrad);
    if (linha.isOficial) {
      cellPosto.fill = fillSolido('99CCFF');
      cellRe.fill = fillSolido('99CCFF');
      cellNome.fill = fillSolido('99CCFF');
    } else if (linha.isAdidoCprv) {
      cellPosto.fill = fillSolido('FF8080');
      cellRe.fill = fillSolido('FF8080');
      cellNome.fill = fillSolido('FF8080');
    } else if (isSargento) {
      cellPosto.fill = fillSolido('F4B8B8');
      cellRe.fill = fillSolido('F4B8B8');
      cellNome.fill = fillSolido('F4B8B8');
    } else if (isCabo) {
      cellPosto.fill = fillSolido('EAEAEA');
      cellRe.fill = fillSolido('EAEAEA');
      cellNome.fill = fillSolido('EAEAEA');
    }

    // Colunas E..AI (Dias 1..31)
    for (let dia = 1; dia <= 31; dia++) {
      const col = 4 + dia;
      const cell = ws.getCell(r, col);
      const codigo = dia <= totalDiasMes ? linha.dias[dia] || '' : '';

      if (codigo === '0' || codigo === '1' || codigo === '2' || codigo === '3') {
        cell.value = Number(codigo);
        cell.font = { name: 'Arial', size: 10, bold: false };
      } else if (codigo !== '') {
        cell.value = codigo;
        cell.font = { name: 'Arial', size: 10, bold: true };
      } else {
        cell.value = null;
        cell.font = { name: 'Arial', size: 10, bold: false };
      }

      cell.alignment = { horizontal: 'center', vertical: 'middle' };

      // Cores de destaque
      const isAlertaAusencia =
        dia <= totalDiasMes && codigo === '' && Boolean(linha.diasAlertaAusencia?.[dia]);
      const isAmareloEspecial =
        codigo === 'LP' ||
        codigo === 'LTS' ||
        codigo === 'DS' ||
        codigo === 'CV' ||
        (dia <= totalDiasMes && Boolean(linha.diasDestaqueAmarelo?.[dia]));

      if (codigo === 'F') {
        cell.fill = fillSolido('FF9900');
      } else if (isAmareloEspecial) {
        cell.fill = fillSolido('FFFF00');
      } else if (isAlertaAusencia) {
        cell.fill = fillSolido('FF6666');
      } else if (dia <= totalDiasMes && isFimDeSemana(ano, mes, dia)) {
        cell.fill = fillSolido('CCCCFF');
      }
    }

    // AJ{r}:AK{r} (1/2 DA) — Fórmula dinâmica
    ws.mergeCells(`AJ${r}:AK${r}`);
    const cellMeiaDA = ws.getCell(`AJ${r}`);
    cellMeiaDA.value = {
      formula: `COUNTIF(E${r}:AI${r},1)*1+COUNTIF(E${r}:AI${r},2)*2+COUNTIF(E${r}:AI${r},3)*3`,
      result: linha.meiaDA,
    };
    cellMeiaDA.font = { name: 'Arial', size: 10, bold: true };
    cellMeiaDA.alignment = { horizontal: 'center', vertical: 'middle' };

    // AL{r}:AM{r} (AA) — Fórmula dinâmica (inclui código "0")
    ws.mergeCells(`AL${r}:AM${r}`);
    const cellAA = ws.getCell(`AL${r}`);
    cellAA.value = {
      formula: `COUNTIF(E${r}:AI${r},0)+COUNTIF(E${r}:AI${r},1)+COUNTIF(E${r}:AI${r},2)+COUNTIF(E${r}:AI${r},3)`,
      result: linha.aa,
    };
    cellAA.font = { name: 'Arial', size: 10, bold: true };
    cellAA.alignment = { horizontal: 'center', vertical: 'middle' };

    // AN{r}:AU{r} (OBSERVAÇÃO)
    ws.mergeCells(`AN${r}:AU${r}`);
    const cellObs = ws.getCell(`AN${r}`);
    cellObs.value = (linha.observacao || '').toUpperCase();
    cellObs.font = { name: 'Arial', size: 10, bold: true };
    cellObs.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

    aplicarBordaIntervalo(ws, r, 2, r, 47);
    currentRow++;
  }

  // 5. Bloco de Assinaturas ao Final da Tabela
  const rBlank = currentRow;
  ws.mergeCells(`B${rBlank}:AU${rBlank}`);
  ws.getRow(rBlank).height = 14;
  aplicarBordaIntervalo(ws, rBlank, 2, rBlank, 47);

  const rSigHeader = rBlank + 1;
  ws.getRow(rSigHeader).height = 18;
  ws.mergeCells(`B${rSigHeader}:I${rSigHeader}`);
  ws.mergeCells(`K${rSigHeader}:AB${rSigHeader}`);
  ws.mergeCells(`AD${rSigHeader}:AU${rSigHeader}`);

  ws.getCell(`B${rSigHeader}`).value = 'ELABORADOR/CONFERIDOR';
  ws.getCell(`K${rSigHeader}`).value = 'CONFERÊNCIA';
  ws.getCell(`AD${rSigHeader}`).value = 'CMT / DIRETOR / CHEFE';
  for (const colLetter of ['B', 'K', 'AD']) {
    const c = ws.getCell(`${colLetter}${rSigHeader}`);
    c.font = { name: 'Arial', size: 10, bold: true };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
  }
  aplicarBordaIntervalo(ws, rSigHeader, 2, rSigHeader, 9);
  aplicarBordaIntervalo(ws, rSigHeader, 11, rSigHeader, 28);
  aplicarBordaIntervalo(ws, rSigHeader, 30, rSigHeader, 47);

  // 2 linhas de espaço para assinatura
  const rSigSpace1 = rSigHeader + 1;
  const rSigSpace2 = rSigHeader + 2;
  ws.getRow(rSigSpace1).height = 18;
  ws.getRow(rSigSpace2).height = 18;
  ws.mergeCells(`B${rSigSpace1}:I${rSigSpace2}`);
  ws.mergeCells(`K${rSigSpace1}:AB${rSigSpace2}`);
  ws.mergeCells(`AD${rSigSpace1}:AU${rSigSpace2}`);
  aplicarBordaIntervalo(ws, rSigSpace1, 2, rSigSpace2, 9);
  aplicarBordaIntervalo(ws, rSigSpace1, 11, rSigSpace2, 28);
  aplicarBordaIntervalo(ws, rSigSpace1, 30, rSigSpace2, 47);

  // Nomes
  const rSigNome = rSigHeader + 3;
  ws.getRow(rSigNome).height = 18;
  ws.mergeCells(`B${rSigNome}:I${rSigNome}`);
  ws.mergeCells(`K${rSigNome}:AB${rSigNome}`);
  ws.mergeCells(`AD${rSigNome}:AU${rSigNome}`);
  ws.getCell(`B${rSigNome}`).value = assinaturasFinal.elaborador.nome.toUpperCase();
  ws.getCell(`K${rSigNome}`).value = assinaturasFinal.conferencia.nome.toUpperCase();
  ws.getCell(`AD${rSigNome}`).value = assinaturasFinal.comandante.nome.toUpperCase();
  for (const colLetter of ['B', 'K', 'AD']) {
    const c = ws.getCell(`${colLetter}${rSigNome}`);
    c.font = { name: 'Arial', size: 10, bold: true };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
  }
  aplicarBordaIntervalo(ws, rSigNome, 2, rSigNome, 9);
  aplicarBordaIntervalo(ws, rSigNome, 11, rSigNome, 28);
  aplicarBordaIntervalo(ws, rSigNome, 30, rSigNome, 47);

  // Cargos
  const rSigCargo = rSigHeader + 4;
  ws.getRow(rSigCargo).height = 17;
  ws.mergeCells(`B${rSigCargo}:I${rSigCargo}`);
  ws.mergeCells(`K${rSigCargo}:AB${rSigCargo}`);
  ws.mergeCells(`AD${rSigCargo}:AU${rSigCargo}`);
  ws.getCell(`B${rSigCargo}`).value = assinaturasFinal.elaborador.cargo;
  ws.getCell(`K${rSigCargo}`).value = assinaturasFinal.conferencia.cargo;
  ws.getCell(`AD${rSigCargo}`).value = assinaturasFinal.comandante.cargo;
  for (const colLetter of ['B', 'K', 'AD']) {
    const c = ws.getCell(`${colLetter}${rSigCargo}`);
    c.font = { name: 'Arial', size: 9, bold: false };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
  }
  aplicarBordaIntervalo(ws, rSigCargo, 2, rSigCargo, 9);
  aplicarBordaIntervalo(ws, rSigCargo, 11, rSigCargo, 28);
  aplicarBordaIntervalo(ws, rSigCargo, 30, rSigCargo, 47);

  // Linha final: OBSERVAÇÕES - 2:
  const rObsFinal = rSigHeader + 5;
  ws.getRow(rObsFinal).height = 28;
  ws.mergeCells(`B${rObsFinal}:AU${rObsFinal}`);
  const cellObs2 = ws.getCell(`B${rObsFinal}`);
  cellObs2.value = 'OBSERVAÇÕES - 2:';
  cellObs2.font = { name: 'Arial', size: 10, bold: true };
  cellObs2.alignment = { horizontal: 'left', vertical: 'top' };
  aplicarBordaIntervalo(ws, rObsFinal, 2, rObsFinal, 47);

  // Configuração de página: Paisagem (Landscape), ajustado 1x1
  ws.pageSetup = {
    orientation: 'landscape',
    paperSize: 9, // A4
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 1,
    margins: {
      left: 0.2,
      right: 0.2,
      top: 0.25,
      bottom: 0.25,
      header: 0.1,
      footer: 0.1,
    },
  };
  ws.pageSetup.printArea = `B2:AU${rObsFinal}`;

  // =========================================================================
  // ABA 2: Auditoria_e_Divergencias
  // =========================================================================
  const wsAudit = wb.addWorksheet('Auditoria_e_Divergencias');
  wsAudit.getColumn(1).width = 22;
  wsAudit.getColumn(2).width = 24;
  wsAudit.getColumn(3).width = 26;
  wsAudit.getColumn(4).width = 36;
  wsAudit.getColumn(5).width = 58;

  let ar = 1;
  wsAudit.mergeCells(`A${ar}:E${ar}`);
  wsAudit.getCell(`A${ar}`).value = `AUDITORIA E DIVERGÊNCIAS — CONTROLE DE FREQUÊNCIA (${mesNome.toUpperCase()}/${ano}) — ${opmFinal}`;
  wsAudit.getCell(`A${ar}`).font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
  wsAudit.getCell(`A${ar}`).fill = fillSolido('1B203A');
  wsAudit.getCell(`A${ar}`).alignment = { horizontal: 'left', vertical: 'middle' };
  wsAudit.getRow(ar).height = 24;
  ar += 2;

  const addSectionHeader = (titulo: string, colunas: string[]) => {
    wsAudit.mergeCells(`A${ar}:E${ar}`);
    const titleCell = wsAudit.getCell(`A${ar}`);
    titleCell.value = titulo;
    titleCell.font = { name: 'Arial', size: 11, bold: true };
    titleCell.fill = fillSolido('D9E1F2');
    wsAudit.getRow(ar).height = 20;
    aplicarBordaIntervalo(wsAudit, ar, 1, ar, 5);
    ar++;

    colunas.forEach((col, idx) => {
      const c = wsAudit.getCell(ar, idx + 1);
      c.value = col;
      c.font = { name: 'Arial', size: 10, bold: true };
      c.fill = fillSolido('F2F2F2');
      c.alignment = { horizontal: 'center', vertical: 'middle' };
    });
    aplicarBordaIntervalo(wsAudit, ar, 1, ar, 5);
    ar++;
  };

  // Seção 1: Escalas PDF Processadas
  addSectionHeader('1. ESCALAS SEMANAIS PDF PROCESSADAS', [
    'Arquivo PDF',
    'Nº da Escala',
    'Período Início',
    'Período Fim',
    'Resumo Extraído',
  ]);
  if (extracoes.length === 0) {
    wsAudit.mergeCells(`A${ar}:E${ar}`);
    wsAudit.getCell(`A${ar}`).value = 'Nenhuma escala PDF processada.';
    ar++;
  } else {
    for (const ext of extracoes) {
      wsAudit.getCell(ar, 1).value = ext.arquivoNome;
      wsAudit.getCell(ar, 2).value = ext.numeroEscala || '-';
      wsAudit.getCell(ar, 3).value = formatarDataBr(ext.periodoInicioIso);
      wsAudit.getCell(ar, 4).value = formatarDataBr(ext.periodoFimIso);
      wsAudit.getCell(ar, 5).value = `${ext.alocacoesPagina1.length} alocações Pág.1 | ${ext.afastamentosPagina2.length} afastamentos Pág.2`;
      aplicarBordaIntervalo(wsAudit, ar, 1, ar, 5);
      ar++;
    }
  }
  ar++;

  // Seção 2: Divergências de RE
  addSectionHeader('2. DIVERGÊNCIAS DE DÍGITO DE RE (PLANILHA BASE VS PDFs)', [
    'Policial',
    'RE Planilha Base',
    'RE nos PDFs',
    'Decisão Aplicada',
    'Arquivos PDF Origem',
  ]);
  if (resultado.divergenciasRE.length === 0) {
    wsAudit.mergeCells(`A${ar}:E${ar}`);
    wsAudit.getCell(`A${ar}`).value = 'Nenhuma divergência de dígito de RE detectada.';
    aplicarBordaIntervalo(wsAudit, ar, 1, ar, 5);
    ar++;
  } else {
    for (const div of resultado.divergenciasRE) {
      wsAudit.getCell(ar, 1).value = `${div.postoGrad} ${div.nome}`;
      wsAudit.getCell(ar, 2).value = div.rePlanilhaBase;
      wsAudit.getCell(ar, 3).value = div.rePdf;
      wsAudit.getCell(ar, 4).value =
        div.escolhido === 'pdf'
          ? `Mantido RE do PDF (${div.rePdf})`
          : `Mantido RE da Base (${div.rePlanilhaBase})`;
      wsAudit.getCell(ar, 5).value = div.arquivosPdf.join(', ');
      aplicarBordaIntervalo(wsAudit, ar, 1, ar, 5);
      ar++;
    }
  }
  ar++;

  // Seção 3: Trocas, Inversões e Missões Extras (Página 2)
  addSectionHeader('3. TROCAS, INVERSÕES E MISSÕES EXTRAS (OBSERVAÇÕES PÁG. 2)', [
    'Tipo / Obs',
    'Status na Planilha',
    'Datas no Mês',
    'Arquivo Origem',
    'Texto Original da Observação',
  ]);
  if (resultado.regrasObservacoes.length === 0) {
    wsAudit.mergeCells(`A${ar}:E${ar}`);
    wsAudit.getCell(`A${ar}`).value = 'Nenhuma troca, inversão ou missão extra aplicável ao mês.';
    aplicarBordaIntervalo(wsAudit, ar, 1, ar, 5);
    ar++;
  } else {
    for (const reg of resultado.regrasObservacoes) {
      wsAudit.getCell(ar, 1).value = `${reg.tipo} (Obs. ${reg.numeroObs || '-'})`;
      wsAudit.getCell(ar, 2).value = reg.ativo ? 'APLICADA' : 'IGNORADA PELO CONFERIDOR';
      wsAudit.getCell(ar, 3).value = reg.datasRelevantesIso.map(formatarDataBr).join(', ');
      wsAudit.getCell(ar, 4).value = reg.arquivoOrigem;
      wsAudit.getCell(ar, 5).value = reg.textoOriginal;
      wsAudit.getCell(ar, 5).alignment = { wrapText: true };
      aplicarBordaIntervalo(wsAudit, ar, 1, ar, 5);
      ar++;
    }
  }
  ar++;

  // Seção 4: Conflitos Escala Pág. 1 vs Afastamentos/Folgas Pág. 2
  addSectionHeader('4. CONFLITOS ENTRE ESCALA PÁG. 1 E AFASTAMENTO/FOLGA PÁG. 2', [
    'Data',
    'Policial',
    'Previsto na Pág. 1',
    'Afastamento Pág. 2 (Prevaleceu)',
    'Código Final / Origem',
  ]);
  if (resultado.conflitos.length === 0) {
    wsAudit.mergeCells(`A${ar}:E${ar}`);
    wsAudit.getCell(`A${ar}`).value = 'Nenhum conflito detectado entre Página 1 e Página 2.';
    aplicarBordaIntervalo(wsAudit, ar, 1, ar, 5);
    ar++;
  } else {
    for (const conf of resultado.conflitos) {
      wsAudit.getCell(ar, 1).value = formatarDataBr(conf.dataIso);
      wsAudit.getCell(ar, 2).value = conf.policialLabel;
      wsAudit.getCell(ar, 3).value = conf.escalaPrevista;
      wsAudit.getCell(ar, 4).value = conf.afastamentoPag2;
      wsAudit.getCell(ar, 5).value = `Aplicado "${conf.codigoAplicado || '(em branco)'}" (${conf.arquivoOrigem})`;
      wsAudit.getCell(ar, 3).alignment = { wrapText: true };
      wsAudit.getCell(ar, 4).alignment = { wrapText: true };
      aplicarBordaIntervalo(wsAudit, ar, 1, ar, 5);
      ar++;
    }
  }
  ar++;

  // Seção 5: Policiais Novos Detectados
  addSectionHeader('5. POLICIAIS NOVOS DETECTADOS NOS PDFs (AUSENTES NA PLANILHA BASE)', [
    'Posto/Grad',
    'RE',
    'Nome',
    'Status na Planilha',
    'Arquivos PDF Origem',
  ]);
  if (resultado.policiaisNovos.length === 0) {
    wsAudit.mergeCells(`A${ar}:E${ar}`);
    wsAudit.getCell(`A${ar}`).value = 'Nenhum policial novo fora da planilha base.';
    aplicarBordaIntervalo(wsAudit, ar, 1, ar, 5);
    ar++;
  } else {
    for (const novo of resultado.policiaisNovos) {
      wsAudit.getCell(ar, 1).value = novo.postoGrad;
      wsAudit.getCell(ar, 2).value = novo.re;
      wsAudit.getCell(ar, 3).value = novo.nome;
      wsAudit.getCell(ar, 4).value = novo.confirmado ? 'INCLUÍDO' : 'EXCLUÍDO PELO CONFERIDOR';
      wsAudit.getCell(ar, 5).value = novo.origemArquivos.join(', ');
      aplicarBordaIntervalo(wsAudit, ar, 1, ar, 5);
      ar++;
    }
  }
  ar++;

  // Seção 6: Lançamentos Extras Manuais (Fora da Escala PDF)
  addSectionHeader('6. LANÇAMENTOS EXTRAS MANUAIS (FORA DA ESCALA PDF)', [
    'Policial',
    'Tipo / Código',
    'Período',
    'Sobrescreve?',
    'Justificativa (OBSERVAÇÃO)',
  ]);
  if (lancamentosExtras.length === 0) {
    wsAudit.mergeCells(`A${ar}:E${ar}`);
    wsAudit.getCell(`A${ar}`).value = 'Nenhum lançamento extra manual adicionado.';
    aplicarBordaIntervalo(wsAudit, ar, 1, ar, 5);
    ar++;
  } else {
    for (const ex of lancamentosExtras) {
      wsAudit.getCell(ar, 1).value = `${ex.postoGrad} ${ex.re} ${ex.nome}`;
      wsAudit.getCell(ar, 2).value =
        ex.tipo === 'A_AMARELO'
          ? 'A (Destaque Amarelo)'
          : ex.tipo === 'DIARIA_DILIGENCIA'
            ? '0 (Diária Diligência)'
            : ex.tipo;
      wsAudit.getCell(ar, 3).value =
        ex.dataInicioIso === ex.dataTerminoIso
          ? formatarDataBr(ex.dataInicioIso)
          : `${formatarDataBr(ex.dataInicioIso)} a ${formatarDataBr(ex.dataTerminoIso)}`;
      wsAudit.getCell(ar, 4).value = ex.sobrescrever ? 'Sim' : 'Não';
      wsAudit.getCell(ar, 5).value = ex.observacao || '-';
      aplicarBordaIntervalo(wsAudit, ar, 1, ar, 5);
      ar++;
    }
  }

  wsAudit.pageSetup = {
    orientation: 'landscape',
    paperSize: 9,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
  };

  // Gerar Blob e iniciar download
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const slugOpm = formatarSlugOpmArquivo(opmFinal);
  const fileName = `${mesNome}-${slugOpm}-Unificados-${ano}.xlsx`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return fileName;
}
