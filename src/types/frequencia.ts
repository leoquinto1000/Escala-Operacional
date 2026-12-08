export type CodigoFrequencia =
  | '0'
  | '1'
  | '2'
  | '3'
  | 'F'
  | 'LP'
  | 'FS'
  | 'LTS'
  | 'DS'
  | 'CV'
  | 'A'
  | '';

export interface PolicialIdentificacao {
  postoGrad: string;
  re: string;
  nome: string;
}

export interface AdidoExternoPdf extends PolicialIdentificacao {
  dataInicioIso?: string; // YYYY-MM-DD (ex.: "A contar de 13JUN26")
  destino?: string; // ex.: "EM/SETCOR", "EM/P2", "EM/P4", "EM/P5", "CPRV"
  textoOriginal?: string;
}

export interface AlocacaoPagina1 {
  postoGrad: string;
  re: string;
  nome: string;
  dataIso: string; // YYYY-MM-DD
  turno: 'ADMINISTRACAO' | 'DIURNO' | 'NOTURNO';
  postoServico: string;
  horario: string;
  codigoCalculado: 0 | 1 | 2 | 3;
}

export type CategoriaAfastamentoPdf =
  | 'FERIAS'
  | 'SOBRESTAMENTO'
  | 'LP'
  | 'LTS'
  | 'DS'
  | 'CONVALESCENCA'
  | 'NUPCIAS'
  | 'LIC_PATERNIDADE'
  | 'PAAPM'
  | 'CURSO_CURTO'
  | 'CURSO_LONGO'
  | 'FOLGA'
  | 'LUTO'
  | 'DISPOSICAO'
  | 'DIARIA_DILIGENCIA'
  | 'FS'
  | 'OUTRO';

export interface AfastamentoPdf {
  postoGrad: string;
  re: string;
  nome: string;
  categoria: CategoriaAfastamentoPdf;
  tipoDescricao: string;
  dataInicioIso: string; // YYYY-MM-DD
  dataTerminoIso: string; // YYYY-MM-DD
  terminoIndeterminado?: boolean; // true quando Término = *** (ex.: Sobrestamento parcial com retomada futura)
}

export interface TrocaObservacaoPdf {
  numeroObs: string;
  textoOriginal: string;
  tipo: 'TROCA' | 'INVERSAO';
  pmA: PolicialIdentificacao;
  pmB: PolicialIdentificacao;
  datasTrocaIso: string[];
  dataCompensacaoIso?: string;
}

export interface MissaoExtraPdf {
  numeroObs: string;
  textoOriginal: string;
  policiais: PolicialIdentificacao[];
  dataInicioIso: string;
  dataTerminoIso: string;
  codigoSugerido: 0 | 1 | 2 | 3;
  observacao: string;
}

export interface Regime5x2Pdf {
  numeroObs: string;
  textoOriginal: string;
  policiais: PolicialIdentificacao[];
  dataInicioIso: string;
  dataTerminoIso?: string;
}

export type TipoLancamentoExtra =
  | '0'
  | '1'
  | '2'
  | '3'
  | 'DS'
  | 'F'
  | 'LP'
  | 'LTS'
  | 'CV'
  | 'FS'
  | 'A'
  | 'A_AMARELO'
  | 'REGIME_5X2'
  | 'BRANCO';

export interface LancamentoExtraManual {
  id: string;
  reBase: string;
  postoGrad: string;
  re: string;
  nome: string;
  tipo: TipoLancamentoExtra;
  dataInicioIso: string; // YYYY-MM-DD
  dataTerminoIso: string; // YYYY-MM-DD
  observacao: string;
  sobrescrever: boolean;
}

export interface ResultadoExtracaoPdf {
  arquivoNome: string;
  opm?: string;
  numeroEscala: string;
  periodoInicioIso: string;
  periodoFimIso: string;
  datasSemanaIso: string[];
  alocacoesPagina1: AlocacaoPagina1[];
  afastamentosPagina2: AfastamentoPdf[];
  restricoesMedicas?: AfastamentoPdf[];
  trocasEInversoes: TrocaObservacaoPdf[];
  missoesExtras: MissaoExtraPdf[];
  regimes5x2?: Regime5x2Pdf[];
  adidosExternos: AdidoExternoPdf[];
}

export interface RegistroPlanilhaBase {
  postoGrad: string;
  re: string;
  nome: string;
  observacaoContinua: string;
  isAdidoCprv?: boolean;
}

export interface DivergenciaRE {
  reBase: string; // digits without check digit
  postoGrad: string;
  nome: string;
  rePlanilhaBase: string;
  rePdf: string;
  arquivosPdf: string[];
  escolhido: 'base' | 'pdf';
}

export interface PolicialNovoDetectado {
  reBase: string;
  postoGrad: string;
  re: string;
  nome: string;
  origemArquivos: string[];
  confirmado: boolean;
}

export interface RegraObservacaoAuditavel {
  id: string;
  tipo: 'TROCA' | 'INVERSAO' | 'MISSAO';
  arquivoOrigem: string;
  numeroObs: string;
  textoOriginal: string;
  datasRelevantesIso: string[];
  ativo: boolean;
  trocaDados?: TrocaObservacaoPdf;
  missaoDados?: MissaoExtraPdf;
}

export interface ConflitoEscalaAfastamento {
  id: string;
  reBase: string;
  policialLabel: string;
  dataIso: string;
  escalaPrevista: string;
  afastamentoPag2: string;
  codigoAplicado: CodigoFrequencia;
  arquivoOrigem: string;
}

export interface LinhaFrequenciaMensal {
  reBase: string;
  postoGrad: string;
  re: string;
  nome: string;
  dias: Record<number, CodigoFrequencia>; // 1..31
  diasDestaqueAmarelo: Record<number, boolean>; // dias com fundo #FFFF00 (LP, LTS, DS, Conval, Núpcias, Lic. Paternidade, Luto, término CEP, etc.)
  diasAlertaAusencia: Record<number, boolean>; // dias sem aparição em nenhuma escala/afastamento/observação (célula vazia em vermelho)
  diasDetalhes?: Record<number, string[]>; // observações/detalhes visuais por dia exibidos ao passar o cursor sobre a célula
  meiaDA: number;
  aa: number;
  observacao: string;
  justificativasAuto: string[];
  isOficial: boolean;
  isAdidoCprv: boolean;
  isNovoNoMes: boolean;
  origemBase: boolean;
}

export interface ConsolidacaoFrequenciaResultado {
  linhas: LinhaFrequenciaMensal[];
  divergenciasRE: DivergenciaRE[];
  policiaisNovos: PolicialNovoDetectado[];
  regrasObservacoes: RegraObservacaoAuditavel[];
  conflitos: ConflitoEscalaAfastamento[];
}
