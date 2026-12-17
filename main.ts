import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const IN_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function gcd(a: bigint, b: bigint): bigint {
  while (b !== 0n) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

function powMod(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n;
  base %= mod;
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % mod;
    base = (base * base) % mod;
    exp >>= 1n;
  }
  return result;
}

function makePrimes(limit: number): bigint[] {
  const sieve = new Uint8Array(limit + 1);
  const primes: bigint[] = [];
  for (let i = 2; i <= limit; i++) {
    if (sieve[i] === 0) {
      primes.push(BigInt(i));
      for (let j = i * i; j <= limit; j += i) sieve[j] = 1;
    }
  }
  return primes;
}

const TRIAL_PRIMES = makePrimes(1000);
const TINY_PRIMES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
const MR_BASES = [2n, 325n, 9375n, 28178n, 450775n, 9780504n, 1795265022n];

function isPrime(n: bigint): boolean {
  if (n < 2n) return false;
  for (const p of TINY_PRIMES) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }
  let d = n - 1n;
  let s = 0;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    s++;
  }
  for (const a of MR_BASES) {
    const base = a % n;
    if (base === 0n) continue;
    let x = powMod(base, d, n);
    if (x === 1n || x === n - 1n) continue;
    let witness = true;
    for (let r = 1; r < s; r++) {
      x = (x * x) % n;
      if (x === n - 1n) {
        witness = false;
        break;
      }
    }
    if (witness) return false;
  }
  return true;
}

function pollard(n: bigint): bigint {
  if (n % 2n === 0n) return 2n;
  if (n % 3n === 0n) return 3n;
  if (n % 5n === 0n) return 5n;
  const m = 128;
  for (let attempt = 0n; ; attempt++) {
    const c = attempt + 1n;
    let y = (attempt + 2n) % n;
    let r = 1;
    let q = 1n;
    let g = 1n;
    let x = 0n;
    let ys = 0n;
    while (g === 1n) {
      x = y;
      for (let i = 0; i < r; i++) y = (y * y + c) % n;
      let k = 0;
      while (k < r && g === 1n) {
        ys = y;
        const lim = Math.min(m, r - k);
        for (let i = 0; i < lim; i++) {
          y = (y * y + c) % n;
          const diff = x > y ? x - y : y - x;
          q = (q * diff) % n;
        }
        g = gcd(q, n);
        k += lim;
      }
      r <<= 1;
    }
    if (g === n) {
      do {
        ys = (ys * ys + c) % n;
        const diff = x > ys ? x - ys : ys - x;
        g = gcd(diff, n);
      } while (g === 1n);
    }
    if (g !== n && g !== 1n) return g;
  }
}

function isqrt(n: bigint): bigint {
  let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
  for (;;) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

function factorInto(n: bigint, counts: Map<bigint, number>): void {
  if (n === 1n) return;
  if (isPrime(n)) {
    counts.set(n, (counts.get(n) ?? 0) + 1);
    return;
  }
  const r = isqrt(n);
  if (r * r === n) {
    factorInto(r, counts);
    factorInto(r, counts);
    return;
  }
  const d = pollard(n);
  factorInto(d, counts);
  factorInto(n / d, counts);
}

function geometricSum(p: bigint, e: number): bigint {
  let term = 1n;
  let pw = 1n;
  for (let i = 0; i < e; i++) {
    pw *= p;
    term += pw;
  }
  return term;
}

function sigma(x: bigint): bigint {
  let n = x;
  const counts = new Map<bigint, number>();
  for (const p of TRIAL_PRIMES) {
    if (p * p > n) break;
    if (n % p === 0n) {
      let e = 0;
      do {
        n /= p;
        e++;
      } while (n % p === 0n);
      counts.set(p, e);
    }
  }
  if (n > 1n) factorInto(n, counts);
  let ans = 1n;
  for (const [p, e] of counts) ans *= geometricSum(p, e);
  return ans;
}

const files = readdirSync(IN_DIR).filter((f) => f.endsWith('.in')).sort();
mkdirSync(OUT_DIR, { recursive: true });
for (const file of files) {
  const lines = readFileSync(join(IN_DIR, file), 'utf8').trim().split(/\r?\n/);
  const n = Number(lines[0]);
  const cache = new Map<string, string>();
  const answers: string[] = [];
  for (let i = 1; i <= n; i++) {
    const x = lines[i].trim();
    let ans = cache.get(x);
    if (ans === undefined) {
      ans = sigma(BigInt(x)).toString();
      cache.set(x, ans);
    }
    answers.push(ans);
  }
  writeFileSync(join(OUT_DIR, file.slice(0, -3) + '.out'), answers.join('\n') + '\n');
}
