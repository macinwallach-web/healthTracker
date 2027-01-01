#include <M5Unified.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <Preferences.h>
#include <math.h>
#include <limits.h>
#include <time.h>
#include <driver/gpio.h>
#include <esp_sleep.h>
#include "config.h"

// Biblioteki do odtwarzania mowy (MP3 z internetu - biblioteka ESP8266Audio)
#include "AudioFileSourceHTTPStream.h"
#include "AudioFileSourceBuffer.h"
#include "AudioGeneratorMP3.h"
#include "AudioOutputI2S.h"

// --- Konfiguracja wagi (HX710 / HX711) dla M5Stack Basic (Port A) ---
// 25 impulsów SCK = kanał A, wzmocnienie 128 (HX711) / kanał A (HX710B)
// Kalibracja pobrana z pliku waga_PD/waga_PD.ino
const int DOUT_PIN = 22;
const int SCK_PIN  = 21;
const float CALIBRATION_FACTOR = 26670.0f;
const float MAX_VALID_WEIGHT_KG = 250.0f; // Bezpieczny limit dla wagi pacjenta i worków

// --- Progi pomiaru i czasy bezpieczeństwa (tryby 1 i 2: waga pacjenta / moczu) ---
const float TRIGGER_THRESHOLD_KG      = 0.010f; // Minimum 10 g wzrostu, żeby rozpocząć pomiar
const float STABILITY_EPS_KG          = 0.007f; // 7 g - próg uznania stabilności (dopasowany do szumu czujnika)
const float TARE_MAX_SPREAD_KG        = 0.020f; // Maks. dopuszczalny rozrzut podczas tarowania (20 g)
const int TARE_MAX_ATTEMPTS           = 5;
const int FINAL_SAMPLE_COUNT          = 8;
const unsigned long HX710_TIMEOUT_MS  = 120;    // Obsługuje 10 Hz, 40 Hz i 80 Hz
const unsigned long HTTP_TIMEOUT_MS   = 10000;
const int HTTP_RETRY_COUNT            = 4;
const unsigned long NTP_WAIT_MS       = 5000;
const unsigned long STABILIZE_TO_MS   = 20000;
const unsigned long SAMPLE_TO_MS      = 10000;
const unsigned long TTS_TIMEOUT_MS    = 15000;
const unsigned long RESULT_DISPLAY_MS = 2500;
const unsigned long IDLE_POWEROFF_MS  = 120000; // Auto-wyłączenie po 2 min bezczynności (tryby 1 i 2)
const unsigned long MODE_SELECT_TIMEOUT_MS = 8000; // Czas na wybór trybu, jeśli nie trzymano przycisku przy starcie

// --- Progi detekcji i stabilizacji dla trybu 3: waga specjalistyczna PD (z waga_PD.ino) ---
const float PD_MIN_BAG_WEIGHT_KG        = 0.500f; // Minimalna masa worka ze świeżym płynem (500 g)
const float PD_ZERO_THRESHOLD_KG        = 0.200f; // Tolerancja zera (200 g)
const float PD_DRAIN_START_KG           = 0.050f; // Próg wykrycia początku drenażu (50 g)
const float PD_DRAIN_MIN_COMPLETION_KG   = 1.000f; // Minimalny drenaz przed uznaniem konca (1 kg)
const float PD_FLOW_RATE_START_KG        = 0.500f;
const float PD_FLOW_RATE_END_KG          = 1.000f;
const float PD_STABILITY_WINDOW_KG      = 0.020f; // Okno stabilizacji pomiaru (±20 g)
const float PD_FLUSH_DELTA_KG           = 0.100f; // Próg wykrycia przyrostu podczas przepłukania (100 g)
const unsigned long PD_FRESH_STABLE_MS      = 3000;
const unsigned long PD_ZERO_STABLE_MS       = 1500;
const unsigned long PD_DRAIN_ZERO_CONFIRM_MS = 5000;
const unsigned long PD_END_GUIDANCE_PAGE_MS  = 8000;

// --- Konfiguracja czasu NTP (Polska) ---
const char* NTP_SERVER = "pool.ntp.org";
const char* TZ_INFO    = "CET-1CEST,M3.5.0,M10.5.0/3";

// --- Tryby pracy urządzenia wybierane przy starcie ---
enum DeviceMode {
  MODE_PATIENT_WEIGHT = 1, // Przycisk A (1): waga m1 zapisywana jako waga pacjenta
  MODE_URINE_WEIGHT   = 2, // Przycisk B (2): waga oddanego moczu
  MODE_PD_SCALE       = 3  // Przycisk C (3): waga specjalistyczna PD (sekwencja z waga_PD)
};

// --- Maszyna stanów cyklu dializy PD ---
enum CycleState {
  STATE_TARE = 0,
  STATE_WEIGH_FRESH,
  STATE_WAIT_ZERO,
  STATE_DRAINING,
  STATE_FLUSHING,
  STATE_INFUSING
};

// --- Zmienne globalne ---
portMUX_TYPE g_hxMux = portMUX_INITIALIZER_UNLOCKED;

DeviceMode g_mode = MODE_PATIENT_WEIGHT;
CycleState g_pdState = STATE_TARE;
Preferences prefs;

long offset = 0;
bool g_tared = false;
bool g_ntpSynced = false;
bool g_authOk = false;

String g_idToken = "";
unsigned long g_tokenIssuedAtMs = 0;
unsigned long g_tokenLifetimeMs = 0;
unsigned long g_lastActivityMs = 0;

int g_triggerHits = 0;
int cx = 0;
int cy = 0;

// Zmienne śledzące stabilizację i czasy w trybie PD
float g_refStableWeight = 0.0f;
unsigned long g_stableSinceMs = 0;
bool g_isStabilizing = false;

// Zmienne drenażu i płukania w trybie PD
bool g_drainStarted = false;
bool g_drainMinWeightReached = false;
unsigned long g_drainStartMs = 0;
unsigned long g_drainDurationSec = 0;
float g_drainBaseWeightKg = 0.0f;
float g_drainFinalMassKg = 0.0f;
unsigned long g_flowRateStartMs = 0;
unsigned long g_flowRateEndMs = 0;
float g_drainFlowRateGPerMin = 0.0f;
bool g_flowRateStartReached = false;
bool g_flowRateEndReached = false;
bool g_drainFlowRateValid = false;
float g_flushStartWeightKg = 0.0f;
unsigned long g_inflowStartMs = 0;
unsigned long g_inflowEstimatedMs = 0;
unsigned long g_inflowLastShownSec = 0;
bool g_inflowEstimateValid = false;
bool g_inflowCountdownDrawn = false;
bool g_inflowErrorShown = false;

// Pamięć poprzedniego worka do obliczeń UF w trybie PD
float g_prevFreshWeightKg = 0.0f;
bool g_hasPrevFresh = false;

// --- Dźwięk powiadomienia ---
void playBeep(int freq = 750, int durationMs = 45, int repeats = 1, int gapMs = 50) {
  for (int i = 0; i < repeats; i++) {
    M5.Speaker.tone(freq, durationMs);
    delay(durationMs + gapMs);
  }
  M5.Speaker.stop();
}

// --- Opisy trybów ---
const char* getModeTitle() {
  switch (g_mode) {
    case MODE_PATIENT_WEIGHT: return "WAGA PACJENTA";
    case MODE_URINE_WEIGHT:   return "WAGA MOCZU";
    case MODE_PD_SCALE:       return "WAGA PD";
    default:                  return "WAGA";
  }
}

const char* getModeEventType() {
  switch (g_mode) {
    case MODE_PATIENT_WEIGHT: return "patient_weight";
    case MODE_URINE_WEIGHT:   return "urine";
    default:                  return "measurement";
  }
}

// --- Pomocnicze funkcje tekstowe i JSON ---
String escapeJsonString(const String& str) {
  String out;
  out.reserve(str.length() + 8);
  for (size_t i = 0; i < str.length(); i++) {
    unsigned char c = static_cast<unsigned char>(str[i]);
    switch (c) {
      case '\"': out += "\\\""; break;
      case '\\': out += "\\\\"; break;
      case '\b': out += "\\b";  break;
      case '\f': out += "\\f";  break;
      case '\n': out += "\\n";  break;
      case '\r': out += "\\r";  break;
      case '\t': out += "\\t";  break;
      default:
        if (c < 0x20) {
          char buf[7];
          snprintf(buf, sizeof(buf), "\\u%04x", c);
          out += buf;
        } else {
          out += static_cast<char>(c);
        }
        break;
    }
  }
  return out;
}

int findJsonKeyColon(const String& json, const String& key) {
  String pattern = "\"" + key + "\"";
  int searchFrom = 0;
  while (true) {
    int keyPos = json.indexOf(pattern, searchFrom);
    if (keyPos == -1) return -1;
    int pos = keyPos + pattern.length();
    while (pos < static_cast<int>(json.length()) &&
           (json[pos] == ' ' || json[pos] == '\t' || json[pos] == '\r' || json[pos] == '\n')) {
      pos++;
    }
    if (pos < static_cast<int>(json.length()) && json[pos] == ':') {
      return pos;
    }
    searchFrom = keyPos + pattern.length();
  }
}

String extractJsonString(const String& json, const String& key) {
  int colonPos = findJsonKeyColon(json, key);
  if (colonPos == -1) return "";
  int pos = colonPos + 1;
  while (pos < static_cast<int>(json.length()) &&
         (json[pos] == ' ' || json[pos] == '\t' || json[pos] == '\r' || json[pos] == '\n')) {
    pos++;
  }
  if (pos >= static_cast<int>(json.length()) || json[pos] != '"') return "";
  pos++;

  String result;
  while (pos < static_cast<int>(json.length())) {
    char c = json[pos++];
    if (c == '\\' && pos < static_cast<int>(json.length())) {
      char next = json[pos++];
      switch (next) {
        case '"':  result += '"';  break;
        case '\\': result += '\\'; break;
        case '/':  result += '/';  break;
        case 'n':  result += '\n'; break;
        case 'r':  result += '\r'; break;
        case 't':  result += '\t'; break;
        default:   result += next; break;
      }
    } else if (c == '"') {
      return result;
    } else {
      result += c;
    }
  }
  return "";
}

unsigned long extractExpiresInSeconds(const String& json) {
  String strVal = extractJsonString(json, "expiresIn");
  if (strVal.length() > 0) {
    unsigned long sec = strVal.toInt();
    return (sec > 0) ? sec : 3600;
  }
  int colonPos = findJsonKeyColon(json, "expiresIn");
  if (colonPos == -1) return 3600;
  int pos = colonPos + 1;
  while (pos < static_cast<int>(json.length()) &&
         (json[pos] == ' ' || json[pos] == '\t' || json[pos] == '\r' || json[pos] == '\n')) {
    pos++;
  }
  int start = pos;
  while (pos < static_cast<int>(json.length()) && json[pos] >= '0' && json[pos] <= '9') {
    pos++;
  }
  if (pos == start) return 3600;
  unsigned long sec = json.substring(start, pos).toInt();
  return (sec > 0) ? sec : 3600;
}

// --- Czas NTP ---
bool syncTimeNTP(unsigned long waitMs = NTP_WAIT_MS) {
  if (g_ntpSynced) return true;
  if (WiFi.status() != WL_CONNECTED) return false;

  configTzTime(TZ_INFO, NTP_SERVER);
  struct tm timeinfo;
  if (getLocalTime(&timeinfo, waitMs)) {
    g_ntpSynced = true;
    return true;
  }
  Serial.println("[NTP] Nie udalo sie zsynchronizowac czasu.");
  return false;
}

String getIsoTimestampUTC() {
  if (!g_ntpSynced) {
    syncTimeNTP(2000);
  }
  struct tm timeinfo;
  if (!getLocalTime(&timeinfo, 500)) return "";
  time_t now;
  time(&now);
  struct tm utcTime;
  gmtime_r(&now, &utcTime);
  char buf[30];
  strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%SZ", &utcTime);
  return String(buf);
}

String getLocalTimeFormatted() {
  struct tm timeinfo;
  if (!getLocalTime(&timeinfo, 50)) return "--:--:--";
  char buf[16];
  strftime(buf, sizeof(buf), "%H:%M:%S", &timeinfo);
  return String(buf);
}

// --- Sieć i Auth Firebase ---
bool ensureWiFiConnected() {
  if (WiFi.status() == WL_CONNECTED) return true;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && (millis() - start) < 15000) {
    delay(250);
  }
  if (WiFi.status() == WL_CONNECTED) {
    configTzTime(TZ_INFO, NTP_SERVER);
    return true;
  }
  Serial.println("[WiFi] Brak polaczenia.");
  return false;
}

bool signInWithEmailPassword() {
  if (!ensureWiFiConnected()) {
    g_authOk = false;
    return false;
  }

  WiFiClientSecure client;
  // Uwaga bezpieczeństwa: dla pełnej weryfikacji certyfikatu TLS użyj client.setCACert(ROOT_CA)
  client.setInsecure();

  String url = "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + String(API_KEY);
  HTTPClient http;
  http.setTimeout(HTTP_TIMEOUT_MS);
  if (!http.begin(client, url)) {
    Serial.println("[Auth] http.begin() nie powiodlo sie.");
    g_authOk = false;
    return false;
  }
  http.addHeader("Content-Type", "application/json");

  String body = "{\"email\":\"" + escapeJsonString(String(DEVICE_EMAIL)) +
                "\",\"password\":\"" + escapeJsonString(String(DEVICE_PASS)) +
                "\",\"returnSecureToken\":true}";

  int httpCode = http.POST(body);
  String resp = http.getString();
  http.end();

  if (httpCode < 200 || httpCode >= 300) {
    Serial.printf("[Auth] Blad logowania HTTP %d: %s\n", httpCode, resp.c_str());
    g_authOk = false;
    return false;
  }

  String token = extractJsonString(resp, "idToken");
  unsigned long expiresSec = extractExpiresInSeconds(resp);
  if (token.length() == 0) {
    Serial.println("[Auth] Brak idToken w odpowiedzi.");
    g_authOk = false;
    return false;
  }

  g_idToken = token;
  g_tokenIssuedAtMs = millis();
  g_tokenLifetimeMs = ((expiresSec > 60) ? (expiresSec - 60) : expiresSec) * 1000UL;
  g_authOk = true;
  return true;
}

// Bezpieczne przy przepełnieniu millis()
bool ensureValidIdToken() {
  if (g_idToken.length() > 0 && (millis() - g_tokenIssuedAtMs) < g_tokenLifetimeMs) {
    return true;
  }
  return signInWithEmailPassword();
}

// --- Zapis do Firestore (wspólny dla patient_weight, urine, fresh i drain z ponowieniem) ---
bool sendRecordToFirestore(const String& eventType, float weightKg, float ufKg = 0.0f, unsigned long durationSec = 0, float flowRateGPerMin = 0.0f) {
  String url = "https://firestore.googleapis.com/v1/projects/" + String(PROJECT_ID) +
               "/databases/(default)/documents/" + String(COLLECTION);

  for (int attempt = 1; attempt <= HTTP_RETRY_COUNT; attempt++) {
    if (!ensureWiFiConnected() || !ensureValidIdToken()) {
      Serial.printf("[Firestore] Proba %d/%d: brak WiFi lub tokenu.\n", attempt, HTTP_RETRY_COUNT);
      delay(300);
      continue;
    }

    WiFiClientSecure client;
    // Uwaga bezpieczeństwa: dla pełnej weryfikacji certyfikatu TLS użyj client.setCACert(ROOT_CA)
    client.setInsecure();

    HTTPClient http;
    http.setTimeout(HTTP_TIMEOUT_MS);
    if (!http.begin(client, url)) {
      Serial.printf("[Firestore] Proba %d/%d: http.begin() nie powiodlo sie.\n", attempt, HTTP_RETRY_COUNT);
      delay(300);
      continue;
    }
    http.addHeader("Content-Type", "application/json");
    http.addHeader("Authorization", "Bearer " + g_idToken);

    String isoTime = getIsoTimestampUTC();
    int weightG = static_cast<int>(roundf(weightKg * 1000.0f));

    String payload = "{\"fields\": {";
    payload += "\"event_type\": {\"stringValue\": \"" + escapeJsonString(eventType) + "\"},";
    payload += "\"weight_g\": {\"integerValue\": \"" + String(weightG) + "\"}";

    if (eventType == "drain") {
      payload += ",\"drain_duration_sec\": {\"integerValue\": \"" + String(durationSec) + "\"}";
      payload += ",\"flow_rate_g_min\": {\"doubleValue\": " + String(flowRateGPerMin, 1) + "}";
      if (g_hasPrevFresh) {
        int prevFreshG = static_cast<int>(roundf(g_prevFreshWeightKg * 1000.0f));
        int ufG = static_cast<int>(roundf(ufKg * 1000.0f));
        payload += ",\"prev_fresh_g\": {\"integerValue\": \"" + String(prevFreshG) + "\"}";
        payload += ",\"uf_g\": {\"integerValue\": \"" + String(ufG) + "\"}";
      }
    }

    if (isoTime.length() > 0) {
      payload += ",\"recorded_at\": {\"timestampValue\": \"" + isoTime + "\"}";
    }
    payload += "}}";

    int httpCode = http.POST(payload);
    if (httpCode >= 200 && httpCode < 300) {
      http.end();
      Serial.printf("[Firestore] Wyslano pomyslnie (%s, HTTP %d, %.3f kg).\n",
                    eventType.c_str(), httpCode, weightKg);
      return true;
    }

    String errResp = http.getString();
    http.end();
    Serial.printf("[Firestore] Proba %d/%d blad HTTP %d: %s\n",
                  attempt, HTTP_RETRY_COUNT, httpCode, errResp.c_str());

    if (httpCode == 401 || httpCode == 403) {
      g_idToken = "";
    }
    if (attempt < HTTP_RETRY_COUNT) {
      delay(500);
    }
  }
  return false;
}

// --- Odczyt z HX710/HX711 ---
// Zwraca false przy timeoucie; sekcja krytyczna obejmuje wyłącznie ~50 us taktowania bitów
bool readHX710_safe(unsigned long& out) {
  unsigned long startTime = millis();
  while (digitalRead(DOUT_PIN)) {
    if ((millis() - startTime) > HX710_TIMEOUT_MS) {
      return false;
    }
    yield();
  }

  unsigned long count = 0;
  portENTER_CRITICAL(&g_hxMux);
  for (int i = 0; i < 24; i++) {
    digitalWrite(SCK_PIN, HIGH);
    delayMicroseconds(2);
    count = (count << 1) | (digitalRead(DOUT_PIN) ? 1UL : 0UL);
    digitalWrite(SCK_PIN, LOW);
    delayMicroseconds(2);
  }
  // 25. impuls wybiera kanał A (gain 128)
  digitalWrite(SCK_PIN, HIGH);
  delayMicroseconds(2);
  digitalWrite(SCK_PIN, LOW);
  delayMicroseconds(2);
  portEXIT_CRITICAL(&g_hxMux);

  out = count ^ 0x800000UL;
  return true;
}

bool getStableReading(int samples, long& outOffset, float* outSpreadKg = nullptr) {
  // Odrzucamy pierwsze 10 próbek rozruchowych po starcie / wyjściu ze snu
  for (int i = 0; i < 10; i++) {
    unsigned long dummy = 0;
    readHX710_safe(dummy);
    delay(10);
  }

  const int MAX_SAMPLES = 32;
  int target = (samples > MAX_SAMPLES) ? MAX_SAMPLES : samples;
  long vals[MAX_SAMPLES];
  int validSamples = 0;

  for (int i = 0; i < target; i++) {
    unsigned long raw = 0;
    if (readHX710_safe(raw) && raw > 0 && raw < 0xFFFFFFUL) {
      vals[validSamples++] = static_cast<long>(raw);
    }
    delay(10);
  }

  int minRequired = (target >= 4) ? (target / 2) : 1;
  if (validSamples < minRequired) {
    return false;
  }

  // Sortowanie rosnące (max 32 elementy)
  for (int i = 1; i < validSamples; i++) {
    long key = vals[i];
    int j = i - 1;
    while (j >= 0 && vals[j] > key) {
      vals[j + 1] = vals[j];
      j--;
    }
    vals[j + 1] = key;
  }

  // Średnia ucięta: odrzucamy 20% najniższych i 20% najwyższych próbek
  int trim = validSamples / 5;
  int startIdx = trim;
  int endIdx = validSamples - trim;
  if (endIdx <= startIdx) {
    startIdx = 0;
    endIdx = validSamples;
  }

  int64_t sum = 0;
  for (int i = startIdx; i < endIdx; i++) {
    sum += static_cast<int64_t>(vals[i]);
  }
  outOffset = static_cast<long>(sum / (endIdx - startIdx));

  float spreadKg = static_cast<float>(vals[validSamples - 1] - vals[0]) / CALIBRATION_FACTOR;
  if (outSpreadKg) *outSpreadKg = spreadKg;

  Serial.printf("[TARE] ok=%d offset=%ld min=%ld max=%ld spread=%.3f kg\n",
                validSamples, outOffset, vals[0], vals[validSamples - 1], spreadKg);
  return true;
}

float readWeightKg() {
  if (!g_tared) return NAN;
  unsigned long raw = 0;
  if (!readHX710_safe(raw) || raw == 0 || raw >= 0xFFFFFFUL) return NAN;
  return static_cast<float>(static_cast<long>(raw) - offset) / CALIBRATION_FACTOR;
}

// Pobiera 5 próbek, odrzuca skrajne (min i max) i zwraca średnią uciętą (odporną na szpilki)
float readFilteredWeightKg(bool debugLog = false) {
  const int N = 5;
  float vals[N];
  int ok = 0;
  for (int i = 0; i < N; i++) {
    float w = readWeightKg();
    if (isfinite(w) && fabsf(w) < MAX_VALID_WEIGHT_KG) {
      vals[ok++] = w;
    }
    delay(5);
  }
  if (ok == 0) return NAN;

  // Sortowanie rosnące (max 5 elementów)
  for (int i = 1; i < ok; i++) {
    float key = vals[i];
    int j = i - 1;
    while (j >= 0 && vals[j] > key) {
      vals[j + 1] = vals[j];
      j--;
    }
    vals[j + 1] = key;
  }

  float result = 0.0f;
  if (ok >= 4) {
    // Średnia ucięta: odrzucamy najmniejszą i największą próbkę
    float sum = 0.0f;
    for (int i = 1; i < ok - 1; i++) {
      sum += vals[i];
    }
    result = sum / (ok - 2);
  } else if (ok == 3) {
    // Mediana z 3 próbek
    result = vals[1];
  } else {
    float sum = 0.0f;
    for (int i = 0; i < ok; i++) {
      sum += vals[i];
    }
    result = sum / ok;
  }

  if (debugLog) {
    Serial.printf("[HX710] ok=%d min=%.3f max=%.3f filt=%.3f kg\n",
                  ok, vals[0], vals[ok - 1], result);
  }
  return result;
}

// --- Ekran wspólny ---
void drawCenteredScreen(const char* line1, uint16_t col1, const char* line2 = "", uint16_t col2 = WHITE, const char* line3 = "", uint16_t col3 = DARKGREY, const char* line4 = "", uint16_t col4 = LIGHTGREY) {
  M5.Display.fillScreen(BLACK);
  M5.Display.setTextDatum(middle_center);
  M5.Display.setTextPadding(0);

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

  if (strlen(line4) > 0) {
    M5.Display.setTextColor(col4, BLACK);
    M5.Display.setTextSize(2);
    M5.Display.drawString(line4, cx, cy + 75);
  }
}

void drawStepHeader(const char* title, uint16_t color) {
  M5.Display.fillRect(0, 0, 320, 32, color);
  M5.Display.setTextPadding(0);
  M5.Display.setTextColor(WHITE, color);
  M5.Display.setTextSize(2);
  M5.Display.setTextDatum(top_left);
  M5.Display.drawString(title, 8, 8);
  M5.Display.setTextDatum(top_right);
  M5.Display.drawString(getLocalTimeFormatted(), 312, 8);
}

void drawPreparationScreen() {
  M5.Display.fillScreen(BLACK);
  drawStepHeader("3. PRZYGOTOWANIE", YELLOW);
  M5.Display.setTextDatum(middle_center);
  M5.Display.setTextColor(WHITE, BLACK);
  M5.Display.setTextSize(2);
  M5.Display.drawString("Przygotuj worki i zestaw", cx, cy - 25);
  M5.Display.setTextColor(CYAN, BLACK);
  M5.Display.drawString("Oproznij wage: tarowanie", cx, cy + 10);
  M5.Display.setTextColor(LIGHTGREY, BLACK);
  M5.Display.drawString("Zacisk zamkniety", cx, cy + 45);
}

void drawBagCheckScreen() {
  M5.Display.fillScreen(BLACK);
  drawStepHeader("2. SPRAWDZ WORKI", CYAN);
  M5.Display.setTextDatum(middle_center);
  M5.Display.setTextColor(WHITE, BLACK);
  M5.Display.setTextSize(2);
  M5.Display.drawString("Termin i brak uszkodzen", cx, cy - 15);
  M5.Display.setTextColor(YELLOW, BLACK);
  M5.Display.drawString("Zmieszaj obie komory", cx, cy + 25);
}

void drawHandHygieneScreen(bool numberedStep = false) {
  if (numberedStep) {
    M5.Display.fillScreen(BLACK);
    drawStepHeader("1. PRZYGOTOWANIE", CYAN);
    M5.Display.setTextDatum(middle_center);
    M5.Display.setTextPadding(0);
    M5.Display.setTextColor(WHITE, BLACK);
    M5.Display.setTextSize(2);
    M5.Display.setTextColor(YELLOW, BLACK);
    M5.Display.drawString("Przygotuj stanowisko", cx, cy - 72);
    M5.Display.setTextColor(WHITE, BLACK);
    M5.Display.drawString("Przygotuj 2 nowe korki", cx, cy - 48);
    M5.Display.drawString("i papierowe reczniki", cx, cy - 24);
    M5.Display.setTextColor(YELLOW, BLACK);
    M5.Display.drawString("Zaloz maseczke", cx, cy);
    M5.Display.setTextColor(WHITE, BLACK);
    M5.Display.drawString("Wyjmij zestaw transferowy", cx, cy + 24);
    M5.Display.drawString("spod ubrania", cx, cy + 48);
    M5.Display.setTextColor(YELLOW, BLACK);
    M5.Display.drawString("Umyj i zdezynfekuj rece", cx, cy + 72);
    return;
  }

  M5.Display.fillScreen(CYAN);
  M5.Display.setTextDatum(middle_center);
  M5.Display.setTextPadding(0);
  M5.Display.setTextColor(BLACK, CYAN);
  M5.Display.setTextSize(3);
  M5.Display.drawString("HIGIENA RAK", cx, cy - 30);
  M5.Display.setTextSize(2);
  M5.Display.drawString("Zaloz maseczke", cx, cy + 5);
  M5.Display.setTextSize(3);
  M5.Display.drawString("Umyj i zdezynfekuj rece", cx, cy + 50);
}

void drawInflowCountdownScreen(unsigned long remainingSeconds, bool drawStaticContent) {
  char timeText[16];
  snprintf(timeText, sizeof(timeText), "%lu:%02lu",
           remainingSeconds / 60UL, remainingSeconds % 60UL);

  if (drawStaticContent) {
    M5.Display.fillScreen(BLACK);
    drawStepHeader("7. WPLYW", PURPLE);

    M5.Display.setTextDatum(middle_center);
    M5.Display.setTextColor(CYAN, BLACK);
    M5.Display.setTextSize(2);
    M5.Display.drawString("Pozostalo (szac.)", cx, cy - 45);
    M5.Display.setTextColor(YELLOW, BLACK);
    M5.Display.setTextSize(2);
    M5.Display.drawString("Zacisk pozostaje otwarty", cx, cy + 60);
  } else {
    M5.Display.setTextDatum(top_right);
    M5.Display.setTextColor(WHITE, PURPLE);
    M5.Display.setTextSize(2);
    M5.Display.drawString(getLocalTimeFormatted(), 312, 8);
  }

  M5.Display.setTextDatum(middle_center);
  M5.Display.setTextColor(WHITE, BLACK);
  M5.Display.setTextSize(5);
  M5.Display.setTextPadding(190);
  M5.Display.drawString(timeText, cx, cy + 5);
  M5.Display.setTextPadding(0);
}

void drawModeSelectScreen(int secLeft) {
  M5.Display.fillScreen(BLACK);
  M5.Display.setTextDatum(middle_center);
  M5.Display.setTextPadding(0);

  M5.Display.setTextColor(YELLOW, BLACK);
  M5.Display.setTextSize(3);
  M5.Display.drawString("WYBIERZ TRYB", cx, 28);

  M5.Display.setTextDatum(middle_left);
  M5.Display.setTextSize(2);

  M5.Display.setTextColor(GREEN, BLACK);
  M5.Display.drawString("[1] A: Waga pacjenta", 20, 82);

  M5.Display.setTextColor(CYAN, BLACK);
  M5.Display.drawString("[2] B: Waga moczu", 20, 118);

  M5.Display.setTextColor(MAGENTA, BLACK);
  M5.Display.drawString("[3] C: Waga PD (dializa)", 20, 154);

  M5.Display.setTextDatum(middle_center);
  char autoBuf[36];
  snprintf(autoBuf, sizeof(autoBuf), "Auto [1] za %d s", secLeft);
  M5.Display.setTextColor(LIGHTGREY, BLACK);
  M5.Display.setTextSize(2);
  M5.Display.drawString(autoBuf, cx, 186);

  M5.Display.drawFastHLine(0, 205, 320, DARKGREY);
  M5.Display.setTextColor(GREEN, BLACK);
  M5.Display.drawString("[1:PACJ]", 55, 222);
  M5.Display.setTextColor(CYAN, BLACK);
  M5.Display.drawString("[2:MOCZ]", 160, 222);
  M5.Display.setTextColor(MAGENTA, BLACK);
  M5.Display.drawString("[3:PD]", 265, 222);
}

void drawLiveWeight(float kg, uint16_t color) {
  char liveBuf[24];
  snprintf(liveBuf, sizeof(liveBuf), "%.3f kg", kg);
  M5.Display.setTextDatum(middle_center);
  M5.Display.setTextColor(color, BLACK);
  M5.Display.setTextSize(3);
  M5.Display.setTextPadding(M5.Display.width());
  M5.Display.drawString(liveBuf, cx, cy + 85);
  M5.Display.setTextPadding(0);
}

void showReadyScreen() {
  const char* title = getModeTitle();
  if (WiFi.status() != WL_CONNECTED) {
    drawCenteredScreen(title, GREEN, "Poloz obiekt", WHITE, "(offline - brak WiFi)", ORANGE);
  } else if (!g_authOk) {
    drawCenteredScreen(title, GREEN, "Poloz obiekt", WHITE, "(blad log. Firebase)", ORANGE);
  } else {
    drawCenteredScreen(title, GREEN, "Poloz obiekt", WHITE, "(min. wzrost: 10 g)", YELLOW);
  }
}

void resetStabilityTracker() {
  g_isStabilizing = false;
  g_stableSinceMs = 0;
}

bool calculateInflowEstimateMs(unsigned long& estimateMs) {
  if (!g_hasPrevFresh || !g_drainFlowRateValid ||
      !isfinite(g_prevFreshWeightKg) || g_prevFreshWeightKg <= 0.0f ||
      !isfinite(g_drainFlowRateGPerMin) || g_drainFlowRateGPerMin <= 0.0f) {
    return false;
  }

  // Approximate solution volume as bag mass in grams; the current reading includes packaging.
  // TODO: Add a second scale under the inflow bag to confirm actual flow and its end.
  const double estimatedVolumeMl = static_cast<double>(g_prevFreshWeightKg) * 1000.0;
  const double averageFlowMlPerMin = static_cast<double>(g_drainFlowRateGPerMin);
  const double durationMs = estimatedVolumeMl / averageFlowMlPerMin * 60000.0;
  if (!isfinite(averageFlowMlPerMin) || averageFlowMlPerMin <= 0.0 ||
      !isfinite(durationMs) || durationMs < 1000.0 ||
      durationMs > static_cast<double>(ULONG_MAX)) {
    return false;
  }

  estimateMs = static_cast<unsigned long>(ceil(durationMs));
  return true;
}

bool performTare() {
  if (g_mode == MODE_PD_SCALE) {
    drawHandHygieneScreen(true);
    delay(3000);
    drawBagCheckScreen();
    delay(3000);
    drawPreparationScreen();
  } else {
    drawCenteredScreen("TAROWANIE...", YELLOW, "Oproznij wage", WHITE);
  }
  delay(1500);

  bool gotAny = false;
  long bestOffset = 0;
  float bestSpreadKg = 1000.0f;

  // Ponawiamy tarowanie, dopóki zero nie będzie stabilne (odrzuca skoki rozruchowe)
  for (int attempt = 1; attempt <= TARE_MAX_ATTEMPTS; attempt++) {
    long candidateOffset = 0;
    float spreadKg = 0.0f;
    if (getStableReading(20, candidateOffset, &spreadKg)) {
      if (!gotAny || spreadKg < bestSpreadKg) {
        bestOffset = candidateOffset;
        bestSpreadKg = spreadKg;
        gotAny = true;
      }
      if (spreadKg <= TARE_MAX_SPREAD_KG) {
        break;
      }
    }
    if (attempt < TARE_MAX_ATTEMPTS) {
      Serial.printf("[TARE] Proba %d/%d niestabilna (spread=%.3f kg), ponawiam...\n",
                    attempt, TARE_MAX_ATTEMPTS, spreadKg);
      delay(300);
    }
  }

  if (!gotAny) {
    Serial.println("[HX710] Blad tarowania - brak poprawnych odczytow.");
    drawCenteredScreen("BLAD CZUJNIKA", RED, "Sprawdz polaczenie", WHITE, "BtnA: ponow tare", YELLOW);
    playBeep(400, 90, 2);
    return false;
  }

  offset = bestOffset;
  g_tared = true;
  g_triggerHits = 0;
  g_lastActivityMs = millis();
  resetStabilityTracker();

  if (bestSpreadKg > TARE_MAX_SPREAD_KG) {
    char warnBuf[28];
    snprintf(warnBuf, sizeof(warnBuf), "Rozrzut: %.0f g", bestSpreadKg * 1000.0f);
    drawCenteredScreen("NIESTABILNE ZERO", ORANGE, warnBuf, WHITE, "Sprawdz wage", YELLOW);
    delay(1000);
  }

  playBeep(700, 40, 1);
  if (g_mode == MODE_PD_SCALE) {
    M5.Display.fillScreen(BLACK);
  }
  return true;
}

void shutdownDevice();

void showInflowEndGuidance() {
  playBeep(1500, 200, 3, 80);

  drawCenteredScreen("KONIEC WYMIANY", ORANGE, "Sprawdz koniec wplywu", WHITE,
                     "Jesli trwa, poczekaj", YELLOW);
  delay(PD_END_GUIDANCE_PAGE_MS);

  drawHandHygieneScreen();
  delay(PD_END_GUIDANCE_PAGE_MS);

  drawCenteredScreen("PO ZAKONCZENIU", YELLOW, "Ustaw DISC na PIN", WHITE,
                     "Zamknij bialy zacisk", CYAN);
  delay(PD_END_GUIDANCE_PAGE_MS);

  drawCenteredScreen("KOREK OCHRONNY", GREEN, "Oslone z nowego", WHITE,
                     "Nakrec na stary korek", CYAN);
  delay(PD_END_GUIDANCE_PAGE_MS);

  drawCenteredScreen("NOWY KOREK", GREEN, "Odlacz przewod od DISC", WHITE,
                     "Przykrec do nowego korka", CYAN);
  delay(PD_END_GUIDANCE_PAGE_MS);

  drawCenteredScreen("ZAMKNIJ DISC", GREEN, "Uzyj oslonki ochronnej", WHITE,
                     "Waga wylaczy sie", LIGHTGREY);
  delay(PD_END_GUIDANCE_PAGE_MS);

  // TODO: Add dialysate turbidity detection; warn to retain cloudy/bloody dialysate and contact the center.
  shutdownDevice();
}

void loopInflowEstimate() {
  if (!g_inflowEstimateValid) {
    if (!g_inflowErrorShown) {
      M5.Display.fillScreen(BLACK);
      drawStepHeader("7. WPLYW", PURPLE);
      M5.Display.setTextDatum(middle_center);
      M5.Display.setTextColor(RED, BLACK);
      M5.Display.setTextSize(3);
      M5.Display.drawString("BRAK ESTYMACJI", cx, cy - 35);
      M5.Display.setTextColor(WHITE, BLACK);
      M5.Display.setTextSize(2);
      M5.Display.drawString("Czas wplywu nieznany", cx, cy + 10);
      M5.Display.setTextColor(YELLOW, BLACK);
      M5.Display.drawString("BtnB: pomin szacunek", cx, cy + 45);
      playBeep(400, 90, 2);
      g_inflowErrorShown = true;
    }
    return;
  }

  unsigned long elapsedMs = millis() - g_inflowStartMs;
  if (elapsedMs >= g_inflowEstimatedMs) {
    showInflowEndGuidance();
    return;
  }

  unsigned long remainingMs = g_inflowEstimatedMs - elapsedMs;
  unsigned long remainingSec = remainingMs / 1000UL;
  if ((remainingMs % 1000UL) > 0) remainingSec++;
  if (!g_inflowCountdownDrawn || remainingSec != g_inflowLastShownSec) {
    drawInflowCountdownScreen(remainingSec, !g_inflowCountdownDrawn);
    g_inflowLastShownSec = remainingSec;
    g_inflowCountdownDrawn = true;
  }
}

// --- Ekran cyklu PD (przeniesiony z waga_PD.ino na M5Unified) ---
void drawPdStatusScreen(float weightKg, const char* stepTitle, uint16_t headerColor, const char* instruction, const char* extraInfo = "", const char* actionHint = "") {
  drawStepHeader(stepTitle, headerColor);

  M5.Display.setTextDatum(top_center);
  M5.Display.setTextPadding(320);

  M5.Display.setTextColor(CYAN, BLACK);
  M5.Display.setTextSize(3);
  M5.Display.drawString(instruction, 160, 44);

  char wStr[24];
  snprintf(wStr, sizeof(wStr), "%.3f kg", weightKg);
  M5.Display.setTextColor(WHITE, BLACK);
  M5.Display.setTextSize(5);
  M5.Display.drawString(wStr, 160, 88);

  M5.Display.setTextColor(YELLOW, BLACK);
  M5.Display.setTextSize(2);
  M5.Display.drawString(extraInfo, 160, 148);

  if (strlen(actionHint) > 0) {
    M5.Display.setTextColor(LIGHTGREY, BLACK);
    M5.Display.setTextSize(1);
    M5.Display.drawString(actionHint, 160, 177);
  }

  // Dolny pasek awaryjny
  M5.Display.setTextPadding(0);
  M5.Display.drawFastHLine(0, 205, 320, DARKGREY);
  M5.Display.setTextColor(LIGHTGREY, BLACK);
  M5.Display.setTextSize(2);
  M5.Display.drawString("[TARA]", 55, 214);
  M5.Display.drawString("[POMIN]", 160, 214);
  M5.Display.drawString("[RESET]", 268, 214);
  M5.Display.setTextDatum(middle_center);
}

// --- Wybór trybu na starcie na podstawie przycisków ---
void detectStartupMode() {
  // Próbkowanie przez ~60 ms, aby minąć 10 ms debounce w M5Unified
  for (int i = 0; i < 4; i++) {
    M5.update();
    delay(15);
  }
  if (M5.BtnA.isPressed()) { g_mode = MODE_PATIENT_WEIGHT; return; }
  if (M5.BtnB.isPressed()) { g_mode = MODE_URINE_WEIGHT;   return; }
  if (M5.BtnC.isPressed()) { g_mode = MODE_PD_SCALE;       return; }

  // Jeśli żaden przycisk nie był przytrzymany przy starcie, dajemy chwilę na wybór z menu
  unsigned long menuStartMs = millis();
  int lastSecLeft = -1;
  while ((millis() - menuStartMs) < MODE_SELECT_TIMEOUT_MS) {
    M5.update();
    if (M5.BtnA.wasPressed()) { g_mode = MODE_PATIENT_WEIGHT; return; }
    if (M5.BtnB.wasPressed()) { g_mode = MODE_URINE_WEIGHT;   return; }
    if (M5.BtnC.wasPressed()) { g_mode = MODE_PD_SCALE;       return; }

    int secLeft = static_cast<int>((MODE_SELECT_TIMEOUT_MS - (millis() - menuStartMs) + 999) / 1000);
    if (secLeft != lastSecLeft) {
      lastSecLeft = secLeft;
      drawModeSelectScreen(secLeft);
    }
    delay(20);
  }

  g_mode = MODE_PATIENT_WEIGHT;
}

void waitForButtonsReleased() {
  unsigned long start = millis();
  while ((millis() - start) < 3000) {
    M5.update();
    if (!M5.BtnA.isPressed() && !M5.BtnB.isPressed() && !M5.BtnC.isPressed()) {
      break;
    }
    delay(20);
  }
}

// --- Kodowanie URL i polska odmiana dla TTS ---
String urlEncode(const String& str) {
  String encoded;
  encoded.reserve(str.length() * 2);
  for (size_t i = 0; i < str.length(); i++) {
    unsigned char uc = static_cast<unsigned char>(str[i]);
    if (isalnum(uc) || uc == '-' || uc == '_' || uc == '.' || uc == '~') {
      encoded += static_cast<char>(uc);
    } else if (uc == ' ') {
      encoded += "%20";
    } else {
      char buf[4];
      snprintf(buf, sizeof(buf), "%%%02X", uc);
      encoded += buf;
    }
  }
  return encoded;
}

const char* polishGramsWord(int grams) {
  int absG = abs(grams);
  if (absG == 1) return "gram";
  int lastTwo = absG % 100;
  int lastOne = absG % 10;
  if (lastTwo >= 12 && lastTwo <= 14) return "gramów";
  if (lastOne >= 2 && lastOne <= 4) return "gramy";
  return "gramów";
}

const char* polishKilogramsWord(int kg) {
  int absKg = abs(kg);
  if (absKg == 1) return "kilogram";
  int lastTwo = absKg % 100;
  int lastOne = absKg % 10;
  if (lastTwo >= 12 && lastTwo <= 14) return "kilogramów";
  if (lastOne >= 2 && lastOne <= 4) return "kilogramy";
  return "kilogramów";
}

String formatWeightSpeechPL(int weightG) {
  int absG = abs(weightG);
  if (absG < 1000) {
    return String(weightG) + " " + polishGramsWord(weightG);
  }
  int kg = weightG / 1000;
  int remG = abs(weightG % 1000);
  if (remG == 0) {
    return String(kg) + " " + polishKilogramsWord(kg);
  }
  return String(kg) + " " + polishKilogramsWord(kg) + " i " + String(remG) + " " + polishGramsWord(remG);
}

// --- Całkowite wyłączenie radia Wi-Fi ---
void disableWiFi() {
  if (WiFi.getMode() != WIFI_OFF) {
    WiFi.disconnect(true, false);
    WiFi.mode(WIFI_OFF);
  }
}

// --- Odczyt wyniku na głos (Google Translate TTS po polsku dla M5Stack Basic DAC) ---
// Uwaga: AudioFileSourceHTTPStream obsługuje wyłącznie HTTP (nie HTTPS).
bool speakTextPL(const String& text, bool restoreSpeaker = true) {
  if (WiFi.status() != WL_CONNECTED) return false;

  M5.Speaker.end();

  String url = "http://translate.google.com/translate_tts?ie=UTF-8&tl=pl&client=tw-ob&q=" + urlEncode(text);

  AudioOutputI2S* out = new AudioOutputI2S(0, 1);
  AudioFileSourceHTTPStream* file = new AudioFileSourceHTTPStream(url.c_str());
  AudioFileSourceBuffer* buff = file ? new AudioFileSourceBuffer(file, 2048) : nullptr;
  AudioGeneratorMP3* mp3 = new AudioGeneratorMP3();

  bool played = false;
  if (out && file && buff && mp3) {
    out->SetGain(0.5);
    if (mp3->begin(buff, out)) {
      played = true;
      unsigned long startMs = millis();
      while (mp3->isRunning()) {
        if ((millis() - startMs) > TTS_TIMEOUT_MS) {
          Serial.println("[TTS] Timeout odtwarzania.");
          mp3->stop();
          break;
        }
        if (!mp3->loop()) {
          mp3->stop();
        }
        delay(1);
      }
    } else {
      Serial.println("[TTS] mp3->begin() nie powiodlo sie.");
    }
  } else {
    Serial.println("[TTS] Blad alokacji buforow audio.");
  }

  delete mp3;
  delete buff;
  delete file;
  delete out;

  if (restoreSpeaker) {
    M5.Speaker.begin();
    M5.Speaker.setVolume(45);
  }
  return played;
}

// --- Maksymalne ograniczenie poboru prądu i wyłączenie urządzenia ---
void shutdownDevice() {
  Serial.flush();

  // 1. Wyłączenie audio / DAC
  M5.Speaker.stop();
  M5.Speaker.end();

  // 2. Całkowite wyłączenie Wi-Fi
  disableWiFi();

  // 3. Wygaszenie i uśpienie ekranu
  M5.Display.fillScreen(BLACK);
  M5.Display.waitDisplay();
  M5.Display.setBrightness(0);
  M5.Display.sleep();

  // 4. Próba pełnego wyłączenia zasilania przez IP5306 (na baterii -> start przyciskiem POWER).
  //    Robimy to PRZED zablokowaniem GPIO 21 (SCK_PIN), bo w M5Stack Basic współdzieli on I2C z IP5306.
  M5.Power.powerOff();
  delay(500);

  // 5. Zabezpieczenie (gdy podłączone przez USB): uśpienie czujnika HX710/HX711
  //    (SCK=HIGH > 60 us -> Power-Down ~1 uA) i najgłębszy sen CPU bez źródeł wybudzenia
  pinMode(SCK_PIN, OUTPUT);
  digitalWrite(SCK_PIN, HIGH);
  delayMicroseconds(100);
  gpio_hold_en(static_cast<gpio_num_t>(SCK_PIN));
  gpio_deep_sleep_hold_en();

  esp_sleep_disable_wakeup_source(ESP_SLEEP_WAKEUP_ALL);
  esp_sleep_pd_config(ESP_PD_DOMAIN_RTC_PERIPH, ESP_PD_OPTION_OFF);
  esp_sleep_pd_config(ESP_PD_DOMAIN_RTC_SLOW_MEM, ESP_PD_OPTION_OFF);
  esp_sleep_pd_config(ESP_PD_DOMAIN_RTC_FAST_MEM, ESP_PD_OPTION_OFF);
  esp_deep_sleep_start();

  while (true) {
    delay(1000);
  }
}

// --- Pętla dla trybu 1 (waga pacjenta) i trybu 2 (waga moczu) ---
void loopSingleMeasurement() {
  // Auto-wyłączenie po okresie bezczynności (ochrona baterii)
  if ((millis() - g_lastActivityMs) >= IDLE_POWEROFF_MS) {
    drawCenteredScreen("BEZCZYNNOSC", YELLOW, "Wylaczanie...", WHITE);
    delay(800);
    shutdownDevice();
  }

  // Przycisk A (lewy): ręczne ponowne tarowanie
  if (M5.BtnA.wasPressed()) {
    g_lastActivityMs = millis();
    if (performTare()) {
      showReadyScreen();
    }
    return;
  }

  // Jeśli nie udało się jeszcze starować czujnika, nie mierzymy
  if (!g_tared) {
    delay(100);
    return;
  }

  float currentWeightKg = readFilteredWeightKg();
  if (isnan(currentWeightKg)) {
    delay(50);
    return;
  }

  // Podgląd na żywo na dole ekranu
  drawLiveWeight(currentWeightKg, CYAN);

  // Wymagamy 3 kolejnych odczytów >= 10 g (eliminuje fałszywe wyzwolenie)
  if (currentWeightKg >= TRIGGER_THRESHOLD_KG) {
    g_triggerHits++;
    g_lastActivityMs = millis();
  } else {
    g_triggerHits = 0;
  }

  if (g_triggerHits >= 3) {
    g_triggerHits = 0;
    playBeep(850, 40, 1);
    drawCenteredScreen("WZROST WAGI...", CYAN, "Czekam na stabilizacje", WHITE);

    // Pętla oczekująca na stabilizację (zarówno przy wzroście, jak i spadku/drganiach)
    float prevWeightKg = currentWeightKg;
    int stableHits = 0;
    int dropHits = 0;
    unsigned long stabilizeStartMs = millis();

    while (stableHits < 4) {
      M5.update();
      if (M5.BtnA.wasPressed()) {
        if (performTare()) showReadyScreen();
        return;
      }
      if ((millis() - stabilizeStartMs) > STABILIZE_TO_MS) {
        drawCenteredScreen("NIE STABILNA", ORANGE, "Sprobuje ponownie", WHITE);
        delay(1200);
        showReadyScreen();
        return;
      }

      delay(100);
      float w = readFilteredWeightKg(true);
      if (isnan(w)) continue;

      g_lastActivityMs = millis();
      drawLiveWeight(w, YELLOW);

      if (w < TRIGGER_THRESHOLD_KG) {
        dropHits++;
        if (dropHits >= 3) {
          showReadyScreen();
          return;
        }
      } else {
        dropHits = 0;
      }

      float diff = fabsf(w - prevWeightKg);
      if (diff > STABILITY_EPS_KG) {
        prevWeightKg = w;
        stableHits = 0;
      } else {
        stableHits++;
      }
      Serial.printf("[STAB] w=%.3f prev=%.3f diff=%.3f hits=%d/4\n", w, prevWeightKg, diff, stableHits);
    }

    // Zbieranie 8 filtrowanych pomiarów i średnia ucięta (odrzuca min i max)
    drawCenteredScreen("POMIAR...", CYAN, "Zbieram 8 probek", WHITE);
    float samplesKg[FINAL_SAMPLE_COUNT];
    int validCount = 0;
    unsigned long sampleStartMs = millis();

    while (validCount < FINAL_SAMPLE_COUNT) {
      M5.update();
      if (M5.BtnA.wasPressed()) {
        if (performTare()) showReadyScreen();
        return;
      }
      if ((millis() - sampleStartMs) > SAMPLE_TO_MS) {
        break;
      }

      float w = readFilteredWeightKg(true);
      if (!isnan(w)) {
        samplesKg[validCount++] = w;
        delay(50);
      } else {
        delay(20);
      }
    }

    if (validCount < FINAL_SAMPLE_COUNT) {
      drawCenteredScreen("BLAD POMIARU", RED, "Sprobuj ponownie", WHITE);
      delay(1500);
      showReadyScreen();
      return;
    }

    // Sortowanie rosnące (8 elementów)
    for (int i = 1; i < validCount; i++) {
      float key = samplesKg[i];
      int j = i - 1;
      while (j >= 0 && samplesKg[j] > key) {
        samplesKg[j + 1] = samplesKg[j];
        j--;
      }
      samplesKg[j + 1] = key;
    }

    // Średnia ucięta: odrzucamy najniższy i najwyższy pomiar
    float sumKg = 0.0f;
    for (int i = 1; i < validCount - 1; i++) {
      sumKg += samplesKg[i];
    }
    float avgWeightKg = sumKg / (validCount - 2);
    float minSampleKg = samplesKg[0];
    float maxSampleKg = samplesKg[validCount - 1];

    // Zabezpieczenie: jeśli po ustabilizowaniu waga spadła poniżej 10 g, przerywamy i wracamy do czekania
    if (avgWeightKg < TRIGGER_THRESHOLD_KG) {
      showReadyScreen();
      return;
    }

    int avgWeightG = static_cast<int>(roundf(avgWeightKg * 1000.0f));
    long avgDeltaRaw = static_cast<long>(roundf(avgWeightKg * CALIBRATION_FACTOR));
    const char* eventType = getModeEventType();
    Serial.printf("[RESULT] mode=%s offset=%ld delta=%ld avgRaw=%ld kg=%.3f g=%d sampleSpread=%.3f kg\n",
                  eventType, offset, avgDeltaRaw, offset + avgDeltaRaw, avgWeightKg, avgWeightG, maxSampleKg - minSampleKg);

    // Wyświetlenie wyniku na ekranie 320x240
    M5.Display.fillScreen(BLACK);
    M5.Display.setTextDatum(middle_center);
    M5.Display.setTextPadding(0);

    M5.Display.setTextColor(YELLOW, BLACK);
    M5.Display.setTextSize(2);
    M5.Display.drawString(getModeTitle(), cx, cy - 65);

    char resultKg[20];
    snprintf(resultKg, sizeof(resultKg), "%.3f kg", avgWeightKg);
    M5.Display.setTextColor(WHITE, BLACK);
    M5.Display.setTextSize(5);
    M5.Display.drawString(resultKg, cx, cy - 15);

    char resultG[20];
    snprintf(resultG, sizeof(resultG), "(%d g)", avgWeightG);
    M5.Display.setTextColor(GREEN, BLACK);
    M5.Display.setTextSize(3);
    M5.Display.drawString(resultG, cx, cy + 35);

    // Wysyłka pomiaru do Firestore
    M5.Display.setTextColor(CYAN, BLACK);
    M5.Display.setTextSize(2);
    M5.Display.drawString("Wysylanie danych...", cx, cy + 80);

    bool ok = sendRecordToFirestore(String(eventType), avgWeightKg);
    M5.Display.fillRect(0, cy + 65, M5.Display.width(), 35, BLACK);
    if (ok) {
      M5.Display.setTextColor(GREEN, BLACK);
      M5.Display.drawString("Wyslano pomyslnie!", cx, cy + 80);
    } else {
      M5.Display.setTextColor(RED, BLACK);
      M5.Display.drawString("Blad wysylki!", cx, cy + 80);
    }
    unsigned long statusShownAtMs = millis();

    // Odczytanie wyniku na głos (bez ponownego uruchamiania głośnika przed wyłączeniem)
    String speechPrefix = (g_mode == MODE_URINE_WEIGHT) ? "Waga moczu to " : "Waga pacjenta to ";
    String speech = speechPrefix + formatWeightSpeechPL(avgWeightG);
    speakTextPL(speech, false);

    // Natychmiastowe wyłączenie Wi-Fi po zakończeniu odczytu głosowego
    disableWiFi();

    // Zapewnienie minimalnego czasu wyświetlania wyniku i statusu wysyłki przed wyłączeniem
    unsigned long elapsedMs = millis() - statusShownAtMs;
    if (elapsedMs < RESULT_DISPLAY_MS) {
      delay(RESULT_DISPLAY_MS - elapsedMs);
    }

    // Wyłączenie / uśpienie urządzenia
    shutdownDevice();
  }

  delay(80);
}

// --- Pętla dla trybu 3: waga specjalistyczna PD (sekwencja z waga_PD.ino) ---
void loopPdCycle() {
  // Ręczne sterowanie awaryjne (przyciski A / B / C)
  if (M5.BtnA.wasPressed()) {
    performTare();
    return;
  }
  if (M5.BtnB.wasPressed()) {
    // Ręczne przejście do kolejnego stanu w razie potrzeby
    resetStabilityTracker();
    g_inflowEstimateValid = false;
    g_pdState = static_cast<CycleState>((g_pdState + 1) % 6);
    M5.Display.fillScreen(BLACK);
    return;
  }
  if (M5.BtnC.wasPressed()) {
    // Pełny reset cyklu od kroku 1
    performTare();
    g_drainStarted = false;
    g_flowRateStartReached = false;
    g_flowRateEndReached = false;
    g_drainFlowRateValid = false;
    g_drainFlowRateGPerMin = 0.0f;
    g_inflowEstimateValid = false;
    g_pdState = STATE_WEIGH_FRESH;
    return;
  }

  if (!g_tared) {
    delay(100);
    return;
  }

  if (g_pdState == STATE_INFUSING) {
    loopInflowEstimate();
    delay(80);
    return;
  }

  float weightKg = readFilteredWeightKg();
  if (isnan(weightKg)) {
    drawCenteredScreen("BLAD CZUJNIKA", RED, "Sprawdz polaczenie", WHITE, "BtnA: ponow tare", YELLOW);
    delay(500);
    M5.Display.fillScreen(BLACK);
    return;
  }
  if (fabsf(weightKg) < 0.001f) weightKg = 0.000f;

  switch (g_pdState) {
    // KROK 3: Tarowanie (gdy wywołane z cyklu)
    case STATE_TARE: {
      performTare();
      g_pdState = STATE_WEIGH_FRESH;
      break;
    }

    // KROK 4: Ważenie świeżego płynu do ustabilizowania i zapis w dzienniku
    case STATE_WEIGH_FRESH: {
      char extra[48] = "Zawies worek (>0.5 kg)";
      if (weightKg >= PD_MIN_BAG_WEIGHT_KG) {
        if (!g_isStabilizing || fabsf(weightKg - g_refStableWeight) > PD_STABILITY_WINDOW_KG) {
          g_refStableWeight = weightKg;
          g_stableSinceMs = millis();
          g_isStabilizing = true;
        }
        unsigned long elapsed = millis() - g_stableSinceMs;
        snprintf(extra, sizeof(extra), "Stabilizacja: %.1f / %.1f s", elapsed / 1000.0f, PD_FRESH_STABLE_MS / 1000.0f);

        if (elapsed >= PD_FRESH_STABLE_MS) {
          drawCenteredScreen("Zapis swiezego...", YELLOW);

          bool ok = sendRecordToFirestore("fresh", weightKg);
          playBeep(1200, 150, ok ? 1 : 3, 80);

          // Zachowujemy poprzedni świeży worek dla nadchodzącego drenażu,
          // a nowy zapisujemy jako "next_fresh" dla kolejnego cyklu.
          prefs.putFloat("next_fresh", weightKg);
          prefs.putBool("has_next", true);

          resetStabilityTracker();
          M5.Display.fillScreen(BLACK);
          g_pdState = STATE_WAIT_ZERO;
          break;
        }
      } else {
        resetStabilityTracker();
      }
      drawPdStatusScreen(weightKg, "4. PRZYGOTOWANIE", DARKGREEN, "Wazenie worka", extra);
      break;
    }

    // KROK 5a: Oczekiwanie na powrót wagi do ~0 po zdjęciu świeżego worka
    case STATE_WAIT_ZERO: {
      if (fabsf(weightKg) <= PD_ZERO_THRESHOLD_KG) {
        if (!g_isStabilizing) {
          g_stableSinceMs = millis();
          g_isStabilizing = true;
        }
        if ((millis() - g_stableSinceMs) >= PD_ZERO_STABLE_MS) {
          g_drainBaseWeightKg = weightKg;
          g_drainStarted = false;
          resetStabilityTracker();
          M5.Display.fillScreen(BLACK);
          g_pdState = STATE_DRAINING;
          break;
        }
      } else {
        resetStabilityTracker();
      }
      drawPdStatusScreen(weightKg, "5. WYPLYW", MAROON, "Zdejmij worek");
      break;
    }

    // KROK 5b: Pomiar drenowania; koniec po powrocie masy do zera na 5 sekund
    case STATE_DRAINING: {
      float drainedMassKg = weightKg - g_drainBaseWeightKg;
      char extra[48] = "";

      if (!g_drainStarted) {
        if (drainedMassKg >= PD_DRAIN_START_KG) {
          g_drainStarted = true;
          g_drainMinWeightReached = false;
          g_drainStartMs = millis();
          g_drainFinalMassKg = drainedMassKg;
          g_flowRateStartMs = 0;
          g_flowRateEndMs = 0;
          g_drainFlowRateGPerMin = 0.0f;
          g_flowRateStartReached = false;
          g_flowRateEndReached = false;
          g_drainFlowRateValid = false;
          resetStabilityTracker();
        }
      } else {
        unsigned long nowMs = millis();
        if (drainedMassKg >= PD_DRAIN_MIN_COMPLETION_KG) {
          g_drainMinWeightReached = true;
        }
        if (!g_flowRateStartReached && drainedMassKg >= PD_FLOW_RATE_START_KG) {
          g_flowRateStartMs = nowMs;
          g_flowRateStartReached = true;
        }
        if (!g_flowRateEndReached && drainedMassKg >= PD_FLOW_RATE_END_KG) {
          g_flowRateEndMs = nowMs;
          g_flowRateEndReached = true;
          if (g_flowRateStartReached) {
            unsigned long flowIntervalMs = g_flowRateEndMs - g_flowRateStartMs;
            if (flowIntervalMs > 0) {
              const double flowRateGPerMin =
                  (PD_FLOW_RATE_END_KG - PD_FLOW_RATE_START_KG) * 1000.0 * 60000.0 / flowIntervalMs;
              g_drainFlowRateGPerMin = static_cast<float>(flowRateGPerMin);
              g_drainFlowRateValid = isfinite(g_drainFlowRateGPerMin) && g_drainFlowRateGPerMin > 0.0f;
            }
          }
        }

        bool nearZero = fabsf(drainedMassKg) <= PD_ZERO_THRESHOLD_KG
                        && g_drainMinWeightReached;
        if (nearZero) {
          if (!g_isStabilizing) {
            g_stableSinceMs = nowMs;
            g_isStabilizing = true;
          }
        } else {
          g_drainFinalMassKg = drainedMassKg;
          resetStabilityTracker();
        }

        unsigned long elapsedSec = (nowMs - g_drainStartMs) / 1000UL;
        if (g_isStabilizing) {
          unsigned long nearZeroMs = nowMs - g_stableSinceMs;
          snprintf(extra, sizeof(extra), "Masa ~0: %.1f/5s", nearZeroMs / 1000.0f);

          if (nearZeroMs >= PD_DRAIN_ZERO_CONFIRM_MS) {
            g_drainDurationSec = (g_stableSinceMs - g_drainStartMs) / 1000UL;

            // Obliczenie ultrafiltracji: aktualny drenaż minus poprzedni świeży worek
            float ufKg = 0.0f;
            char ufBuf[32] = "";
            if (g_hasPrevFresh) {
              ufKg = g_drainFinalMassKg - g_prevFreshWeightKg;
              snprintf(ufBuf, sizeof(ufBuf), "UF: %+.0f ml", ufKg * 1000.0f);
            }

            drawCenteredScreen("Zapis drenazu...", YELLOW, ufBuf, WHITE);

            float flowRateForRecord = g_drainFlowRateValid ? g_drainFlowRateGPerMin : 0.0f;
            bool ok = sendRecordToFirestore("drain", g_drainFinalMassKg, ufKg, g_drainDurationSec, flowRateForRecord);
            playBeep(1500, 200, ok ? 2 : 3, 80);

            // Teraz aktualny świeży worek (z kroku 2) staje się "poprzednim" dla kolejnego cyklu
            if (prefs.getBool("has_next", false)) {
              g_prevFreshWeightKg = prefs.getFloat("next_fresh", 0.0f);
              g_hasPrevFresh = true;
              prefs.putFloat("prev_fresh", g_prevFreshWeightKg);
              prefs.putBool("has_prev", true);
              prefs.putBool("has_next", false);
            }

            // Przejście do kroku 4 (przepłukanie drenu)
            g_flushStartWeightKg = weightKg;
            resetStabilityTracker();
            M5.Display.fillScreen(BLACK);
            g_pdState = STATE_FLUSHING;
            break;
          }
        } else {
          if (g_drainFlowRateValid) {
            snprintf(extra, sizeof(extra), "Srednia: %.0f g/min", g_drainFlowRateGPerMin);
          } else if (g_flowRateStartReached) {
            snprintf(extra, sizeof(extra), "Pomiar 500-1000 g");
          } else {
            snprintf(extra, sizeof(extra), "Czas: %lus | czekam na 500g", elapsedSec);
          }
        }
      }
      const char* drainInstruction = g_isStabilizing
                                       ? "Czekaj na zero"
                                       : (g_drainStarted ? "Pomiar wyplywu" : "Otworz zacisk");
      const char* drainHint = (g_drainStarted && !g_isStabilizing)
                                ? "Po wyplywie podnies worek"
                                : (!g_drainStarted ? "Umiesc worek drenazowy na wadze" : "");
      drawPdStatusScreen(drainedMassKg, "5. WYPLYW", MAROON, drainInstruction, extra, drainHint);
      break;
    }

    // KROK 6: Wykrycie przyrostu masy podczas przepłukania
    case STATE_FLUSHING: {
      float flushDeltaKg = weightKg - g_flushStartWeightKg;
      char extra[48];
      snprintf(extra, sizeof(extra), "Przyrost: %.0f/%.0fg", flushDeltaKg * 1000.0f, PD_FLUSH_DELTA_KG * 1000.0f);

      if (flushDeltaKg >= PD_FLUSH_DELTA_KG) {
        g_inflowEstimateValid = calculateInflowEstimateMs(g_inflowEstimatedMs);
        g_inflowStartMs = millis();
        g_inflowCountdownDrawn = false;
        g_inflowErrorShown = false;

        char estimateText[32];
        if (g_inflowEstimateValid) {
          unsigned long estimateSec = g_inflowEstimatedMs / 1000UL;
          if ((g_inflowEstimatedMs % 1000UL) > 0) estimateSec++;
          snprintf(estimateText, sizeof(estimateText), "Szacunek: %lu:%02lu",
                   estimateSec / 60UL, estimateSec % 60UL);
        } else {
          snprintf(estimateText, sizeof(estimateText), "Czas: nieznany");
        }
        drawCenteredScreen("PRZYROST OK", GREEN, "Rozpocznij wplyw", WHITE,
                           estimateText, CYAN);
        playBeep(2000, 300, 3, 80);
        delay(2000);
        g_pdState = STATE_INFUSING;
        break;
      }

      drawPdStatusScreen(weightKg, "6. PRZEPL.", PURPLE, "Przeplukanie", extra,
                         "Zacisk pozostaje otwarty");
      break;
    }

    case STATE_INFUSING:
      break;
  }

  delay(80);
}

// --- Główny przebieg ---
void setup() {
  auto cfg = M5.config();
  M5.begin(cfg);
  Serial.begin(115200);

  cx = M5.Display.width() / 2;
  cy = M5.Display.height() / 2;
  M5.Display.setTextDatum(middle_center);

  // Zwolnienie blokady stanu pinu po ewentualnym wyjściu z głębokiego snu
  gpio_deep_sleep_hold_dis();
  gpio_hold_dis(static_cast<gpio_num_t>(SCK_PIN));
  pinMode(DOUT_PIN, INPUT);
  pinMode(SCK_PIN, OUTPUT);
  digitalWrite(SCK_PIN, LOW);

  M5.Speaker.setVolume(45);

  // 1. Odczyt stanu przycisków przy starcie (1: waga pacjenta, 2: mocz, 3: PD)
  detectStartupMode();
  Serial.printf("[MODE] Wybrany tryb: %d (%s)\n", static_cast<int>(g_mode), getModeTitle());

  drawCenteredScreen(getModeTitle(), GREEN, "Uruchamianie...", WHITE);
  playBeep(900, 50, static_cast<int>(g_mode), 60);
  waitForButtonsReleased();

  // Wczytanie poprzedniej masy świeżego worka z pamięci Flash (NVS) dla trybu PD
  if (g_mode == MODE_PD_SCALE) {
    prefs.begin("dialysis", false);
    g_hasPrevFresh = prefs.getBool("has_prev", false);
    g_prevFreshWeightKg = prefs.getFloat("prev_fresh", 0.0f);
  }

  drawCenteredScreen("Laczenie WiFi...", CYAN, getModeTitle(), LIGHTGREY);
  if (ensureWiFiConnected()) {
    syncTimeNTP(NTP_WAIT_MS);
    if (!signInWithEmailPassword()) {
      drawCenteredScreen("Blad Firebase", ORANGE, "Pomiar zadziala offline", WHITE);
      delay(1500);
    }
  } else {
    drawCenteredScreen("Brak WiFi", ORANGE, "Pomiar zadziala offline", WHITE);
    delay(1500);
  }

  // 2. Tarowanie po włączeniu
  if (performTare()) {
    if (g_mode == MODE_PD_SCALE) {
      g_pdState = STATE_WEIGH_FRESH;
    } else {
      showReadyScreen();
    }
  } else if (g_mode == MODE_PD_SCALE) {
    g_pdState = STATE_WEIGH_FRESH;
  }

  g_lastActivityMs = millis();
}

void loop() {
  M5.update();

  if (g_mode == MODE_PD_SCALE) {
    loopPdCycle();
  } else {
    loopSingleMeasurement();
  }
}
