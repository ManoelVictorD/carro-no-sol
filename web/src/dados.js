// Dados datados com fonte. Sem fingir tempo real: cada fato carrega
// fonte, data e validade. scripts/frescor-dados.py reprova o CI
// quando a validade vence, para o texto ser atualizado ou retirado.
export const CONTEXTO_INMET = Object.freeze({
  titulo: "Onda de calor com alerta vermelho em dezembro de 2026",
  fonte: "Instituto Nacional de Meteorologia (INMET), alerta vermelho de onda de calor, e COR-Rio",
  dataPublicacao: "2026-12-23",
  validoAte: "2027-02-28",
  url: "https://alertas2.inmet.gov.br/",
  fatos: Object.freeze([
    "Em 23/12/2026 o INMET emitiu alerta vermelho de onda de calor, válido até 28/12/2026 às 18h, com temperaturas 5 °C acima da média por mais de cinco dias.",
    "O Rio de Janeiro atingiu o nível Calor 5 pela primeira vez, com previsão de até 40 °C no Natal (INMET e COR-Rio, 23/12/2026).",
    "Cabine fechada estacionada no sol esquenta muito além da temperatura da rua em poucos minutos.",
    "Este projeto mede a cabine por dentro e cruza temperatura, presença e tempo de exposição: o alerta da cidade não diz quem ficou dentro do carro.",
  ]),
});

export const LEITURA_DO_ALERTA = Object.freeze({
  fonte: "INMET e COR-Rio, alerta de onda de calor de 23/12/2026",
  dataConferencia: "2026-12-31",
  validoAte: "2027-06-30",
  url: "https://alertas2.inmet.gov.br/",
  texto:
    "Em onda de calor, a orientação é hidratar, evitar exposição ao sol e nunca deixar criança, pessoa idosa ou animal sozinho em carro fechado, nem por poucos minutos. Este projeto não substitui o cuidado de quem dirige: ele avisa, com som local e no celular em escalonamento, quando temperatura e presença cruzam o limiar do ocupante.",
});

export const CENARIOS = Object.freeze([
  { id: "seguro", nome: "Cabine segura", tipo: "crianca", temperaturaC: 26, presenca: true, minutosPresenca: 2, leituraOk: true },
  { id: "atencao", nome: "Esquentando com criança", tipo: "crianca", temperaturaC: 32, presenca: true, minutosPresenca: 3, leituraOk: true },
  { id: "perigo", nome: "Perigo na cabine", tipo: "crianca", temperaturaC: 37, presenca: true, minutosPresenca: 4, leituraOk: true },
  { id: "critico", nome: "Crítico: retirar agora", tipo: "crianca", temperaturaC: 42, presenca: true, minutosPresenca: 6, leituraOk: true },
  { id: "vazia-quente", nome: "Cabine quente vazia", tipo: "pet", temperaturaC: 45, presenca: false, minutosPresenca: 0, leituraOk: true },
  { id: "sem-leitura", nome: "Sensor sem leitura", tipo: "crianca", temperaturaC: 30, presenca: true, minutosPresenca: 2, leituraOk: false },
]);
