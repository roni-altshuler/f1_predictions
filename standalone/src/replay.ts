import { withReducedMotion } from "./motionGuard.ts";
// Fictional checkpoints at the timing line. Gaps are seconds behind the leader.
const cars = ["Aster", "Rook", "Vale"] as const;
type Car = (typeof cars)[number];
type Checkpoint = {
  gaps: [number, number, number];
  pits?: Car;
  caution?: boolean;
  story: string;
};
const laps: Checkpoint[] = [
  { gaps: [0, 5.6, 12.7], story: "Aster leads Rook and Vale." },
  { gaps: [0, 4.2, 9.1], story: "Rook closes the gap to Aster." },
  {
    gaps: [11.8, 0, 4.9],
    pits: "Aster",
    story: "Aster pits and Rook takes the lead.",
  },
  { gaps: [8.4, 0, 3.9], story: "Aster gains on Vale after the stop." },
  {
    gaps: [6.6, 0, 3.3],
    caution: true,
    story: "A caution brings the cars closer together.",
  },
  {
    gaps: [3.3, 0, 11.2],
    caution: true,
    pits: "Vale",
    story: "Vale pits under caution. Aster moves to second.",
  },
  {
    gaps: [0, 5, 7.9],
    pits: "Rook",
    story: "Racing resumes. Rook pits and Aster leads.",
  },
  { gaps: [0, 4.5, 10.1], story: "Aster reaches the finish line first." },
];

const line = 320;
const straight = 205;
const gapScale = 14;
const pitEntry = -237;
const pitExit = 108;
const lapMs = 4500;

// The pit lane branches off the last straight and rejoins after the line.
// Interpolate gaps there so each pass happens on separate lanes.
export function replayFrame(position: number, length: number) {
  const lap = Math.floor(position);
  const current = laps[lap - 1];
  const next = laps[lap] ?? current;
  const distance = (position - lap) * length;
  // Wait until the stopping car has cleared the pit entry ramp.
  const approach = next.pits
    ? current.gaps[cars.indexOf(next.pits)] * gapScale + 56
    : 0;
  const mix = Math.max(0, 1 - (length - distance) / (-pitEntry - approach));
  const rows = cars
    .map((car, i) => {
      const gap = current.gaps[i] + mix * (next.gaps[i] - current.gaps[i]);
      const offset = distance - gap * gapScale;
      const pitOffset =
        current.pits === car && offset <= pitExit
          ? offset
          : next.pits === car && offset - length >= pitEntry
            ? offset - length
            : null;
      return { car, gap, offset, pitOffset };
    })
    .sort((a, b) => a.gap - b.gap);
  const first = rows[0].gap;
  for (const row of rows) row.gap -= first;
  const flag = current.caution
    ? "Caution"
    : lap === laps.length
      ? "Finish"
      : "Green flag";
  return { lap, flag, story: current.story, rows };
}

type Frame = ReturnType<typeof replayFrame>;

function orderRows({ rows }: Frame) {
  return rows
    .map(
      ({ car, gap, pitOffset }, i) =>
        `<tr><td>${i + 1}</td>
      <th scope="row"><span class="rp-${car}" aria-hidden="true">${car[0]}</span>${car}</th>
      <td>${i ? `+${gap.toFixed(1)} s` : "Leader"}</td>
      <td>${pitOffset === null ? "On track" : "Pit lane"}</td></tr>`,
    )
    .join("");
}

function lapText(lap: number) {
  return `Lap ${lap} of ${laps.length}`;
}

export function replay(): string {
  // At the first checkpoint all cars are on the home straight.
  const first = replayFrame(1, 1200);
  return `<section class="rp" aria-labelledby="replay-title">
    <h2 id="replay-title">Synthetic illustration</h2>
    <p class="sub">Three fictional cars on an invented circuit. Drag the slider or use the arrow keys to jump to a lap.</p>
    <div class="rp-panel">
      <div class="rp-line"><strong id="replay-progress">${lapText(1)}</strong>
        <span id="replay-flag">${first.flag}</span>
      </div>
      <svg viewBox="0 0 512 242" role="img" aria-label="Fictional circuit. Car letters match the order in the table below.">
        <path class="rp-pits" d="M83 205 L139 157 H367 L428 205"/>
        <text class="rp-lane" x="293" y="144">PITS</text>
        <path id="replay-track" d="M320 205 H441 Q502 205 468 154 L395 47 Q376 20 352 38 L267 102 Q244 119 218 99 L150 40 Q121 17 93 44 L45 96 Q24 122 58 122 H116 Q144 122 119 144 L71 183 Q49 205 79 205 Z"/>
        <path class="rp-kerb" d="M445 214 Q513 210 476 149 M395 33 Q376 10 347 31 M83 41 L40 89"/>
        <path class="rp-dash" d="M388 201 l5 4 -5 4 M398 201 l5 4 -5 4 M312 63 l-1 7 7 1"/>
        <path class="rp-line-mark" d="M320 187 V223"/>
        ${first.rows
          .map(
            ({ car, offset }) =>
              `<g class="rp-${car}" data-car="${car}" transform="translate(${line + offset} ${straight})">
            <circle r="16"/><text y="6">${car[0]}</text>
          </g>`,
          )
          .join("")}
      </svg>
      <div class="rp-controls">
        <label for="replay-lap">Lap</label>
        <input type="range" id="replay-lap" min="1" max="${laps.length}" step="1" value="1" aria-valuetext="${lapText(1)}">
        <button type="button" id="replay-toggle">Play</button>
        <label for="replay-speed">Speed</label>
        <select id="replay-speed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select>
      </div>
    </div>
    <p id="replay-story" role="status">${first.story}</p>
    <table aria-label="Car order and gaps to the leader">
      <thead><tr><th scope="col">Pos</th><th scope="col">Car</th><th scope="col">Gap</th><th scope="col">Status</th></tr></thead>
      <tbody id="replay-order">${orderRows(first)}</tbody>
    </table>
  </section>`;
}

export function mountReplay(): () => void {
  const root = document.querySelector(".rp");
  if (!root) return () => {};
  const toggle = root.querySelector<HTMLButtonElement>("#replay-toggle")!;
  const slider = root.querySelector<HTMLInputElement>("#replay-lap")!;
  const speed = root.querySelector<HTMLSelectElement>("#replay-speed")!;
  const track = root.querySelector<SVGPathElement>("#replay-track")!;
  const length = track.getTotalLength();
  const markers = new Map(
    [...root.querySelectorAll<SVGGElement>("[data-car]")].map((marker) => [
      marker.dataset.car,
      marker,
    ]),
  );
  const order = root.querySelector("#replay-order")!;
  const flag = root.querySelector("#replay-flag")!;
  const progress = root.querySelector("#replay-progress")!;
  const story = root.querySelector("#replay-story")!;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finishMs = (laps.length - 1) * lapMs;
  let elapsed = 0;
  let request: number | null = null;
  let last = 0;
  let previousOrder = "";

  function paint() {
    const position = 1 + elapsed / lapMs;
    const frame = replayFrame(
      withReducedMotion(reduced.matches, position, Math.floor(position)),
      length,
    );
    for (const { car, offset, pitOffset } of frame.rows) {
      const point =
        pitOffset === null
          ? track.getPointAtLength((offset + length) % length)
          : {
              x: line + pitOffset,
              y:
                straight -
                48 *
                  Math.min(
                    1,
                    (pitOffset - pitEntry) / 56,
                    (pitExit - pitOffset) / 61,
                  ),
            };
      markers
        .get(car)!
        .setAttribute("transform", `translate(${point.x} ${point.y})`);
    }
    const html = orderRows(frame);
    if (html !== previousOrder) {
      order.innerHTML = html;
      previousOrder = html;
    }
    if (story.textContent !== frame.story) {
      story.textContent = frame.story;
      progress.textContent = lapText(frame.lap);
      flag.textContent = frame.flag;
      flag.classList.toggle("rp-caution", frame.flag === "Caution");
      slider.value = String(frame.lap);
      slider.setAttribute("aria-valuetext", lapText(frame.lap));
    }
  }

  function pause() {
    if (request !== null) cancelAnimationFrame(request);
    request = null;
    toggle.textContent = "Play";
  }
  function tick(now: number) {
    const oldLap = Math.floor(elapsed / lapMs);
    elapsed = Math.min(
      finishMs,
      elapsed + Math.max(0, now - last) * Number(speed.value),
    );
    last = now;
    if (!reduced.matches || oldLap !== Math.floor(elapsed / lapMs)) paint();
    if (elapsed === finishMs) pause();
    else request = requestAnimationFrame(tick);
  }
  function playPause() {
    if (request !== null) return pause();
    if (elapsed === finishMs) {
      elapsed = 0;
      paint();
    }
    toggle.textContent = "Pause";
    last = performance.now();
    request = requestAnimationFrame(tick);
  }
  function seek() {
    pause();
    elapsed = (slider.valueAsNumber - 1) * lapMs;
    paint();
  }
  function visibility() {
    if (document.hidden) pause();
  }

  const listeners = new AbortController();
  const { signal } = listeners;
  toggle.addEventListener("click", playPause, { signal });
  slider.addEventListener("input", seek, { signal });
  document.addEventListener("visibilitychange", visibility, { signal });
  reduced.addEventListener("change", paint, { signal });
  return () => {
    pause();
    listeners.abort();
  };
}
