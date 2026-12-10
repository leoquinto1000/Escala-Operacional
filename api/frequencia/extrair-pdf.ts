import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

interface VercelLikeReq {
  method?: string;
  body?: {
    fileName?: string;
    pdfBase64?: string;
    mes?: number;
    ano?: number;
  };
}

interface VercelLikeRes {
  status: (code: number) => VercelLikeRes;
  json: (payload: unknown) => void;
}

const MESES_NOMES = [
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
];

const extracaoPdfSchema = {
  type: Type.OBJECT,
  properties: {
    opm: { type: Type.STRING },
    numeroEscala: { type: Type.STRING },
    periodoInicioIso: { type: Type.STRING },
    periodoFimIso: { type: Type.STRING },
    datasSemanaIso: { type: Type.ARRAY, items: { type: Type.STRING } },
    alocacoesPagina1: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          postoGrad: { type: Type.STRING },
          re: { type: Type.STRING },
          nome: { type: Type.STRING },
          dataIso: { type: Type.STRING },
          turno: { type: Type.STRING },
          postoServico: { type: Type.STRING },
          horario: { type: Type.STRING },
          codigoCalculado: { type: Type.INTEGER },
        },
        required: [
          'postoGrad',
          're',
          'nome',
          'dataIso',
          'turno',
          'postoServico',
          'horario',
          'codigoCalculado',
        ],
      },
    },
    afastamentosPagina2: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          postoGrad: { type: Type.STRING },
          re: { type: Type.STRING },
          nome: { type: Type.STRING },
          categoria: { type: Type.STRING },
          tipoDescricao: { type: Type.STRING },
          dataInicioIso: { type: Type.STRING },
          dataTerminoIso: { type: Type.STRING },
          terminoIndeterminado: { type: Type.BOOLEAN },
        },
        required: [
          'postoGrad',
          're',
          'nome',
          'categoria',
          'tipoDescricao',
          'dataInicioIso',
          'dataTerminoIso',
        ],
      },
    },
    restricoesMedicas: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          postoGrad: { type: Type.STRING },
          re: { type: Type.STRING },
          nome: { type: Type.STRING },
          categoria: { type: Type.STRING },
          tipoDescricao: { type: Type.STRING },
          dataInicioIso: { type: Type.STRING },
          dataTerminoIso: { type: Type.STRING },
        },
        required: ['postoGrad', 're', 'nome', 'categoria', 'tipoDescricao', 'dataInicioIso', 'dataTerminoIso'],
      },
    },
    trocasEInversoes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          numeroObs: { type: Type.STRING },
          textoOriginal: { type: Type.STRING },
          tipo: { type: Type.STRING },
          pmA: {
            type: Type.OBJECT,
            properties: {
              postoGrad: { type: Type.STRING },
              re: { type: Type.STRING },
              nome: { type: Type.STRING },
            },
            required: ['postoGrad', 're', 'nome'],
          },
          pmB: {
            type: Type.OBJECT,
            properties: {
              postoGrad: { type: Type.STRING },
              re: { type: Type.STRING },
              nome: { type: Type.STRING },
            },
            required: ['postoGrad', 're', 'nome'],
          },
          datasTrocaIso: { type: Type.ARRAY, items: { type: Type.STRING } },
          dataCompensacaoIso: { type: Type.STRING },
        },
        required: ['numeroObs', 'textoOriginal', 'tipo', 'pmA', 'pmB', 'datasTrocaIso'],
      },
    },
    missoesExtras: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          numeroObs: { type: Type.STRING },
          textoOriginal: { type: Type.STRING },
          policiais: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                postoGrad: { type: Type.STRING },
                re: { type: Type.STRING },
                nome: { type: Type.STRING },
              },
              required: ['postoGrad', 're', 'nome'],
            },
          },
          dataInicioIso: { type: Type.STRING },
          dataTerminoIso: { type: Type.STRING },
          codigoSugerido: { type: Type.INTEGER },
          observacao: { type: Type.STRING },
        },
        required: [
          'numeroObs',
          'textoOriginal',
          'policiais',
          'dataInicioIso',
          'dataTerminoIso',
          'codigoSugerido',
          'observacao',
        ],
      },
    },
    regimes5x2: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          numeroObs: { type: Type.STRING },
          textoOriginal: { type: Type.STRING },
          policiais: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                postoGrad: { type: Type.STRING },
                re: { type: Type.STRING },
                nome: { type: Type.STRING },
              },
              required: ['postoGrad', 're', 'nome'],
            },
          },
          dataInicioIso: { type: Type.STRING },
          dataTerminoIso: { type: Type.STRING },
        },
        required: ['numeroObs', 'textoOriginal', 'policiais', 'dataInicioIso'],
      },
    },
    adidosExternos: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          postoGrad: { type: Type.STRING },
          re: { type: Type.STRING },
          nome: { type: Type.STRING },
          dataInicioIso: { type: Type.STRING },
          destino: { type: Type.STRING },
        },
        required: ['postoGrad', 're', 'nome'],
      },
    },
  },
  required: [
    'numeroEscala',
    'periodoInicioIso',
    'periodoFimIso',
    'datasSemanaIso',
    'alocacoesPagina1',
    'afastamentosPagina2',
    'trocasEInversoes',
    'missoesExtras',
    'adidosExternos',
  ],
};

export default async function handler(req: VercelLikeReq, res: VercelLikeRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método não permitido. Use POST.' });
    return;
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY não configurada nas variáveis de ambiente da Vercel. Use o motor "Leitura Direta PDF (Sem Cota)", que funciona 100% no navegador sem precisar de chave.',
      });
      return;
    }

    const { fileName, pdfBase64, mes, ano } = req.body || {};
    if (!pdfBase64 || typeof pdfBase64 !== 'string') {
      res.status(400).json({ error: 'Arquivo PDF em base64 não fornecido.' });
      return;
    }

    const mesNum = Number(mes) || 1;
    const anoNum = Number(ano) || new Date().getFullYear();
    const mesNome = MESES_NOMES[Math.max(0, Math.min(11, mesNum - 1))];

    const ai = new GoogleGenAI({ apiKey });
    const systemInstruction = `Você é um auditor especialista em escalas operacionais, administrativas e do Pelotão TOR da Polícia Militar do Estado de São Paulo.
Extraia TODOS os dados da Página 1 (OPM no cabeçalho, todas as 7 datas das colunas e todas as alocações com duração calculada dinamicamente a partir do horário do posto, do sub-cabeçalho da coluna no modelo TOR ou do cabeçalho da coluna em Escala Administrativa: <8h=0, >=8h e <12h=1 meia DA, >=12h e <18h=2 somente quando 12h ou mais, >=18h e <24h=3; em Escala Administrativa sem Diurno/Noturno todas as alocações têm turno="ADMINISTRACAO"; na escala TOR de 1 página IGNORE a linha CMT DE PELOTÃO e quaisquer Oficiais, e extraia VTR TOR, AFASTAMENTOS/CURSOS/DISPENSAS, OBSERVAÇÕES E ALTERAÇÕES e RESTRIÇÃO SERVIÇO da própria Página 1 ignorando CONTATO TELEFÔNICO, VIATURAS e EFETIVO ADIDO; remova *F*, (Enc), (M), (Aux) do nome) e da Página 2 (FERIAS, SOBRESTAMENTO, LP, DS=Dispensa de Serviço, LTS, CONVALESCENCA com terminoIndeterminado=true quando término for *** ou vazio, NUPCIAS, LIC_PATERNIDADE, LUTO, PAAPM, DIARIA_DILIGENCIA=Diária/Diligência com código 0, CURSO_CURTO incluindo EAP/Habilitação Fuzil/Habilitação AIN/Câmara Temática/SAT, CURSO_LONGO=CEP ou CURSO EEF, FOLGA, DISPOSICAO, FS, regimes5x2, trocas, missões extras e adidosExternos apenas EM/P1..P6, EM/SetCor, CPRv - nunca Pelotão TOR).`;

    const solicitar = (model: string, useThinking: boolean) =>
      ai.models.generateContent({
        model,
        contents: {
          parts: [
            { inlineData: { mimeType: 'application/pdf', data: pdfBase64 } },
            {
              text: `Extraia todos os dados operacionais do arquivo "${fileName || 'escala.pdf'}" (referência ${mesNome}/${anoNum}) estritamente no schema JSON especificado.`,
            },
          ],
        },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: extracaoPdfSchema,
          ...(useThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } } : {}),
        },
      });

    let response;
    try {
      response = await solicitar('gemini-4-hydrogen', true);
    } catch {
      response = await solicitar('gemini-3.1-flash-lite', false);
    }

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(500).json({ error: 'O modelo não retornou dados estruturados para este PDF.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.status(200).json({
      arquivoNome: fileName || 'escala.pdf',
      ...parsed,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro ao processar PDF com Gemini.';
    res.status(500).json({ error: msg });
  }
}
