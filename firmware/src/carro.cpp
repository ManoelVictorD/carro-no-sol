#include "carro.h"

#include <cstring>

namespace carro {

Limiares limiaresDe(Ocupante ocupante) {
  switch (ocupante) {
    case Ocupante::Crianca: return {30, 35, 40, 5};
    case Ocupante::Idoso: return {31, 36, 41, 5};
    case Ocupante::Pet: return {30, 35, 40, 5};
    case Ocupante::Adulto: return {33, 38, 43, 10};
    case Ocupante::Outro: return {30, 35, 40, 5};
  }
  return {30, 35, 40, 5};
}

Limiares limiaresComCriticoProprio(Ocupante ocupante, uint8_t critico) {
  if (critico < 32 || critico > 55) return limiaresDe(ocupante);
  return {static_cast<uint8_t>(critico - 10),
          static_cast<uint8_t>(critico - 5),
          critico,
          limiaresDe(ocupante).minutosCritico};
}

Estado classificarComLimiares(const Limiares& limiares, const Leitura& leitura) {
  if (!leitura.leituraOk) return Estado::SemLeitura;
  if (!leitura.presenca) {
    return leitura.temperaturaC >= limiares.perigo
        ? Estado::CabineQuenteVazia : Estado::Seguro;
  }
  if (leitura.temperaturaC >= limiares.critico ||
      (leitura.minutosPresenca >= limiares.minutosCritico &&
       leitura.temperaturaC >= limiares.perigo)) {
    return Estado::Critico;
  }
  if (leitura.temperaturaC >= limiares.perigo) return Estado::Perigo;
  if (leitura.temperaturaC >= limiares.atencao) return Estado::Atencao;
  return Estado::Seguro;
}

Estado classificar(Ocupante ocupante, const Leitura& leitura) {
  return classificarComLimiares(limiaresDe(ocupante), leitura);
}

const char* nomeEstado(Estado estado) {
  switch (estado) {
    case Estado::Seguro: return "seguro";
    case Estado::CabineQuenteVazia: return "cabine-quente-vazia";
    case Estado::Atencao: return "atencao";
    case Estado::Perigo: return "perigo";
    case Estado::Critico: return "critico";
    case Estado::SemLeitura: return "sem-leitura";
  }
  return "sem-leitura";
}

uint8_t severidade(Estado estado) {
  switch (estado) {
    case Estado::Seguro: return 0;
    case Estado::CabineQuenteVazia: return 1;
    case Estado::Atencao: return 1;
    case Estado::Perigo: return 2;
    case Estado::Critico: return 3;
    case Estado::SemLeitura: return 2;
  }
  return 2;
}

Estado estadoComHisterese(Estado anterior, const Limiares& limiares,
                          const Leitura& leitura, uint8_t margem) {
  const Estado atual = classificarComLimiares(limiares, leitura);
  if (atual == Estado::SemLeitura || anterior == Estado::SemLeitura) return atual;
  if (static_cast<uint8_t>(atual) >= static_cast<uint8_t>(anterior)) return atual;
  if (anterior != Estado::Atencao && anterior != Estado::Perigo &&
      anterior != Estado::Critico) {
    return atual;
  }
  uint8_t limiarDoAnterior = limiares.atencao;
  if (anterior == Estado::Critico) limiarDoAnterior = limiares.critico;
  if (anterior == Estado::Perigo) limiarDoAnterior = limiares.perigo;
  const uint8_t margemOk = margem > 10 ? 10 : margem;
  if (leitura.presenca &&
      static_cast<int>(leitura.temperaturaC) + margemOk >= limiarDoAnterior) {
    return anterior;
  }
  return atual;
}

Banda bandaSupervisao(int leituraAdc) {
  const int l = leituraAdc < 0 ? 0 : (leituraAdc > 4095 ? 4095 : leituraAdc);
  if (l <= 300) return Banda::Falha;
  if (l <= 3300) return Banda::Ok;
  return Banda::Falha;
}

int temperaturaDeAdc(int leituraAdc) {
  if (bandaSupervisao(leituraAdc) == Banda::Falha) return -1;
  const int temp = (leituraAdc - 300) * 60 / 3000;
  if (temp < 0) return 0;
  if (temp > 90) return 90;
  return temp;
}

uint32_t decorridoMs(uint32_t inicioMs, uint32_t agoraMs) {
  // Aritmetica modular: correta mesmo com a volta dos 32 bits.
  return agoraMs - inicioMs;
}

bool entradaTokenValida(const char* recebido) {
  if (recebido == nullptr) return false;
  size_t tamanho = 0;
  for (const char* p = recebido; *p != '\0'; p++) {
    const unsigned char c = static_cast<unsigned char>(*p);
    if (c < 33 || c > 126) return false;
    tamanho++;
    if (tamanho > 128) return false;
  }
  return tamanho >= 16;
}

bool tokenConfere(const char* esperado, const char* recebido) {
  if (esperado == nullptr || !entradaTokenValida(recebido)) return false;
  const size_t tamEsperado = std::strlen(esperado);
  const size_t tamRecebido = std::strlen(recebido);
  if (tamEsperado == 0 || tamEsperado < 16) return false;
  uint8_t diferenca = (tamEsperado == tamRecebido) ? 0 : 1;
  const size_t maior = tamEsperado > tamRecebido ? tamEsperado : tamRecebido;
  for (size_t i = 0; i < maior; i++) {
    const char a = i < tamEsperado ? esperado[i] : '\0';
    const char b = i < tamRecebido ? recebido[i] : '\0';
    diferenca |= static_cast<uint8_t>(a ^ b);
  }
  return diferenca == 0;
}

bool ipv4Privado(uint8_t a, uint8_t b, uint8_t /*c*/, uint8_t /*d*/) {
  if (a == 10) return true;
  if (a == 172 && b >= 16 && b <= 31) return true;
  if (a == 192 && b == 168) return true;
  if (a == 127) return true;
  return false;
}

bool urlLocalSegura(const char* url) {
  if (url == nullptr) return false;
  const char* prefixo = "http://";
  if (std::strncmp(url, prefixo, 7) != 0) return false;
  const char* host = url + 7;
  unsigned octetos[4] = {0, 0, 0, 0};
  int parte = 0;
  int digitos = 0;
  for (const char* p = host;; p++) {
    if (*p >= '0' && *p <= '9') {
      octetos[parte] = octetos[parte] * 10 + static_cast<unsigned>(*p - '0');
      if (octetos[parte] > 255) return false;
      digitos++;
    } else if (*p == '.' && digitos > 0 && parte < 3) {
      parte++;
      digitos = 0;
    } else if ((*p == ':' || *p == '/' || *p == '\0') && parte == 3 && digitos > 0) {
      break;
    } else {
      return false;
    }
  }
  return ipv4Privado(static_cast<uint8_t>(octetos[0]), static_cast<uint8_t>(octetos[1]),
                     static_cast<uint8_t>(octetos[2]), static_cast<uint8_t>(octetos[3]));
}

}  // namespace carro
