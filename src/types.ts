export interface Policial {
  posto: string; // 'Sd PM' | 'Cb PM' | '3º Sgt PM' | '2º Sgt PM' | '1º Sgt PM' | 'Subten PM';
  re: string;
  nome: string;
  cep: 'sim' | 'nao';
  pelotao: string;
}

export interface PostoServico {
  id: string;
  name: string;
  horario: string;
}

export interface Pelotao {
  id: string;
  nome: string;
}

export interface Afastamento {
  pm: string;
  tipo: string;
  curso?: string;
  inicio: string; // YYYY-MM-DD
  termino: string; // YYYY-MM-DD
}

export type RegraJustificativa = 'troca' | 'nocep' | 'outros';

export interface Justificativa {
  pm: string;
  rePM?: string;
  diaId?: string;
  dataIso?: string;
  regra: RegraJustificativa;
  tipo: string;
  inicio: string;
  termino?: string;
}

export interface DiaEscala {
  id: string;
  label: string; // DOMINGO, SEGUNDA...
  date: string;  // 09-Ago
  fullDate?: string; // YYYY-MM-DD
}

export interface EscalaArquivada {
  id: number;
  titulo: string;
  pelotaoNome: string;
  pelotaoId: string;
  periodo: string;
  dataInicioStr: string;
  dataPublicacao: string;
  escalaData: Record<string, string>;
  selecaoEquipeDias: Record<string, string>;
  equipesCadastradas: Record<string, Record<string, string>>;
  alteracoesJustificadas: Justificativa[];
  postosOcultados: string[];
  diasEscala: DiaEscala[];
  postosDiurno?: PostoServico[];
  postosNoturno?: PostoServico[];
  slotsOcultados?: string[];
  manualCorOverrides?: Record<string, string>;
  efetivoSnapshot?: Policial[];
}
