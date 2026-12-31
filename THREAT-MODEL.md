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
