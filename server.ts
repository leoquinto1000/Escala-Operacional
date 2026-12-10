import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { extrairEscalaPdfLocal } from './server/pdfEscalaParser';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const portArgIdx = process.argv.indexOf('--port');
const cliPort = portArgIdx !== -1 ? Number(process.argv[portArgIdx + 1]) : 0;
const PORT =
  cliPort || (process.env.NODE_ENV === 'production' ? Number(process.env.PORT) || 3000 : 3000);

app.use(express.json({ limit: '50mb' }));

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

const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

const extracaoPdfSchema = {
  type: Type.OBJECT,
  properties: {
    opm: {
      type: Type.STRING,
      description: 'OPM extraída do cabeçalho do PDF (ex: 4º BPRv / 1ª Cia / 1º Pel, 4º BPRv / 1ª Cia / 2º Pel)',
    },
    numeroEscala: {
      type: Type.STRING,
      description: 'Número da escala operacional, ex: 044/411/26',
    },
    periodoInicioIso: {
      type: Type.STRING,
      description: 'Primeira data do cabeçalho da Página 1 em YYYY-MM-DD',
    },
    periodoFimIso: {
      type: Type.STRING,
      description: 'Última data do cabeçalho da Página 1 em YYYY-MM-DD',
    },
    datasSemanaIso: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Lista ordenada das 7 datas das colunas da Página 1 no formato YYYY-MM-DD',
    },
    alocacoesPagina1: {
      type: Type.ARRAY,
      description:
        'Todas as escalações de policiais na Página 1 (Administração, Turno Diurno e Turno Noturno), uma entrada por policial/dia/posto',
      items: {
        type: Type.OBJECT,
        properties: {
          postoGrad: { type: Type.STRING, description: 'Ex: 1º Ten PM, 1º Sgt PM, 2º Sgt PM, 3º Sgt PM, Cb PM, Sd PM' },
          re: { type: Type.STRING, description: 'RE completo com dígito, exatamente como escrito no PDF (ex: 146877-4, 242219-A)' },
          nome: { type: Type.STRING, description: 'Nome de guerra sem (Enc), (M), (Aux) ou asteriscos' },
          dataIso: { type: Type.STRING, description: 'Data da coluna em YYYY-MM-DD' },
          turno: { type: Type.STRING, description: 'ADMINISTRACAO, DIURNO ou NOTURNO' },
          postoServico: { type: Type.STRING, description: 'Nome do posto/função (ex: ADMINISTRAÇÃO, CGP I, SUBSETOR I II e III, SUBSETOR IV, CCO AutoBan, 41.0, Apoio 41.0, 330/1, 360/1, Equipe de Intermediária)' },
          horario: { type: Type.STRING, description: 'Horário do posto (ex: 08h00 às 18h00, 04h45min às 17h, 05h45min às 18h, 07h45min às 20h, 16h45min às 05h, 17h45min às 06h)' },
          codigoCalculado: {
            type: Type.INTEGER,
            description: '0 (<8h), 1 (>=8h e <12h), 2 (>=12h e <18h), 3 (>=18h e <24h)',
          },
        },
        required: ['postoGrad', 're', 'nome', 'dataIso', 'turno', 'postoServico', 'horario', 'codigoCalculado'],
      },
    },
    afastamentosPagina2: {
      type: Type.ARRAY,
      description:
        'Todos os registros das tabelas da Página 2: Férias/Licença Prêmio/Sobrestamento, Afastamentos Médicos (LTS/Convalescença), Cursos e Estágios (CEP, EAP, Habilitação Fuzil, SAT) e Outros Afastamentos (Folga Mensal, Folga Eleição, Luto, À disposição do CPRv)',
      items: {
        type: Type.OBJECT,
        properties: {
          postoGrad: { type: Type.STRING },
          re: { type: Type.STRING },
          nome: { type: Type.STRING },
          categoria: {
            type: Type.STRING,
            description:
              'Uma de: FERIAS, SOBRESTAMENTO, LP, LTS, DS, CONVALESCENCA, NUPCIAS, LIC_PATERNIDADE, PAAPM, DIARIA_DILIGENCIA, CURSO_CURTO, CURSO_LONGO, FOLGA, LUTO, DISPOSICAO, FS, OUTRO',
          },
          tipoDescricao: { type: Type.STRING, description: 'Texto original da coluna Tipo' },
          dataInicioIso: { type: Type.STRING, description: 'Data de início em YYYY-MM-DD (corrigir erros de digitação óbvios como 18/011/26 -> 2026-11-18)' },
          dataTerminoIso: { type: Type.STRING, description: 'Data de término em YYYY-MM-DD (se *** ou vazio, usar dataInicioIso e marcar terminoIndeterminado=true)' },
          terminoIndeterminado: { type: Type.BOOLEAN, description: 'true quando a coluna Término estiver com *** ou em aberto (ex: Sobrestamento parcial ou Convalescença/LTS sem data final)' },
        },
        required: ['postoGrad', 're', 'nome', 'categoria', 'tipoDescricao', 'dataInicioIso', 'dataTerminoIso'],
      },
    },
    restricoesMedicas: {
      type: Type.ARRAY,
      description: 'Linhas do quadro Restrição Médica / Operacional da Página 2 (usado para delimitar término de Convalescença em aberto)',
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
      description: 'Observações numeradas da Página 2 que descrevem trocas ou inversões de serviço entre dois policiais',
      items: {
        type: Type.OBJECT,
        properties: {
          numeroObs: { type: Type.STRING },
          textoOriginal: { type: Type.STRING },
          tipo: { type: Type.STRING, description: 'TROCA ou INVERSAO' },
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
          datasTrocaIso: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Datas principais da troca/inversão em YYYY-MM-DD',
          },
          dataCompensacaoIso: {
            type: Type.STRING,
            description: 'Data da compensação em YYYY-MM-DD, se houver (vazio caso não haja)',
          },
        },
        required: ['numeroObs', 'textoOriginal', 'tipo', 'pmA', 'pmB', 'datasTrocaIso'],
      },
    },
    missoesExtras: {
      type: Type.ARRAY,
      description:
        'Observações numeradas da Página 2 sobre missões extras ou escalas especiais (ex: motorista de Oficial, escolta ENEM, Campeonato Desportivo, turno especial CCO AutoBan 11h às 23h)',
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
          codigoSugerido: {
            type: Type.INTEGER,
            description: '1 para 8h-12h (ex: motorista 08h-18h, campeonato desportivo); 2 para 12h-18h (ex: escolta ENEM 05h45-18h, CCO AutoBan 11h-23h)',
          },
          observacao: { type: Type.STRING },
        },
        required: ['numeroObs', 'textoOriginal', 'policiais', 'dataInicioIso', 'dataTerminoIso', 'codigoSugerido', 'observacao'],
      },
    },
    regimes5x2: {
      type: Type.ARRAY,
      description: 'Observações numeradas da Página 2 determinando regime 5x2 (08h às 18h) para policiais a partir de determinada data',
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
      description:
        'Policiais listados exclusivamente nas observações como adidos/à disposição do EM/P2, EM/P4, EM/P5, EM/SetCor ou CPRv (NUNCA incluir Adido ao Pelotão TOR). Informe dataInicioIso (YYYY-MM-DD de "A contar de ...") e destino quando constarem.',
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

function extractApiErrorInfo(err: unknown): { status: number; message: string } {
  const rawMessage =
    err instanceof Error ? err.message : 'Erro inesperado ao processar o PDF com Gemini.';
  let status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: number }).status) || 0
      : 0;
  let cleanMessage = rawMessage;

  try {
    const parsed = JSON.parse(rawMessage);
    const inner = parsed?.error || parsed;
    if (inner?.code && !status) status = Number(inner.code) || 0;
    if (inner?.message) cleanMessage = String(inner.message);
  } catch {
    // rawMessage is already plain text
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: cleanMessage,
  };
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const { status } = extractApiErrorInfo(err);
      const retryable = status === 429 || status === 503 || status === 500;
      if (!retryable || attempt === maxRetries - 1) {
        throw err;
      }
      const delayMs = 1500 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

app.get('/api/frequencia/health', (_req, res) => {
  res.json({ ok: true, service: 'frequencia-api' });
});

app.post('/api/frequencia/extrair-pdf-local', async (req, res) => {
  try {
    const { fileName, pdfBase64, mes, ano } = req.body as {
      fileName?: string;
      pdfBase64?: string;
      mes?: number;
      ano?: number;
    };

    if (!pdfBase64 || typeof pdfBase64 !== 'string') {
      res.status(400).json({ error: 'Arquivo PDF em base64 não fornecido.' });
      return;
    }

    const mesNum = Number(mes);
    const anoNum = Number(ano);
    if (!Number.isInteger(mesNum) || mesNum < 1 || mesNum > 12 || !Number.isInteger(anoNum)) {
      res.status(400).json({ error: 'Mês ou ano de competência inválido.' });
      return;
    }

    const pdfBuffer = Buffer.from(pdfBase64, 'base64');
    const resultado = await extrairEscalaPdfLocal({
      pdfBuffer,
      fileName: fileName || 'escala.pdf',
      mes: mesNum,
      ano: anoNum,
    });

    res.json(resultado);
  } catch (err: unknown) {
    console.error('[API /api/frequencia/extrair-pdf-local] Erro:', err);
    const msg =
      err instanceof Error ? err.message : 'Erro ao interpretar a estrutura do PDF.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/frequencia/extrair-pdf', async (req, res) => {
  try {
    const { fileName, pdfBase64, mes, ano } = req.body as {
      fileName?: string;
      pdfBase64?: string;
      mes?: number;
      ano?: number;
    };

    if (!pdfBase64 || typeof pdfBase64 !== 'string') {
      res.status(400).json({ error: 'Arquivo PDF em base64 não fornecido.' });
      return;
    }

    const mesNum = Number(mes);
    const anoNum = Number(ano);
    if (!Number.isInteger(mesNum) || mesNum < 1 || mesNum > 12 || !Number.isInteger(anoNum)) {
      res.status(400).json({ error: 'Mês ou ano de competência inválido.' });
      return;
    }

    const ai = getGeminiClient();
    const mesNome = MESES_NOMES[mesNum - 1];

    const systemInstruction = `Você é um auditor especialista em escalas operacionais da Polícia Militar do Estado de São Paulo.
Sua tarefa é extrair com 100% de precisão visual e textual TODOS os dados da Página 1 (Grade da Escala) e Página 2 (Afastamentos e Observações) do PDF de Escala de Serviço Operacional.

REGRAS ESTRITAS DE EXTRAÇÃO:
1. CABEÇALHO, OPM E DATAS DA PÁGINA 1:
   - Identifique automaticamente a OPM no cabeçalho do PDF (ex: "4º BPRv / 1ª Cia / 1º Pel", "4º BPRv / 2ª Cia / 1º Pel") no campo "opm".
   - Leia exatamente as 7 datas das colunas do cabeçalho (ex: 1-nov-26 -> 2026-11-01, 03-ago-25 -> 2025-08-03, 05-dez-26 -> 2026-12-05).
   - Para alocacoesPagina1, extraia TODAS as alocações de TODAS as 7 colunas da Página 1 preservando a dataIso exata de cada coluna (o filtro de competência ${mesNome}/${anoNum} será aplicado automaticamente após a leitura).
   - Ignore entradas "x-x-x", "CGP II", "CGP TOR" e "ACUMULA" (não são policiais).
   - Preserve exatamente o RE com dígito conforme impresso no PDF (ex: "146877-4", "242219-A", "155419-A"). Remova "(Enc)", "(M)", "(Aux)", "(Enc/M)" e asteriscos "*" do campo nome.
   - Atenção redobrada às células com 2 ou 3 policiais empilhados na mesma caixa (ex: 330/1 ou 41.0 ou CGP I com Encarregado, Motorista e Auxiliar): extraia TODOS os policiais visíveis em cada célula!

2. CÁLCULO DINÂMICO DE HORAS NA PÁGINA 1 (codigoCalculado):
   - Leia o horário impresso para cada posto/equipe ou no cabeçalho de cada coluna (inclusive em Escalas Administrativas, ex.: "SEGUNDA-FEIRA 07h00x18h00" = 11h, "08h às 18h" = 10h) e calcule a duração real em horas do turno (considerando virada de meia-noite em turnos noturnos):
     * 0: duração inferior a 8h (< 8h)
     * 1: duração igual ou superior a 8h e inferior a 12h (>= 8h e < 12h — meia DA, ex.: Escala Administrativa 07h00x18h00 = 11h, 08h00 às 18h00 = 10h, 09h00 às 18h00 = 9h)
     * 2: SOMENTE quando a duração for igual ou superior a 12h e inferior a 18h (>= 12h e < 18h, ex.: 04h45 às 17h, 05h45 às 18h, 07h45 às 20h, 06h45 às 19h, 11h às 23h, 16h45 às 05h, 17h45 às 06h)
     * 3: duração ou dobra contínua igual ou superior a 18h e inferior a 24h (>= 18h e < 24h).
   - Em ESCALA ADMINISTRATIVA (sem divisão Diurno/Noturno), todas as alocações pertencem a turno "ADMINISTRACAO": recebem codigoCalculado = 0 quando o turno tiver menos de 8 horas (< 8h, inclusive meio expediente), codigoCalculado = 1 (meia DA) quando tiver de 8h a menos de 12h (>= 8h e < 12h), e codigoCalculado = 2 somente quando tiver 12 horas ou mais (>= 12h e < 18h).

3. TABELAS DE AFASTAMENTOS DA PÁGINA 2 (afastamentosPagina2):
   - Extraia TODAS as linhas de TODOS os quadros da Página 2 (mesmo quando a data de início ou término cruzar meses, ex: 19/10/2026 a 02/11/2026 ou 24/08/2026 a 02/10/2026):
     * Férias -> categoria "FERIAS"
     * Sobrestamento -> categoria "SOBRESTAMENTO" (NUNCA classifique Sobrestamento como FERIAS! Se o término for "***", defina terminoIndeterminado: true; se tiver data final específica, defina terminoIndeterminado: false)
     * Licença Prêmio -> categoria "LP" (SOMENTE quando constar em Férias/Licença-Prêmio ou Afastamentos; NUNCA classifique códigos do quadro Restrição Médica como "LP", "LP - OU - SP" ou "SN" como Licença Prêmio)
     * Dispensa de Serviço / Dispensa do Serviço / DS -> categoria "DS"
     * LTS -> categoria "LTS" (se término vazio ou "***", marque terminoIndeterminado: true)
     * Convalescença médica / Conval -> categoria "CONVALESCENCA" (se término vazio ou "***", marque terminoIndeterminado: true)
     * Núpcias -> categoria "NUPCIAS"
     * Licença Paternidade -> categoria "LIC_PATERNIDADE"
     * PAAPM -> categoria "PAAPM"
     * Cursos curtos/instruções locais (EAP CB/SD, EAP SGT, Habilitação Fuzil, Habilitação AIN, Câmara Temática, SAT) -> categoria "CURSO_CURTO"
     * Cursos longos externos (CEP - Policiamento Rodoviário / Policiamento de Trânsito Rodoviário) -> categoria "CURSO_LONGO"
     * Folga mensal, Folga Eleição / Eleições -> categoria "FOLGA"
     * Luto -> categoria "LUTO"
     * A disposição do CPRv / outra OPM -> categoria "DISPOSICAO"
     * Falta ao Serviço -> categoria "FS"
   - Extraia o quadro "Restrição Médica / Operacional" EXCLUSIVAMENTE em restricoesMedicas (NUNCA em afastamentosPagina2), pois códigos como "LP", "LP - OU - SP" e "SN" nesse quadro são restrições médicas e não afastamentos.
   - Corrija erros de digitação óbvios em datas (ex: "18/011/26" -> "2026-11-18").

4. OBSERVAÇÕES NUMERADAS DA PÁGINA 2:
   - trocasEInversoes: extraia todas as observações de troca ou inversão de serviço.
   - missoesExtras: extraia missões especiais (motorista de Oficial, escolta ENEM, Eleição, Campeonato Desportivo, Câmara Temática, Habilitação AIN, turno especial CCO AutoBan).
   - regimes5x2: extraia observações que determinem regime 5x2 (08h às 18h) a partir de determinada data.
   - adidosExternos: extraia SOMENTE adidos administrativos externos (EM/P1..P6, EM P/4, EM P/5, EM/SetCor ou CPRv). NUNCA inclua policiais adidos ao Pelotão TOR.

5. MODELO DE 1 PÁGINA DO PELOTÃO TOR (GRUPO TÁTICO OSTENSIVO RODOVIÁRIO):
   - Na escala do TOR, a grade (VTR TOR com horários por coluna, ex.: 05h45min às 18h00min = 2, 13h45min às 02h00min = 2, 17h45min às 06h00min = 2), o quadro de AFASTAMENTOS/CURSOS/DISPENSAS/OUTROS, as OBSERVAÇÕES E ALTERAÇÕES e a RESTRIÇÃO SERVIÇO ficam TODOS na mesma Página 1.
   - IGNORE a linha "CMT DE PELOTÃO" e quaisquer Oficiais (Cel, Ten Cel, Maj, Cap, 1º Ten, 2º Ten, Asp Of) na escala TOR, pois a frequência dos Oficiais já é contabilizada em outras planilhas.
   - Classifique "CURSO EEF" (ou curso com término ***) como CURSO_LONGO com terminoIndeterminado: true.
   - Ignore os quadros "VIATURAS A DISPOSIÇÃO", "CONTATO TELEFÔNICO", "EFETIVO", "CONTROLE ESTÁGIO", "LEGENDA" e "EFETIVO ADIDO" (NÃO inclua EFETIVO ADIDO do TOR em adidosExternos).`;

    const solicitarExtracao = (modelName: string, useThinkingLevel: boolean) =>
      ai.models.generateContent({
        model: modelName,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: 'application/pdf',
                data: pdfBase64,
              },
            },
            {
              text: `Extraia todos os dados operacionais do arquivo "${fileName || 'escala.pdf'}" para fechamento da frequência de ${mesNome}/${anoNum} (mês ${String(mesNum).padStart(2, '0')}/${anoNum}). Leia cuidadosamente tanto a Página 1 (todos os postos de Administração, Diurno e Noturno) quanto a Página 2 (todos os quadros de Afastamentos, Cursos, Folgas e Observações numeradas). Retorne estritamente no schema JSON especificado.`,
            },
          ],
        },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: extracaoPdfSchema,
          ...(useThinkingLevel
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } }
            : {}),
        },
      });

    let response;
    let modeloUsado = 'gemini-4-hydrogen';
    try {
      response = await callWithRetry(() => solicitarExtracao('gemini-4-hydrogen', true), 2);
    } catch (primaryErr) {
      const { status, message } = extractApiErrorInfo(primaryErr);
      console.warn(
        `[API /api/frequencia/extrair-pdf] gemini-4-hydrogen falhou (${status}): ${message}. Tentando gemini-3.1-flash-lite...`
      );
      if (status === 503 || status === 429 || status === 404 || status === 500) {
        modeloUsado = 'gemini-3.1-flash-lite';
        response = await callWithRetry(() => solicitarExtracao('gemini-3.1-flash-lite', false), 2);
      } else {
        throw primaryErr;
      }
    }

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(500).json({ error: 'O modelo não retornou dados estruturados para este PDF.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({
      arquivoNome: fileName || 'escala.pdf',
      modeloUsado,
      ...parsed,
    });
  } catch (err: unknown) {
    console.error('[API /api/frequencia/extrair-pdf] Erro:', err);
    const { status, message } = extractApiErrorInfo(err);
    // Avoid returning 403/502/503/504 directly because reverse-proxy nginx intercepts those codes with HTML error pages
    const safeHttpStatus =
      status === 503 || status === 429
        ? 429
        : status === 403 || status === 502 || status === 504
        ? 500
        : status;
    const isQuotaExceeded =
      status === 429 &&
      (message.toLowerCase().includes('quota') || message.toLowerCase().includes('free_tier'));
    const mensagemAmigavel = isQuotaExceeded
      ? 'Cota gratuita diária da API Gemini atingida (429). Use o modo "Leitura Direta do PDF (Sem Cota)" ou selecione uma chave com faturamento em Settings > Secrets.'
      : status === 503
      ? 'O serviço do modelo Gemini está temporariamente sobrecarregado (503). Você pode usar o modo "Leitura Direta do PDF (Sem Cota)" ou tentar novamente em instantes.'
      : status === 403
      ? 'Chave da API Gemini sem permissão (403). Verifique a chave em Settings > Secrets.'
      : message;
    res.status(safeHttpStatus).json({ error: mensagemAmigavel, upstreamStatus: status });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor Escala Operacional 4º BPRv rodando em http://0.0.0.0:${PORT}`);
  });
}

startServer();
