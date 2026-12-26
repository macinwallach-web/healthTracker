#include <M5Unified.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <time.h>
#include "config.h"

// Biblioteki do odtwarzania mowy (MP3 z internetu - biblioteka ESP8266Audio)
#include "AudioFileSourceHTTPStream.h"
#include "AudioFileSourceBuffer.h"
#include "AudioGeneratorMP3.h"
#include "AudioOutputI2S.h"

// --- Konfiguracja wagi (HX710 / HX711) dla M5Stack Basic (Port A) ---
const int DOUT_PIN = 22;
const int SCK_PIN  = 21;
const float CALIBRATION_FACTOR = 26670.0f;

// --- Progi pomiaru ---
const float TRIGGER_THRESHOLD_KG = 0.010f; // Minimum 10 g wzrostu, żeby rozpocząć pomiar
const float STABILITY_EPS_KG     = 0.002f; // 2 g - próg uznania, że waga przestała rosnąć

// --- Konfiguracja czasu NTP (Polska) ---
const char* NTP_SERVER = "pool.ntp.org";
const char* TZ_INFO    = "CET-1CEST,M3.5.0,M10.5.0/3";

// --- Zmienne globalne ---
long offset = 0;
String g_idToken = "";
unsigned long g_tokenExpiresAtMs = 0;

int cx = 0;
int cy = 0;

// --- Dźwięk powiadomienia (dyskretny, krótki i cichy) ---
void playBeep(int freq = 750, int durationMs = 45, int repeats = 1) {
  for (int i = 0; i < repeats; i++) {
    M5.Speaker.tone(freq, durationMs);
    delay(durationMs + 50);
  }
  M5.Speaker.stop();
}

// --- Czas NTP ---
String getIsoTimestampUTC() {
  struct tm timeinfo;
  if (!getLocalTime(&timeinfo, 1000)) return "";
  time_t now;
  time(&now);
  struct tm* utcTime = gmtime(&now);
  char buf[30];
  strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%SZ", utcTime);
  return String(buf);
}

// --- Parsowanie JSON i Auth Firebase ---
String extractJsonString(const String& json, const String& key) {
  String pattern = "\"" + key + "\"";
  int keyPos = json.indexOf(pattern);
  if (keyPos == -1) return "";
  int colonPos = json.indexOf(':', keyPos + pattern.length());
  if (colonPos == -1) return "";
  int firstQuote = json.indexOf('"', colonPos + 1);
  if (firstQuote == -1) return "";
  int secondQuote = json.indexOf('"', firstQuote + 1);
  if (secondQuote == -1) return "";
  return json.substring(firstQuote + 1, secondQuote);
}

unsigned long extractExpiresInSeconds(const String& json) {
  const String key = "\"expiresIn\"";
  int keyPos = json.indexOf(key);
  if (keyPos == -1) return 3600;
  int colonPos = json.indexOf(':', keyPos + key.length());
  if (colonPos == -1) return 3600;
  int firstQuote = json.indexOf('"', colonPos + 1);
  if (firstQuote == -1) return 3600;
  int secondQuote = json.indexOf('"', firstQuote + 1);
  if (secondQuote == -1) return 3600;
  unsigned long sec = json.substring(firstQuote + 1, secondQuote).toInt();
  return (sec > 0) ? sec : 3600;
}

bool ensureWiFiConnected() {
  if (WiFi.status() == WL_CONNECTED) return true;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 15000) {
    delay(250);
  }
  if (WiFi.status() == WL_CONNECTED) {
    configTzTime(TZ_INFO, NTP_SERVER);
    return true;
  }
  return false;
}

bool signInWithEmailPassword() {
  if (!ensureWiFiConnected()) return false;
  WiFiClientSecure client;
  client.setInsecure();

  String url = "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + String(API_KEY);
  HTTPClient http;
  http.begin(client, url);
  http.addHeader("Content-Type", "application/json");

  String body = "{\"email\":\"" + String(DEVICE_EMAIL) +
                "\",\"password\":\"" + String(DEVICE_PASS) +
                "\",\"returnSecureToken\":true}";

  int httpCode = http.POST(body);
  String resp = http.getString();
  http.end();

  if (httpCode < 200 || httpCode >= 300) return false;
  String token = extractJsonString(resp, "idToken");
  unsigned long expiresSec = extractExpiresInSeconds(resp);
  if (token.length() == 0) return false;

  g_idToken = token;
  g_tokenExpiresAtMs = millis() + ((expiresSec > 60) ? ((expiresSec - 60) * 1000UL) : (expiresSec * 1000UL));
  return true;
}

bool ensureValidIdToken() {
  if (g_idToken.length() > 0 && millis() < g_tokenExpiresAtMs) return true;
  return signInWithEmailPassword();
}

// --- Zapis pojedynczego pomiaru do Firestore ---
bool sendMeasurementToFirestore(float weightKg) {
  if (!ensureWiFiConnected() || !ensureValidIdToken()) return false;

  WiFiClientSecure client;
  client.setInsecure();

  String url = "https://firestore.googleapis.com/v1/projects/" + String(PROJECT_ID) +
               "/databases/(default)/documents/" + String(COLLECTION);

  HTTPClient http;
  http.begin(client, url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", "Bearer " + g_idToken);

  String isoTime = getIsoTimestampUTC();
  int weightG = (int)round(weightKg * 1000.0f);

  String payload = "{\"fields\": {";
  payload += "\"event_type\": {\"stringValue\": \"measurement\"},";
  payload += "\"weight_kg\": {\"doubleValue\": " + String(weightKg, 3) + "},";
  payload += "\"weight_g\": {\"integerValue\": \"" + String(weightG) + "\"}";
  if (isoTime.length() > 0) {
    payload += ",\"recorded_at\": {\"timestampValue\": \"" + isoTime + "\"}";
  }
  payload += "}}";

  int httpCode = http.POST(payload);
  http.end();

  if (httpCode == 401 || httpCode == 403) g_idToken = "";
  return (httpCode >= 200 && httpCode < 300);
}

// --- Odczyt z HX710/HX711 ---
unsigned long readHX710_safe() {
  unsigned long count = 0;
  noInterrupts();
  unsigned long startTime = millis();
  while (digitalRead(DOUT_PIN)) {
    if (millis() - startTime > 20) {
      interrupts();
      return 0;
    }
  }
  for (int i = 0; i < 24; i++) {
    digitalWrite(SCK_PIN, HIGH);
    delayMicroseconds(1);
    count = count << 1;
    digitalWrite(SCK_PIN, LOW);
    delayMicroseconds(1);
    if (digitalRead(DOUT_PIN)) count++;
  }
  digitalWrite(SCK_PIN, HIGH);
  delayMicroseconds(1);
  count ^= 0x800000;
  digitalWrite(SCK_PIN, LOW);
  delayMicroseconds(1);
  interrupts();
  return count;
}

long getStableReading(int samples) {
  long sum = 0;
  int validSamples = 0;
  for (int i = 0; i < samples; i++) {
    unsigned long raw = readHX710_safe();
    if (raw > 0 && raw < 16777215) {
      sum += raw;
      validSamples++;
    }
    delay(10);
  }
  return (validSamples == 0) ? 0 : (sum / validSamples);
}

float readWeightKg() {
  unsigned long raw = readHX710_safe();
  if (raw == 0 || raw >= 16777215) return NAN;
  // Rzutowanie na signed long, żeby uniknąć przepełnienia przy odejmowaniu
  return (float)((long)raw - offset) / CALIBRATION_FACTOR;
}

// Pobiera 3 próbki i zwraca średnią (eliminuje pojedyncze szpilki/zakłócenia)
float readFilteredWeightKg() {
  float sum = 0.0f;
  int ok = 0;
  for (int i = 0; i < 3; i++) {
    float w = readWeightKg();
    if (!isnan(w) && fabs(w) < 50.0f) { // odrzucamy absurdalne wartości > 50 kg
      sum += w;
      ok++;
    }
    delay(15);
  }
  return (ok > 0) ? (sum / ok) : NAN;
}

void drawCenteredScreen(const char* line1, uint16_t col1, const char* line2 = "", uint16_t col2 = WHITE, const char* line3 = "", uint16_t col3 = DARKGREY) {
  M5.Display.fillScreen(BLACK);
  M5.Display.setTextDatum(middle_center);

  M5.Display.setTextColor(col1, BLACK);
  M5.Display.setTextSize(3);
  M5.Display.drawString(line1, cx, cy - 35);

  if (strlen(line2) > 0) {
    M5.Display.setTextColor(col2, BLACK);
    M5.Display.setTextSize(2);
    M5.Display.drawString(line2, cx, cy + 10);
  }

  if (strlen(line3) > 0) {
    M5.Display.setTextColor(col3, BLACK);
    M5.Display.setTextSize(2);
    M5.Display.drawString(line3, cx, cy + 45);
  }
}

void performTare() {
  drawCenteredScreen("TAROWANIE...", YELLOW, "Oproznij wage", WHITE);
  delay(1500);
  offset = getStableReading(20);
  playBeep(700, 40, 1);
}

// --- Kodowanie URL dla TTS ---
String urlEncode(const String& str) {
  String encoded = "";
  for (size_t i = 0; i < str.length(); i++) {
    char c = str[i];
    if (isalnum(c) || c == '-' || c == '_' || c == '.' || c == '~') {
      encoded += c;
    } else if (c == ' ') {
      encoded += "%20";
    } else {
      char buf[4];
      sprintf(buf, "%%%02X", (unsigned char)c);
      encoded += buf;
    }
  }
  return encoded;
}

// --- Odczyt wyniku na głos (Google Translate TTS po polsku dla M5Stack Basic DAC) ---
void speakTextPL(const String& text) {
  if (WiFi.status() != WL_CONNECTED) return;

  M5.Speaker.end();

  String url = "http://translate.google.com/translate_tts?ie=UTF-8&tl=pl&client=tw-ob&q=" + urlEncode(text);

  AudioOutputI2S* out = new AudioOutputI2S(0, 1);
  out->SetGain(0.5);

  AudioFileSourceHTTPStream* file = new AudioFileSourceHTTPStream(url.c_str());
  AudioFileSourceBuffer* buff = new AudioFileSourceBuffer(file, 2048);
  AudioGeneratorMP3* mp3 = new AudioGeneratorMP3();

  if (mp3->begin(buff, out)) {
    while (mp3->isRunning()) {
      if (!mp3->loop()) {
        mp3->stop();
      }
      delay(1);
    }
  }

  delete mp3;
  delete buff;
  delete file;
  delete out;

  M5.Speaker.begin();
}

// --- Skuteczne wyłączenie urządzenia (działa na baterii i usypia na USB) ---
void shutdownDevice() {
  M5.Display.fillScreen(BLACK);
  M5.Display.setBrightness(0);
  M5.Display.sleep();
  WiFi.disconnect(true);
  WiFi.mode(WIFI_OFF);

  // Próba pełnego wyłączenia (na baterii odcina zasilanie IP5306)
  M5.Power.powerOff();
  delay(200);

  // Zabezpieczenie (gdy podłączone przez USB): wejście w głęboki sen
  M5.Power.deepSleep(0);
  while (true) {
    delay(1000);
  }
}

// --- Główny przebieg ---
void setup() {
  auto cfg = M5.config();
  M5.begin(cfg);
  Serial.begin(115200);

  cx = M5.Display.width() / 2;
  cy = M5.Display.height() / 2;
  M5.Display.setTextDatum(middle_center);

  pinMode(DOUT_PIN, INPUT);
  pinMode(SCK_PIN, OUTPUT);
  digitalWrite(SCK_PIN, LOW);

  M5.Speaker.setVolume(45);

  drawCenteredScreen("Laczenie WiFi...", CYAN);
  ensureWiFiConnected();
  signInWithEmailPassword();

  // 1. Tarowanie po włączeniu
  performTare();

  drawCenteredScreen("GOTOWE", GREEN, "Poloz obiekt", WHITE, "(min. wzrost: 10 g)", YELLOW);
}

void loop() {
  M5.update();

  // Przycisk A (lewy): ręczne ponowne tarowanie
  if (M5.BtnA.wasPressed()) {
    performTare();
    drawCenteredScreen("GOTOWE", GREEN, "Poloz obiekt", WHITE, "(min. wzrost: 10 g)", YELLOW);
  }

  static int triggerHits = 0;
  float currentWeightKg = readFilteredWeightKg();
  if (isnan(currentWeightKg)) {
    delay(50);
    return;
  }

  // Podgląd na żywo na dole ekranu
  char liveBuf[24];
  sprintf(liveBuf, "  %.3f kg  ", currentWeightKg);
  M5.Display.setTextColor(CYAN, BLACK);
  M5.Display.setTextSize(3);
  M5.Display.drawString(liveBuf, cx, cy + 85);

  // 2. Wymagamy 3 kolejnych odczytów >= 10 g (eliminuje fałszywe wyzwolenie przy -0.001 kg)
  if (currentWeightKg >= TRIGGER_THRESHOLD_KG) {
    triggerHits++;
  } else {
    triggerHits = 0;
  }

  if (triggerHits >= 3) {
    triggerHits = 0;
    playBeep(850, 40, 1);
    drawCenteredScreen("WZROST WAGI...", CYAN, "Czekam na stabilizacje", WHITE);

    // Pętla oczekująca, aż waga przestanie rosnąć
    float prevWeightKg = currentWeightKg;
    int stableHits = 0;

    while (stableHits < 4) {
      delay(200);
      float w = readFilteredWeightKg();
      if (isnan(w)) continue;

      char liveRise[24];
      sprintf(liveRise, "  %.3f kg  ", w);
      M5.Display.setTextColor(YELLOW, BLACK);
      M5.Display.setTextSize(3);
      M5.Display.drawString(liveRise, cx, cy + 85);

      if (w > prevWeightKg + STABILITY_EPS_KG) {
        prevWeightKg = w;
        stableHits = 0;
      } else {
        stableHits++;
      }
    }

    // 3. Zbieranie 5 próbek po ustaniu wzrostu i wyliczenie średniej
    drawCenteredScreen("POMIAR...", CYAN, "Zbieram 5 probek", WHITE);
    float sumKg = 0.0f;
    int validCount = 0;

    while (validCount < 5) {
      float w = readFilteredWeightKg();
      if (!isnan(w)) {
        sumKg += w;
        validCount++;
        delay(200);
      } else {
        delay(20);
      }
    }

    float avgWeightKg = sumKg / 5.0f;

    // Zabezpieczenie: jeśli po ustabilizowaniu waga spadła poniżej 10 g, przerywamy i wracamy do czekania
    if (avgWeightKg < TRIGGER_THRESHOLD_KG) {
      drawCenteredScreen("GOTOWE", GREEN, "Poloz obiekt", WHITE, "(min. wzrost: 10 g)", YELLOW);
      return;
    }

    int avgWeightG = (int)round(avgWeightKg * 1000.0f);

    // 4. Wyświetlenie wyniku na ekranie 320x240
    M5.Display.fillScreen(BLACK);
    M5.Display.setTextDatum(middle_center);

    M5.Display.setTextColor(YELLOW, BLACK);
    M5.Display.setTextSize(2);
    M5.Display.drawString("WYNIK POMIARU:", cx, cy - 65);

    char resultKg[20];
    sprintf(resultKg, "%.3f kg", avgWeightKg);
    M5.Display.setTextColor(WHITE, BLACK);
    M5.Display.setTextSize(5);
    M5.Display.drawString(resultKg, cx, cy - 15);

    char resultG[20];
    sprintf(resultG, "(%d g)", avgWeightG);
    M5.Display.setTextColor(GREEN, BLACK);
    M5.Display.setTextSize(3);
    M5.Display.drawString(resultG, cx, cy + 35);

    // 5. Wysyłka pomiaru do Firestore
    M5.Display.setTextColor(CYAN, BLACK);
    M5.Display.setTextSize(2);
    M5.Display.drawString("Wysylanie danych...", cx, cy + 80);

    bool ok = sendMeasurementToFirestore(avgWeightKg);
    M5.Display.fillRect(0, cy + 65, M5.Display.width(), 35, BLACK);
    if (ok) {
      M5.Display.setTextColor(GREEN, BLACK);
      M5.Display.drawString("Wyslano pomyslnie!", cx, cy + 80);
    } else {
      M5.Display.setTextColor(RED, BLACK);
      M5.Display.drawString("Blad wysylki!", cx, cy + 80);
    }

    // 6. Odczytanie wyniku na głos
    String speech = "Zmierzona waga to " + String(avgWeightG) + " gramow";
    speakTextPL(speech);

    // 7. Natychmiastowe wyłączenie / uśpienie urządzenia
    shutdownDevice();
  }

  delay(80);
}
