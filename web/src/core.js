// Carro no Sol: nucleo de regras (puro, testavel, sem DOM).
// Onda de calor com alerta vermelho do INMET emitido em 23/12/2026 e
// Rio em nivel Calor 5 pela primeira vez, com previsao de ate 40 C no
// Natal (INMET e COR-Rio, 23/12/2026). Cabine fechada no sol esquenta
// muito alem da rua: este nucleo cruza temperatura da cabine, presenca
// e minutos de exposicao, com limiar por ocupante. Limiares sao
// valores de projeto ajustaveis, nao norma medica. Sem leitura nunca
// vira cabine segura. Fontes em dados.js.

export const OCUPANTES = Object.freeze({
  crianca: Object.freeze({ rotulo: "Criança", atencao: 30, perigo: 35, critico: 40, minutosCritico: 5 }),
  idoso: Object.freeze({ rotulo: "Pessoa idosa", atencao: 31, perigo: 36, critico: 41, minutosCritico: 5 }),
  pet: Object.freeze({ rotulo: "Animal de estimação", atencao: 30, perigo: 35, critico: 40, minutosCritico: 5 }),
  adulto: Object.freeze({ rotulo: "Pessoa adulta", atencao: 33, perigo: 38, critico: 43, minutosCritico: 10 }),
  outro: Object.freeze({ rotulo: "Outro ocupante", atencao: 30, perigo: 35, critico: 40, minutosCritico: 5 }),
});

export const TIPOS_OCUPANTE = Object.freeze(Object.keys(OCUPANTES));

export function rotuloOcupante(tipo) {
  return (OCUPANTES[tipo] ?? OCUPANTES.outro).rotulo;
}

function numeroFinito(valor, padrao) {
  const n = typeof valor === "number" ? valor : Number(valor);
  return Number.isFinite(n) ? n : padrao;
}

export function normalizarTemperatura(tempC) {
  const n = numeroFinito(tempC, 0);
  if (n < -20) return -20;
  if (n > 90) return 90;
  return n;
}

export function normalizarMinutos(minutos) {
  const n = numeroFinito(minutos, 0);
  if (n < 0) return 0;
  if (n > 1440) return 1440;
  return Math.trunc(n);
}

export function limiaresDe(tipo, limiarCritico) {
  const padrao = OCUPANTES[tipo] ?? OCUPANTES.outro;
  const critico = numeroFinito(limiarCritico, Number.NaN);
  if (!Number.isFinite(critico) || critico < 32 || critico > 55) {
    return { ...padrao, proprio: false };
  }
  return {
    rotulo: padrao.rotulo,
    atencao: Math.round(critico - 10),
    perigo: Math.round(critico - 5),
    critico,
    minutosCritico: padrao.minutosCritico,
    proprio: true,
  };
}

/**
 * Classifica a cabine para um ocupante.
 * @param {{tipo?:string, temperaturaC:number, presenca?:boolean,
 *          minutosPresenca?:number, leituraOk?:boolean,
 *          limiarCritico?:number}} entrada
 */
export function classificar(entrada) {
  const limiares = limiaresDe(entrada?.tipo, entrada?.limiarCritico);
  const temperaturaC = normalizarTemperatura(entrada?.temperaturaC);
  const presenca = entrada?.presenca === true;
  const minutosPresenca = presenca ? normalizarMinutos(entrada?.minutosPresenca) : 0;
  const margemAteCritico = Math.max(0, limiares.critico - temperaturaC);
  const base = { temperaturaC, presenca, minutosPresenca, limiares };
  if (entrada?.leituraOk === false) {
    return {
      ...base, estado: "sem-leitura",
      rotulo: "Sem leitura dos sensores da cabine",
      acao: "Confira alimentação, sensor de temperatura e sensor de presença. Sem leitura não é cabine segura: confira o carro pessoalmente agora.",
      margemAteCritico: null, confianca: "nenhuma", severidade: 2,
    };
  }
  if (!presenca) {
    if (temperaturaC >= limiares.perigo) {
      return {
        ...base, estado: "cabine-quente-vazia",
        rotulo: "Cabine quente e vazia",
        acao: "Ninguém detectado, mas a cabine já está quente: ventile antes de qualquer pessoa ou animal entrar e nunca deixe ocupante esperando dentro.",
        margemAteCritico, confianca: "alta", severidade: 1,
      };
    }
    return {
      ...base, estado: "seguro",
      rotulo: "Cabine vazia e em temperatura segura",
      acao: "Sem presença e sem calor acumulado. Mantenha o sensor ligado: no sol, a cabine esquenta rápido depois de fechar.",
      margemAteCritico, confianca: "alta", severidade: 0,
    };
  }
  if (temperaturaC >= limiares.critico || minutosPresenca >= limiares.minutosCritico && temperaturaC >= limiares.perigo) {
    return {
      ...base, estado: "critico",
      rotulo: "Crítico: retire o ocupante agora",
      acao: "Abra o carro e retire a pessoa ou o animal imediatamente, leve para sombra e local fresco e procure atendimento se houver mal-estar. Alerta sonoro local e no celular em escalonamento.",
      margemAteCritico: 0, confianca: "alta", severidade: 3,
    };
  }
  if (temperaturaC >= limiares.perigo) {
    return {
      ...base, estado: "perigo",
      rotulo: "Perigo: ocupante em cabine quente",
      acao: "Volte ao carro agora, abra as portas e retire o ocupante. Cada minuto fechado no sol sobe a temperatura da cabine.",
      margemAteCritico, confianca: "alta", severidade: 2,
    };
  }
  if (temperaturaC >= limiares.atencao) {
    return {
      ...base, estado: "atencao",
      rotulo: "Atenção: cabine esquentando com ocupante",
      acao: "Não deixe o ocupante esperando: ligue o ar, abra os vidros ou retire do carro. Acompanhe a subida minuto a minuto.",
      margemAteCritico, confianca: "alta", severidade: 1,
    };
  }
  return {
    ...base, estado: "seguro",
    rotulo: "Ocupante em temperatura segura",
    acao: "Temperatura dentro do limiar do ocupante. Mesmo assim, nunca deixe criança, pessoa idosa ou animal sozinho em carro fechado.",
    margemAteCritico, confianca: "alta", severidade: 0,
  };
}

const ORDEM_ESTADO = Object.freeze({
  seguro: 0, "cabine-quente-vazia": 1, atencao: 2, perigo: 3, critico: 4,
});

export function estadoComHisterese(estadoAnterior, entrada, margem = 2) {
  const atual = classificar(entrada);
  if (atual.estado === "sem-leitura" || !(estadoAnterior in ORDEM_ESTADO)) return atual;
  if (ORDEM_ESTADO[atual.estado] >= ORDEM_ESTADO[estadoAnterior]) return atual;
  if (!["atencao", "perigo", "critico"].includes(estadoAnterior)) return atual;
  const limiarDoAnterior = estadoAnterior === "critico"
    ? atual.limiares.critico
    : estadoAnterior === "perigo" ? atual.limiares.perigo : atual.limiares.atencao;
  const margemOk = Math.max(0, Math.min(10, numeroFinito(margem, 2)));
  if (atual.temperaturaC >= limiarDoAnterior - margemOk && atual.presenca) {
    const forcado = classificar({ ...entrada, temperaturaC: limiarDoAnterior });
    return { ...forcado, temperaturaC: atual.temperaturaC, margemAteCritico: atual.margemAteCritico, seguradoPorHisterese: true };
  }
  return atual;
}

export function formatarTemperatura(tempC) {
  const n = normalizarTemperatura(tempC);
  const texto = Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ",");
  return `${texto} °C`;
}

// Sensor de temperatura no ADC de 12 bits (termistor calibrado):
// 300 = 0 C, 3300 = 60 C na ligacao documentada. Fora das bandas e
// falha de cabo ou curto: sem leitura, nunca cabine segura.
export function bandaSupervisao(leituraAdc) {
  const l = numeroFinito(leituraAdc, Number.NaN);
  if (!Number.isFinite(l)) return "falha";
  const limitado = Math.max(0, Math.min(4095, l));
  if (limitado <= 300) return "falha";
  if (limitado <= 3300) return "ok";
  return "falha";
}

export function temperaturaDeAdc(leituraAdc) {
  const l = numeroFinito(leituraAdc, Number.NaN);
  if (!Number.isFinite(l) || bandaSupervisao(l) === "falha") return null;
  return normalizarTemperatura(((l - 300) / 3000) * 60);
}

export function mediaMaximaJanela(amostras, janelaMinutos = 10) {
  const lista = (Array.isArray(amostras) ? amostras : []).map(normalizarTemperatura);
  if (lista.length === 0) return 0;
  const janela = Math.max(1, Math.min(120, Math.trunc(numeroFinito(janelaMinutos, 10))));
  const largura = Math.min(janela, lista.length);
  let maior = -Infinity;
  for (let i = 0; i + largura <= lista.length; i += 1) {
    const trecho = lista.slice(i, i + largura);
    const media = trecho.reduce((soma, v) => soma + v, 0) / largura;
    if (media > maior) maior = media;
  }
  return maior;
}

export function resumoExposicao(amostras, tipo, limiarCritico) {
  const lista = (Array.isArray(amostras) ? amostras : []).map(normalizarTemperatura);
  const limiares = limiaresDe(tipo, limiarCritico);
  return {
    amostras: lista.length,
    temperaturaMaxima: lista.length ? Math.max(...lista) : 0,
    media10minMaxima: mediaMaximaJanela(lista, 10),
    minutosAcimaAtencao: lista.filter((v) => v >= limiares.atencao).length,
    minutosAcimaPerigo: lista.filter((v) => v >= limiares.perigo).length,
    minutosAcimaCritico: lista.filter((v) => v >= limiares.critico).length,
    limiares,
  };
}

export function validarOcupante(ocupante) {
  const erros = [];
  const nome = typeof ocupante?.nome === "string" ? ocupante.nome.trim() : "";
  if (nome.length < 2) erros.push("Dê um nome ao ocupante monitorado (pelo menos 2 letras).");
  if (nome.length > 60) erros.push("Nome com no máximo 60 caracteres.");
  if (!TIPOS_OCUPANTE.includes(ocupante?.tipo)) erros.push("Escolha um tipo de ocupante válido.");
  const temp = numeroFinito(ocupante?.temperaturaC, Number.NaN);
  if (!Number.isFinite(temp) || temp < -20 || temp > 90) erros.push("Temperatura da cabine entre -20 °C e 90 °C.");
  const minutos = numeroFinito(ocupante?.minutosPresenca, Number.NaN);
  if (!Number.isFinite(minutos) || minutos < 0 || minutos > 1440) erros.push("Minutos de presença entre 0 e 1440.");
  const critico = ocupante?.limiarCritico;
  if (critico !== undefined && critico !== null && critico !== "") {
    const c = numeroFinito(critico, Number.NaN);
    if (!Number.isFinite(c) || c < 32 || c > 55) erros.push("Limiar crítico próprio entre 32 °C e 55 °C, ou deixe vazio.");
  }
  return { ok: erros.length === 0, erros, nome };
}

export function resumirOcupantes(ocupantes) {
  const lista = Array.isArray(ocupantes) ? ocupantes : [];
  const resumo = {
    total: lista.length, seguro: 0, cabineQuenteVazia: 0, atencao: 0,
    perigo: 0, critico: 0, semLeitura: 0, piorSeveridade: 0,
  };
  for (const ocupante of lista) {
    const c = classificar(ocupante);
    if (c.estado === "seguro") resumo.seguro += 1;
    else if (c.estado === "cabine-quente-vazia") resumo.cabineQuenteVazia += 1;
    else if (c.estado === "atencao") resumo.atencao += 1;
    else if (c.estado === "perigo") resumo.perigo += 1;
    else if (c.estado === "critico") resumo.critico += 1;
    else resumo.semLeitura += 1;
    resumo.piorSeveridade = Math.max(resumo.piorSeveridade, c.severidade);
  }
  return resumo;
}

export const ACOES_RESPOSTA = Object.freeze([
  "retirou-ocupante",
  "abriu-e-ventilou",
  "levou-para-sombra",
  "procurou-atendimento",
]);

export function validarResposta(registro) {
  const erros = [];
  const acoes = Array.isArray(registro?.acoes) ? registro.acoes : [];
  if (acoes.length === 0) erros.push("Marque pelo menos uma ação feita na resposta ao alerta.");
  for (const acao of acoes) {
    if (!ACOES_RESPOSTA.includes(acao)) erros.push(`Ação desconhecida: ${String(acao)}`);
  }
  if (!acoes.includes("retirou-ocupante")) {
    erros.push("Retirar o ocupante é obrigatório: ventilar sem tirar a pessoa ou o animal da cabine quente não encerra o risco.");
  }
  const quando = new Date(registro?.quando ?? "");
  if (Number.isNaN(quando.getTime())) erros.push("Data e hora da resposta inválidas.");
  const pico = numeroFinito(registro?.temperaturaPico, Number.NaN);
  if (!Number.isFinite(pico) || pico < -20 || pico > 90) erros.push("Temperatura de pico entre -20 °C e 90 °C.");
  const minutos = numeroFinito(registro?.minutosPresenca, Number.NaN);
  if (!Number.isFinite(minutos) || minutos < 0 || minutos > 1440) erros.push("Minutos de presença entre 0 e 1440.");
  return { ok: erros.length === 0, erros };
}

function escaparCsv(valor) {
  const texto = String(valor ?? "");
  const seguro = /^[=+\-@]/.test(texto) ? `'${texto}` : texto;
  return /[",\n;]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro;
}

export function respostasParaCsv(registros) {
  const linhas = ["quando;ocupante;tipo;acoes;temperatura_pico_c;minutos_presenca"];
  for (const r of Array.isArray(registros) ? registros : []) {
    linhas.push([
      escaparCsv(r.quando), escaparCsv(r.ocupanteNome), escaparCsv(rotuloOcupante(r.tipo)),
      escaparCsv((r.acoes ?? []).join("+")), escaparCsv(normalizarTemperatura(r.temperaturaPico)),
      escaparCsv(normalizarMinutos(r.minutosPresenca)),
    ].join(";"));
  }
  return linhas.join("\n") + "\n";
}

export function gerarRelatorioTexto(ocupantes, registros, geradoEmIso) {
  const resumo = resumirOcupantes(ocupantes);
  const linhas = [
    "Carro no Sol: relatório da cabine",
    `Gerado em: ${geradoEmIso}`,
    `Ocupantes monitorados: ${resumo.total} (seguro ${resumo.seguro}, cabine quente vazia ${resumo.cabineQuenteVazia}, atenção ${resumo.atencao}, perigo ${resumo.perigo}, crítico ${resumo.critico}, sem leitura ${resumo.semLeitura})`,
    "", "Ocupantes:",
  ];
  for (const ocupante of Array.isArray(ocupantes) ? ocupantes : []) {
    const c = classificar(ocupante);
    linhas.push(`- ${ocupante.nome} (${rotuloOcupante(ocupante.tipo)}): ${c.rotulo}; cabine a ${formatarTemperatura(c.temperaturaC)}, presença ${c.presenca ? `há ${c.minutosPresenca} min` : "não detectada"}. ${c.acao}`);
  }
  linhas.push("", `Respostas registradas: ${(registros ?? []).length}`);
  for (const r of registros ?? []) {
    linhas.push(`- ${r.quando} ${r.ocupanteNome}: ${(r.acoes ?? []).join(", ")} (pico de ${formatarTemperatura(r.temperaturaPico)}, ${normalizarMinutos(r.minutosPresenca)} min de presença)`);
  }
  linhas.push("", "Simulador sem hardware: os valores acima são os informados na tela, não medição em tempo real. Limiares padrão são valores de projeto ajustáveis, não norma médica nem garantia de detecção.");
  return linhas.join("\n") + "\n";
}

export function dadoVencido(validoAteIso, hojeIso) {
  const validade = Date.parse(`${validoAteIso}T23:59:59Z`);
  const hoje = Date.parse(hojeIso);
  if (!Number.isFinite(validade) || !Number.isFinite(hoje)) return true;
  return hoje > validade;
}
