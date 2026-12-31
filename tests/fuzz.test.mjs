import assert from "node:assert/strict";
import test from "node:test";
import { bandaSupervisao, classificar, resumirOcupantes, temperaturaDeAdc, validarOcupante } from "../web/src/core.js";

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

test("fuzz: classificar nunca quebra e severidade e coerente", () => {
  const rand = rng(20261226);
  const estados = new Set(["seguro", "cabine-quente-vazia", "atencao", "perigo", "critico", "sem-leitura"]);
  const tipos = ["crianca", "idoso", "pet", "adulto", "outro", "lixo"];
  for (let i = 0; i < 10000; i += 1) {
    const c = classificar({
      tipo: tipos[Math.floor(rand() * tipos.length)],
      temperaturaC: (rand() - 0.1) * 100,
      presenca: rand() > 0.3,
      minutosPresenca: Math.floor(rand() * 40) - 2,
      leituraOk: rand() > 0.1,
      limiarCritico: rand() > 0.5 ? 32 + rand() * 23 : undefined,
    });
    assert.ok(estados.has(c.estado));
    assert.ok(c.severidade >= 0 && c.severidade <= 3);
    assert.ok(c.temperaturaC >= -20 && c.temperaturaC <= 90);
    assert.ok(c.limiares.atencao < c.limiares.perigo);
    assert.ok(c.limiares.perigo < c.limiares.critico);
    if (!c.presenca && c.estado !== "sem-leitura") {
      assert.ok(c.estado === "seguro" || c.estado === "cabine-quente-vazia");
    }
  }
  let anterior = -1;
  for (let temp = 20; temp <= 55; temp += 1) {
    const c = classificar({ tipo: "crianca", temperaturaC: temp, presenca: true, minutosPresenca: 1 });
    assert.ok(c.severidade >= anterior, `temperatura ${temp}`);
    anterior = c.severidade;
  }
});

test("fuzz: resumo soma o total e bandas nao quebram", () => {
  const rand = rng(42);
  const ocupantes = Array.from({ length: 500 }, (_, i) => ({
    nome: `Ocupante ${i}`, tipo: "crianca",
    temperaturaC: rand() * 70, presenca: rand() > 0.3,
    minutosPresenca: Math.floor(rand() * 30), leituraOk: rand() > 0.2,
  }));
  const r = resumirOcupantes(ocupantes);
  assert.equal(r.seguro + r.cabineQuenteVazia + r.atencao + r.perigo + r.critico + r.semLeitura, 500);
  for (const o of ocupantes) assert.equal(typeof validarOcupante(o).ok, "boolean");
  for (let i = 0; i < 2000; i += 1) {
    assert.ok(["falha", "ok"].includes(bandaSupervisao(rand() * 6000 - 500)));
    const temp = temperaturaDeAdc(rand() * 6000 - 500);
    assert.ok(temp === null || (temp >= 0 && temp <= 90));
  }
});
