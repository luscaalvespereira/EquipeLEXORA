export interface ComplianceSkill {
  /** Camada 1 (Discovery): identificador único e metadados curtos */
  id: string;
  nome: string;
  pilar: 'documentacao' | 'cambio' | 'estruturas' | 'fiscal' | 'adequacao';
  descricaoCurta: string;
  gatilho: RegExp;
  /** Camada 2 (Escopo sob demanda): somente as fontes autorizadas para este domínio */
  fontesPermitidas: string[];
  instrucaoEscopo: string;
  /** Camada 3 (Execução determinística): regras/motores acionáveis sem chute do LLM */
  regrasDeterministicas: string[];
}

export interface ActivatedSkillSummary {
  id: string;
  nome: string;
  pilar: string;
  regrasDeterministicas: string[];
  progressiveDisclosure: true;
}

/**
 * Registro declarativo de Compliance Skills com Progressive Disclosure em 3 camadas:
 * 1) Descoberta leve por gatilho sem inflar contexto;
 * 2) Carregamento sob demanda apenas das fontes permitidas para o domínio;
 * 3) Delegação de cálculos e validações ao motor determinístico (R1–R7 / V1–V7).
 */
export const COMPLIANCE_SKILLS: readonly ComplianceSkill[] = [
  {
    id: 'suitability-cvm-30',
    nome: 'Adequação ao Perfil & Bloqueio de Recomendação',
    pilar: 'adequacao',
    descricaoCurta: 'Explica suitability (Res. CVM 30/2021) e recusa recomendação individual de ativos.',
    gatilho: /suitability|perfil (?:do )?investidor|adequa[cç][aã]o ao perfil/i,
    fontesPermitidas: ['res_cvm_30_2021-p1', 'res_cvm_30_2021-p2'],
    instrucaoEscopo: 'Explicar regras de suitability sem recomendar compra/venda nem prometer retorno.',
    regrasDeterministicas: ['guard-investment-advice', 'V1-V7']
  },
  {
    id: 'cbe-bcb-279',
    nome: 'Declaração CBE & Soma Quantitativa USD',
    pilar: 'fiscal',
    descricaoCurta: 'Avalia obrigatoriedade da CBE anual (piso US$ 1.000.000 em 31/12) e soma valores em USD.',
    gatilho: /\bcbe\b|capitais brasileiros no exterior|declarar ao banco central|us\$\s*\d/i,
    fontesPermitidas: ['bcb_cbe-p1', 'bcb_cbe-p2', 'res_bcb_279_2022-p1'],
    instrucaoEscopo: 'Somar ativos no exterior em USD, checar residência fiscal e data-base 31/12.',
    regrasDeterministicas: ['R7-cbe-anual', 'usd-sum-extractor', 'V4-numeric']
  },
  {
    id: 'tributacao-lei-14754',
    nome: 'Tributação Internacional & Compensação',
    pilar: 'fiscal',
    descricaoCurta: 'Orienta sobre Lei nº 14.754/2023, IN RFB 2.180/2024 e apuração anual de rendimentos no exterior.',
    gatilho: /14\.?754|imposto|tribut|declarar|declara[cç][aã]o|preju[ií]zo|compensa[cç][aã]o|perdas|rendimentos/i,
    fontesPermitidas: ['lei_14754_2023-p1', 'lei_14754_2023-p2', 'rfb_perguntas_exterior_2024-p1', 'in_rfb_2180_2024-p1'],
    instrucaoEscopo: 'Citar exclusivamente dispositivos vigentes da Lei 14.754/2023 e orientações oficiais da RFB.',
    regrasDeterministicas: ['unverified-claim-guard', 'V1-V7']
  },
  {
    id: 'estruturas-bdr-w8ben',
    nome: 'Estruturas Internacionais, BDRs & Form W-8BEN',
    pilar: 'estruturas',
    descricaoCurta: 'Diferencia investimento direto vs BDRs (Res. CVM 182/2023) e explica o Form W-8BEN (IRS).',
    gatilho: /\bbdr\b|bdrs|w-?8ben|\birs\b/i,
    fontesPermitidas: ['res_cvm_182_2023-p1', 'cvm_bdr-p1', 'irs_w8ben-p1'],
    instrucaoEscopo: 'Comparar estruturas de acesso internacional de forma educativa e rastreável.',
    regrasDeterministicas: ['V1-V7']
  },
  {
    id: 'kyc-pld-3978',
    nome: 'Cadastro KYC, Origem de Recursos & PLD',
    pilar: 'documentacao',
    descricaoCurta: 'Explica KYC, comprovação de origem lícita e prevenção à lavagem de dinheiro.',
    gatilho: /origem\s+(?:do\s+dinheiro|dos\s+(?:meus\s+|seus\s+)?recursos)|document|cadastro|\bkyc\b|lavagem|compliance/i,
    fontesPermitidas: ['circ_bcb_3978_2020-p1', 'lei_9613_1998-p1'],
    instrucaoEscopo: 'Distinguir exigências legais (Circular BCB 3.978/2020 e Lei 9.613/1998) de exigências institucionais.',
    regrasDeterministicas: ['R3-kyc', 'V1-V7']
  },
  {
    id: 'cambio-lei-14286',
    nome: 'Marco Legal do Câmbio & Remessas',
    pilar: 'cambio',
    descricaoCurta: 'Orienta sobre Lei nº 14.286/2021, Resolução BCB 277/2022 e instituições autorizadas.',
    gatilho: /14\.?286|remessa|c[aâ]mbio|corretora|institui[cç][aã]o autorizada|autoriza[cç][aã]o do banco central|conta internacional|investir legalmente|invest legally|invertir/i,
    fontesPermitidas: ['lei_14286_2021-p1', 'lei_14286_2021-p2', 'res_bcb_277_2022-p1'],
    instrucaoEscopo: 'Esclarecer condições legais de envio de recursos via instituições autorizadas pelo BCB.',
    regrasDeterministicas: ['V1-V7']
  }
];

export function resolveComplianceSkill(question: string): ComplianceSkill | null {
  for (const skill of COMPLIANCE_SKILLS) {
    if (skill.gatilho.test(question)) {
      return skill;
    }
  }
  return null;
}

export function getSkillById(id: string): ComplianceSkill | null {
  return COMPLIANCE_SKILLS.find((s) => s.id === id) ?? null;
}

export function toActivatedSkillSummary(skill: ComplianceSkill | null): ActivatedSkillSummary | null {
  if (!skill) return null;
  return {
    id: skill.id,
    nome: skill.nome,
    pilar: skill.pilar,
    regrasDeterministicas: [...skill.regrasDeterministicas],
    progressiveDisclosure: true
  };
}
