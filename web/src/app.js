import {
  bandaSupervisao, classificar, formatarTemperatura, gerarRelatorioTexto,
  respostasParaCsv, resumirOcupantes, rotuloOcupante,
  temperaturaDeAdc, validarOcupante, validarResposta,
} from "./core.js";
import { CENARIOS, CONTEXTO_INMET, LEITURA_DO_ALERTA } from "./dados.js";

const $ = (id) => document.getElementById(id);
const CHAVE_BENS = "carro-no-sol:ocupantes";
const CHAVE_RESPOSTAS = "carro-no-sol:respostas";

function lerLocal(chave, padrao) {
  try {
    const bruto = localStorage.getItem(chave);
    const valor = bruto ? JSON.parse(bruto) : padrao;
    return Array.isArray(valor) ? valor : padrao;
  } catch {
    return padrao;
  }
}
function gravarLocal(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* navegador sem armazenamento: segue em memoria */ }
}

let bens = lerLocal(CHAVE_BENS, [
  { nome: "Criança no banco de trás", tipo: "crianca", temperaturaC: 37, presenca: true, minutosPresenca: 4, leituraOk: true },
  { nome: "Cachorro no carro", tipo: "pet", temperaturaC: 32, presenca: true, minutosPresenca: 3, leituraOk: true },
  { nome: "Carro vazio no sol", tipo: "outro", temperaturaC: 45, presenca: false, minutosPresenca: 0, leituraOk: true },
]);
let respostas = lerLocal(CHAVE_RESPOSTAS, []);

function bemEmEdicao() {
  const limiarBruto = $("limiar-forte").value.trim();
  return {
    nome: $("nome").value.trim(),
    tipo: $("tipo").value,
    temperaturaC: Number($("amplitude").value),
    presenca: $("chuva").value === "1",
    minutosPresenca: Number($("impactos").value),
    leituraOk: $("leitura").checked,
    ...(limiarBruto === "" ? {} : { limiarCritico: Number(limiarBruto) }),
  };
}

function mostrarErro(id, mensagens) {
  const el = $(id);
  if (!mensagens || mensagens.length === 0) { el.hidden = true; el.textContent = ""; return; }
  el.hidden = false;
  el.textContent = mensagens.join(" ");
}

function intensidadeDaCabine(c) {
  if (c.estado === "critico") return "3";
  if (c.estado === "perigo") return "2";
  if (c.estado === "atencao" || c.estado === "cabine-quente-vazia") return "1";
  return "0";
}

function atualizarResultado() {
  const bem = bemEmEdicao();
  $("amplitude-saida").textContent = formatarTemperatura(bem.temperaturaC);
  $("impactos-saida").textContent = String(bem.minutosPresenca);
  $("chuva-saida").textContent = bem.presenca ? "presença detectada" : "sem presença";
  $("numero-amplitude").textContent = String(Math.round(bem.temperaturaC));
  const c = classificar(bem);
  $("cabine-cena").dataset.intensidade = intensidadeDaCabine(c);
  const estado = $("estado");
  estado.textContent = c.rotulo;
  estado.dataset.estado = c.estado;
  $("acao").textContent = c.acao;
  $("margem").textContent = c.margemAteCritico === null
    ? "Sem leitura não há margem segura: confira os sensores e o carro pessoalmente."
    : (c.margemAteCritico === 0
      ? `A cabine alcançou o limiar crítico de ${formatarTemperatura(c.limiares.critico)} deste ocupante, com presença há ${c.minutosPresenca} min e confiança ${c.confianca}.`
      : `Faltam ${Math.round(c.margemAteCritico)} °C para o limiar crítico de ${formatarTemperatura(c.limiares.critico)} (atenção ${c.limiares.atencao} °C, perigo ${c.limiares.perigo} °C; confiança ${c.confianca}).`);
  $("marca-suspeito").textContent = `atenção ${c.limiares.atencao} °C`;
  $("marca-granizo").textContent = `perigo ${c.limiares.perigo} °C`;
  $("marca-forte").textContent = `crítico ${c.limiares.critico} °C`;
  const regua = $("regua-preenchida");
  regua.style.width = `${Math.min(100, Math.max(0, c.temperaturaC))}%`;
  regua.dataset.estado = c.estado;
  $("regua-marca-forte").textContent = `crítico ${c.limiares.critico} °C`;
  const sinal = $("carimbo");
  $("sinal-texto").textContent = c.rotulo;
  sinal.dataset.estado = c.estado;
  sinal.setAttribute("aria-busy", "false");
}

function renderizarBens() {
  const lista = $("lista-bens");
  lista.replaceChildren();
  const resumo = resumirOcupantes(bens);
  $("resumo").textContent = bens.length === 0
    ? "Nenhum ocupante ainda."
    : `${resumo.total} ocupante(s): ${resumo.seguro} seguro, ${resumo.cabineQuenteVazia} cabine quente vazia, ${resumo.atencao} em atenção, ${resumo.perigo} em perigo, ${resumo.critico} crítico, ${resumo.semLeitura} sem leitura.`;
  $("vazio-bens").hidden = bens.length > 0;
  bens.forEach((bem, indice) => {
    const c = classificar(bem);
    const li = document.createElement("li");
    const nome = document.createElement("strong");
    nome.textContent = bem.nome;
    const detalhe = document.createElement("span");
    detalhe.textContent = `${rotuloOcupante(bem.tipo)}: cabine a ${formatarTemperatura(c.temperaturaC)}, presença ${c.presenca ? `há ${c.minutosPresenca} min` : "não detectada"}`;
    const etiqueta = document.createElement("span");
    etiqueta.className = "etiqueta";
    etiqueta.dataset.estado = c.estado;
    etiqueta.textContent = c.rotulo;
    const remover = document.createElement("button");
    remover.type = "button";
    remover.className = "secundario";
    remover.textContent = "Remover";
    remover.setAttribute("aria-label", `Remover ${bem.nome}`);
    remover.addEventListener("click", () => {
      bens = bens.filter((_, i) => i !== indice);
      gravarLocal(CHAVE_BENS, bens);
      renderizarBens();
    });
    li.append(nome, detalhe, etiqueta, remover);
    lista.append(li);
  });
  const select = $("resp-bem");
  select.replaceChildren();
  bens.forEach((bem, indice) => {
    const opcao = document.createElement("option");
    opcao.value = String(indice);
    opcao.textContent = bem.nome;
    select.append(opcao);
  });
  $("form-resposta").querySelector("button[type=submit]").disabled = bens.length === 0;
}

function renderizarRespostas() {
  const lista = $("lista-respostas");
  lista.replaceChildren();
  $("vazio-resp").hidden = respostas.length > 0;
  for (const registro of [...respostas].reverse()) {
    const li = document.createElement("li");
    const quando = new Date(registro.quando);
    const texto = document.createElement("span");
    texto.textContent = `${quando.toLocaleString("pt-BR")} - ${registro.ocupanteNome} (${rotuloOcupante(registro.tipo)}): ${(registro.acoes ?? []).join(", ")}; pico de ${formatarTemperatura(registro.temperaturaPico)}, ${registro.minutosPresenca ?? 0} min de presença`;
    li.append(texto);
    lista.append(li);
  }
}

function baixar(nomeArquivo, conteudo, tipo) {
  const blob = new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  a.click();
  URL.revokeObjectURL(url);
}

function atualizarCalibracao() {
  const leitura = Number($("leitura-adc").value);
  $("leitura-saida").textContent = String(leitura);
  $("pico-saida").textContent = String(leitura);
  const banda = bandaSupervisao(leitura);
  const temp = temperaturaDeAdc(leitura);
  $("resultado-calibracao").textContent = temp === null
    ? "Leitura fora das bandas: curto ou cabo rompido. Isso é sem leitura, nunca cabine segura."
    : `Leitura ${leitura} no ADC dá cabine a ${formatarTemperatura(temp)} na ligação documentada.`;
  $("resultado-supervisao").textContent = banda === "falha"
    ? `Leitura ${leitura} fora das bandas: confira cabo e sensor antes de confiar.`
    : `Leitura ${leitura} na banda íntegra do sensor de temperatura.`;
}

function renderizarContexto() {
  const caixa = $("contexto-inmet");
  const titulo = document.createElement("h3");
  titulo.textContent = CONTEXTO_INMET.titulo;
  const ul = document.createElement("ul");
  for (const fato of CONTEXTO_INMET.fatos) {
    const li = document.createElement("li");
    li.textContent = fato;
    ul.append(li);
  }
  const fonte = document.createElement("p");
  fonte.className = "fonte";
  const link = document.createElement("a");
  link.href = CONTEXTO_INMET.url;
  link.textContent = "Alertas do INMET";
  fonte.append(
    document.createTextNode(`Fonte: ${CONTEXTO_INMET.fonte}, publicado em 23/12/2026. Contexto datado, válido até 28/02/2027, não é dado em tempo real. `),
    link,
  );
  caixa.append(titulo, ul, fonte);

  const alerta = $("contexto-alerta");
  const tituloAlerta = document.createElement("h3");
  tituloAlerta.textContent = "O que o alerta oficial pede";
  const texto = document.createElement("p");
  texto.textContent = LEITURA_DO_ALERTA.texto;
  const fonteAlerta = document.createElement("p");
  fonteAlerta.className = "fonte";
  const linkInmet = document.createElement("a");
  linkInmet.href = LEITURA_DO_ALERTA.url;
  linkInmet.textContent = "INMET";
  fonteAlerta.append(document.createTextNode("Fonte conferida em 31/12/2026: "), linkInmet, document.createTextNode("."));
  alerta.append(tituloAlerta, texto, fonteAlerta);
}

for (const botao of document.querySelectorAll("[data-cenario]")) {
  botao.addEventListener("click", () => {
    const cenario = CENARIOS.find((c) => c.id === botao.dataset.cenario);
    if (!cenario) return;
    for (const b of document.querySelectorAll("[data-cenario]")) b.setAttribute("aria-pressed", String(b === botao));
    $("tipo").value = cenario.tipo;
    $("amplitude").value = String(cenario.temperaturaC);
    $("impactos").value = String(cenario.minutosPresenca);
    $("chuva").value = cenario.presenca ? "1" : "0";
    $("leitura").checked = cenario.leituraOk;
    $("resp-pico").value = String(cenario.temperaturaC);
    $("resp-impactos").value = String(cenario.minutosPresenca);
    atualizarResultado();
  });
}
for (const id of ["nome", "tipo", "amplitude", "impactos", "chuva", "limiar-forte", "leitura"]) {
  $(id).addEventListener("input", atualizarResultado);
  $(id).addEventListener("change", atualizarResultado);
}

$("form-bem").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const bem = bemEmEdicao();
  const validacao = validarOcupante(bem);
  mostrarErro("erro-form", validacao.erros);
  if (!validacao.ok) return;
  bens = [...bens, { ...bem, nome: validacao.nome }];
  gravarLocal(CHAVE_BENS, bens);
  renderizarBens();
});

$("limpar-bens").addEventListener("click", () => {
  bens = [];
  gravarLocal(CHAVE_BENS, bens);
  renderizarBens();
});

$("form-resposta").addEventListener("submit", (evento) => {
  evento.preventDefault();
  $("sucesso-resp").hidden = true;
  const indice = Number($("resp-bem").value);
  const bem = bens[indice];
  if (!bem) { mostrarErro("erro-resp", ["Adicione um ocupante antes de registrar a resposta."]); return; }
  const acoes = [...document.querySelectorAll("input[name=acao-resp]:checked")].map((i) => i.value);
  const registro = {
    quando: new Date().toISOString(),
    ocupanteNome: bem.nome,
    tipo: bem.tipo,
    acoes,
    temperaturaPico: Number($("resp-pico").value),
    minutosPresenca: Number($("resp-impactos").value),
  };
  const validacao = validarResposta(registro);
  mostrarErro("erro-resp", validacao.erros);
  if (!validacao.ok) return;
  respostas = [...respostas, registro];
  gravarLocal(CHAVE_RESPOSTAS, respostas);
  renderizarRespostas();
  const sucesso = $("sucesso-resp");
  sucesso.hidden = false;
  sucesso.textContent = `Resposta de ${bem.nome} registrada com pico de ${formatarTemperatura(registro.temperaturaPico)}. Ocupante retirado: o risco da cabine quente foi encerrado.`;
});

$("exportar-csv").addEventListener("click", () => baixar("carro-no-sol-respostas.csv", respostasParaCsv(respostas), "text/csv;charset=utf-8"));
$("exportar-json").addEventListener("click", () => baixar("carro-no-sol.json", JSON.stringify({ bens, respostas }, null, 2) + "\n", "application/json"));
$("exportar-txt").addEventListener("click", () => baixar("carro-no-sol-relatorio.txt", gerarRelatorioTexto(bens, respostas, new Date().toISOString()), "text/plain;charset=utf-8"));
$("limpar-historico").addEventListener("click", () => {
  respostas = [];
  gravarLocal(CHAVE_RESPOSTAS, respostas);
  renderizarRespostas();
});
for (const id of ["leitura-adc"]) $(id).addEventListener("input", atualizarCalibracao);

atualizarResultado();
renderizarBens();
renderizarRespostas();
atualizarCalibracao();
renderizarContexto();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => { /* offline e opcional */ });
}
