/*
 * STATE pattern, for the game.
 * Each state is a class that decides what the game does while it is active,
 * so Game needs no "if (state === ...)" checks.
 */
class GameState {
  constructor(game) {
    this.game = game;
  }

  enter() {}
  update(dt) {}
  togglePause() {}

  /** A click on the message screen. */
  confirm() {
    this.game.start();
  }
}

/** Title screen, before the first flight. */
class ReadyState extends GameState {}

class PlayingState extends GameState {
  update(dt) {
    this.game.fly(dt);
  }

  togglePause() {
    this.game.changeState(new PausedState(this.game));
  }
}

class PausedState extends GameState {
  enter() {
    this.game.bus.publish("game:paused");
  }

  togglePause() {
    this.game.changeState(new PlayingState(this.game));
    this.game.bus.publish("game:resumed");
  }

  confirm() {
    this.togglePause();
  }
}

class OverState extends GameState {
  constructor(game, reason) {
    super(game);
    this.reason = reason;
  }

  enter() {
    this.game.bus.publish("game:over", { reason: this.reason, score: this.game.scoreKeeper.score });
  }
}
