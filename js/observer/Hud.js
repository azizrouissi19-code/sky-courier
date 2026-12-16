/* OBSERVER: keeps the on-screen text up to date. */
class Hud {
  constructor(bus) {
    const el = (id) => document.getElementById(id);
    const overlay = el("overlay");

    const showOverlay = (title, message) => {
      el("title").textContent = title;
      el("message").textContent = message;
      overlay.classList.remove("hidden");
    };

    let crashDelay;
    bus.subscribe("game:started", () => {
      clearTimeout(crashDelay);
      overlay.classList.add("hidden");
    });
    bus.subscribe("game:paused", () => showOverlay("Paused", "Press P to continue."));
    bus.subscribe("game:resumed", () => overlay.classList.add("hidden"));
    bus.subscribe("game:over", ({ reason, score }) => {
      const message = `You scored ${score} points.`;
      if (reason !== "crash") return showOverlay("Time is up", message);
      crashDelay = setTimeout(() => showOverlay("Crashed", message), 2500); // let the explosion be seen
    });

    bus.subscribe("score:changed", ({ score, best }) => {
      el("score").textContent = score;
      el("best").textContent = best;
    });

    bus.subscribe("game:tick", ({ timeLeft, altitude, target, pad }) => {
      el("time").textContent = Math.ceil(timeLeft);
      el("alt").textContent = Math.round(altitude);
      el("pad-arrow").style.transform = `rotate(${pad.bearing}rad)`;
      el("pad-distance").textContent = `H: ${Math.round(pad.distance)} m`;
      if (!target) return;
      const height = target.above > 4 ? " (higher)" : target.above < -4 ? " (lower)" : "";
      el("arrow").style.transform = `rotate(${target.bearing}rad)`;
      el("distance").textContent = `target: ${Math.round(target.distance)} m${height}`;
    });

    // Messages such as "Bullseye! +150"
    let timer;
    const popup = ({ points, label }) => {
      el("popup").textContent = points ? `${label} +${points}` : label;
      clearTimeout(timer);
      timer = setTimeout(() => { el("popup").textContent = ""; }, 1800);
    };
    ["target:hit", "stunt:done", "plane:landed"].forEach((event) => bus.subscribe(event, popup));
    bus.subscribe("game:started", () => popup({ points: 0, label: "" }));

    bus.subscribe("level:changed", ({ level }) => {
      el("level").textContent = level;
      if (level > 1) popup({ points: 0, label: `Level ${level}! Faster plane, smaller targets` });
    });

    bus.subscribe("control:changed", ({ name }) => {
      document.querySelectorAll("[data-control]").forEach((button) =>
        button.classList.toggle("active", button.dataset.control === name));
    });

    bus.subscribe("control:status", (text) => { el("status").textContent = text; });
  }
}
