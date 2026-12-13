/* =========================================
   ESP32-C3 CONTROLLER DASHBOARD
   Hardware: 6 servo slots + 2 LEDs
   Connects to the ESP32 over Wi-Fi (mDNS name first, then IP)
========================================= */

// Set to true to use the dashboard without any hardware.
const DEMO_MODE = false;

// Addresses to try, in order, when the dashboard looks for the ESP32.
const ADDRESS_CANDIDATES = [
    ...(location.protocol === "http:" || location.protocol === "https:" ? [location.origin] : []),
    "http://esp32controller.local",
    "http://192.168.4.1"
];

const CONNECTION_TIMEOUT_MS = 1500;
const CONNECTION_CHECK_INTERVAL_MS = 5000;
const SERVO_SEND_INTERVAL_MS = 50;

const CENTER_ANGLE = 90;


// =========================================
// 1. HARDWARE CONFIGURATION
// =========================================

const servos = [
    { id: 1, angle: CENTER_ANGLE },
    { id: 2, angle: CENTER_ANGLE },
    { id: 3, angle: CENTER_ANGLE },
    { id: 4, angle: CENTER_ANGLE },
    { id: 5, angle: CENTER_ANGLE },
    { id: 6, angle: CENTER_ANGLE }
];

const leds = [
    { id: 1, state: false },
    { id: 2, state: false }
];


// =========================================
// 2. CONNECTION TO THE ESP32
// =========================================

let deviceAddress = null;
let activeServos = 4;
let servoReady = [true,true,true,true,false,false];
let lastCommand = 0;

const connectionPill = document.getElementById("connectionPill");
const connectionText = document.getElementById("connectionText");
const deviceMode = document.getElementById("deviceMode");


function setConnectionStatus(isConnected) {

    document.querySelectorAll("#servoContainer input, #ledContainer input, #centerAll, #ledsOff").forEach(el => el.disabled = !isConnected && !DEMO_MODE);
    servos.forEach((s,i)=>{const el=document.getElementById(`servoSlider${s.id}`); el.disabled=(!isConnected && !DEMO_MODE) || i>=activeServos || !servoReady[i]; document.getElementById(`servoAvailability${s.id}`).textContent=i>=activeServos?"Reserved for pitching":servoReady[i]?"Enabled":"PWM unavailable";});
    document.getElementById("servoTotal").textContent=activeServos;
    connectionPill.classList.toggle("online", isConnected);
    connectionPill.classList.toggle("offline", !isConnected);

    if (DEMO_MODE) {
        connectionText.textContent = "Demo mode";
        deviceMode.textContent = "Demo";
        return;
    }

    if (isConnected) {
        connectionText.textContent = "Connected";
        deviceMode.textContent = deviceAddress.replace("http://", "");
    } else {
        connectionText.textContent = "Not connected";
        deviceMode.textContent = "Disconnected";
        document.getElementById("networkMode").textContent = "Device unreachable";
    }
}


// Returns true if the ESP32 answers at this address

async function pingAddress(address) {

    const controller = new AbortController();

    const timer = setTimeout(
        () => controller.abort(),
        CONNECTION_TIMEOUT_MS
    );

    try {

        const response = await fetch(
            address + "/status",
            { signal: controller.signal }
        );

        if (!response.ok) return false;
        const status = await response.json();
        if (!status.connected) return false;
        document.getElementById("networkMode").textContent = status.mode + (status.routerIp ? " | Router IP: " + status.routerIp : "");
        activeServos = status.activeServos === 6 ? 6 : 4;
        servoReady = status.servoReady || [true,true,true,true,false,false];
        if (status.servos && Date.now() - lastCommand > 2000 && !document.querySelector("input[type=range]:active")) {
            servos.forEach((servo,i) => { servo.angle = status.servos[i]; drawServo(servo); });
            leds.forEach((led,i) => { led.state = !!status.leds[i]; drawLED(led); });
            updateServoCount(); updateLEDCount();
        }
        return true;

    } catch (error) {

        return false;

    } finally {

        clearTimeout(timer);

    }
}


// Builds the list of addresses to try (custom address first)

function getAddressesToTry() {

    const customAddress =
        document.getElementById("customAddress").value.trim();

    if (customAddress) {
        return [customAddress.replace(/\/+$/, "")];
    }

    return location.protocol === "https:" ? [location.origin] : ADDRESS_CANDIDATES;
}


// Looks for the ESP32 and remembers the first address that works

async function findDevice() {

    const addresses = getAddressesToTry();

    for (const address of addresses) {

        const isReachable = await pingAddress(address);

        if (isReachable) {
            deviceAddress = address;
            setConnectionStatus(true);
            return true;
        }
    }

    deviceAddress = null;
    setConnectionStatus(false);
    return false;
}


// Runs every few seconds to keep the status up to date

async function checkConnection() {

    if (DEMO_MODE) {
        return;
    }

    if (deviceAddress === null) {
        await findDevice();
        return;
    }

    const isReachable = await pingAddress(deviceAddress);

    if (!isReachable) {
        await findDevice();
    }
}


// Sends one command to the ESP32

async function sendRequest(path) {

    if (DEMO_MODE || deviceAddress === null) {
        return;
    }

    try {

        lastCommand = Date.now();
        const response = await fetch(deviceAddress + path, {method:"POST", headers:{"X-Controller-Command":"1"}});
        if (!response.ok) throw new Error("Command rejected");

    } catch (error) {

        deviceAddress = null;
        setConnectionStatus(false);

    }
}


function sendServoCommand(id, angle) {

    sendRequest(`/servo?id=${id}&angle=${angle}`);

}


function sendLEDCommand(id, state) {

    const stateNumber = state ? 1 : 0;

    sendRequest(`/led?id=${id}&state=${stateNumber}`);

}


// =========================================
// 3. SERVO CONTROL
// =========================================

const servoContainer = document.getElementById("servoContainer");

const lastServoSendTime = {};


// Moves the dial and updates the angle text for one servo

function drawServo(servo) {

    const slider = document.getElementById(`servoSlider${servo.id}`);
    const valueLabel = document.getElementById(`servoValue${servo.id}`);
    const needle = document.getElementById(`servoNeedle${servo.id}`);
    const fill = document.getElementById(`servoFill${servo.id}`);

    slider.value = servo.angle;
    valueLabel.textContent = servo.angle + "°";

    needle.style.transform = `rotate(${servo.angle}deg)`;

    fill.setAttribute("stroke-dasharray", `${servo.angle} 180`);
}


// Sends the angle, but no more often than every 50 ms

function sendServoThrottled(servo) {

    const now = Date.now();
    const lastTime = lastServoSendTime[servo.id] || 0;

    if (now - lastTime >= SERVO_SEND_INTERVAL_MS) {
        lastServoSendTime[servo.id] = now;
        sendServoCommand(servo.id, servo.angle);
    }
}


servos.forEach(servo => {

    const card = document.createElement("div");
    card.className = "control-card";

    card.innerHTML = `
        <div class="card-head">
            <h3>Servo ${servo.id} · GPIO ${[1,3,4,5,6,7][servo.id-1]}</h3>
            <span class="range-value" id="servoValue${servo.id}">90°</span>
        </div>

        <small id="servoAvailability${servo.id}"></small>
        <svg class="dial" viewBox="0 0 200 118" aria-hidden="true">
            <path class="dial-track" d="M 20 100 A 80 80 0 0 1 180 100" pathLength="180"/>
            <path class="dial-fill" id="servoFill${servo.id}"
                  d="M 20 100 A 80 80 0 0 1 180 100" pathLength="180"
                  stroke-dasharray="90 180"/>
            <line class="dial-needle" id="servoNeedle${servo.id}"
                  x1="100" y1="100" x2="38" y2="100"/>
            <circle class="dial-hub" cx="100" cy="100" r="7"/>
            <text class="dial-label" x="20" y="116">0°</text>
            <text class="dial-label" x="100" y="40">90°</text>
            <text class="dial-label" x="180" y="116">180°</text>
        </svg>

        <input
            type="range"
            min="0"
            max="180"
            value="90"
            id="servoSlider${servo.id}"
            aria-label="Servo ${servo.id} angle"
        >
    `;

    servoContainer.appendChild(card);

    const slider = document.getElementById(`servoSlider${servo.id}`);

    // While dragging: update the screen and send (throttled)
    slider.addEventListener("input", function () {

        servo.angle = Number(this.value);

        drawServo(servo);
        updateServoCount();
        sendServoThrottled(servo);

    });

    // When released: always send the final angle
    slider.addEventListener("change", function () {

        servo.angle = Number(this.value);

        sendServoCommand(servo.id, servo.angle);

    });

    drawServo(servo);

});


// Counts servos that are not at the center position

function updateServoCount() {

    const count = servos.filter(
        servo => servo.id<=activeServos && servoReady[servo.id-1] && servo.angle !== CENTER_ANGLE
    ).length;

    document.getElementById("activeServoCount").textContent = count;
}


// =========================================
// 4. LED CONTROL
// =========================================

const ledContainer = document.getElementById("ledContainer");


// Updates one LED card (lamp glow, label, switch)

function drawLED(led) {

    const card = document.getElementById(`ledCard${led.id}`);
    const label = document.getElementById(`ledState${led.id}`);
    const toggle = document.getElementById(`ledSwitch${led.id}`);

    card.classList.toggle("on", led.state);
    label.classList.toggle("on", led.state);
    label.textContent = led.state ? "ON" : "OFF";
    toggle.checked = led.state;
}


function updateLEDCount() {

    const count = leds.filter(led => led.state).length;

    document.getElementById("activeLedCount").textContent = count;
}


leds.forEach(led => {

    const card = document.createElement("div");
    card.className = "gpio-card";
    card.id = `ledCard${led.id}`;

    card.innerHTML = `
        <div class="lamp"></div>

        <div class="led-info">
            <h3>LED ${led.id} · GPIO ${[8,10][led.id-1]}</h3>
            <div class="pin-number">Digital output</div>
            <span class="state" id="ledState${led.id}">OFF</span>
        </div>

        <label class="switch">
            <input type="checkbox" id="ledSwitch${led.id}"
                   aria-label="Toggle LED ${led.id}">
            <span class="slider-toggle"></span>
        </label>
    `;

    ledContainer.appendChild(card);

    document
        .getElementById(`ledSwitch${led.id}`)
        .addEventListener("change", function () {

            led.state = this.checked;

            drawLED(led);
            updateLEDCount();
            sendLEDCommand(led.id, led.state);

        });

});


// =========================================
// 5. QUICK ACTIONS
// =========================================

document.getElementById("centerAll").addEventListener("click", function () {

    servos.filter(s=>s.id<=activeServos && servoReady[s.id-1]).forEach(servo => {

        servo.angle = CENTER_ANGLE;

        drawServo(servo);
        sendServoCommand(servo.id, servo.angle);

    });

    updateServoCount();

});


document.getElementById("ledsOff").addEventListener("click", function () {

    leds.forEach(led => {

        led.state = false;

        drawLED(led);
        sendLEDCommand(led.id, led.state);

    });

    updateLEDCount();

});


// =========================================
// 6. SETTINGS
// =========================================

document.getElementById("testConnection").addEventListener("click", async function () {

    connectionText.textContent = "Looking for device";

    const isFound = await findDevice();

    if (!isFound) {
        alert(
            "The ESP32 was not found.\n\n" +
            "Check that this computer is on the ESP32-Controller Wi-Fi " +
            "network and that the ESP32 is powered."
        );
    }

});


// =========================================
// 7. SIDEBAR HIGHLIGHT WHILE SCROLLING
// =========================================

const navLinks = document.querySelectorAll(".nav-link");
const sections = document.querySelectorAll(".dashboard-section");

const sectionObserver = new IntersectionObserver(entries => {

    entries.forEach(entry => {

        if (!entry.isIntersecting) {
            return;
        }

        navLinks.forEach(link => {
            link.classList.toggle(
                "active",
                link.getAttribute("href") === "#" + entry.target.id
            );
        });

    });

}, { rootMargin: "-40% 0px -55% 0px" });

sections.forEach(section => sectionObserver.observe(section));


// =========================================
// 8. START
// =========================================

function initializeDashboard() {

    document.getElementById("servoTotal").textContent = servos.length;

    updateServoCount();
    updateLEDCount();

    if (DEMO_MODE) {
        setConnectionStatus(false);
        return;
    }

    setConnectionStatus(false);
    findDevice();

    setInterval(checkConnection, CONNECTION_CHECK_INTERVAL_MS);
}

initializeDashboard();
