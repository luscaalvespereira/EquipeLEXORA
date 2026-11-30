import fs from 'node:fs';
import path from 'node:path';

interface PkgLicense {
  name: string;
  version: string;
  license: string;
}

const NODE_MODULES = path.resolve(process.cwd(), 'node_modules');
const OUTPUT_PATH = path.resolve(process.cwd(), 'LICENSES.md');
const FORBIDDEN = ['GPL', 'AGPL', 'LGPL', 'SSPL', 'EUPL'];

function collectPackages(dir: string, acc: Map<string, PkgLicense>): void {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.name.startsWith('@')) {
      collectPackages(full, acc);
      continue;
    }
    const pkgPath = path.join(full, 'package.json');
    if (fs.existsSync(pkgPath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as Record<string, unknown>;
        const name = String(raw.name ?? entry.name);
        const version = String(raw.version ?? '0.0.0');
        let license = 'UNKNOWN';
        if (typeof raw.license === 'string') license = raw.license;
        else if (raw.license && typeof raw.license === 'object' && 'type' in raw.license) {
          license = String((raw.license as { type: unknown }).type);
        } else if (Array.isArray(raw.licenses)) {
          license = raw.licenses.map((l: { type?: string }) => l.type ?? String(l)).join(' OR ');
        }
        const key = `${name}@${version}`;
        if (!acc.has(key)) acc.set(key, { name, version, license });
      } catch {
        // Ignora package.json malformado de assets internos
      }
    }
    const nested = path.join(full, 'node_modules');
    if (fs.existsSync(nested)) collectPackages(nested, acc);
  }
}

function isForbidden(license: string): boolean {
  const upper = license.toUpperCase();
  return FORBIDDEN.some((bad) => new RegExp(`\\b${bad}(?:[-.\\d]|\\b)`).test(upper));
}

function main(): void {
  if (!fs.existsSync(NODE_MODULES)) {
    throw new Error('node_modules não encontrado. Execute npm install primeiro.');
  }
  const packages = new Map<string, PkgLicense>();
  collectPackages(NODE_MODULES, packages);

  const sorted = [...packages.values()].sort((a, b) => a.name.localeCompare(b.name));
  const violations = sorted.filter((p) => isForbidden(p.license));

  const counts = new Map<string, number>();
  for (const p of sorted) {
    counts.set(p.license, (counts.get(p.license) ?? 0) + 1);
  }

  const lines: string[] = [
    '# Inventário Auditado de Licenças de Terceiros (`LICENSES.md`)',
    '',
    `- **Data da auditoria:** ${new Date().toISOString()}`,
    `- **Total de pacotes inspecionados (diretos e transitivos):** ${sorted.length}`,
    `- **Pacotes copyleft bloqueados (\`GPL\`, \`AGPL\`, \`LGPL\`, \`SSPL\`, \`EUPL\`):** ${violations.length}`,
    '',
    '## Resumo por Licença',
    '',
    '| Licença | Quantidade |',
    '| :--- | ---: |',
    ...[...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([lic, qty]) => `| \`${lic}\` | ${qty} |`),
    '',
    '## Dependências Diretas Declaradas',
    ''
  ];

  const rootPkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  const directNames = new Set([
    ...Object.keys(rootPkg.dependencies ?? {}),
    ...Object.keys(rootPkg.devDependencies ?? {})
  ]);

  lines.push('| Pacote | Versão | Licença |', '| :--- | :--- | :--- |');
  for (const pkg of sorted.filter((p) => directNames.has(p.name))) {
    lines.push(`| \`${pkg.name}\` | \`${pkg.version}\` | \`${pkg.license}\` |`);
  }

  fs.writeFileSync(OUTPUT_PATH, lines.join('\n') + '\n', 'utf8');

  if (violations.length > 0) {
    console.error('LICENÇA COPYLEFT DETECTADA:', violations);
    process.exit(1);
  }
  console.log(`check:licenses OK — ${sorted.length} pacotes auditados, 0 licenças copyleft.`);
}

main();
