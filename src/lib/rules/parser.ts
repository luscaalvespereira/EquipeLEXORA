// Avaliador seguro de expressões (sem eval() nem new Function())

export type Value = number | string | boolean | Value[] | null;
export type Env = Record<string, Value>;

interface Token {
  type: 'num' | 'str' | 'ident' | 'op' | 'lparen' | 'rparen' | 'comma';
  value: string;
}

const TWO_CHAR_OPS = new Set(['>=', '<=', '==', '!=']);
const ONE_CHAR_OPS = new Set(['>', '<', '+', '-']);

function tokenizeExpr(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',' });
      i++;
      continue;
    }
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i++;
      let str = '';
      while (i < expr.length && expr[i] !== quote) {
        str += expr[i++];
      }
      if (expr[i] !== quote) throw new Error(`String não fechada na expressão: ${expr}`);
      i++;
      tokens.push({ type: 'str', value: str });
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    if (ONE_CHAR_OPS.has(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (/\d/.test(ch)) {
      let num = '';
      while (i < expr.length && /[\d.]/.test(expr[i])) {
        num += expr[i++];
      }
      tokens.push({ type: 'num', value: num });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) {
        ident += expr[i++];
      }
      if (ident === 'and' || ident === 'or' || ident === 'not' || ident === 'in') {
        tokens.push({ type: 'op', value: ident });
      } else {
        tokens.push({ type: 'ident', value: ident });
      }
      continue;
    }
    throw new Error(`Caractere não suportado na expressão: "${ch}" em "${expr}"`);
  }
  return tokens;
}

function callBuiltin(name: string, args: Value[]): Value {
  switch (name) {
    case 'hoje':
      return new Date().toISOString().slice(0, 10);
    case 'max': {
      const nums = args.map((a) => Number(a ?? 0));
      return Math.max(...nums);
    }
    case 'coalesce': {
      for (const a of args) {
        if (a !== null && a !== undefined && !(typeof a === 'number' && Number.isNaN(a))) {
          return a;
        }
      }
      return null;
    }
    case 'ao_menos_um': {
      return args.some((a) => a !== null && a !== undefined && a !== '');
    }
    case 'dias_entre': {
      const [a, b] = args;
      if (typeof a !== 'string' || typeof b !== 'string') return null;
      const da = Date.parse(`${a}T00:00:00Z`);
      const db = Date.parse(`${b}T00:00:00Z`);
      if (Number.isNaN(da) || Number.isNaN(db)) return null;
      return Math.round((db - da) / 86_400_000);
    }
    case 'conjunto': {
      const list = Array.isArray(args[0]) ? args[0] : [];
      return Array.from(new Set(list));
    }
    case 'diferenca': {
      const listA = Array.isArray(args[0]) ? args[0] : [];
      const listB = new Set(Array.isArray(args[1]) ? args[1].map(String) : []);
      return listA.filter((x) => !listB.has(String(x)));
    }
    case 'tamanho': {
      const list = args[0];
      if (Array.isArray(list)) return list.length;
      if (typeof list === 'string') return list.length;
      return 0;
    }
    default:
      throw new Error(`Função não permitida na expressão: ${name}`);
  }
}

export function evaluateRuleExpr(expr: string, env: Env): Value {
  const tokens = tokenizeExpr(expr);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseOr(): Value {
    let left = parseAnd();
    while (peek()?.type === 'op' && peek()?.value === 'or') {
      consume();
      const right = parseAnd();
      left = Boolean(left) || Boolean(right);
    }
    return left;
  }

  function parseAnd(): Value {
    let left = parseNot();
    while (peek()?.type === 'op' && peek()?.value === 'and') {
      consume();
      const right = parseNot();
      left = Boolean(left) && Boolean(right);
    }
    return left;
  }

  function parseNot(): Value {
    if (peek()?.type === 'op' && peek()?.value === 'not') {
      consume();
      return !Boolean(parseNot());
    }
    return parseComparison();
  }

  function parseComparison(): Value {
    const left = parseAddSub();
    const tok = peek();
    if (tok?.type === 'op' && ['>=', '<=', '>', '<', '==', '!=', 'in'].includes(tok.value)) {
      consume();
      const right = parseAddSub();
      switch (tok.value) {
        case '>=':
          return left !== null && right !== null ? left >= right : false;
        case '<=':
          return left !== null && right !== null ? left <= right : false;
        case '>':
          return left !== null && right !== null ? left > right : false;
        case '<':
          return left !== null && right !== null ? left < right : false;
        case '==':
          return left === right;
        case '!=':
          return left !== right;
        case 'in':
          return Array.isArray(right) ? right.includes(left) : false;
      }
    }
    return left;
  }

  function parseAddSub(): Value {
    let left = parsePrimary();
    while (peek()?.type === 'op' && (peek()?.value === '+' || peek()?.value === '-')) {
      const op = consume().value;
      const right = parsePrimary();
      left = op === '+' ? Number(left ?? 0) + Number(right ?? 0) : Number(left ?? 0) - Number(right ?? 0);
    }
    return left;
  }

  function parsePrimary(): Value {
    const tok = peek();
    if (!tok) throw new Error(`Fim inesperado na expressão: ${expr}`);

    if (tok.type === 'lparen') {
      consume();
      const val = parseOr();
      if (peek()?.type !== 'rparen') throw new Error(`Parêntese não fechado em: ${expr}`);
      consume();
      return val;
    }

    if (tok.type === 'num') {
      consume();
      return Number(tok.value);
    }

    if (tok.type === 'str') {
      consume();
      return tok.value;
    }

    if (tok.type === 'ident') {
      consume();
      if (peek()?.type === 'lparen') {
        consume();
        const args: Value[] = [];
        if (peek()?.type !== 'rparen') {
          args.push(parseOr());
          while (peek()?.type === 'comma') {
            consume();
            args.push(parseOr());
          }
        }
        if (peek()?.type !== 'rparen') throw new Error(`Parêntese não fechado em chamada ${tok.value}`);
        consume();
        return callBuiltin(tok.value, args);
      }
      if (tok.value === 'true') return true;
      if (tok.value === 'false') return false;
      if (tok.value === 'null') return null;
      if (!(tok.value in env)) {
        throw new Error(`Identificador não declarado na regra: ${tok.value}`);
      }
      return env[tok.value];
    }

    throw new Error(`Token inesperado "${tok.value}" na expressão: ${expr}`);
  }

  const result = parseOr();
  if (pos < tokens.length) {
    throw new Error(`Tokens extras após o fim da expressão: ${tokens[pos].value}`);
  }
  return result;
}
