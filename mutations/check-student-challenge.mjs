/** Tier A Subliminal Channels mutations; runs only in a temporary copy. */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temporary = mkdtempSync(join(tmpdir(), 'subliminal-challenge-mutations-'));
const challenge = 'src/subliminal-challenge.ts';
const channel = 'src/ecdsa/channel.ts';
const tests = ['src/subliminal-challenge.test.ts', 'src/ecdsa/channel.test.ts'];
const files = [challenge, channel];
const originals = Object.fromEntries(files.map((file) => [file, readFileSync(join(root, file), 'utf8')]));
const digest = (value) => createHash('sha256').update(value).digest('hex');
const lockedRunner = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')).packages['node_modules/crypto-lab-hidden-bit'];

const owners = {
  'inverted scorer': 'scores exact integer guesses and returns independent signature copies',
  'fixed hidden bit': 'uses a fresh real signer and exposes genuine verified signatures in both modes',
  'reversed signing worlds': 'uses a fresh real signer and exposes genuine verified signatures in both modes',
  'deterministic path adds entropy': 'same input under RFC 6979 is identical and both verifiers report independently',
  'randomized path drops entropy': 'uses a fresh real signer and exposes genuine verified signatures in both modes',
  'signature width bypassed': 'rejects wrong return types, malformed fixtures and post-close calls',
  'signature validity bypassed': 'rejects wrong return types, malformed fixtures and post-close calls',
  'unequal deterministic fixture accepted': 'rejects wrong return types, malformed fixtures and post-close calls',
  'equal randomized fixture accepted': 'rejects wrong return types, malformed fixtures and post-close calls',
  'wrong message accepted': 'fails closed on message changes, a third call and sticky failures',
  'third call accepted': 'fails closed on message changes, a third call and sticky failures',
  'budget reserved after await': 'reserves the two-call budget before asynchronous verification',
  'noble gate bypassed': 'requires both independent verifiers before returning a signature',
  'browser gate bypassed': 'requires both independent verifiers before returning a signature',
  'returned signature aliases retained fixture': 'disposal erases only retained copies and leaves fixture data unchanged',
  'hidden class exposed in record': 'scores exact integer guesses and returns independent signature copies',
  'sticky failure forgotten': 'fails closed on message changes, a third call and sticky failures',
  'game remains open after scoring': 'rejects wrong return types, malformed fixtures and post-close calls',
  'invalid answer accepted': 'rejects wrong return types, malformed fixtures and post-close calls',
  'noble implementation accepts tamper': 'same input under RFC 6979 is identical and both verifiers report independently',
  'browser implementation accepts tamper': 'same input under RFC 6979 is identical and both verifiers report independently',
  'hidden bit from Math.random': 'draws the hidden bit from crypto.getRandomValues and keeps only its low bit',
  'hidden bit from the high bit': 'draws the hidden bit from crypto.getRandomValues and keeps only its low bit',
  'one key for every game': 'gives every game a new signing key',
  'call limit raised': 'states the call limit, entropy size and refusal texts the kit uses',
  'entropy size differs from the signer': 'states the call limit, entropy size and refusal texts the kit uses',
  'refusal text differs from the kit': 'states the call limit, entropy size and refusal texts the kit uses',
  'result names the guessed world': 'explains every result in plain words and names b',
  'one-item list accepted as the message': 'refuses every wrong argument shape before it signs',
};

const mutations = [
  ['inverted scorer', [[challenge, 'const won = guess === bit;', 'const won = guess !== bit;']]],
  ['fixed hidden bit', [[challenge, 'return (sample[0]! & 1) as Bit;', 'return 0;']]],
  ['reversed signing worlds', [[challenge, 'const signature = bit === 0 ? source.deterministic(raw) : source.randomized(raw);', 'const signature = bit === 0 ? source.randomized(raw) : source.deterministic(raw);']]],
  ['deterministic path adds entropy', [[channel, 'deterministic(msg=this.message):Uint8Array{return p256.sign(enc.encode(msg),this.keys.secretKey,{lowS:true});}', 'deterministic(msg=this.message):Uint8Array{return p256.sign(enc.encode(msg),this.keys.secretKey,{lowS:true,extraEntropy:crypto.getRandomValues(new Uint8Array(32))});}']]],
  ['randomized path drops entropy', [[channel, 'randomized(msg=this.message):Uint8Array{return p256.sign(enc.encode(msg),this.keys.secretKey,{lowS:true,extraEntropy:crypto.getRandomValues(new Uint8Array(32))});}', 'randomized(msg=this.message):Uint8Array{return p256.sign(enc.encode(msg),this.keys.secretKey,{lowS:true});}']]],
  ['signature width bypassed', [[challenge, "if (!(signature instanceof Uint8Array) || signature.length !== 64) {", "if (!(signature instanceof Uint8Array)) {"]]],
  ['signature validity bypassed', [[challenge, "if (!p256.verify(signature, enc.encode(message), publicKey)) {", "if (false && !p256.verify(signature, enc.encode(message), publicKey)) {"]]],
  ['unequal deterministic fixture accepted', [[challenge, "if (fixture.bit === 0 && signatures[0].some((value, index) => value !== signatures[1][index])) {", "if (false && fixture.bit === 0 && signatures[0].some((value, index) => value !== signatures[1][index])) {"]]],
  ['equal randomized fixture accepted', [[challenge, "if (fixture.bit === 1 && signatures[0].every((value, index) => value === signatures[1][index])) {", "if (false && fixture.bit === 1 && signatures[0].every((value, index) => value === signatures[1][index])) {"]]],
  ['wrong message accepted', [[challenge, "if (typeof raw !== 'string' || raw !== CHALLENGE_MESSAGE) {", "if (typeof raw !== 'string' || raw === '') {"]]],
  ['third call accepted', [[challenge, 'if (calls >= CHALLENGE_CALL_LIMIT) return fail(new RangeError(CHALLENGE_TEXT.tooManyCalls));', 'if (calls >= CHALLENGE_CALL_LIMIT + 1) return fail(new RangeError(CHALLENGE_TEXT.tooManyCalls)); ']]],
  ['budget reserved after await', [
    [challenge, '        calls += 1;\n        const signature', '        const signature'],
    [challenge, '        const browser = await source.crossVerify(signature, raw);\n        if (!noble', '        const browser = await source.crossVerify(signature, raw);\n        calls += 1;\n        if (!noble'],
  ]],
  ['noble gate bypassed', [[challenge, 'if (!noble || !browser) return fail', 'if (!browser) return fail']]],
  ['browser gate bypassed', [[challenge, 'if (!noble || !browser) return fail', 'if (!noble) return fail']]],
  ['returned signature aliases retained fixture', [
    [challenge, 'deterministic: () => signatures[Math.min(deterministicCall++, 1)]!.slice(),', 'deterministic: () => signatures[Math.min(deterministicCall++, 1)]!,'],
    [challenge, '        return signature.slice();\n      },', '        return signature;\n      },'],
  ]],
  ['hidden class exposed in record', [[challenge, "record: { construction: 'P-256/SHA-256 P1363 signatures', message: CHALLENGE_MESSAGE, calls },", "record: { construction: 'P-256/SHA-256 P1363 signatures', message: CHALLENGE_MESSAGE, calls, bit },"]]],
  ['sticky failure forgotten', [[challenge, 'if (failure) throw failure;', 'if (false) throw failure;']]],
  ['game remains open after scoring', [[challenge, '      const guess = parseResult(answer);\n      closed = true;\n      const won', '      const guess = parseResult(answer);\n      closed = false;\n      const won']]],
  ['invalid answer accepted', [
    [challenge, "if (raw !== 0 && raw !== 1) return fail", "if (raw !== 0 && raw !== 1 && raw !== 2) return fail"],
    [challenge, '    return raw;\n  };', '    return raw as Bit;\n  };'],
  ]],
  ['noble implementation accepts tamper', [[channel, 'nobleVerify(sig:Uint8Array,msg=this.message){return sig.length===64&&p256.verify(sig,enc.encode(msg),this.keys.publicKey);}', 'nobleVerify(sig:Uint8Array,msg=this.message){return sig.length===64;}']]],
  ['browser implementation accepts tamper', [[channel, "return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,new Uint8Array(sig),enc.encode(msg));", 'return true;']]],
  ['hidden bit from Math.random', [[challenge, 'randomBytes: (length) => crypto.getRandomValues(new Uint8Array(length)),', 'randomBytes: (length) => Uint8Array.from({ length }, () => Math.floor(Math.random() * 256)),']]],
  ['hidden bit from the high bit', [[challenge, 'return (sample[0]! & 1) as Bit;', 'return (sample[0]! >> 7) as Bit;']]],
  ['one key for every game', [[challenge, 'createSource: () => new Channel(),', 'createSource: ((shared: Channel) => () => shared)(new Channel()),']]],
  ['call limit raised', [[challenge, 'export const CHALLENGE_CALL_LIMIT = 2;', 'export const CHALLENGE_CALL_LIMIT = 3;']]],
  ['entropy size differs from the signer', [[challenge, 'export const CHALLENGE_ENTROPY_BYTES = 32;', 'export const CHALLENGE_ENTROPY_BYTES = 16;']]],
  ['refusal text differs from the kit', [[challenge, "answer: 'Return exactly the number 0 or 1.',", "answer: 'Return 0 or 1.',"]]],
  ['result names the guessed world', [[challenge, 'This game used b = ${bit} (${WORLD_NAMES[bit]}).', 'This game used b = ${bit} (${WORLD_NAMES[guess]}).']]],
  ['one-item list accepted as the message', [[challenge, "if (typeof raw !== 'string' || raw !== CHALLENGE_MESSAGE) {", "if (Array.isArray(raw) && raw.length === 1) raw = raw[0];\n        if (typeof raw !== 'string' || raw !== CHALLENGE_MESSAGE) {"]]],
];

const evidence = {
  recordedAt: new Date().toISOString(),
  baselinePassed: 0,
  baselineBuildPassed: false,
  baselineBundle: null,
  sourceSha256: Object.fromEntries(files.map((file) => [file, digest(originals[file])])),
  testsSha256: Object.fromEntries(tests.map((file) => [file, digest(readFileSync(join(root, file), 'utf8'))])),
  runnerSha256: digest(readFileSync(fileURLToPath(import.meta.url), 'utf8')),
  sharedRunner: { resolved: lockedRunner?.resolved, integrity: lockedRunner?.integrity },
  mutations: [],
  restoredPassed: 0,
  restored: false,
  allKilled: false,
};

function requireBuild(label) {
  const result = spawnSync('npm', ['run', 'build'], { cwd: temporary, encoding: 'utf8', timeout: 300_000, maxBuffer: 16 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`${label} did not typecheck and build: ${result.error ?? result.stdout + result.stderr}`);
}

function productionBundle() {
  const assets = join(temporary, 'dist', 'assets');
  const candidates = readdirSync(assets).filter((name) => /^index-[A-Za-z0-9_-]+\.js$/.test(name)).map((name) => join(assets, name)).filter((file) => statSync(file).isFile());
  if (candidates.length !== 1) throw new Error(`Expected one index bundle; found ${candidates.length}.`);
  return { file: candidates[0].slice(temporary.length + 1), sha256: digest(readFileSync(candidates[0])) };
}

function runTests() {
  const reportPath = join(temporary, 'mutation-test-report.json');
  rmSync(reportPath, { force: true });
  const result = spawnSync(process.execPath, [join(root, 'node_modules/vitest/vitest.mjs'), 'run', ...tests, '--reporter=json', `--outputFile=${reportPath}`, '--maxWorkers=2'], { cwd: temporary, encoding: 'utf8', timeout: 600_000, maxBuffer: 16 * 1024 * 1024 });
  if (result.error) throw result.error;
  const report = JSON.parse(readFileSync(reportPath, 'utf8'));
  const failedAssertions = report.testResults.flatMap((file) => file.assertionResults.filter((entry) => entry.status === 'failed').map((entry) => ({ name: entry.fullName, messages: entry.failureMessages })));
  return { code: result.status, report, failedAssertions };
}

const restore = () => files.forEach((file) => writeFileSync(join(temporary, file), originals[file]));
const skip = new Set(['node_modules', '.git', 'dist', 'test-results', 'playwright-report']);

try {
  cpSync(root, temporary, { recursive: true, filter: (source) => !skip.has(source.slice(root.length + 1).split(/[\\/]/)[0]) });
  symlinkSync(join(root, 'node_modules'), join(temporary, 'node_modules'), 'dir');
  requireBuild('Baseline');
  evidence.baselineBuildPassed = true;
  const baselineBundle = productionBundle();
  evidence.baselineBundle = baselineBundle;
  const baseline = runTests();
  if (baseline.code !== 0 || baseline.report.numPassedTests < 1) throw new Error('Baseline tests must pass first.');
  evidence.baselinePassed = baseline.report.numPassedTests;
  console.log(`Baseline: ${baseline.report.numPassedTests} tests passed.`);

  for (const [name, edits] of mutations) {
    restore();
    for (const [file, before, after] of edits) {
      const current = readFileSync(join(temporary, file), 'utf8');
      if (current.split(before).length !== 2) throw new Error(`Mutation anchor must occur exactly once: ${name}`);
      writeFileSync(join(temporary, file), current.replace(before, after));
    }
    requireBuild(`Mutation ${name}`);
    const mutatedBundle = productionBundle();
    if (mutatedBundle.sha256 === baselineBundle.sha256) throw new Error(`Mutation ${name} did not move the bundle.`);
    const result = runTests();
    if (result.code === 0) throw new Error(`SURVIVED: ${name}`);
    const owner = result.failedAssertions.find((entry) => entry.name.endsWith(owners[name]));
    if (!owner) throw new Error(`Mutation ${name} did not fail ${owners[name]}; failures: ${result.failedAssertions.map((entry) => entry.name).join(' | ')}`);
    evidence.mutations.push({ name, owner: owner.name, failureMessages: owner.messages.map((message) => message.slice(0, 600)), buildPassed: true, baselineBundleSha256: baselineBundle.sha256, mutatedBundleSha256: mutatedBundle.sha256, mutatedSourceSha256: Object.fromEntries(files.map((file) => [file, digest(readFileSync(join(temporary, file), 'utf8'))])), killed: true });
    console.log(`KILLED: ${name} (${owner.name}).`);
  }

  restore();
  requireBuild('Restoration');
  const restoredBundle = productionBundle();
  const restored = runTests();
  evidence.restoredPassed = restored.report.numPassedTests;
  evidence.restoredBundle = restoredBundle;
  evidence.restoredBundleMatchesBaseline = restoredBundle.sha256 === baselineBundle.sha256;
  evidence.restored = restored.code === 0 && evidence.restoredPassed === evidence.baselinePassed && evidence.restoredBundleMatchesBaseline && files.every((file) => digest(readFileSync(join(temporary, file), 'utf8')) === digest(originals[file]) && digest(readFileSync(join(root, file), 'utf8')) === digest(originals[file]));
  if (!evidence.restored) throw new Error('Restored source, bundle or tests did not return to baseline.');
  evidence.allKilled = evidence.mutations.length === mutations.length;
  console.log(`All ${mutations.length} Subliminal Channels Challenge conditions were killed; restored source passes ${evidence.restoredPassed} tests.`);
} finally {
  mkdirSync(join(root, 'test-results'), { recursive: true });
  writeFileSync(join(root, 'test-results/student-challenge-mutations.json'), `${JSON.stringify(evidence, null, 2)}\n`);
  rmSync(temporary, { recursive: true, force: true });
}
