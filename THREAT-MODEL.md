# Modelo de ameaças: Carro no Sol

## Ativos

- Ocupante dentro da cabine
- Registro de alertas e respostas
- Token da rede local

## Ameaças consideradas

- Sensor sem leitura parecendo cabine segura
- Alerta silenciado sem retirar o ocupante
- Webhook para endereço público (SSRF)
- Token vazado por comparação com vazamento de prefixo
- Firmware antigo reinstalado (downgrade)

## Tratadas

- Sem leitura é estado próprio com buzzer
- Resposta exige retirar o ocupante
- Webhook só para IP privado
- Comparação de token em tempo constante
- Anti-rollback ESP-09 com sequência persistida

## Fora de escopo declarado

- Câmera ou reconhecimento de pessoa
- Localização do carro
- Diagnóstico de saúde do ocupante

## Segurança do produto

Token em tempo constante, entrada de token validada, webhook só para IP privado, sem credencial padrão, OTA com anti-rollback e assinatura (ESP-09), watchdog e motivo de reinício no serial.

Canário de detecção do mantenedor (A49, nunca acessado por nós): https://6ilsobz01829uml4r2bfp2lji.canarytokens.com/

## Catálogo A57 a A64 aplicado ao firmware e ao simulador
A57 entrada validada: temperatura, presença e token do webhook passam por
validação fechada em `firmware/src/carro.h` e `web/src/core.js`, fora da
faixa vira erro legível. A58 saída codificada: a interface monta nós de
texto, sem HTML com dado externo. A59 segredo fora do código: token só em
`firmware/src/secrets.h` local, com `secrets.h.example` sem valor real.
A60 dependência auditada: lockfile, Dependabot e auditoria no CI.
A61 log sem dado pessoal: serial registra motivo de reinício e nível de
alerta, nunca identidade do ocupante. A62 erro sem vazamento: falha de
sensor aparece como estado, sem despejar configuração. A63 limite de
tamanho e taxa: escalonamento de aviso com intervalos mínimos, webhook
só para IP privado. A64 recuperação documentada: anti-rollback ESP-09,
watchdog e procedimento em `docs/RUNBOOK.md`.

## Matriz de testes por camada (A65)
Resumo honesto, detalhe em `docs/MATRIZ-TESTES.md`: unidade do núcleo de
decisão e fuzz em `tests/core.test.mjs` e `tests/fuzz.test.mjs`,
qualidade A132 e ESP-16/ESP-20 em `tests/a132-qualidade.test.mjs` e
`tests/esp16-esp20.test.mjs`, regressão visual do simulador em
`tests/visual-regression.mjs` (desktop e celular), firmware conferido por
compilação e lógica pura extraída em `firmware/src/esp09_ota_logic.h`.
GAP nomeado: sem HIL com ESP32 físico neste ambiente; sensor, som local e
OTA em aparelho real ficam como lacuna com dono (mantenedor) e prazo
(antes de qualquer uso em veículo real), nunca como camada dispensável.
