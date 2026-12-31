import assert from "node:assert/strict";
import test from "node:test";
import {
  OCUPANTES, bandaSupervisao, classificar, dadoVencido, estadoComHisterese,
  formatarTemperatura, gerarRelatorioTexto, limiaresDe, mediaMaximaJanela,
  normalizarTemperatura, respostasParaCsv, resumirOcupantes, resumoExposicao,
  rotuloOcupante, temperaturaDeAdc, validarOcupante, validarResposta,
} from "../web/src/core.js";
import { CENARIOS, CONTEXTO_INMET, LEITURA_DO_ALERTA } from "../web/src/dados.js";

test("limiares padrao por ocupante em ordem crescente", () => {
  assert.deepEqual({ ...OCUPANTES.crianca }, {
    rotulo: "Criança", atencao: 30, perigo: 35, critico: 40, minutosCritico: 5,
  });
  for (const ocupante of Object.values(OCUPANTES)) {
    assert.ok(ocupante.atencao < ocupante.perigo);
    assert.ok(ocupante.perigo < ocupante.critico);
  }
});

test("seguro com presenca em temperatura baixa", () => {
  const c = classificar({ tipo: "crianca", temperaturaC: 26, presenca: true, minutosPresenca: 2 });
  assert.equal(c.estado, "seguro"); assert.equal(c.severidade, 0);
  assert.equal(c.margemAteCritico, 14);
});

test("cabine quente vazia nao vira critico nem seguro", () => {
  const c = classificar({ tipo: "pet", temperaturaC: 45, presenca: false });
  assert.equal(c.estado, "cabine-quente-vazia");
  assert.match(c.acao, /ventile/);
  assert.equal(classificar({ tipo: "pet", temperaturaC: 28, presenca: false }).estado, "seguro");
});

test("atencao, perigo e critico nos limiares exatos", () => {
  assert.equal(classificar({ tipo: "crianca", temperaturaC: 30, presenca: true, minutosPresenca: 1 }).estado, "atencao");
  assert.equal(classificar({ tipo: "crianca", temperaturaC: 35, presenca: true, minutosPresenca: 1 }).estado, "perigo");
  const critico = classificar({ tipo: "crianca", temperaturaC: 40, presenca: true, minutosPresenca: 1 });
  assert.equal(critico.estado, "critico"); assert.equal(critico.margemAteCritico, 0);
  assert.equal(critico.severidade, 3);
  assert.match(critico.acao, /retire/);
});

test("tempo de exposicao encurta: perigo sustentado vira critico", () => {
  assert.equal(classificar({ tipo: "crianca", temperaturaC: 36, presenca: true, minutosPresenca: 5 }).estado, "critico");
  assert.equal(classificar({ tipo: "crianca", temperaturaC: 36, presenca: true, minutosPresenca: 4 }).estado, "perigo");
});

test("mesma cabine, ocupantes diferentes", () => {
  assert.equal(classificar({ tipo: "crianca", temperaturaC: 41, presenca: true, minutosPresenca: 1 }).estado, "critico");
  assert.equal(classificar({ tipo: "adulto", temperaturaC: 41, presenca: true, minutosPresenca: 1 }).estado, "perigo");
  assert.equal(classificar({ tipo: "desconhecido", temperaturaC: 20, presenca: true }).limiares.critico, 40);
  assert.equal(rotuloOcupante("pet"), "Animal de estimação");
});

test("sem leitura nunca vira seguro", () => {
  const c = classificar({ tipo: "crianca", temperaturaC: 50, presenca: true, leituraOk: false });
  assert.equal(c.estado, "sem-leitura"); assert.equal(c.margemAteCritico, null);
  assert.equal(c.confianca, "nenhuma");
});

test("limiar critico proprio deriva atencao e perigo", () => {
  assert.deepEqual(limiaresDe("crianca", 45), {
    rotulo: "Criança", atencao: 35, perigo: 40, critico: 45, minutosCritico: 5, proprio: true,
  });
  assert.equal(limiaresDe("crianca", 20).proprio, false);
  assert.equal(classificar({ tipo: "crianca", temperaturaC: 42, presenca: true, limiarCritico: 45 }).estado, "perigo");
});

test("entradas hostis normalizam sem quebrar", () => {
  assert.equal(classificar({ tipo: "crianca", temperaturaC: "abc", presenca: true }).temperaturaC, 0);
  assert.equal(normalizarTemperatura(200), 90);
  assert.equal(normalizarTemperatura(-50), -20);
  assert.equal(classificar(null).estado, "seguro");
});

test("histerese segura a descida e sobe imediato", () => {
  const entrada = { tipo: "crianca", temperaturaC: 34, presenca: true, minutosPresenca: 1 };
  const segurado = estadoComHisterese("perigo", entrada);
  assert.equal(segurado.estado, "perigo");
  assert.equal(segurado.temperaturaC, 34);
  assert.equal(estadoComHisterese("perigo", { ...entrada, temperaturaC: 32 }).estado, "atencao");
  assert.equal(estadoComHisterese("seguro", { ...entrada, temperaturaC: 45 }).estado, "critico");
  assert.equal(estadoComHisterese("perigo", { ...entrada, leituraOk: false }).estado, "sem-leitura");
  assert.equal(estadoComHisterese("perigo", { ...entrada, presenca: false, temperaturaC: 45 }).estado, "cabine-quente-vazia");
});

test("formatar temperatura e bandas do ADC", () => {
  assert.equal(formatarTemperatura(37), "37 °C");
  assert.equal(formatarTemperatura(36.5), "36,5 °C");
  assert.equal(bandaSupervisao(300), "falha");
  assert.equal(bandaSupervisao(1800), "ok");
  assert.equal(bandaSupervisao(3301), "falha");
  assert.equal(temperaturaDeAdc(1800), 30);
  assert.equal(temperaturaDeAdc(3300), 60);
  assert.equal(temperaturaDeAdc(100), null);
});

test("resumo de exposicao e media de janela", () => {
  const amostras = [28, 32, 36, 41, 44];
  const r = resumoExposicao(amostras, "crianca");
  assert.equal(r.temperaturaMaxima, 44);
  assert.equal(r.minutosAcimaCritico, 2);
  assert.equal(resumoExposicao(null, "crianca").temperaturaMaxima, 0);
  assert.ok(mediaMaximaJanela(amostras, 2) >= 42);
  assert.equal(mediaMaximaJanela([], 10), 0);
});

test("validacao de ocupante fechada", () => {
  const base = { nome: "Criança no banco", tipo: "crianca", temperaturaC: 37, minutosPresenca: 4 };
  assert.equal(validarOcupante(base).ok, true);
  assert.equal(validarOcupante({ ...base, nome: "x" }).ok, false);
  assert.equal(validarOcupante({ ...base, tipo: "castelo" }).ok, false);
  assert.equal(validarOcupante({ ...base, temperaturaC: 200 }).ok, false);
  assert.equal(validarOcupante({ ...base, minutosPresenca: -1 }).ok, false);
  assert.equal(validarOcupante({ ...base, limiarCritico: 20 }).ok, false);
});

test("resumo soma estados e pior severidade", () => {
  const r = resumirOcupantes([
    { tipo: "crianca", temperaturaC: 26, presenca: true },
    { tipo: "pet", temperaturaC: 45, presenca: false },
    { tipo: "crianca", temperaturaC: 42, presenca: true },
    { tipo: "crianca", temperaturaC: 42, presenca: true, leituraOk: false },
  ]);
  assert.equal(r.total, 4); assert.equal(r.critico, 1); assert.equal(r.semLeitura, 1);
  assert.equal(r.piorSeveridade, 3);
  assert.equal(resumirOcupantes(null).total, 0);
});

test("resposta exige retirar o ocupante", () => {
  const base = { quando: "2026-12-31T15:00:00Z", temperaturaPico: 42, minutosPresenca: 6 };
  assert.equal(validarResposta({ ...base, acoes: ["retirou-ocupante"] }).ok, true);
  assert.equal(validarResposta({ ...base, acoes: ["abriu-e-ventilou"] }).ok, false);
  assert.equal(validarResposta({ ...base, acoes: ["inventada"] }).ok, false);
  assert.equal(validarResposta({ ...base, acoes: [] }).ok, false);
  assert.equal(validarResposta({ ...base, quando: "x", acoes: ["retirou-ocupante"] }).ok, false);
});

test("csv e relatorio sem injecao e com limite honesto", () => {
  const csv = respostasParaCsv([{ quando: "2026-12-31T15:00:00Z", ocupanteNome: "=formula",
    tipo: "crianca", acoes: ["retirou-ocupante"], temperaturaPico: 42, minutosPresenca: 6 }]);
  assert.match(csv, /'=formula/);
  const relatorio = gerarRelatorioTexto(
    [{ nome: "Criança", tipo: "crianca", temperaturaC: 42, presenca: true, minutosPresenca: 6 }],
    [], "2026-12-31T15:00:00Z");
  assert.match(relatorio, /Simulador sem hardware/);
  assert.match(relatorio, /não norma médica/);
});

test("cenarios e contexto datado com fonte", () => {
  assert.equal(CENARIOS.length, 6);
  for (const cenario of CENARIOS) {
    assert.ok(classificar(cenario).estado);
  }
  assert.match(CONTEXTO_INMET.fonte, /INMET/);
  assert.equal(CONTEXTO_INMET.dataPublicacao, "2026-12-23");
  assert.match(LEITURA_DO_ALERTA.texto, /nunca deixar/);
  assert.equal(dadoVencido("2027-02-28", "2026-12-31"), false);
  assert.equal(dadoVencido("2026-12-01", "2026-12-31"), true);
  assert.equal(dadoVencido("x", "2026-12-31"), true);
});

test("ramos restantes do nucleo", () => {
  // limiares e rotulos desconhecidos
  assert.equal(rotuloOcupante("lixo"), "Outro ocupante");
  assert.equal(limiaresDe("lixo", 99).proprio, false);
  assert.equal(limiaresDe("crianca", "x").critico, 40);
  // normalizacoes
  assert.equal(normalizarTemperatura("37"), 37);
  assert.equal(classificar({ tipo: "crianca", temperaturaC: 36, presenca: true, minutosPresenca: -5 }).minutosPresenca, 0);
  assert.equal(classificar({ tipo: "crianca", temperaturaC: 36, presenca: false, minutosPresenca: 99 }).minutosPresenca, 0);
  // histerese: anterior desconhecido, atencao segurada, margem invalida
  assert.equal(estadoComHisterese("lixo", { tipo: "crianca", temperaturaC: 36, presenca: true }).estado, "perigo");
  assert.equal(estadoComHisterese("atencao", { tipo: "crianca", temperaturaC: 29, presenca: true }).estado, "atencao");
  assert.equal(estadoComHisterese("critico", { tipo: "crianca", temperaturaC: 39, presenca: true }, "x").estado, "critico");
  assert.equal(estadoComHisterese("cabine-quente-vazia", { tipo: "pet", temperaturaC: 28, presenca: false }).estado, "seguro");
  // bandas limites
  assert.equal(bandaSupervisao("x"), "falha");
  assert.equal(bandaSupervisao(-10), "falha");
  assert.equal(bandaSupervisao(9999), "falha");
  assert.equal(temperaturaDeAdc("x"), null);
  // janela invalida e amostras nao lista
  assert.equal(mediaMaximaJanela("x", 10), 0);
  assert.ok(mediaMaximaJanela([30, 40], 0) >= 30);
  assert.ok(mediaMaximaJanela([30, 40], 999) >= 30);
  // validar ocupante ramos
  assert.equal(validarOcupante(null).ok, false);
  assert.equal(validarOcupante({ nome: "a".repeat(61), tipo: "crianca", temperaturaC: 30, minutosPresenca: 1 }).ok, false);
  assert.equal(validarOcupante({ nome: "Ana", tipo: "crianca", temperaturaC: "x", minutosPresenca: 1 }).ok, false);
  assert.equal(validarOcupante({ nome: "Ana", tipo: "crianca", temperaturaC: 30, minutosPresenca: 9999 }).ok, false);
  assert.equal(validarOcupante({ nome: "Ana", tipo: "crianca", temperaturaC: 30, minutosPresenca: 1, limiarCritico: "" }).ok, true);
  assert.equal(validarOcupante({ nome: "Ana", tipo: "crianca", temperaturaC: 30, minutosPresenca: 1, limiarCritico: 40 }).ok, true);
  // resumo todos estados
  const r = resumirOcupantes([
    { tipo: "crianca", temperaturaC: 32, presenca: true },
    { tipo: "crianca", temperaturaC: 37, presenca: true },
  ]);
  assert.equal(r.atencao, 1); assert.equal(r.perigo, 1);
  // resposta ramos
  assert.equal(validarResposta(null).ok, false);
  assert.equal(validarResposta({ quando: "2026-12-31T15:00:00Z", acoes: ["retirou-ocupante"], temperaturaPico: 200, minutosPresenca: 1 }).ok, false);
  assert.equal(validarResposta({ quando: "2026-12-31T15:00:00Z", acoes: ["retirou-ocupante"], temperaturaPico: 40, minutosPresenca: -1 }).ok, false);
  // csv vazio e relatorio com registros
  assert.match(respostasParaCsv(null), /quando;ocupante/);
  assert.match(respostasParaCsv([{ quando: "x", ocupanteNome: 'a;b"c', tipo: "pet", acoes: null, temperaturaPico: 40, minutosPresenca: 2 }]), /"a;b""c"/);
  const rel = gerarRelatorioTexto(null, [{ quando: "2026-12-31", ocupanteNome: "Ana", tipo: "crianca", acoes: ["retirou-ocupante"], temperaturaPico: 42, minutosPresenca: 6 }], "2026-12-31");
  assert.match(rel, /Respostas registradas: 1/);
  assert.match(gerarRelatorioTexto([], null, "2026-12-31"), /Respostas registradas: 0/);
});
