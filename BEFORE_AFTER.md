# Sky Courier: before and after

"Before" is commit `af901e9`. "After" adds the State pattern, levels, a stadium block and the ESP32 sketch.

| Change | Before | After |
|---|---|---|
| Game states | Text value checked with `if` | One class per state |
| Plane states | `mode` text value | One class per state |
| Difficulty | Same for the whole flight | New level every 5 targets |
| City blocks | 5 kinds | 6 kinds (stadium added) |
| Controller | Game side only | Game side and ESP32 sketch (not tested on hardware) |

## 1. Game states (State pattern)

Before, `Game` compared text values:

```javascript
togglePause() {
  if (this.state === "playing") {
    this.state = "paused";
    this.bus.publish("game:paused");
  } else if (this.state === "paused") {
    this.state = "playing";
    this.bus.publish("game:resumed");
  }
}
```

After, the current state decides:

```javascript
// Game
togglePause() {
  this.state.togglePause();
}

// GameStates.js
class PlayingState extends GameState {
  togglePause() {
    this.game.changeState(new PausedState(this.game));
  }
}
```

## 2. Plane states

Before:

```javascript
if (this.mode === "landed") return null;
if (this.mode === "takeoff") { /* lift straight up */ }
/* otherwise: normal flight */
```

After:

```javascript
update(dt, input, overPad) {
  return this.state.update(dt, input, overPad); // Flying, Landed or TakeOff
}
```

## 3. A new block type (Factory Method)

A new class `StadiumFactory`, plus two lines in `City.js`:

```javascript
stadium: new StadiumFactory(assets),
// ...and in blockType():
: roll < 0.93 ? "stadium" : "park";
```

## 4. Why Strategy: without it and with it

The "without" code is an illustration. It was never part of the project.

```javascript
// Without the pattern: every new device changes the game loop
if (mode === "keyboard") { /* read keys */ }
else if (mode === "mouse") { /* read pointer */ }
else if (mode === "serial") { /* read board */ }

// With the pattern
const input = this.control.read();
```

## Why a Singleton?

There is one screen and one main loop, so a second game would draw twice and react twice to each key.
The downside is that a global instance is harder to test, so only `Game` is a Singleton.
