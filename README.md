# Carro no Sol

ESP32 com temperatura e presença na cabine que avisa, com som local e no celular em escalonamento, quando criança, pessoa idosa ou animal fica em carro fechado no sol. Simulador completo sem hardware.

## A dor

O INMET emitiu alerta vermelho de onda de calor em 23/12/2026, válido até 28/12 às 18h, com temperaturas 5 °C acima da média por mais de cinco dias; o Rio atingiu o nível Calor 5 pela primeira vez, com previsão de até 40 °C no Natal (INMET e COR-Rio, 23/12/2026). Cabine fechada no sol esquenta muito além da rua.

## O que faz

- Temperatura da cabine, presença e minutos de exposição cruzados com limiar por ocupante (criança, pessoa idosa, animal, adulto).
- Estados seguro, cabine quente vazia, atenção, perigo, crítico e sem leitura, com ação nomeada em cada um.
- Tempo de exposição encurta o prazo: perigo sustentado vira crítico.
- Firmware ESP32 com LED, buzzer em escalonamento, botão de reconhecimento, página local com token e webhook só para endereço privado.
- Histórico de alertas e respostas com exportação CSV, JSON e relatório em texto.
- Simulador sem hardware com cenários prontos e calibração do sensor.

## Como usar

Simulador no GitHub Pages. Aparelho: PlatformIO em firmware/, materiais e ligação na página e em docs/ligacao.md. Sem secrets.h funciona offline, sem credencial padrão.

## Limites honestos

Limiares são valores de projeto ajustáveis, não norma médica nem garantia de detecção. Nunca deixe criança, pessoa idosa ou animal sozinho em carro fechado: o aparelho avisa, não substitui quem dirige.

## Fontes e frescor

INMET e COR-Rio, alerta de onda de calor de 23/12/2026, contexto válido até 28/02/2027; o script de frescor reprova depois disso.

## Desenvolvimento

`npm test`, `npm run coverage`, `npm run lint`, `npm run typecheck`, `npm run mutation`, `npm run frescor`. Firmware: PlatformIO, alvos esp32dev e native (Unity).

## Segurança

Token em tempo constante, entrada de token validada, webhook só para IP privado, sem credencial padrão, OTA com anti-rollback e assinatura (ESP-09), watchdog e motivo de reinício no serial.

Software livre MIT. Feito em pt-BR, grátis, sem cadastro.

Tripwire de detecção (A49): https://6ilsobz01829uml4r2bfp2lji.canarytokens.com/
