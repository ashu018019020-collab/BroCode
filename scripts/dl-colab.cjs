#!/usr/bin/env node
/**
 * dl-colab.cjs — publish the Deep Learning framework notebooks.
 *
 * These packs are intentionally NOT part of `public/notebooks`: the offline Code Bro kernel ships
 * NumPy/Pandas only, and a PyTorch or TensorFlow cell must never be offered as runnable there.
 * The authored notebooks live in `content/colab-dl/`, are validated here, and are published as
 * downloadable `.ipynb` files under `public/colab-dl/`. The course links each pack from its module.
 *
 * Dry run by default; `--write` publishes; `check` verifies the published copies are current.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'content', 'colab-dl');
const OUT = path.join(ROOT, 'public', 'colab-dl');
const WRITE = process.argv.includes('--write');
const CHECK = process.argv.includes('check');
const REQUIRED_MODULES = ['dl11', 'dl12', 'dl21'];

const fail = (problems) => {
  console.error(`dl-colab: ${problems.length} problem(s)`);
  for (const problem of problems) console.error(`  · ${problem}`);
  process.exit(1);
};

const text = (cell) => (Array.isArray(cell.source) ? cell.source.join('') : String(cell.source ?? ''));
const normalizeEol = (value) => String(value).replace(/\r\n?/g, '\n');

function validate(file, nb) {
  const problems = [];
  const at = file;
  if (nb?.nbformat !== 4) problems.push(`${at}: nbformat must be 4`);
  if (!Array.isArray(nb?.cells) || !nb.cells.length) problems.push(`${at}: no cells`);
  const meta = nb?.metadata?.aiml ?? {};
  for (const key of ['title', 'topic', 'level', 'intro', 'framework']) {
    if (!meta[key]) problems.push(`${at}: metadata.aiml.${key} is required`);
  }
  if (meta.runtime !== 'colab') problems.push(`${at}: metadata.aiml.runtime must be "colab"`);
  if (!['pytorch', 'tensorflow'].includes(meta.framework)) problems.push(`${at}: framework must be pytorch or tensorflow`);
  if (!Array.isArray(meta.modules) || !meta.modules.length) problems.push(`${at}: name the module(s) this pack belongs to`);
  for (const id of meta.modules ?? []) {
    if (!/^dl\d{2}$/.test(id)) problems.push(`${at}: ${id} is not a Deep Learning module id`);
  }
  if (!Array.isArray(meta.datasets) || !meta.datasets.length) problems.push(`${at}: name the dataset(s)`);
  if (!Array.isArray(meta.requirements) || !meta.requirements.length) problems.push(`${at}: name pinned requirement(s)`);
  const frameworkPattern = meta.framework === 'tensorflow' ? /^tensorflow(?:==|>=)/ : /^torch(?:==|>=)/;
  if (!(meta.requirements ?? []).some((req) => frameworkPattern.test(req))) {
    problems.push(`${at}: pin ${meta.framework === 'tensorflow' ? 'tensorflow' : 'torch'} with == or >=`);
  }

  const ids = new Set();
  let codeCells = 0;
  let installCells = 0;
  for (const [index, cell] of (nb?.cells ?? []).entries()) {
    if (!Array.isArray(cell.source) || !cell.source.length) problems.push(`${at}: cell ${index} has no source`);
    if (ids.has(cell.id)) problems.push(`${at}: duplicate cell id ${cell.id}`);
    ids.add(cell.id);
    if (!['markdown', 'code'].includes(cell.cell_type)) problems.push(`${at}: cell ${index} bad type`);
    if (cell.cell_type !== 'code') continue;
    codeCells += 1;
    if (cell.execution_count !== null) problems.push(`${at}: cell ${cell.id} claims an execution count; packs ship unexecuted`);
    if (!Array.isArray(cell.outputs) || cell.outputs.length) problems.push(`${at}: cell ${cell.id} contains a stored output; packs ship unexecuted`);
    const code = text(cell);
    if (/\b(?:TODO|TBD)\b/.test(code)) problems.push(`${at}: cell ${cell.id} contains a placeholder`);
    if (/fetch_openml|read_csv\s*\(\s*['"]https?:/.test(code)) problems.push(`${at}: cell ${cell.id} downloads a dataset; generate it locally`);
    if (/subprocess\.check_call/.test(code) && /\b(?:torch|tensorflow)(?:==|>=)/.test(code)) installCells += 1;
  }
  if (!codeCells) problems.push(`${at}: needs at least one code cell`);
  if (!installCells) problems.push(`${at}: needs an install/setup cell with a framework requirement`);
  return problems;
}

function load() {
  if (!fs.existsSync(SRC)) return [];
  return fs.readdirSync(SRC).filter((file) => file.endsWith('.ipynb')).sort().map((file) => ({
    file,
    nb: JSON.parse(fs.readFileSync(path.join(SRC, file), 'utf8')),
  }));
}

/** `generated` is a publication timestamp, not content; ignore it when checking freshness. */
function comparableManifest(value) {
  try {
    const parsed = JSON.parse(value);
    delete parsed.generated;
    return JSON.stringify(parsed);
  } catch {
    return null;
  }
}

function main() {
  const notebooks = load();
  if (!notebooks.length) fail(['no packs in content/colab-dl']);
  const problems = [];
  const manifest = [];
  const moduleOwners = new Set();

  for (const { file, nb } of notebooks) {
    problems.push(...validate(file, nb));
    const meta = nb.metadata?.aiml ?? {};
    for (const id of meta.modules ?? []) {
      if (moduleOwners.has(id)) problems.push(`${file}: ${id} is already claimed by another pack`);
      moduleOwners.add(id);
    }
    manifest.push({
      file,
      title: meta.title,
      topic: meta.topic,
      level: meta.level,
      framework: meta.framework,
      runtime: 'colab',
      modules: meta.modules,
      datasets: meta.datasets,
      requirements: meta.requirements,
      cells: nb.cells.length,
      codeCells: nb.cells.filter((cell) => cell.cell_type === 'code').length,
      intro: meta.intro,
      source: `content/colab-dl/${file}`,
    });
  }
  for (const id of REQUIRED_MODULES) {
    if (!moduleOwners.has(id)) problems.push(`missing a Colab pack for ${id}`);
  }
  if (problems.length) fail(problems);

  const payload = JSON.stringify({
    generated: new Date().toISOString().slice(0, 10),
    note: 'Download and open in Google Colab or a local Jupyter environment. These packs are online/local only; the app kernel never downloads or executes them.',
    notebooks: manifest,
  }, null, 2) + '\n';

  if (CHECK) {
    const stale = [];
    const manifestPath = path.join(OUT, 'manifest.json');
    if (!fs.existsSync(manifestPath) || comparableManifest(fs.readFileSync(manifestPath, 'utf8')) !== comparableManifest(payload)) {
      stale.push('public/colab-dl/manifest.json');
    }
    for (const { file, nb } of notebooks) {
      const dest = path.join(OUT, file);
      if (!fs.existsSync(dest) || normalizeEol(fs.readFileSync(dest, 'utf8')) !== normalizeEol(JSON.stringify(nb, null, 1) + '\n')) {
        stale.push(`public/colab-dl/${file}`);
      }
    }
    if (stale.length) fail(stale.map((file) => `${file} is stale — run npm run dl:colab:write`));
    console.log(`dl-colab: valid — ${notebooks.length} packs, published copies match`);
    return;
  }

  if (WRITE) {
    fs.mkdirSync(OUT, { recursive: true });
    for (const { file, nb } of notebooks) fs.writeFileSync(path.join(OUT, file), JSON.stringify(nb, null, 1) + '\n');
    fs.writeFileSync(path.join(OUT, 'manifest.json'), payload);
    console.log(`dl-colab: published ${notebooks.length} packs → public/colab-dl/`);
    for (const entry of manifest) console.log(`  · ${entry.file}: ${entry.codeCells} code cells → ${entry.modules.join(', ')}`);
  } else {
    console.log(`dl-colab: valid — ${notebooks.length} packs (dry run; --write to publish)`);
  }
}

main();
