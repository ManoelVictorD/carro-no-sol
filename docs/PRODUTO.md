# Produto: Carro no Sol

ESP32 com temperatura e presença na cabine que avisa, com som local e no celular em escalonamento, quando criança, pessoa idosa ou animal fica em carro fechado no sol. Simulador completo sem hardware.

## Dor validada

O INMET emitiu alerta vermelho de onda de calor em 23/12/2026, válido até 28/12 às 18h, com temperaturas 5 °C acima da média por mais de cinco dias; o Rio atingiu o nível Calor 5 pela primeira vez, com previsão de até 40 °C no Natal (INMET e COR-Rio, 23/12/2026). Cabine fechada no sol esquenta muito além da rua.

## Entrega

- Temperatura da cabine, presença e minutos de exposição cruzados com limiar por ocupante (criança, pessoa idosa, animal, adulto).
- Estados seguro, cabine quente vazia, atenção, perigo, crítico e sem leitura, com ação nomeada em cada um.
- Tempo de exposição encurta o prazo: perigo sustentado vira crítico.
- Firmware ESP32 com LED, buzzer em escalonamento, botão de reconhecimento, página local com token e webhook só para endereço privado.
- Histórico de alertas e respostas com exportação CSV, JSON e relatório em texto.
- Simulador sem hardware com cenários prontos e calibração do sensor.

## Limites

Limiares são valores de projeto ajustáveis, não norma médica nem garantia de detecção. Nunca deixe criança, pessoa idosa ou animal sozinho em carro fechado: o aparelho avisa, não substitui quem dirige.

## Critérios de aceite

- Crítico no limiar exato e por tempo de exposição
- Cabine quente vazia não vira crítico nem seguro
- Sem leitura nunca vira seguro
- Firmware e simulador com a mesma regra e testes dos dois lados

## Práticas de produto (ESP-01 a ESP-06)

Árvore de oportunidade: resolver a dor declarada sem coletar dado desnecessário. Classes de Kano: Obrigatória (resultado correto com fonte), Unidimensional (mais conferência, mais confiança), Atrativa (texto e exportação prontos), Indiferente (tema), Reversa (pedir dado sensível, que nunca entra). CD3: atrasar custa a dor repetida. Pré-mortem: se falhar, foi por fonte vencida sem aviso. Hipótese registrada sem amostra: quem confere antes decide melhor.
