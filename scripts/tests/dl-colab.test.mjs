/**
 * Deep Learning Colab packs.
 *
 * These are the framework notebooks the offline Pyodide kernel cannot run. The contract is:
 * authored source and published copy match, every code cell is unexecuted and parseable, the
 * notebook metadata names a real Deep Learning module, and the generated course artifact links
 * that exact file from that module.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { build } = require('../deep-learning-course.cjs');
const { pythonWithNumpy } = require('../lib/python.cjs');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(ROOT, 'content', 'colab-dl');
const PUB = path.join(ROOT, 'public', 'colab-dl');
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const normalizeEol = (text) => String(text).replace(/\r\n?/g, '\n');
const codeCells = (nb) => nb.cells.filter((cell) => cell.cell_type === 'code');
const source = (cell) => (Array.isArray(cell.source) ? cell.source.join('') : String(cell.source ?? ''));

test('Deep Learning publishes three framework packs and links each from its module', async () => {
  const artifact = await build();
  assert.equal(artifact.colabPacks?.length, 3);
  const expected = new Map([
    ['dl11', 'dl11-pytorch-training-loop.ipynb'],
    ['dl12', 'dl12-tensorflow-keras.ipynb'],
    ['dl21', 'dl21-diffusion-denoising.ipynb'],
  ]);
  for (const [id, file] of expected) {
    const module = artifact.modules.find((entry) => entry.id === id);
    assert.ok(module, `${id}: module missing`);
    assert.equal(module.colab?.file, file, `${id}: wrong Colab pack`);
    assert.ok(module.colab.title && module.colab.description, `${id}: pack description missing`);
    assert.ok(module.colab.requirements.length, `${id}: requirements missing`);
    assert.equal(artifact.colabPacks.find((pack) => pack.file === file)?.modules[0], id);
  }
  for (const module of artifact.modules) {
    if (!expected.has(module.id)) assert.equal(module.colab, undefined, `${module.id}: unexpected Colab pack`);
  }
});

test('Deep Learning Colab source and published copies are valid and identical', (t) => {
  const files = fs.readdirSync(SRC).filter((file) => file.endsWith('.ipynb')).sort();
  assert.deepEqual(files, [
    'dl11-pytorch-training-loop.ipynb',
    'dl12-tensorflow-keras.ipynb',
    'dl21-diffusion-denoising.ipynb',
  ]);
  const manifest = read(path.join(PUB, 'manifest.json'));
  assert.equal(manifest.notebooks.length, files.length);

  const sources = [];
  for (const file of files) {
    const sourceText = fs.readFileSync(path.join(SRC, file), 'utf8');
    const publicText = fs.readFileSync(path.join(PUB, file), 'utf8');
    assert.equal(normalizeEol(publicText), normalizeEol(sourceText), `${file}: published copy drifted`);

    const nb = JSON.parse(sourceText);
    assert.equal(nb.nbformat, 4, `${file}: nbformat`);
    assert.equal(nb.metadata.aiml.runtime, 'colab', `${file}: runtime`);
    assert.equal(nb.metadata.aiml.framework, file.includes('tensorflow') ? 'tensorflow' : 'pytorch', `${file}: framework`);
    assert.ok(nb.metadata.aiml.modules.length === 1, `${file}: one module per pack`);
    assert.ok(nb.metadata.aiml.requirements.length, `${file}: requirements`);
    assert.ok(nb.metadata.aiml.datasets.length, `${file}: datasets`);
    assert.ok(codeCells(nb).length >= 4, `${file}: too few code cells`);
    for (const cell of codeCells(nb)) {
      assert.equal(cell.execution_count, null, `${file}/${cell.id}: claims an execution count`);
      assert.deepEqual(cell.outputs, [], `${file}/${cell.id}: ships a stored output`);
      assert.ok(source(cell).trim().length > 20, `${file}/${cell.id}: empty code`);
      assert.ok(!/\b(?:TODO|TBD)\b/.test(source(cell)), `${file}/${cell.id}: placeholder code`);
    }
    const all = codeCells(nb).map(source).join('\n');
    assert.ok(!/fetch_openml|read_csv\s*\(\s*['"]https?:/.test(all), `${file}: downloads a dataset`);
    assert.ok(manifest.notebooks.some((entry) => entry.file === file && entry.modules[0] === nb.metadata.aiml.modules[0]), `${file}: manifest entry`);
    sources.push(path.join(SRC, file));
  }

  const python = pythonWithNumpy();
  if (!python) {
    t.skip('python3 is not available for syntax checking');
    return;
  }
  const probe = spawnSync(python, ['-c', 'print("ok")'], { encoding: 'utf8' });
  if (probe.status !== 0) {
    t.skip('python3 is not available for syntax checking');
    return;
  }
  const script = [
    'import ast, json, sys',
    'for path in sys.argv[1:]:',
    '    nb = json.load(open(path, encoding="utf-8"))',
    '    for cell in nb["cells"]:',
    '        if cell["cell_type"] == "code":',
    '            ast.parse("".join(cell["source"]))',
    'print("syntax ok")',
  ].join('\n');
  const parsed = spawnSync(python, ['-c', script, ...sources], { encoding: 'utf8' });
  assert.equal(parsed.status, 0, `Colab code does not parse:\n${parsed.stderr}`);
  assert.match(parsed.stdout, /syntax ok/);
});
