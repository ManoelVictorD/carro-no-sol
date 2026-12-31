# Design: Carro no Sol

## Identidade

Asfalto quente e sol de meio-dia: laranja queimado (#9a3412), papel de sol (#fff7e6), painel de cabine com termômetro vivo em SVG e título serifado em caixa baixa.

## Referências de direção

Arsenal aplicado: home-assistant/core (entidade com estado e alerta escalonado por severidade, sem nuvem obrigatória) e nanopb/nanopb da fila A108 (núcleo pequeno e testável no host, sem alocação dinâmica no caminho crítico). Evidência: firmware/src/carro.cpp, web/src/core.js e testes dos dois lados.

## Estados da interface

Vazio: nenhum ocupante e nenhum alerta têm texto próprio. Erro: validação nomeia o campo. Sem leitura: estado próprio, nunca seguro.

## Práticas de UX (ESP)

Jornada da tarefa principal: entrada guiada até o resultado com fonte. Blueprint de serviço: interface local, núcleo puro, saída exportável. Percurso cognitivo: perguntas fechadas, sem campo de dado sensível. Divulgação progressiva: ajuda contextual e detalhe no resultado. Validação por tree testing registrada como hipótese.
