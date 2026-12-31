#pragma once
#include <cstdint>
#include <cstddef>

// Nucleo puro do Carro no Sol (sem Arduino): testavel no host.
// Cabine fechada no sol esquenta muito alem da rua. A classificacao
// cruza temperatura da cabine, presenca e minutos de exposicao, com
// limiar por ocupante. Limiares sao valores de projeto ajustaveis,
// nao norma medica. Sem leitura nunca vira cabine segura.
namespace carro {

enum class Estado : uint8_t {
  Seguro = 0,
  CabineQuenteVazia = 1,
  Atencao = 2,
  Perigo = 3,
  Critico = 4,
  SemLeitura = 5,
};

enum class Ocupante : uint8_t {
  Crianca = 0,
  Idoso = 1,
  Pet = 2,
  Adulto = 3,
  Outro = 4,
};

struct Limiares {
  uint8_t atencao;       // graus Celsius
  uint8_t perigo;
  uint8_t critico;
  uint8_t minutosCritico;
};

Limiares limiaresDe(Ocupante ocupante);
// Limiar critico proprio (32 a 55 C): atencao critico-10, perigo
// critico-5. Fora da faixa, devolve o padrao do ocupante.
Limiares limiaresComCriticoProprio(Ocupante ocupante, uint8_t critico);

struct Leitura {
  uint8_t temperaturaC;
  uint16_t minutosPresenca;
  bool presenca;
  bool leituraOk;
};

Estado classificar(Ocupante ocupante, const Leitura& leitura);
Estado classificarComLimiares(const Limiares& limiares, const Leitura& leitura);
const char* nomeEstado(Estado estado);
uint8_t severidade(Estado estado);

// Histerese anti-oscilacao: descer exige a temperatura ficar margem
// abaixo do limiar do estado atual. Subir e imediato.
Estado estadoComHisterese(Estado anterior, const Limiares& limiares,
                          const Leitura& leitura, uint8_t margem = 2);

// Supervisao do sensor de temperatura no ADC de 12 bits, na ligacao
// documentada: 300 = 0 C, 3300 = 60 C. Fora das bandas e curto ou
// cabo rompido: sem leitura, nunca cabine segura.
enum class Banda : uint8_t { Falha = 0, Ok = 1 };
Banda bandaSupervisao(int leituraAdc);
// Temperatura em C; -1 fora das bandas.
int temperaturaDeAdc(int leituraAdc);

// Relogio monotonico com volta de 32 bits (millis do ESP32).
uint32_t decorridoMs(uint32_t inicioMs, uint32_t agoraMs);

// Validacao de entrada de rede (ESP-09, ETSI EN 303 645, provisao
// 5.13): token so e aceito para comparacao com tamanho entre 16 e
// 128 e alfabeto fechado imprimivel sem espaco.
bool entradaTokenValida(const char* recebido);

// Comparacao de token em tempo constante (sem vazamento por prefixo).
bool tokenConfere(const char* esperado, const char* recebido);

// Webhook so para endereco privado/local (anti-SSRF na rede de casa).
bool ipv4Privado(uint8_t a, uint8_t b, uint8_t c, uint8_t d);
bool urlLocalSegura(const char* url);

// Estado persistido minimo (NVS): maior temperatura, alertas, estado.
struct Persistido {
  uint8_t maiorTemperatura = 0;
  uint32_t alertas = 0;
  uint32_t reconhecimentos = 0;
  uint32_t ultimoEstado = 5;
};

}  // namespace carro
