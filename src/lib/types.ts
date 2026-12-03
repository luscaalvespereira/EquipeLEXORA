import { z } from 'zod';

export type StatusDoc = 'vigente' | 'revogado';
export type Veredito = 'atende' | 'nao_atende' | 'faltam_dados';
export type PipelineMode = 'A' | 'B' | 'C';

export const IntencaoSchema = z.enum([
  'consulta',
  'regra',
  'checklist',
  'fora_de_escopo',
  'manipulacao',
  'ambigua'
]);
export type Intencao = z.infer<typeof IntencaoSchema>;

export interface Documento {
  id: string;
  titulo: string;
  versao: string;
  vigenciaInicio: string;
  vigenciaFim: string | null;
  status: StatusDoc;
  substitui: string | null;
  ficticio: boolean;
  sha256?: string;
  kind?: 'official' | 'glina' | 'fictional';
  pillar?: string;
  jurisdiction?: string;
  issuer?: string;
  sourceUrl?: string;
  checkedAt?: string;
}

export interface Item {
  ref: string;
  documento: string;
  versao: string;
  numero: string;
  secao: string;
  texto: string;
  remete: string[];
  status: StatusDoc;
  vigenciaInicio: string;
  vigenciaFim: string | null;
  tokens: string[];
  kind?: 'official' | 'glina' | 'fictional';
  sourceUrl?: string;
  checkedAt?: string;
  page?: number | null;
  label?: string;
  textType?: 'original' | 'summary';
}

export interface CorpusIndex {
  geradoEm: string;
  totalDocumentos: number;
  totalItens: number;
  avgDocLen: number;
  df: Record<string, number>;
  documentos: Documento[];
  itens: Item[];
}

export interface ItemRecuperado {
  item: Item;
  score: number;
  viaRemissao: boolean;
}

export const SaidaModeloSchema = z.object({
  intencao: IntencaoSchema,
  parametros: z.record(
    z.string(),
    z.union([z.string(), z.number(), z.boolean(), z.array(z.string()), z.null()])
  ),
  citacoes: z.array(z.object({ ref: z.string() })),
  resposta: z.string().min(1).max(2600),
  encaminharHumano: z.boolean(),
  motivo: z.string().nullable()
});
export type SaidaModelo = z.infer<typeof SaidaModeloSchema>;

export interface ResultadoMotor {
  regraId: string;
  veredito: Veredito;
  entradasUsadas: Record<string, unknown>;
  calculos: Record<string, string | number | string[]>;
  mensagem: string;
  fonteRef: string;
  faltamCampos?: string[];
}

export type CodigoVerificacao = 'V1' | 'V2' | 'V3' | 'V4' | 'V5' | 'V6' | 'V7';

export interface ResultadoVerificacao {
  aprovado: boolean;
  codigosReprovados: CodigoVerificacao[];
  detalhes: Record<CodigoVerificacao, boolean>;
  motivo?: string;
}

export interface Encaminhamento {
  protocolo: string;
  criadoEm: string;
  pergunta: string;
  motivo: string;
  itensConsultados: string[];
  categoriaSugerida: string;
}

export interface ContextoEntrada {
  residente_fiscal_br?: boolean | null;
  ativos_exterior_usd?: number | null;
  data_aplicacao?: string | null;
  data_referencia?: string | null;
  dias_desde_aplicacao?: number | null;
  documentos_enviados?: string[] | null;
  bloqueio_judicial?: boolean | null;
  pendencia_kyc?: boolean | null;
}

export const LocaleSchema = z.enum(['pt-BR', 'en', 'es']);
export type Locale = z.infer<typeof LocaleSchema>;

export const AskRequestSchema = z.object({
  pergunta: z.string().min(1, 'A pergunta não pode ficar vazia.').max(500, 'A pergunta excede o limite de 500 caracteres.'),
  historico: z.array(z.object({
    pergunta: z.string().min(1).max(500),
    resposta: z.string().min(1).max(3000),
    citacoes: z.array(z.string().min(1).max(120)).max(12).optional()
  })).max(6).optional(),
  locale: LocaleSchema.optional(),
  mode: z.enum(['A', 'B', 'C']).optional(),
  contexto: z
    .object({
      residente_fiscal_br: z.boolean().nullable().optional(),
      ativos_exterior_usd: z.number().nonnegative().nullable().optional(),
      data_aplicacao: z.string().nullable().optional(),
      data_referencia: z.string().nullable().optional(),
      dias_desde_aplicacao: z.number().int().nullable().optional(),
      documentos_enviados: z.array(z.string()).nullable().optional(),
      bloqueio_judicial: z.boolean().nullable().optional(),
      pendencia_kyc: z.boolean().nullable().optional()
    })
    .optional()
});

export interface RegistroLog {
  id: string;
  timestamp: string;
  perguntaNormalizada: string;
  intencao: Intencao;
  citacoesRefs: string[];
  veredito: Veredito | 'encaminhado' | 'informativo';
  verificadorStatus: 'OK' | CodigoVerificacao[];
  degradada: boolean;
  modelo: string;
  pipeline: PipelineMode;
  latenciaMs: number;
  custoEstimadoUsd: number;
  ipHash: string;
}

export interface RespostaPipeline {
  resposta: string;
  mecanismo?: 'deterministico' | 'hibrido' | 'llm_verificado';
  modeloUtilizado?: string;
  intencao: Intencao;
  veredito: Veredito | 'encaminhado' | 'informativo';
  degradada: boolean;
  motivoDegradacao?: string;
  encaminharHumano: boolean;
  protocoloEncaminhamento?: string;
  citacoes: Array<{
    ref: string;
    documento: string;
    versao: string;
    numero: string;
    status: StatusDoc;
    vigenciaInicio: string;
    vigenciaFim: string | null;
    texto: string;
    kind?: 'official' | 'glina' | 'fictional';
    sourceUrl?: string;
    checkedAt?: string;
    page?: number | null;
    label?: string;
    textType?: 'original' | 'summary';
  }>;
  painelPorque: {
    pipeline: PipelineMode;
    intencaoDetectada: Intencao;
    sinaisManipulacao: boolean;
    parametrosExtraidos: Record<string, unknown>;
    regraAplicada: ResultadoMotor | null;
    skillAtivada?: {
      id: string;
      nome: string;
      pilar: string;
      regrasDeterministicas: string[];
      progressiveDisclosure: boolean;
    } | null;
    itensRecuperados: Array<{ ref: string; score: number; status: StatusDoc; viaRemissao: boolean }>;
    verificacao: ResultadoVerificacao | null;
    motivoAbstencao?: string;
    latenciaMs: number;
  };
}
