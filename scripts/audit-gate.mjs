import { spawnSync } from 'node:child_process';

const ALLOWED = new Map([
  ['GHSA-42h4-gpjh-8xhf', 'domutils via react-native-svg static rendering; no untrusted SVG/DOM selectors'],
  ['GHSA-67qx-9g9r-35qr', 'domutils feed parsing path is not used by the app'],
  ['GHSA-rwwr-mcmf-whxp', 'plist via xcode/@expo/config-plugins build-time tooling only'],
]);

const result = spawnSync('npm', ['audit', '--omit=dev', '--json'], {
  encoding: 'utf8',
  maxBuffer: 32 * 1024 * 1024,
});

let report;
try {
  report = JSON.parse(result.stdout);
} catch {
  console.error('Audit gate failed: could not parse npm audit JSON output.');
  process.exit(1);
}

const found = new Map();
for (const [name, vulnerability] of Object.entries(report.vulnerabilities ?? {})) {
  for (const via of vulnerability.via ?? []) {
    if (typeof via !== 'object' || via === null) continue;
    if (via.severity !== 'high' && via.severity !== 'critical') continue;
    const id = typeof via.url === 'string' ? via.url.split('/').pop() : `advisory-${via.source}`;
    if (!found.has(id)) found.set(id, { id, name, title: via.title, severity: via.severity });
  }
}

const unexpected = [...found.values()].filter((entry) => !ALLOWED.has(entry.id));
if (unexpected.length > 0) {
  console.error('Audit gate failed: unreviewed high/critical advisories found.');
  for (const entry of unexpected) console.error(`- ${entry.id} (${entry.name}): ${entry.title}`);
  process.exit(1);
}

for (const id of ALLOWED.keys()) {
  if (!found.has(id)) console.warn(`Audit gate: allowlisted advisory ${id} is no longer reported; update DEPENDENCY_DISPOSITION.md.`);
}

console.log(`Audit gate passed: ${found.size} reviewed high/critical advisory group(s).`);
