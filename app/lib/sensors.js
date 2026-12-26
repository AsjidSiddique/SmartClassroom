// What is connected and working. The ESP32 reports this; older firmware is judged from its readings.
const LIST = [
  { id: "pir", name: "PIR motion", pin: "D27", test: "Wave your hand in front of it.", fix: "Check VCC (VIN), OUT and GND." },
  { id: "ir", name: "IR object sensor", pin: "D19", test: "Put your hand close in front of it.", fix: "Check 3V3, GND and OUT." },
  { id: "flame", name: "Flame sensor", pin: "D26", test: "Hold a lighter nearby, carefully.", fix: "Check 3V3, DO and GND." },
  { id: "gas", name: "MQ-2 gas", pin: "D34", fix: "Check VIN, GND and the two resistors on AO." },
  { id: "ldr", name: "Light sensor (LDR)", pin: "D35", fix: "Check 3V3, AO and GND." },
  { id: "dht", name: "DHT22 temperature", pin: "D32", fix: "Check 3V3, DATA and GND." },
];

function guess(d) {
  return {
    pir: d.motion ? "ok" : "untested",
    flame: d.flame ? "ok" : "untested",
    gas: d.gas == null || d.gas < 50 ? "missing" : "ok",
    ldr: d.ldr == null || d.ldr < 20 ? "missing" : "ok",
    dht: d.temp == null ? "missing" : "ok",
  };
}

export function sensorHealth(data) {
  const state = data.sensors || guess(data);
  return LIST.map(s => ({ ...s, state: state[s.id] || "untested" }));
}
