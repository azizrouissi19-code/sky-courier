# Sky Courier

A 3D flying game: pilot a mail biplane through an endless city.

- **Targets**: 50, 100 or 150 points (the centre is worth most), and 6 extra seconds.
- **Flips**: 50 points each.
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

## The 4 design patterns

| Pattern | Type | Where | Problem it solves |
|---|---|---|---|
| Singleton | Creational | `js/game/Game.js` | Only one game, renderer and main loop may exist |
| Factory Method | Creational | `js/factory/BlockFactory.js` | Create different city blocks without the city knowing how each is built |
| Strategy | Behavioral | `js/strategy/` | Swap keyboard, mouse or ESP32 steering while the game runs |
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

  EventBus <.. Hud : subscribes
  EventBus <.. SoundPlayer : subscribes
  EventBus <.. ScoreKeeper : subscribes
  EventBus <.. CrashEffect : subscribes
```

## ESP32 + MPU (to do later)

The game side is in `js/strategy/SerialControl.js`; the board firmware is not written yet.
The board will send `roll,pitch` in degrees (optionally `,speed,flip`), one reading per line, at 115200 baud.
