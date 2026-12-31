// Carro no Sol - firmware ESP32.
// Sensor de temperatura dentro da cabine (ADC com banda de
// supervisao: fora da banda e cabo rompido ou curto, sem leitura,
// nunca cabine segura) e sensor de presenca digital. Temperatura,
// presenca e minutos de exposicao sao cruzados com o limiar do
// ocupante: LED por estado, buzzer em perigo, critico e sem leitura
// com escalonamento, botao reconhece e silencia, pagina na rede
// local com token para reconhecer/silenciar e avisar no celular.
// Sem secrets.h: modo offline, sem credencial padrao. OTA desligado
// (docs/FIRMWARE.md).
// Watchdog ligado.
#include <Arduino.h>
#include "esp09_guard.h"
#include "esp09_ota.h"
#include <Preferences.h>
#include <esp_system.h>
#include <esp_task_wdt.h>

#include "carro.h"

#if __has_include("secrets.h")
#include "secrets.h"
#define CARRO_TEM_REDE 1
#include <HTTPClient.h>
#include <WebServer.h>
#include <WiFi.h>
#else
#define CARRO_TEM_REDE 0
#endif

#ifndef CARRO_OCUPANTE
#define CARRO_OCUPANTE 0  // 0 = crianca (ver carro.h)
#endif
#ifndef CARRO_CRITICO
#define CARRO_CRITICO 0  // 0 = limiar padrao do ocupante
#endif


namespace {

constexpr int kPinoTemperaturaAdc = 34;  // sensor de temperatura da cabine
constexpr int kPinoPresenca = 35;    // sensor de presenca digital
constexpr int kPinoBotao = 26;       // botao de reconhecimento, INPUT_PULLUP
constexpr int kPinoLedVerde = 25;
constexpr int kPinoLedAmarelo = 33;
constexpr int kPinoLedVermelho = 32;
constexpr int kPinoBuzzer = 14;
constexpr uint32_t kBaldeMs = 500;   // avaliacao a cada 500 ms
constexpr uint32_t kSilencioMs = 30UL * 60UL * 1000UL;
constexpr uint32_t kFalhaSustentadaMs = 2000;

Preferences prefs;
carro::Persistido persistido;
carro::Estado estadoAtual = carro::Estado::SemLeitura;
carro::Limiares limiares = carro::limiaresComCriticoProprio(
    static_cast<carro::Ocupante>(CARRO_OCUPANTE), CARRO_CRITICO);
uint8_t temperaturaAtual = 0;
uint16_t minutosPresenca = 0;
bool presencaAtual = false;
uint32_t presencaDesdeMs = 0;
uint32_t ultimoBaldeMs = 0;
uint32_t ultimoBipMs = 0;
uint32_t silencioAteMs = 0;
uint32_t falhaDesdeMs = 0;
bool emFalha = true;
bool botaoAnterior = true;
uint32_t botaoDesdeMs = 0;

#if CARRO_TEM_REDE
WebServer servidor(80);
bool redeNoAr = false;
#endif

void salvar() {
  prefs.putUChar("maior", persistido.maiorTemperatura);
  prefs.putUInt("alertas", persistido.alertas);
  prefs.putUInt("reconh", persistido.reconhecimentos);
  prefs.putUInt("estado", persistido.ultimoEstado);
}

void reconhecer(uint32_t agora) {
  persistido.reconhecimentos++;
  silencioAteMs = agora + kSilencioMs;
  salvar();
  Serial.println("alerta reconhecido: buzzer silenciado por 30 min");
}

void aplicarSaidas(uint32_t agora) {
  const uint8_t sev = carro::severidade(estadoAtual);
  digitalWrite(kPinoLedVerde, sev == 0 ? HIGH : LOW);
  digitalWrite(kPinoLedAmarelo, sev == 1 ? HIGH : LOW);
  digitalWrite(kPinoLedVermelho, sev >= 2 ? HIGH : LOW);
  const bool silenciado = silencioAteMs != 0 &&
      static_cast<int32_t>(silencioAteMs - agora) > 0;
  if (sev >= 2 && !silenciado &&
      carro::decorridoMs(ultimoBipMs, agora) >= 5000) {
    ultimoBipMs = agora;
    const int frequencia = estadoAtual == carro::Estado::Critico
        ? 2200
        : (estadoAtual == carro::Estado::SemLeitura ? 1200 : 1600);
    tone(kPinoBuzzer, frequencia, 180);
  }
}

#if CARRO_TEM_REDE
bool autorizado() {
  const String token = servidor.header("X-Carro-Token");
  return carro::tokenConfere(CARRO_TOKEN, token.c_str());
}

String jsonStatus(uint32_t agora) {
  String json = "{";
  json += "\"estado\":\""; json += carro::nomeEstado(estadoAtual); json += "\",";
  json += "\"temperatura_c\":"; json += String(temperaturaAtual); json += ",";
  json += "\"minutos_presenca\":"; json += String(minutosPresenca); json += ",";
  json += "\"presenca\":"; json += presencaAtual ? "true" : "false"; json += ",";
  json += "\"maior_temperatura_c\":"; json += String(persistido.maiorTemperatura); json += ",";
  json += "\"limiar_critico_c\":"; json += String(limiares.critico); json += ",";
  json += "\"alertas\":"; json += String(persistido.alertas); json += ",";
  json += "\"reconhecimentos\":"; json += String(persistido.reconhecimentos);
  json += ",\"uptime_ms\":"; json += String(agora);
  json += "}";
  return json;
}

void enviarWebhookSeConfigurado() {
#ifdef CARRO_WEBHOOK_URL
  if (!carro::urlLocalSegura(CARRO_WEBHOOK_URL)) {
    Serial.println("webhook recusado: endereco nao e privado/local");
    return;
  }
  HTTPClient http;
  http.setTimeout(3000);
  if (http.begin(CARRO_WEBHOOK_URL)) {
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Carro-Token", CARRO_TOKEN);
    http.POST(jsonStatus(millis()));
    http.end();
  }
#endif
}

void iniciarRede() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(CARRO_WIFI_SSID, CARRO_WIFI_SENHA);
  const uint32_t limite = millis() + 20000;
  while (WiFi.status() != WL_CONNECTED &&
         static_cast<int32_t>(limite - millis()) > 0) {
    delay(250);
    esp_task_wdt_reset();
  }
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("sem Wi-Fi: seguindo offline (LED, buzzer, botao)");
    return;
  }
  redeNoAr = true;
  const char* cabecalhos[] = {"X-Carro-Token"};
  servidor.collectHeaders(cabecalhos, 1);
  servidor.on("/status", HTTP_GET, []() {
    servidor.send(200, "application/json", jsonStatus(millis()));
  });
  servidor.on("/", HTTP_GET, []() {
    String html = "<!doctype html><html lang=\"pt-BR\"><meta charset=\"utf-8\">"
                  "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
                  "<title>Carro no Sol</title><h1>Carro no Sol</h1><p>Estado: ";
    html += carro::nomeEstado(estadoAtual);
    html += "</p><p>Temperatura da cabine: ";
    html += String(temperaturaAtual);
    html += " C. Minutos de presenca: ";
    html += String(minutosPresenca);
    html += ". Maior temperatura: ";
    html += String(persistido.maiorTemperatura);
    html += " C.</p><p>Para reconhecer ou silenciar, use POST com o cabecalho X-Carro-Token.</p></html>";
    servidor.send(200, "text/html; charset=utf-8", html);
  });
  servidor.on("/reconhecer", HTTP_POST, []() {
    if (!autorizado()) { servidor.send(401, "application/json", "{\"erro\":\"token\"}"); return; }
    reconhecer(millis());
    servidor.send(200, "application/json", jsonStatus(millis()));
  });
  servidor.on("/silenciar", HTTP_POST, []() {
    if (!autorizado()) { servidor.send(401, "application/json", "{\"erro\":\"token\"}"); return; }
    silencioAteMs = millis() + kSilencioMs;
    servidor.send(200, "application/json", "{\"silenciado_minutos\":30}");
  });
  servidor.onNotFound([]() { servidor.send(404, "application/json", "{\"erro\":\"nao-encontrado\"}"); });
  servidor.begin();
  Serial.print("rede local no ar: http://");
  Serial.println(WiFi.localIP());
}
#endif  // CARRO_TEM_REDE

// Le temperatura e presenca: banda fora do esperado e falha
// sustentada; presenca continua conta minutos de exposicao.
void amostrarSensores(uint32_t agora) {
  const int leituraTemp = analogRead(kPinoTemperaturaAdc);
  if (carro::bandaSupervisao(leituraTemp) == carro::Banda::Falha) {
    if (!emFalha) {
      emFalha = true;
      falhaDesdeMs = agora;
    }
  } else {
    emFalha = false;
    const int temp = carro::temperaturaDeAdc(leituraTemp);
    temperaturaAtual = temp < 0 ? 0 : static_cast<uint8_t>(temp);
  }
  const bool presenca = digitalRead(kPinoPresenca) == HIGH;
  if (presenca && !presencaAtual) presencaDesdeMs = agora;
  presencaAtual = presenca;
  minutosPresenca = presenca
      ? static_cast<uint16_t>(carro::decorridoMs(presencaDesdeMs, agora) / 60000)
      : 0;
}

// A cada 500 ms classifica com histerese. Falha sustentada vira sem
// leitura. Perigo e critico apitam e avisam no celular.
void avaliar(uint32_t agora) {
  const bool leituraOk =
      !(emFalha && carro::decorridoMs(falhaDesdeMs, agora) >= kFalhaSustentadaMs);
  if (leituraOk && temperaturaAtual > persistido.maiorTemperatura) {
    persistido.maiorTemperatura = temperaturaAtual;
    salvar();
  }
  const carro::Leitura leitura{temperaturaAtual, minutosPresenca,
                               presencaAtual, leituraOk};
  const carro::Estado novo =
      carro::estadoComHisterese(estadoAtual, limiares, leitura);
  if (novo != estadoAtual) {
    estadoAtual = novo;
    persistido.ultimoEstado = static_cast<uint32_t>(novo);
    if (carro::severidade(novo) >= 2) persistido.alertas++;
    salvar();
    Serial.print("estado: ");
    Serial.print(carro::nomeEstado(novo));
    Serial.print(" temperatura_c=");
    Serial.print(temperaturaAtual);
    Serial.print(" minutos_presenca=");
    Serial.print(minutosPresenca);
    Serial.print(" presenca=");
    Serial.println(presencaAtual ? 1 : 0);
#if CARRO_TEM_REDE
    if (redeNoAr && carro::severidade(novo) >= 2) enviarWebhookSeConfigurado();
#endif
  }
  aplicarSaidas(agora);
}

}  // namespace

// ESP-09 (2026-12-21): sequencia monotonica de versao persistida em
// NVS (anti-rollback). Downgrade detectado na partida fica registrado
// e sinalizado; a recusa na instalacao exige OTA assinado A/B e
// secure boot em hardware, aberto nomeado em docs/ESPECIALISTAS.md.
// O alerta local nunca e desligado por isto: aparelho de seguranca
// mudo e pior que aparelho em versao antiga sinalizada.
static constexpr uint32_t kFirmwareSeqEsp09 = 2;
static bool g_downgrade_detectado_esp09 = false;
static void VerificarAntiRollbackEsp09() {
  Preferences prefs_esp09;
  prefs_esp09.begin("esp09", false);
  const uint32_t persistida = prefs_esp09.getUInt("fw_seq", 0);
  if (carro::DecidirVersao(kFirmwareSeqEsp09, persistida) ==
      carro::DecisaoVersao::kDowngradeRecusado) {
    g_downgrade_detectado_esp09 = true;
    Serial.println("ESP-09: downgrade recusado, sequencia persistida maior");
  }
  // A sequencia persistida so avanca na confirmacao de saude da
  // imagem (Esp09OtaSaudeTick no loop): imagem nova que nao
  // confirma retorna a anterior sem virar downgrade.
  prefs_esp09.end();
  Serial.printf("ESP-09: sequencia %u, downgrade detectado: %s\n",
                static_cast<unsigned>(kFirmwareSeqEsp09),
                g_downgrade_detectado_esp09 ? "sim" : "nao");
}

void setup() {
  VerificarAntiRollbackEsp09();
  Serial.begin(115200);
  // Motivo do ultimo reinicio (ESP-09): brownout, watchdog e panico
  // ficam visiveis no serial, nunca reinicio silencioso sem causa.
  Serial.print("motivo do reinicio (esp_reset_reason): ");
  Serial.println(static_cast<int>(esp_reset_reason()));
  pinMode(kPinoBotao, INPUT_PULLUP);
  pinMode(kPinoPresenca, INPUT);
  pinMode(kPinoLedVerde, OUTPUT);
  pinMode(kPinoLedAmarelo, OUTPUT);
  pinMode(kPinoLedVermelho, OUTPUT);
  pinMode(kPinoBuzzer, OUTPUT);
  analogReadResolution(12);

  prefs.begin("carro", false);
  persistido.maiorTemperatura = prefs.getUChar("maior", 0);
  persistido.alertas = prefs.getUInt("alertas", 0);
  persistido.reconhecimentos = prefs.getUInt("reconh", 0);
  persistido.ultimoEstado = prefs.getUInt("estado", 5);
  Serial.print("maior temperatura gravada (C): ");
  Serial.println(persistido.maiorTemperatura);

  esp_task_wdt_config_t wdt = {};
  wdt.timeout_ms = 30000;
  wdt.trigger_panic = true;
  esp_task_wdt_init(&wdt);
  esp_task_wdt_add(nullptr);

#if CARRO_TEM_REDE
  iniciarRede();
#else
  Serial.println("modo offline (sem secrets.h): LED, buzzer e botao");
#endif
  ultimoBaldeMs = millis();
  falhaDesdeMs = millis();
}

void loop() {
  carro::ota_aparelho::Esp09OtaSaudeTick(kFirmwareSeqEsp09);
  esp_task_wdt_reset();
  const uint32_t agora = millis();
  amostrarSensores(agora);
  if (carro::decorridoMs(ultimoBaldeMs, agora) >= kBaldeMs) {
    ultimoBaldeMs = agora;
    avaliar(agora);
  }
  const bool botao = digitalRead(kPinoBotao) == LOW;
  if (botao && !botaoAnterior) botaoDesdeMs = agora;
  if (!botao && botaoAnterior && carro::decorridoMs(botaoDesdeMs, agora) >= 800) {
    reconhecer(agora);  // segurar 0,8 s: evita toque acidental
  }
  botaoAnterior = botao;
#if CARRO_TEM_REDE
  if (redeNoAr) servidor.handleClient();
#endif
  delay(2);
}
