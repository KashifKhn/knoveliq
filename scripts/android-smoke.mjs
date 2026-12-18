import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const serial = process.env.ADB_SERIAL ?? 'emulator-5554';
const packageName = 'dev.kashifkhan.knoveliq';
const shots = process.env.SMOKE_SHOTS ?? '/tmp/opencode';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const adb = (...args) => execFileSync('adb', ['-s', serial, ...args], { encoding: 'utf8' });

function decode(value) {
  return value
    .replace(/&#10;/g, '\n')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function findNode(xml, pattern) {
  const nodes = xml.match(/<node\b[^>]*>/g) ?? [];
  return nodes.find((node) => pattern.test(decode(node)));
}

function center(node) {
  const match = node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  if (!match) throw new Error('Node has no bounds.');
  return { x: Math.round((Number(match[1]) + Number(match[3])) / 2), y: Math.round((Number(match[2]) + Number(match[4])) / 2) };
}

function dump() {
  const remote = '/sdcard/knoveliq-smoke.xml';
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      adb('shell', 'uiautomator', 'dump', remote);
      adb('pull', remote, join(tmpdir(), 'knoveliq-smoke.xml'));
      return readFileSync(join(tmpdir(), 'knoveliq-smoke.xml'), 'utf8');
    } catch {
      execFileSync('sleep', ['1']);
    }
  }
  throw new Error('Could not read the accessibility hierarchy.');
}

function expect(xml, pattern, label) {
  if (!pattern.test(decode(xml))) throw new Error(`Missing ${label}.`);
  console.log(`PASS ${label}`);
}

function screenshot(name) {
  mkdirSync(shots, { recursive: true });
  const png = execFileSync('adb', ['-s', serial, 'exec-out', 'screencap', '-p'], { encoding: 'buffer' });
  writeFileSync(join(shots, `smoke-${name}.png`), png);
}

async function open(route) {
  adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', `knoveliq:///${route}`);
  await sleep(2500);
}

async function main() {
  adb('shell', 'input', 'keyevent', '224');
  adb('shell', 'input', 'keyevent', '82');
  adb('shell', 'am', 'force-stop', packageName);
  adb('shell', 'am', 'start', '-W', '-n', `${packageName}/.MainActivity`);
  await sleep(3500);
  await open('');
  let xml = dump();
  if (/Skip setup/.test(decode(xml))) {
    const skip = findNode(xml, /Skip setup/);
    if (!skip) throw new Error('Skip setup is visible but has no bounds.');
    const point = center(skip);
    adb('shell', 'input', 'tap', String(point.x), String(point.y));
    await sleep(2500);
    xml = dump();
  }
  expect(xml, /Sealed · local-only/, 'home shows sealed policy');
  screenshot('home');

  await open('settings');
  expect(dump(), /Device storage/, 'settings opens');
  screenshot('settings');

  await open('privacy');
  expect(dump(), /Sealed · local-only/, 'privacy center shows sealed policy');
  screenshot('privacy');

  await open('library');
  xml = dump();
  expect(xml, /Library/, 'library opens');
  expect(xml, /No AI needed/, 'library labels keyword-only search');
  screenshot('library');

  await open('knowledge-search');
  expect(dump(), /Keyword/, 'knowledge search labels its engine');
  screenshot('knowledge-search');

  await open('models');
  expect(dump(), /On-device model storage/, 'models opens');
  screenshot('models');

  await open('providers');
  expect(dump(), /Providers & API keys/, 'providers open');
  screenshot('providers');

  await open('provideradd?kind=home');
  xml = dump();
  expect(xml, /API format/, 'provider setup shows API formats');
  expect(xml, /Anthropic/, 'provider setup offers Anthropic');
  screenshot('provider-add');

  await open('workspaces');
  expect(dump(), /Current workspace/, 'workspaces open');
  screenshot('workspaces');

  await open('create-workspace');
  expect(dump(), /Create.*switch to vault/, 'workspace creation opens');
  screenshot('create-workspace');

  await open('backupexport');
  expect(dump(), /Restore from backup/, 'backup restore is enabled');
  screenshot('backup-export');

  const crash = adb('logcat', '-d', '-b', 'crash', '-t', '200');
  if (/app\.knoveliq\.mobile/.test(crash)) throw new Error('The app crashed during the smoke pass.');
  console.log('SMOKE PASSED');
}

main().catch((error) => {
  console.error(`SMOKE FAILED: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
