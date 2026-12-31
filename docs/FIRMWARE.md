# Firmware: Carro no Sol

Núcleo puro em `firmware/src/cabine.h/.cpp` (limiares por ocupante,
classificação por temperatura e repetição, histerese, índice de
temperatura do sensor de temperatura, bandas de supervisão e umidade do sensor de
calor, token em tempo constante, webhook só para endereço privado),
testável no host com Unity. `main.cpp` liga sensor de temperatura, placa de calor,
LEDs, buzzer, botão, NVS, watchdog e, com `secrets.h` do dono,
Wi-Fi com página local e webhook privado.

## Comportamento

- Piezo sob a cabine no ADC (GPIO 34): o pico de cada exposição vira
  índice de temperatura de 0 a 100 entre a linha de base e o fundo de
  escala calibrados. Temperatura forte é a subida acima do limiar
  atenção com refratário de 80 ms, contada na janela de 10 segundos
  (20 baldes de 500 ms). A temperatura avaliada é a do último segundo.
- Placa de calor no ADC (GPIO 35) com bandas de supervisão: banda
  baixa é placa molhada, banda média é placa seca com circuito
  íntegro e fora das bandas por mais de 2 segundos é sem leitura,
  nunca cabine seguro. Sem pulso de temperatura com circuito íntegro é
  cabine quieta.
- Classificação a cada 500 ms cruzando temperatura, temperaturas fortes
  da janela e umidade, com histerese de 6 pontos para o alarme não
  piscar entre uma calor e outra.
- Bem protegido, limiar forte próprio e calibração do sensor de temperatura são
  configuráveis no `secrets.h` do dono (TELHA_BEM, TELHA_FORTE,
  TELHA_BASE_ADC, TELHA_FUNDO_ADC). Os padrões são ponto de partida
  declarado e se confirmam na bancada e no primeiro temporal.
- LED por estado, buzzer em calor na cabine (1600 Hz), crítico
  (2200 Hz) e sem leitura (1200 Hz), botão segurado por 0,8 s
  reconhece e silencia por 30 minutos sem apagar a maior temperatura.
- Maior temperatura, alertas e reconhecimentos em NVS; motivo do
  reinício no serial; watchdog de 30 s.
- OTA A/B assinado ECDSA P-256 com anti-rollback e retorno
  automático; o ADR 0001 (sem OTA) foi superado pela resolução
  integral de 2026-12-21. Práticas ESP-09 itemizadas abaixo.

## Práticas ESP-09 itemizadas (2026-12-21)

Sequência monotônica de versão em NVS com anti-rollback sinalizado,
confirmação de saúde da imagem antes de avançar a sequência,
partições A/B versionadas, ferramentas de assinatura e
provisionamento em tools/, e o que exige hardware (secure boot,
flash encryption, HIL) nomeado como aberto em docs/ESPECIALISTAS.md
e docs/PROVISIONAMENTO-ESP09.md, sem fingir o que não foi provado
em bancada física.
