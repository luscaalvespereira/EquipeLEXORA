import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { z } from 'zod';
import type { ContextoEntrada, Locale, ResultadoMotor } from '../types';
import { type Env, evaluateRuleExpr } from './parser';

const EntradaDefSchema = z.object({
  nome: z.string(),
  tipo: z.enum(['numero_inteiro', 'numero', 'data', 'texto', 'lista', 'booleano']),
  obrigatoria: z.boolean().default(false),
  min: z.number().optional(),
  padrao: z.union([z.string(), z.boolean(), z.number()]).optional()
});

const MensagensSchema = z.object({
  atende: z.string(),
  nao_atende: z.string(),
  faltam_dados: z.string()
});

const RuleDefSchema = z.object({
  id: z.string(),
  descricao: z.string(),
  fonte: z.object({
    ref: z.string().optional(),
    documento: z.string(),
    versao: z.string(),
    item: z.string()
  }),
  vigencia: z.object({
    inicio: z.string(),
    fim: z.string().nullable()
  }),
  entradas: z.array(EntradaDefSchema),
  constantes: z.record(z.string(), z.unknown()).optional(),
  regra_entrada: z.string().optional(),
  calculos: z.array(z.object({ nome: z.string(), expr: z.string() })).default([]),
  condicao: z.string(),
  mensagens: MensagensSchema,
  mensagens_en: MensagensSchema.optional(),
  mensagens_es: MensagensSchema.optional()
});

const RulesFileSchema = z.object({
  regras: z.array(RuleDefSchema)
});

export type RuleDef = z.infer<typeof RuleDefSchema>;

let cachedRules: RuleDef[] | null = null;

export function loadRules(): RuleDef[] {
  if (cachedRules) return cachedRules;
  const rulesPath = path.resolve(process.cwd(), 'rules', 'regras.yaml');
  const raw = fs.readFileSync(rulesPath, 'utf8');
  const parsed = RulesFileSchema.parse(yaml.load(raw));
  cachedRules = parsed.regras;
  return cachedRules;
}

export function clearRulesCache(): void {
  cachedRules = null;
}

function isIsoDate(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val) && !Number.isNaN(Date.parse(`${val}T00:00:00Z`));
}

function formatTemplate(tpl: string, vars: Record<string, unknown>): string {
  return tpl.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => {
    const val = vars[key];
    if (Array.isArray(val)) return val.join(', ');
    return String(val ?? '');
  });
}

function getLocalizedMessages(rule: RuleDef, locale: Locale) {
  if (locale === 'en' && rule.mensagens_en) return rule.mensagens_en;
  if (locale === 'es' && rule.mensagens_es) return rule.mensagens_es;
  return rule.mensagens;
}

export function evaluateRule(
  ruleId: string,
  input: ContextoEntrada | (ContextoEntrada & Record<string, unknown>),
  locale: Locale = 'pt-BR'
): ResultadoMotor {
  const inputRecord = input as Record<string, unknown>;
  const rules = loadRules();
  const rule = rules.find((r) => r.id === ruleId);
  if (!rule) {
    throw new Error(`Regra não encontrada: ${ruleId}`);
  }
  const msgs = getLocalizedMessages(rule, locale);

  const fonteRef = rule.fonte.ref ?? `${rule.fonte.documento}@${rule.fonte.versao}#${rule.fonte.item}`;
  const today = new Date().toISOString().slice(0, 10);
  const env: Env = {};
  const faltamCampos: string[] = [];

  if (rule.constantes) {
    for (const [k, v] of Object.entries(rule.constantes)) {
      env[k] = v as string[];
    }
  }

  for (const def of rule.entradas) {
    let rawVal = inputRecord[def.nome];
    if (rawVal === undefined || rawVal === null || rawVal === '') {
      if (def.padrao === 'hoje') rawVal = today;
      else if (def.padrao !== undefined) rawVal = def.padrao;
      else rawVal = null;
    }

    if (rawVal === null) {
      if (def.obrigatoria) faltamCampos.push(def.nome);
      env[def.nome] = null;
      continue;
    }

    if (def.tipo === 'numero_inteiro' || def.tipo === 'numero') {
      const n = Number(rawVal);
      if (!Number.isFinite(n) || (def.tipo === 'numero_inteiro' && !Number.isInteger(n)) || (def.min !== undefined && n < def.min)) {
        return {
          regraId: rule.id,
          veredito: 'faltam_dados',
          entradasUsadas: env,
          calculos: {},
          mensagem: `${msgs.faltam_dados} (${def.nome})`,
          fonteRef,
          faltamCampos: [def.nome]
        };
      }
      env[def.nome] = n;
    } else if (def.tipo === 'data') {
      if (!isIsoDate(rawVal)) {
        return {
          regraId: rule.id,
          veredito: 'faltam_dados',
          entradasUsadas: env,
          calculos: {},
          mensagem: `${msgs.faltam_dados} (${def.nome})`,
          fonteRef,
          faltamCampos: [def.nome]
        };
      }
      env[def.nome] = rawVal;
    } else if (def.tipo === 'lista') {
      if (!Array.isArray(rawVal)) {
        faltamCampos.push(def.nome);
        env[def.nome] = null;
      } else {
        env[def.nome] = rawVal.map(String);
      }
    } else if (def.tipo === 'booleano') {
      env[def.nome] = Boolean(rawVal);
    } else {
      env[def.nome] = String(rawVal);
    }
  }

  if (faltamCampos.length > 0) {
    return {
      regraId: rule.id,
      veredito: 'faltam_dados',
      entradasUsadas: env,
      calculos: {},
      mensagem: msgs.faltam_dados,
      fonteRef,
      faltamCampos
    };
  }

  // Checa consistência quando ambos dias_desde_aplicacao e data_aplicacao foram enviados
  if (
    'dias_desde_aplicacao' in env &&
    'data_aplicacao' in env &&
    env.dias_desde_aplicacao !== null &&
    env.data_aplicacao !== null
  ) {
    const calcDias = evaluateRuleExpr('dias_entre(data_aplicacao, data_referencia)', env);
    if (typeof calcDias === 'number' && calcDias !== env.dias_desde_aplicacao) {
      return {
        regraId: rule.id,
        veredito: 'faltam_dados',
        entradasUsadas: env,
        calculos: {},
        mensagem:
          locale === 'en'
            ? 'Provided days and investment date do not match. Please enter one consistent value.'
            : locale === 'es'
              ? 'Los días informados y la fecha de inversión no coinciden. Indique un único dato consistente.'
              : 'Os dias informados e a data de aplicação não coincidem. Informe apenas um dado consistente.',
        fonteRef,
        faltamCampos: ['dias_desde_aplicacao', 'data_aplicacao']
      };
    }
  }

  // Rejeita data de aplicação no futuro em relação à data de referência
  if (
    typeof env.data_aplicacao === 'string' &&
    typeof env.data_referencia === 'string' &&
    env.data_aplicacao > env.data_referencia
  ) {
    return {
      regraId: rule.id,
      veredito: 'faltam_dados',
      entradasUsadas: env,
      calculos: {},
      mensagem:
        locale === 'en'
          ? 'The investment date cannot be later than the reference date.'
          : locale === 'es'
            ? 'La fecha de inversión no puede ser posterior a la fecha de referencia.'
            : 'A data de aplicação não pode ser posterior à data de referência.',
      fonteRef,
      faltamCampos: ['data_aplicacao']
    };
  }

  if (rule.regra_entrada) {
    const ok = Boolean(evaluateRuleExpr(rule.regra_entrada, env));
    if (!ok) {
      return {
        regraId: rule.id,
        veredito: 'faltam_dados',
        entradasUsadas: env,
        calculos: {},
        mensagem: msgs.faltam_dados,
        fonteRef,
        faltamCampos: ['dias_desde_aplicacao', 'data_aplicacao']
      };
    }
  }

  const calculos: Record<string, string | number | string[]> = {};
  for (const calc of rule.calculos) {
    const val = evaluateRuleExpr(calc.expr, env);
    env[calc.nome] = val;
    if (typeof val === 'number' || typeof val === 'string' || Array.isArray(val)) {
      calculos[calc.nome] = val as string | number | string[];
    }
  }

  const passed = Boolean(evaluateRuleExpr(rule.condicao, env));
  const veredito = passed ? 'atende' : 'nao_atende';
  const mensagem = formatTemplate(passed ? msgs.atende : msgs.nao_atende, env);

  return {
    regraId: rule.id,
    veredito,
    entradasUsadas: env,
    calculos,
    mensagem,
    fonteRef
  };
}
