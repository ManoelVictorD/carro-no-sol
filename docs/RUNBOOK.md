# Carro no Sol: quando a calor bate

Onda de calor cobre milhares de municípios no alerta oficial; o calor na cabine
que amassa o carro é o que bate neste cabine, agora. O aparelho é um
ESP32 com sensor de temperatura sob a cabine e sensor de calor ao lado:
temperatura da exposição cruzada com repetição de temperaturas fortes separa
calor grossa de calor, e o aviso precisa sair no começo da queda, a
tempo de retirar o ocupante e cobrir a ocupante. Temperatura forte
isolado não vira alerta, porque galho e bola também batem.

## Diagnóstico no cabine e na bancada

Alerta em calor comum, sem calor: limiar de temperatura baixo demais
para aquela cabine ou sensor mal colado vibrando com a água. Confira a
maior temperatura guardada na NVS e os contadores antes de ajustar; o
núcleo em `firmware/src/cabine.cpp` avalia temperaturas da janela de 10
segundos a cada 500 ms, com histerese de 6 pontos. Silêncio durante
calor na cabine de verdade é o defeito oposto: sensor descolado, cabo
rompido ou alimentação caída. Sem leitura, o comportamento correto é
alertar a falha, nunca fingir céu limpo. A ligação física está em
`docs/ligacao.md` e o provisionamento em
`docs/PROVISIONAMENTO-ESP09.md`.

Token de rede fora do formato é recusado antes da comparação, por
tamanho e alfabeto fechado: recusa de reconhecer ou silenciar sem
token válido é a trava de segurança operando, não defeito. Sem Wi-Fi,
o aviso local segue offline, porque calor na cabine não espera roteador.

## Simulador e paridade

A página pública simula o mesmo núcleo que roda no aparelho. Se o
simulador classifica como calor na cabine o que o firmware chama de calor, a
paridade quebrou: `npm test` exercita a lógica compartilhada e
`pio test -e native` roda os testes Unity do núcleo em host. Subida
com divergência entre os dois lados está proibida neste projeto.

## Gravar, subir e voltar

Firmware novo: `pio run -e esp32dev` compila,
`pio run -e esp32dev -t upload` grava por cabo. A sequência de versão
persistida recusa imagem mais antiga pelo anti-rollback de
`firmware/src/esp09_guard.h`; voltar significa gravar a imagem
anterior aceita ou publicar correção com sequência maior, jamais
forçar downgrade. A NVS mantém maior temperatura e contadores entre
gravações, e é esse histórico que permite julgar se o ajuste de
limiar melhorou. Simulador: merge na main, `pages.yml` republica, e a
conferência é rodar os cenários de calor forte e de calor na tela.
Rollback da página é reverter o commit; do aparelho, o caminho por
cabo acima, detalhado em `docs/ROLLBACK.md`.

## Saúde acompanhada

Aparelho: watchdog de 30 segundos, avaliação contínua e alerta local
sem depender de rede, conforme `docs/SLO.md`. Página: `uptime.yml`
horário com orçamento de erro de 1% ao mês. Contexto de alerta com
frescor vencido reprova o CI até atualizar a fonte ou retirar o
texto, para o painel não prometer cobertura que não tem.

## Escalação: quem chamar quando a calor cai

Responsável: Manoel Victor Duarte. Relato de campo que ajuda traz
tipo de cabine, posição do sensor, maior temperatura registrada e o que
caiu de verdade no cabine. Sem esses quatro itens, ajuste de limiar
é adivinhação. Segurança do aparelho pelo canal privado do
`SECURITY.md`.
