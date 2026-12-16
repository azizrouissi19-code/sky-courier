# Sky Courier

A 3D flying game: pilot a mail biplane through an endless city.

- **Targets**: 50, 100 or 150 points (the centre is worth most), and 6 extra seconds.
- **Flips**: 50 points each.
- **Levels**: every 5 targets the plane gets faster and the targets smaller.
- **Helipad (H)**: land gently with level wings for 500 points and 20 extra seconds (once per pad).
- Hitting a building, or the ground anywhere but the H, ends the flight.

## Run

Double-click `index.html` (Chrome or Edge). An internet connection is needed to load Three.js.

| Action | Keys |
|---|---|
| Climb / dive | Up / Down (or W / S) |
| Turn | Left / Right (or A / D) |
| Faster / slower | Space / Shift |
| Looping / barrel roll | F / G |
| Pause / restart | P / R |

## The design patterns

| Pattern | Type | Where | Problem it solves |
|---|---|---|---|
| Singleton | Creational | `js/game/Game.js` | Only one game, renderer and main loop may exist |
| Factory Method | Creational | `js/factory/BlockFactory.js` | Create different city blocks without the city knowing how each is built |
| Strategy | Behavioral | `js/strategy/` | Swap keyboard, mouse or ESP32 steering while the game runs |
| State (bonus) | Behavioral | `js/state/` | Game and plane behaviour changes with their state, without `if` chains |
| Observer | Behavioral | `js/observer/` | HUD, sound, score and crash explosion react to events without the game calling them |

```mermaid
classDiagram
  class Game {
    -instance$ Game
    +getInstance()$ Game
    +setControl(name)
    +update(dt)
  }
  class EventBus {
    +subscribe(event, callback)
    +unsubscribe(event, callback)
    +publish(event, data)
  }
  class ControlStrategy {
    +enable()
    +disable()
    +read()
  }
  class BlockFactory {
    +createBlock(x, z, random)
    #populate(block, random)*
  }

  Game --> EventBus : publishes
  Game --> ControlStrategy : uses
  Game --> City
  City --> BlockFactory : uses

  ControlStrategy <|-- KeyboardControl
  ControlStrategy <|-- MouseControl
  ControlStrategy <|-- SerialControl

  BlockFactory <|-- TowerFactory
  BlockFactory <|-- TwinFactory
  BlockFactory <|-- LowriseFactory
  BlockFactory <|-- ParkFactory
  BlockFactory <|-- HelipadFactory

  Game --> GameState : current state
  Plane --> PlaneState : current state
  GameState <|-- ReadyState
  GameState <|-- PlayingState
  GameState <|-- PausedState
  GameState <|-- OverState
  PlaneState <|-- FlyingState
  PlaneState <|-- LandedState
  PlaneState <|-- TakeOffState
  BlockFactory <|-- StadiumFactory

  EventBus <.. LevelManager : subscribes
  EventBus <.. Hud : subscribes
  EventBus <.. SoundPlayer : subscribes
  EventBus <.. ScoreKeeper : subscribes
  EventBus <.. CrashEffect : subscribes
```

## ESP32 + MPU6050 controller

1. Wire the sensor as described at the top of `esp32/sky_courier_controller/sky_courier_controller.ino`.
2. Upload that sketch with the Arduino IDE (board: ESP32 Dev Module).
3. Close the Arduino Serial Monitor, open the game, click **ESP32 board** and choose the port.

The sketch has not been tested on real hardware yet.
