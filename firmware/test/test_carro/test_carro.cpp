#include <unity.h>

#include "carro.h"

using carro::Banda;
using carro::Estado;
using carro::Leitura;
using carro::Ocupante;

static Leitura leitura(int temp, int minutos, bool presenca, bool ok = true) {
  return Leitura{static_cast<uint8_t>(temp), static_cast<uint16_t>(minutos),
                 presenca, ok};
}

void test_limiares_crianca() {
  const auto l = carro::limiaresDe(Ocupante::Crianca);
  TEST_ASSERT_EQUAL_UINT8(30, l.atencao);
  TEST_ASSERT_EQUAL_UINT8(35, l.perigo);
  TEST_ASSERT_EQUAL_UINT8(40, l.critico);
  const auto adulto = carro::limiaresDe(Ocupante::Adulto);
  TEST_ASSERT_TRUE(adulto.critico > l.critico);
}

void test_seguro_e_vazia_quente() {
  TEST_ASSERT_EQUAL(Estado::Seguro,
                    carro::classificar(Ocupante::Crianca, leitura(26, 2, true)));
  TEST_ASSERT_EQUAL(Estado::CabineQuenteVazia,
                    carro::classificar(Ocupante::Pet, leitura(45, 0, false)));
  TEST_ASSERT_EQUAL(Estado::Seguro,
                    carro::classificar(Ocupante::Pet, leitura(28, 0, false)));
}

void test_atencao_perigo_critico() {
  TEST_ASSERT_EQUAL(Estado::Atencao,
                    carro::classificar(Ocupante::Crianca, leitura(30, 1, true)));
  TEST_ASSERT_EQUAL(Estado::Perigo,
                    carro::classificar(Ocupante::Crianca, leitura(35, 1, true)));
  TEST_ASSERT_EQUAL(Estado::Critico,
                    carro::classificar(Ocupante::Crianca, leitura(40, 1, true)));
  // Tempo de exposicao encurta: perigo sustentado vira critico.
  TEST_ASSERT_EQUAL(Estado::Critico,
                    carro::classificar(Ocupante::Crianca, leitura(36, 5, true)));
}

void test_mesma_cabine_ocupantes_diferentes() {
  TEST_ASSERT_EQUAL(Estado::Critico,
                    carro::classificar(Ocupante::Crianca, leitura(41, 1, true)));
  TEST_ASSERT_EQUAL(Estado::Perigo,
                    carro::classificar(Ocupante::Adulto, leitura(41, 1, true)));
}

void test_sem_leitura_nunca_seguro() {
  TEST_ASSERT_EQUAL(Estado::SemLeitura,
                    carro::classificar(Ocupante::Crianca, leitura(0, 0, false, false)));
  TEST_ASSERT_EQUAL(Estado::SemLeitura,
                    carro::classificar(Ocupante::Crianca, leitura(50, 9, true, false)));
}

void test_limiar_proprio() {
  const auto l = carro::limiaresComCriticoProprio(Ocupante::Crianca, 45);
  TEST_ASSERT_EQUAL_UINT8(35, l.atencao);
  TEST_ASSERT_EQUAL_UINT8(40, l.perigo);
  TEST_ASSERT_EQUAL_UINT8(45, l.critico);
  TEST_ASSERT_EQUAL_UINT8(40, carro::limiaresComCriticoProprio(Ocupante::Crianca, 20).critico);
}

void test_histerese() {
  const auto l = carro::limiaresDe(Ocupante::Crianca);
  TEST_ASSERT_EQUAL(Estado::Perigo,
                    carro::estadoComHisterese(Estado::Perigo, l, leitura(34, 1, true)));
  TEST_ASSERT_EQUAL(Estado::Atencao,
                    carro::estadoComHisterese(Estado::Perigo, l, leitura(32, 1, true)));
  TEST_ASSERT_EQUAL(Estado::Critico,
                    carro::estadoComHisterese(Estado::Seguro, l, leitura(45, 1, true)));
  TEST_ASSERT_EQUAL(Estado::SemLeitura,
                    carro::estadoComHisterese(Estado::Perigo, l, leitura(0, 0, false, false)));
}

void test_bandas_e_temperatura_adc() {
  TEST_ASSERT_EQUAL(Banda::Falha, carro::bandaSupervisao(300));
  TEST_ASSERT_EQUAL(Banda::Ok, carro::bandaSupervisao(301));
  TEST_ASSERT_EQUAL(Banda::Ok, carro::bandaSupervisao(3300));
  TEST_ASSERT_EQUAL(Banda::Falha, carro::bandaSupervisao(3301));
  TEST_ASSERT_EQUAL_INT(0, carro::temperaturaDeAdc(3300) == 60 ? 0 : 1);
  TEST_ASSERT_EQUAL_INT(30, carro::temperaturaDeAdc(1800));
  TEST_ASSERT_EQUAL_INT(-1, carro::temperaturaDeAdc(100));
}

void test_nomes_e_severidade() {
  TEST_ASSERT_EQUAL_STRING("seguro", carro::nomeEstado(Estado::Seguro));
  TEST_ASSERT_EQUAL_STRING("critico", carro::nomeEstado(Estado::Critico));
  TEST_ASSERT_EQUAL_STRING("sem-leitura", carro::nomeEstado(Estado::SemLeitura));
  TEST_ASSERT_EQUAL_UINT8(0, carro::severidade(Estado::Seguro));
  TEST_ASSERT_EQUAL_UINT8(3, carro::severidade(Estado::Critico));
  TEST_ASSERT_EQUAL_UINT8(2, carro::severidade(Estado::SemLeitura));
}

void test_relogio_com_volta() {
  TEST_ASSERT_EQUAL_UINT32(20, carro::decorridoMs(0xFFFFFFF6u, 10u));
  TEST_ASSERT_EQUAL_UINT32(500, carro::decorridoMs(1000, 1500));
}

void test_token() {
  TEST_ASSERT_TRUE(carro::tokenConfere("token-longo-de-teste-123",
                                       "token-longo-de-teste-123"));
  TEST_ASSERT_FALSE(carro::tokenConfere("token-longo-de-teste-123",
                                        "token-longo-de-teste-124"));
  TEST_ASSERT_FALSE(carro::tokenConfere("curto", "curto"));
  TEST_ASSERT_FALSE(carro::tokenConfere(nullptr, "token-longo-de-teste-123"));
}

void test_entrada_token_malformada() {
  TEST_ASSERT_TRUE(carro::entradaTokenValida("token-longo-de-teste-123"));
  TEST_ASSERT_FALSE(carro::entradaTokenValida(nullptr));
  TEST_ASSERT_FALSE(carro::entradaTokenValida(""));
  TEST_ASSERT_FALSE(carro::entradaTokenValida("curto-demais-15"));
  TEST_ASSERT_FALSE(carro::entradaTokenValida("token com espaco aqui"));
  char gigante[300];
  for (int i = 0; i < 299; i++) gigante[i] = 'a';
  gigante[299] = '\0';
  TEST_ASSERT_FALSE(carro::entradaTokenValida(gigante));
  TEST_ASSERT_FALSE(carro::tokenConfere("token-longo-de-teste-123", gigante));
}

void test_url_local() {
  TEST_ASSERT_TRUE(carro::urlLocalSegura("http://192.168.1.50:8080/carro"));
  TEST_ASSERT_TRUE(carro::urlLocalSegura("http://10.0.0.8/hook"));
  TEST_ASSERT_FALSE(carro::urlLocalSegura("http://8.8.8.8/hook"));
  TEST_ASSERT_FALSE(carro::urlLocalSegura("https://192.168.1.50/hook"));
  TEST_ASSERT_FALSE(carro::urlLocalSegura("http://evil.example.com/hook"));
  TEST_ASSERT_FALSE(carro::urlLocalSegura(nullptr));
  TEST_ASSERT_FALSE(carro::ipv4Privado(172, 32, 0, 1));
}

int main(int, char**) {
  UNITY_BEGIN();
  RUN_TEST(test_limiares_crianca);
  RUN_TEST(test_seguro_e_vazia_quente);
  RUN_TEST(test_atencao_perigo_critico);
  RUN_TEST(test_mesma_cabine_ocupantes_diferentes);
  RUN_TEST(test_sem_leitura_nunca_seguro);
  RUN_TEST(test_limiar_proprio);
  RUN_TEST(test_histerese);
  RUN_TEST(test_bandas_e_temperatura_adc);
  RUN_TEST(test_nomes_e_severidade);
  RUN_TEST(test_relogio_com_volta);
  RUN_TEST(test_token);
  RUN_TEST(test_entrada_token_malformada);
  RUN_TEST(test_url_local);
  return UNITY_END();
}
