#pragma once
const char* WIFI_SSID = ""; // 2.4 GHz router SSID; blank = hotspot only
const char* WIFI_PASSWORD = "";
const char* AP_PASSWORD = "ChangeMe123"; // change before use, minimum 8 characters
const char* LOCAL_PASSWORD = "ChangeLocal123"; // username admin; change before use
const char* CLOUD_URL = ""; // HTTPS origin, no trailing slash
const char* DEVICE_TOKEN = ""; // same as server DEVICE_TOKEN
const char* ROOT_CA = ""; // PEM root CA of cloud host, required for TLS

constexpr int ACTIVE_SERVOS = 4; // change to 6 for pitching day
