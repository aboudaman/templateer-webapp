/**
 * A small evaluator for the Excel formulas used in the templates, so the page can show the same
 * results Excel will calculate. It supports only what the templates use: + - * / &, comparisons,
 * IF OR AND N ISNUMBER MIN MAX ROUND REPT LEFT WORKDAY TODAY, text, numbers, TRUE/FALSE and
 * {Column name} references.
 */
export type Value = number | string | boolean;

export class FormulaError extends Error {}

export interface FormulaContext {
  get(column: string): Value;
  today: number; // Excel serial date
}

type Node = (ctx: FormulaContext) => Value;

type Token = { t: "num" | "str" | "ref" | "id" | "op"; v: string };

function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) i++;
    else if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      out.push({ t: "num", v: src.slice(i, j) });
      i = j;
    } else if (ch === '"') {
      let j = i + 1;
      let s = "";
      while (j < src.length) {
        if (src[j] === '"' && src[j + 1] === '"') {
          s += '"';
          j += 2;
        } else if (src[j] === '"') break;
        else s += src[j++];
      }
      out.push({ t: "str", v: s });
      i = j + 1;
    } else if (ch === "{") {
      const j = src.indexOf("}", i);
      if (j < 0) throw new FormulaError("Unclosed {");
      out.push({ t: "ref", v: src.slice(i + 1, j) });
      i = j + 1;
    } else if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_.]/.test(src[j])) j++;
      out.push({ t: "id", v: src.slice(i, j).toUpperCase() });
      i = j;
    } else {
      const two = src.slice(i, i + 2);
      if (["<>", "<=", ">="].includes(two)) {
        out.push({ t: "op", v: two });
        i += 2;
      } else {
        out.push({ t: "op", v: ch });
        i++;
      }
    }
  }
  return out;
}

const isBlank = (v: Value) => v === "";

function num(v: Value): number {
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === "") return 0;
  const n = Number(v);
  if (Number.isNaN(n)) throw new FormulaError("#VALUE!");
  return n;
}
function str(v: Value): string {
  return typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : String(v);
}
function truthy(v: Value): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  throw new FormulaError("#VALUE!");
}

function compare(a: Value, b: Value): number {
  // A blank cell counts as 0 next to a number and as "" next to text, as in Excel.
  if (typeof a === "number" && isBlank(b)) b = 0;
  if (typeof b === "number" && isBlank(a)) a = 0;
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "string" && typeof b === "string") {
    const x = a.toLowerCase();
    const y = b.toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
  }
  // Excel orders numbers before text before booleans.
  const rank = (v: Value) => (typeof v === "number" ? 0 : typeof v === "string" ? 1 : 2);
  return rank(a) - rank(b);
}

function workday(start: number, days: number): number {
  let d = Math.floor(start);
  let left = Math.trunc(days);
  const step = left < 0 ? -1 : 1;
  left = Math.abs(left);
  while (left > 0) {
    d += step;
    const dow = new Date((d - 25569) * 86_400_000).getUTCDay();
    if (dow !== 0 && dow !== 6) left--;
  }
  return d;
}

const FUNCTIONS: Record<string, (args: Node[], ctx: FormulaContext) => Value> = {
  IF: (a, c) => (truthy(a[0](c)) ? a[1](c) : a[2] ? a[2](c) : false),
  OR: (a, c) => a.map((n) => truthy(n(c))).some(Boolean),
  AND: (a, c) => a.map((n) => truthy(n(c))).every(Boolean),
  N: (a, c) => {
    const v = a[0](c);
    return typeof v === "number" ? v : typeof v === "boolean" ? (v ? 1 : 0) : 0;
  },
  ISNUMBER: (a, c) => typeof a[0](c) === "number",
  MIN: (a, c) => Math.min(...a.map((n) => num(n(c)))),
  MAX: (a, c) => Math.max(...a.map((n) => num(n(c)))),
  ROUND: (a, c) => {
    const x = num(a[0](c));
    const f = 10 ** num(a[1](c));
    return (Math.sign(x) * Math.round(Math.abs(x) * f)) / f;
  },
  REPT: (a, c) => {
    const n = num(a[1](c));
    if (n < 0) throw new FormulaError("#VALUE!");
    return str(a[0](c)).repeat(Math.trunc(n));
  },
  LEFT: (a, c) => str(a[0](c)).slice(0, a[1] ? num(a[1](c)) : 1),
  WORKDAY: (a, c) => workday(num(a[0](c)), num(a[1](c))),
  TODAY: (_a, c) => c.today,
};

function parse(tokens: Token[]): Node {
  let p = 0;
  const peek = () => tokens[p];
  const eat = (v?: string) => {
    const t = tokens[p];
    if (!t || (v !== undefined && t.v !== v)) throw new FormulaError(`Expected ${v}`);
    p++;
    return t;
  };
  const isOp = (...ops: string[]) => peek()?.t === "op" && ops.includes(peek().v);

  function comparison(): Node {
    let left = concat();
    while (isOp("=", "<>", "<", ">", "<=", ">=")) {
      const op = eat().v;
      const l = left;
      const r = concat();
      left = (c) => {
        const k = compare(l(c), r(c));
        return op === "=" ? k === 0 : op === "<>" ? k !== 0 : op === "<" ? k < 0 : op === ">" ? k > 0 : op === "<=" ? k <= 0 : k >= 0;
      };
    }
    return left;
  }
  function concat(): Node {
    let left = additive();
    while (isOp("&")) {
      eat();
      const l = left;
      const r = additive();
      left = (c) => str(l(c)) + str(r(c));
    }
    return left;
  }
  function additive(): Node {
    let left = multiplicative();
    while (isOp("+", "-")) {
      const op = eat().v;
      const l = left;
      const r = multiplicative();
      left = (c) => (op === "+" ? num(l(c)) + num(r(c)) : num(l(c)) - num(r(c)));
    }
    return left;
  }
  function multiplicative(): Node {
    let left = unary();
    while (isOp("*", "/")) {
      const op = eat().v;
      const l = left;
      const r = unary();
      left = (c) => {
        const x = num(l(c));
        const y = num(r(c));
        if (op === "/" && y === 0) throw new FormulaError("#DIV/0!");
        return op === "*" ? x * y : x / y;
      };
    }
    return left;
  }
  function unary(): Node {
    if (isOp("-")) {
      eat();
      const inner = unary();
      return (c) => -num(inner(c));
    }
    return primary();
  }
  function primary(): Node {
    const t = peek();
    if (!t) throw new FormulaError("Unexpected end");
    if (t.t === "num") {
      eat();
      const n = Number(t.v);
      return () => n;
    }
    if (t.t === "str") {
      eat();
      return () => t.v;
    }
    if (t.t === "ref") {
      eat();
      return (c) => c.get(t.v);
    }
    if (t.t === "id") {
      eat();
      if (t.v === "TRUE") return () => true;
      if (t.v === "FALSE") return () => false;
      const fn = FUNCTIONS[t.v];
      if (!fn) throw new FormulaError(`Unknown function ${t.v}`);
      eat("(");
      const args: Node[] = [];
      if (!isOp(")")) {
        args.push(comparison());
        while (isOp(",")) {
          eat();
          args.push(comparison());
        }
      }
      eat(")");
      return (c) => fn(args, c);
    }
    if (t.v === "(") {
      eat("(");
      const inner = comparison();
      eat(")");
      return inner;
    }
    throw new FormulaError(`Unexpected ${t.v}`);
  }

  const node = comparison();
  if (p < tokens.length) throw new FormulaError("Unexpected trailing input");
  return node;
}

const cache = new Map<string, Node>();

/** Evaluates a formula. Any error (for example dividing by zero) gives an empty result. */
export function evaluate(formula: string, ctx: FormulaContext): Value {
  try {
    let node = cache.get(formula);
    if (!node) {
      node = parse(tokenize(formula));
      cache.set(formula, node);
    }
    return node(ctx);
  } catch {
    return "";
  }
}
