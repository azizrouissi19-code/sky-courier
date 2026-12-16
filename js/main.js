/* Entry point: connects the page's buttons and keys to the single Game. */
const game = Game.getInstance();

document.querySelectorAll("[data-control]").forEach((button) => {
  button.addEventListener("click", () => {
    game.setControl(button.dataset.control);
    button.blur(); // so that Space boosts instead of pressing the button again
  });
});

document.getElementById("overlay").addEventListener("click", () => {
  if (game.state === "paused") game.togglePause();
  else game.start();
});

addEventListener("keydown", (e) => {
  if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
  if (e.code === "KeyR") game.start();
  if (e.code === "KeyP") game.togglePause();
});

game.run();
