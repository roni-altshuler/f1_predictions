const LAPS = 60;
const WEAR = 0.08;
const PIT = 20;
const MAX_WEAR = 0.15;

// The first lap on each set costs zero extra time. Sum the remaining tyre ages.
function plan(stops: 1 | 2, wear: number, pit: number) {
  const sets = stops + 1;
  const stint = LAPS / sets;
  const ages = (sets * stint * (stint - 1)) / 2;
  const wearLoss = ages * wear;
  const pitLoss = stops * pit;
  return { stint, wearLoss, pitLoss, total: wearLoss + pitLoss };
}

export function compareStops(wear: number, pit: number) {
  const one = plan(1, wear, pit);
  const two = plan(2, wear, pit);
  // Both controls yield totals in whole tenths. Avoid a false winner at a tie.
  const gap = Math.round((one.total - two.total) * 10) / 10;
  const result =
    gap === 0
      ? "Both plans cost the same."
      : `${gap > 0 ? "Two stops save" : "One stop saves"} ${Math.abs(gap).toFixed(1)} s.`;
  return { one, two, result };
}

function diagram(stint: number, wear: number): string {
  // A shared, fixed vertical scale keeps lap costs comparable across plans.
  const peak = (LAPS / 2 - 1) * MAX_WEAR;
  let bars = "";
  let stops = "";
  for (let lap = 0; lap < LAPS; lap++) {
    const age = lap % stint;
    if (lap > 0 && age === 0) stops += `M${lap * 10} 0v45`;
    const height = ((age * wear * 44) / peak).toFixed(2);
    bars += `M${lap * 10 + 5} 45v-${height}`;
  }
  return `<svg aria-hidden="true" width="100%" height="46" viewBox="0 0 600 46" preserveAspectRatio="none">
    <path d="${bars}" stroke="var(--oxide)" stroke-width="8"/>
    <path d="${stops}" stroke="var(--graphite)" stroke-width="3" stroke-dasharray="4 3"/>
    <path d="M0 45h600" stroke="var(--control)" stroke-width="2"/>
  </svg>`;
}

function illustration(
  comparison: ReturnType<typeof compareStops>,
  wear: number,
): string {
  return [comparison.one, comparison.two]
    .map(
      (p, i) => `
    <div>
      <strong>${i === 0 ? "One stop · 30 + 30 laps" : "Two stops · 20 + 20 + 20 laps"}</strong>
      ${diagram(p.stint, wear)}
      <span>${p.wearLoss.toFixed(1)} s wear + ${p.pitLoss} s in the pits = <strong>${p.total.toFixed(1)} s</strong></span>
    </div>`,
    )
    .join("");
}

export function strategy(): string {
  const initial = compareStops(WEAR, PIT);
  return `<span class="kicker">Synthetic educational illustration</span>
    <h2>Tyre wear and pit stops</h2>
    <p>When do fresh tyres save enough time to justify a second stop? Try two plans over ${LAPS} fictional laps.</p>
    <div class="slider">
      <label for="strategy-wear">Wear per extra lap</label>
      <output id="strategy-wear-value" for="strategy-wear" aria-live="off">${WEAR} s</output>
      <input id="strategy-wear" type="range" min="0" max="${MAX_WEAR}" step="0.01" value="${WEAR}" aria-valuetext="${WEAR} seconds">
      <span>0 s</span><span>${MAX_WEAR} s</span>
    </div>
    <div class="slider">
      <label for="strategy-pit">Time per pit stop</label>
      <output id="strategy-pit-value" for="strategy-pit" aria-live="off">${PIT} s</output>
      <input id="strategy-pit" type="range" min="10" max="40" step="1" value="${PIT}" aria-valuetext="${PIT} seconds">
      <span>10 s</span><span>40 s</span>
    </div>
    <p class="notice" role="status"><strong id="strategy-result">${initial.result}</strong></p>
    <h3>Time lost over ${LAPS} laps</h3>
    <p class="sub">Taller bars mean more time lost to wear on that lap. Each dashed line marks a stop for fresh tyres.</p>
    <div class="plan" id="strategy-plans">${illustration(initial, WEAR)}</div>
    <details>
      <summary>How the calculation works</summary>
      <p>Each set starts with zero wear loss. At 0.08 s per extra lap, the first three laps lose 0, 0.08 and 0.16 seconds. A stop resets the loss to zero.</p>
      <p>Two 30-lap runs add up to 870 times the wear setting. Three 20-lap runs add up to 570 times that setting. The second stop pays off when 300 times the wear setting exceeds the time per stop.</p>
      <p>Both plans assume the same fresh-tyre pace and identical tyres. This example leaves out traffic, weather and safety cars.</p>
    </details>`;
}

export function mountStrategy(): void {
  const wear = document.querySelector<HTMLInputElement>("#strategy-wear");
  const pit = document.querySelector<HTMLInputElement>("#strategy-pit");
  if (!wear || !pit) return;

  const update = () => {
    const rate = wear.valueAsNumber;
    const cost = pit.valueAsNumber;
    const comparison = compareStops(rate, cost);
    wear.setAttribute("aria-valuetext", `${rate.toFixed(2)} seconds`);
    pit.setAttribute("aria-valuetext", `${cost} seconds`);
    document.getElementById("strategy-wear-value")!.textContent =
      `${rate.toFixed(2)} s`;
    document.getElementById("strategy-pit-value")!.textContent = `${cost} s`;
    document.getElementById("strategy-plans")!.innerHTML = illustration(
      comparison,
      rate,
    );
    document.getElementById("strategy-result")!.textContent = comparison.result;
  };
  wear.oninput = pit.oninput = update;
  update();
}
