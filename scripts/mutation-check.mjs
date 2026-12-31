// Mutacao dirigida do nucleo: cada mutante precisa ser morto pelos
// testes. Restaura o arquivo original sempre, mesmo em falha.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const caminho = new URL("../web/src/core.js", import.meta.url);
const original = readFileSync(caminho, "utf8");
const mutantes = [
  ["atencao da crianca 30 vira 33", "atencao: 30, perigo: 35, critico: 40", "atencao: 33, perigo: 35, critico: 40"],
  ["perigo da crianca 35 vira 38", "atencao: 30, perigo: 35, critico: 40", "atencao: 30, perigo: 38, critico: 40"],
  ["critico da crianca 40 vira 45", "atencao: 30, perigo: 35, critico: 40", "atencao: 30, perigo: 35, critico: 45"],
  ["critico estrito", "temperaturaC >= limiares.critico", "temperaturaC > limiares.critico"],
  ["tempo de exposicao some", "minutosPresenca >= limiares.minutosCritico", "false"],
  ["sem leitura vira seguro", 'estado: "sem-leitura"', 'estado: "seguro"'],
  ["retirar ocupante deixa de ser obrigatorio", 'if (!acoes.includes("retirou-ocupante"))', "if (false)"],
  ["banda de falha some", 'if (limitado <= 300) return "falha";', 'if (limitado <= 30) return "falha";'],
  ["histerese some", "if (atual.temperaturaC >= limiarDoAnterior - margemOk && atual.presenca)", "if (false)"],
];

let mortos = 0;
try {
  for (const [nome, de, para] of mutantes) {
    if (!original.includes(de)) {
      console.error(`mutante nao aplicavel (trecho sumiu): ${nome}`);
      process.exitCode = 1;
      continue;
    }
    writeFileSync(caminho, original.replace(de, para));
    try {
      execFileSync(process.execPath, ["--test", "tests/core.test.mjs"], { stdio: "pipe" });
      console.error(`MUTANTE SOBREVIVEU: ${nome}`);
      process.exitCode = 1;
    } catch {
      mortos += 1;
      console.log(`mutante morto: ${nome}`);
    } finally {
      writeFileSync(caminho, original);
    }
  }
} finally {
  writeFileSync(caminho, original);
}
console.log(`mutacao: ${mortos}/${mutantes.length} mortos (break: 100%)`);
if (mortos !== mutantes.length) process.exit(1);
