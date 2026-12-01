import crypto from 'node:crypto';
import type { AppConfig } from '../config';
import { nextProtocolNumber, pushAuditLog, pushQueueItem } from '../storage/store';
import type { Encaminhamento, RegistroLog } from '../types';

export function maskSensitiveData(text: string): string {
  return text
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF-OCULTADO]')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL-OCULTADO]')
    .replace(/(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}-?\d{4}\b/g, '[TELEFONE-OCULTADO]');
}

export function hashIp(ip: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 16);
}

export async function createForwardingRecord(
  cfg: AppConfig,
  pergunta: string,
  motivo: string,
  itensConsultados: string[],
  categoriaSugerida: string
): Promise<Encaminhamento> {
  const protocolo = await nextProtocolNumber(cfg);
  const record: Encaminhamento = {
    protocolo,
    criadoEm: new Date().toISOString(),
    pergunta: '[pergunta não armazenada na demonstração]',
    motivo,
    itensConsultados,
    categoriaSugerida
  };
  await pushQueueItem(cfg, record);
  return record;
}

export async function recordAuditLog(
  cfg: AppConfig,
  entry: Omit<RegistroLog, 'id' | 'timestamp' | 'perguntaNormalizada' | 'ipHash'>,
  rawQuestion: string,
  clientIp: string
): Promise<void> {
  const log: RegistroLog = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    perguntaNormalizada: '[pergunta não armazenada na demonstração]',
    ipHash: hashIp(clientIp, cfg.logSalt),
    ...entry
  };
  await pushAuditLog(cfg, log);
}
