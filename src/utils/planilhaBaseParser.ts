import * as XLSX from 'xlsx';
import { RegistroPlanilhaBase } from '../types/frequencia';

const limparTexto = (valor: unknown): string => {
  if (valor === null || valor === undefined) return '';
  return String(valor).replace(/\s+/g, ' ').trim();
};

const normalizarCabecalho = (valor: unknown): string => {
  return limparTexto(valor)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
};

const pareceReValido = (valor: string): boolean => {
  const limpo = valor.replace(/\s+/g, '');
  return /\d{5,6}[-.]?[0-9A-Za-z]?/.test(limpo);
};

const ehLinhaEncerramento = (textoLinha: string): boolean => {
  const upper = textoLinha
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  return (
    upper.includes('ELABORADOR') ||
    upper.includes('CONFERENCIA') ||
    upper.includes('OBSERVACOES - 2') ||
    upper.includes('CMT / DIRETOR') ||
    upper.includes('ISADORA PERESTRELO')
  );
};

const extrairObservacaoContinua = (obsRaw: string): string => {
  const obs = obsRaw.trim().toUpperCase();
  if (!obs) return '';
  const termosContinuos = [
    'ADIDO',
    'LTS',
    'LP',
    'LICENCA',
    'LICENÇA',
    'CEP',
    'CURSO',
    'CONVAL',
    'FERIAS',
    'FÉRIAS',
    'DISPOSICAO',
    'DISPOSIÇÃO',
    'LUTO',
    'AFAST',
    'GESTANTE',
    'AGREGADO',
  ];
  if (termosContinuos.some((termo) => obs.includes(termo))) {
    return obs;
  }
  return '';
};

export interface ResultadoParsePlanilhaBase {
  registros: RegistroPlanilhaBase[];
  abaUtilizada: string;
}

export async function parsePlanilhaBase(file: File): Promise<ResultadoParsePlanilhaBase> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });

  if (!workbook.SheetNames.length) {
    throw new Error('A planilha enviada não contém nenhuma aba.');
  }

  const abaPag12 = workbook.SheetNames.find(
    (name) => name.trim().toLowerCase() === 'pag_1_2' || name.toLowerCase().includes('pag_1')
  );
  const abaUtilizada = abaPag12 || workbook.SheetNames[0];
  const sheet = workbook.Sheets[abaUtilizada];

  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  });

  let headerRowIndex = -1;
  let colPosto = 1; // B
  let colRe = 2; // C
  let colNome = 3; // D
  let colObs = 39; // AN

  const maxSearchRow = Math.min(rows.length, 25);
  for (let r = 0; r < maxSearchRow; r++) {
    const row = rows[r] || [];
    let foundPosto = -1;
    let foundRe = -1;
    let foundNome = -1;
    let foundObs = -1;

    for (let c = 0; c < row.length; c++) {
      const h = normalizarCabecalho(row[c]);
      if (!h) continue;
      if (foundPosto === -1 && (h.includes('POSTO') || h.includes('GRAD'))) {
        foundPosto = c;
      } else if (foundRe === -1 && h === 'RE') {
        foundRe = c;
      } else if (foundNome === -1 && h.includes('NOME')) {
        foundNome = c;
      } else if (foundObs === -1 && h.includes('OBSERVA')) {
        foundObs = c;
      }
    }

    if (foundPosto !== -1 && foundRe !== -1 && foundNome !== -1) {
      headerRowIndex = r;
      colPosto = foundPosto;
      colRe = foundRe;
      colNome = foundNome;
      if (foundObs !== -1) {
        colObs = foundObs;
      }
      break;
    }
  }

  const startRow = headerRowIndex >= 0 ? headerRowIndex + 1 : 6;
  const registros: RegistroPlanilhaBase[] = [];
  let linhasVaziasSeguidas = 0;

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r] || [];
    const textoLinhaCompleta = row.map(limparTexto).filter(Boolean).join(' ');

    if (!textoLinhaCompleta) {
      linhasVaziasSeguidas++;
      if (registros.length > 0 && linhasVaziasSeguidas >= 2) break;
      continue;
    }

    if (ehLinhaEncerramento(textoLinhaCompleta)) {
      break;
    }

    const postoGrad = limparTexto(row[colPosto]);
    const re = limparTexto(row[colRe]).replace(/\s+/g, '');
    const nome = limparTexto(row[colNome]);

    // Skip secondary header row (e.g., row 7 with 1..31)
    if (!postoGrad && !re && !nome) {
      continue;
    }

    if (!pareceReValido(re) || !nome) {
      continue;
    }

    linhasVaziasSeguidas = 0;

    // Collect observation from colObs or any merged trailing cell after colObs
    let obsTexto = limparTexto(row[colObs]);
    if (!obsTexto && row.length > colObs) {
      for (let c = colObs; c < row.length; c++) {
        const val = limparTexto(row[c]);
        if (val) {
          obsTexto = val;
          break;
        }
      }
    }

    const observacaoContinua = extrairObservacaoContinua(obsTexto);
    const upperObs = obsTexto.toUpperCase();
    const isAdidoCprv =
      upperObs.includes('ADIDO AO CPRV') ||
      upperObs.includes('ADIDO CPRV') ||
      (upperObs.includes('ADIDO') && upperObs.includes('CPRV'));

    registros.push({
      postoGrad: postoGrad || 'Sd PM',
      re,
      nome,
      observacaoContinua,
      isAdidoCprv,
    });
  }

  if (registros.length === 0) {
    throw new Error(
      `Nenhum policial encontrado na aba "${abaUtilizada}". Verifique se a planilha segue o padrão POSTO/GRAD, RE e NOME.`
    );
  }

  return {
    registros,
    abaUtilizada,
  };
}
