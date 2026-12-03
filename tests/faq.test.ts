import { describe, expect, it } from 'vitest';
import faqData from '../src/data/faq50.json';

describe('FAQ 50 perguntas (investimentos internacionais BR)', () => {
  it('contém exatamente 50 perguntas distribuídas em 5 categorias', () => {
    expect(faqData).toHaveLength(50);
    const categorias = new Set(faqData.map((item) => item.categoria));
    expect(categorias.size).toBe(5);
  });

  it('cada item possui pergunta, resposta_simples, base_normativa e requer_humano válidos', () => {
    for (const item of faqData) {
      expect(item.id).toBeGreaterThanOrEqual(1);
      expect(item.id).toBeLessThanOrEqual(50);
      expect(item.pergunta.trim().length).toBeGreaterThan(10);
      expect(item.resposta_simples.trim().length).toBeGreaterThan(20);
      expect(Array.isArray(item.base_normativa)).toBe(true);
      expect(item.base_normativa.length).toBeGreaterThan(0);
      expect(typeof item.requer_humano).toBe('boolean');
    }
  });
});
