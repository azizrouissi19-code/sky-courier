/*
 * Sky Courier tilt controller: ESP32 + MPU6050.
 *
 * Wiring:  MPU6050 VCC -> 3V3,  GND -> GND,  SDA -> GPIO 21,  SCL -> GPIO 22
 * Optional buttons, each between the pin and GND:
 *          GPIO 25 faster, GPIO 26 slower, GPIO 27 looping, GPIO 14 barrel roll
 * Hold the board with the MPU6050 X arrow pointing forward, chip facing up.
 * Keep it still for the first 2 seconds after power-up (gyro calibration).
 *
 * Sends "roll,pitch,speed,flip" 50 times a second at 115200 baud.
 */
#include <Wire.h>

const uint8_t MPU = 0x68;
const int FAST_PIN = 25, SLOW_PIN = 26, LOOP_PIN = 27, ROLL_PIN = 14;
const float ROLL_SIGN = 1, PITCH_SIGN = 1; // set to -1 if a direction is reversed

float roll = 0, pitch = 0;
float gyroOffsetX = 0, gyroOffsetY = 0;
bool loopWasDown = false, rollWasDown = false;
unsigned long lastTime;

struct Reading { float ax, ay, az, gx, gy; };

int16_t read16() {
  int high = Wire.read();
  int low = Wire.read();
  return (int16_t)((high << 8) | low);
}

bool readSensor(Reading &r) {
  Wire.beginTransmission(MPU);
  Wire.write(0x3B); // first data register
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(MPU, (uint8_t)14) != 14) return false;
  r.ax = read16();
  r.ay = read16();
  r.az = read16();
  read16(); // temperature
  r.gx = read16() / 131.0; // degrees per second
  r.gy = read16() / 131.0;
  read16(); // z rotation, not used
  return true;
}

void setup() {
  Serial.begin(115200);
  Wire.begin();
  for (int pin : {FAST_PIN, SLOW_PIN, LOOP_PIN, ROLL_PIN}) pinMode(pin, INPUT_PULLUP);

  Wire.beginTransmission(MPU);
  Wire.write(0x6B); // power management: wake up
  Wire.write(0);
  Wire.endTransmission();
  delay(100);

  Reading r;
  int samples = 0;
  for (int i = 0; i < 500; i++) {
    if (readSensor(r)) { gyroOffsetX += r.gx; gyroOffsetY += r.gy; samples++; }
    delay(3);
  }
  if (samples == 0) {
    while (true) { Serial.println("MPU6050 not found, check the wiring"); delay(1000); }
  }
  gyroOffsetX /= samples;
  gyroOffsetY /= samples;
  lastTime = micros();
}

void loop() {
  Reading r;
  if (readSensor(r)) {
    unsigned long now = micros();
    float dt = (now - lastTime) / 1e6;
    lastTime = now;

    // Complementary filter: the gyro is smooth, the accelerometer stops it drifting.
    float accRoll = atan2(r.ay, r.az) * RAD_TO_DEG;
    float accPitch = atan2(r.ax, sqrt(r.ay * r.ay + r.az * r.az)) * RAD_TO_DEG;
    roll = 0.98 * (roll + (r.gx - gyroOffsetX) * dt) + 0.02 * accRoll;
    pitch = 0.98 * (pitch - (r.gy - gyroOffsetY) * dt) + 0.02 * accPitch;

    int speed = digitalRead(FAST_PIN) == LOW ? 1 : digitalRead(SLOW_PIN) == LOW ? -1 : 0;
    bool loopDown = digitalRead(LOOP_PIN) == LOW;
    bool rollDown = digitalRead(ROLL_PIN) == LOW;
    int flip = (loopDown && !loopWasDown) ? 1 : (rollDown && !rollWasDown) ? 2 : 0; // once per press
    loopWasDown = loopDown;
    rollWasDown = rollDown;

    Serial.printf("%.1f,%.1f,%d,%d\n", ROLL_SIGN * roll, PITCH_SIGN * pitch, speed, flip);
  }
  delay(20);
}
