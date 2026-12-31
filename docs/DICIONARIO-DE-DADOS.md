# Dicionário de dados: Carro no Sol

| Campo | Significado |
|---|---|
| `temperaturaC` | temperatura da cabine em graus Celsius |
| `presenca` | ocupante detectado pelo sensor |
| `minutosPresenca` | tempo contínuo de exposição |
| `limiares` | atenção, perigo e crítico por ocupante |
| `estado` | seguro, cabine quente vazia, atenção, perigo, crítico ou sem leitura |

## Contrato e camada semântica (ESP)

Contrato de dados: opções fechadas validadas na entrada e na importação. Camada semântica: resultado deriva das regras declaradas, nunca de texto livre. Variação lenta tipo 2: regra nova entra com fonte e data novas. Fato sem fato: conferência sem achado continua registrada.
