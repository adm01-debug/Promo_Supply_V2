// Varredura de orfaos em src/ pelo caminho REAL do import.
// Entrada unica: index.html -> src/main.tsx. Resolve alias @/*, lazy(),
// import() dinamico, import.meta.glob e new Worker(new URL(...)).
// Parser: ts.preProcessFile (nao regex: import de efeito colateral e invisivel).
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const root = process.cwd();
const SRC = path.join(root, "src");
const EXTS = [".ts", ".tsx", ".js", ".jsx"];

function listAll(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== "node_modules") listAll(p, out); }
    else if (EXTS.includes(path.extname(e.name))) out.push(p);
  }
  return out;
}

function resolveImport(spec, fromFile) {
  let base;
  if (spec.startsWith("@/")) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(fromFile), spec);
  else return null;
  for (const ext of ["", ...EXTS, "/index.ts", "/index.tsx", "/index.js"]) {
    const cand = base + ext;
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) return path.resolve(cand);
  }
  return null;
}

const all = listAll(SRC);
const rel = (p) => "./" + path.relative(root, p).replace(/\\/g, "/");
const adj = new Map();

for (const file of all) {
  const text = fs.readFileSync(file, "utf8");
  const info = ts.preProcessFile(text, true, true);
  const out = new Set();
  for (const imp of [...info.importedFiles, ...info.referencedFiles]) {
    let spec = imp.fileName;
    // import.meta.glob("../../pages/**/*.tsx")
    if (spec.includes("*")) {
      const dirPart = spec.slice(0, spec.lastIndexOf("/"));
      const absDir = path.resolve(path.dirname(file), dirPart);
      if (fs.existsSync(absDir)) for (const f of listAll(absDir)) out.add(path.resolve(f));
      continue;
    }
    const r = resolveImport(spec, file);
    if (r) out.add(r);
  }
  adj.set(path.resolve(file), [...out]);
}

const entry = path.join(SRC, "main.tsx");
const seen = new Set();
const stack = [entry];
while (stack.length) {
  const cur = stack.pop();
  if (seen.has(cur)) continue;
  seen.add(cur);
  for (const n of adj.get(cur) || []) if (!seen.has(n)) stack.push(n);
}

const orphans = all.map((f) => path.resolve(f)).filter((f) => !seen.has(f));
const tests = orphans.filter((f) => /\.test\.|__tests__/.test(f));
const real = orphans.filter((f) => !tests.includes(f));

const result = {
  srcFiles: all.length,
  reachable: seen.size,
  orphansReal: real.length,
  orphansTest: tests.length,
  list: real.map(rel).sort(),
};
fs.writeFileSync(".orfaos.json", JSON.stringify(result, null, 2));
console.log(`srcFiles ${result.srcFiles} | reachable ${result.reachable} | orfaos reais ${result.orphansReal} | testes ${result.orphansTest}`);
for (const f of result.list) console.log("  " + f);