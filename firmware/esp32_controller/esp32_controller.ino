#include <WiFi.h>

void setup() {
  Serial.begin(115200);
  delay(2000);

  WiFi.mode(WIFI_AP);

  bool success = WiFi.softAP(
    "ESP32-TEST",
    "12345678"
  );

  if (success) {
    Serial.println("Hotspot started successfully!");
    Serial.print("IP Address: ");
    Serial.println(WiFi.softAPIP());
  } else {
    Serial.println("Hotspot failed!");
  }
}

void loop() {
  delay(1000);
}