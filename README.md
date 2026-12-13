ESP32-C3 UNIVERSAL CONTROL DASHBOARD — 4 active / 6 available servos / 2 LEDs

1. Arduino IDE: install Espressif esp32 board package (3.x), ArduinoJson 7 (native LEDC PWM, no servo library needed). Open
   firmware/esp32_controller/esp32_controller.ino. Select ESP32C3 Dev Module
   (or exact board), USB CDC On Boot if needed, and upload.
2. Edit config.h: set unique AP_PASSWORD and LOCAL_PASSWORD. Leave WIFI_SSID
   blank for hotspot-only testing. Connect to ESP32-Controller, open
   http://192.168.4.1 or http://esp32controller.local, login admin / LOCAL_PASSWORD.
   The dashboard is embedded in firmware; no filesystem upload or PC web server.
3. Router mode: set WIFI_SSID and WIFI_PASSWORD for a 2.4 GHz network,
   upload again. Join same router on phone, open http://esp32controller.local
   or router IP printed in Serial Monitor (115200). AP remains active.
   mDNS is local only; some clients/routers block it. Use IP if needed.
4. Cloud: deploy the WHOLE project to a Node.js hosting service with HTTPS
   termination (e.g. a Node web service). Start command: node cloud/server.js.
   Set environment DEVICE_TOKEN (random 24+ chars), DASHBOARD_PASSWORD
   (unique 12+ chars); PORT is supplied by host or defaults to 3000.
   Set CLOUD_URL to the public HTTPS origin, DEVICE_TOKEN to matching value,
   ROOT_CA to the trusted root CA PEM for that host (not leaf certificate),
   using a C++ raw string R"PEM(-----BEGIN CERTIFICATE-----\n...
-----END CERTIFICATE-----)PEM". Upload again. NTP must be reachable for TLS.
   Open HTTPS origin on any internet-connected device; login admin / cloud
   DASHBOARD_PASSWORD. Cloud status appears after ESP polls successfully.
   Do not publish config.h with real secrets or expose ESP HTTP to internet.
   No CORS is needed; use hosted pages rather than opening index.html directly.
5. Pins: servo 1/2/3/4 = GPIO 1/3/4/5; LED 1/2 = GPIO 8/10 (GPIO8 onboard active-low).
   External regulated 5V servo supply sized for combined stall current;
   join grounds, use resistors with LEDs. Verify safe servo travel before load.
   GPIO 6/7 reserved for servos 5/6; change ACTIVE_SERVOS to 6 in config.h and upload for pitching. GPIO8 is a strapping pin; do not pull it low at boot. PWM defaults to 1000–2000 us; verify servo specifications. At boot active servos command 90 degrees, LEDs off. Do not attach loaded mechanisms
   before verifying travel. GPIO signals are 3.3V, never apply 5V to GPIO.
6. Test: /status returns JSON; try each output, disconnect router, reconnect
   to hotspot, verify controls; then restore router and test cloud via mobile data.
   Cloud queue expires after 5 seconds; status is last reported commanded state,
   not measured physical position; commands are best effort, not guaranteed.
   Cloud is single-device, in-memory, no persistent schedules or provisioning.
   TLS polling can temporarily delay local HTTP handling on poor networks.
   Local HTTP basic auth is not encrypted; use trusted private networks only.
   This is a prototype, not a safety-critical controller.
