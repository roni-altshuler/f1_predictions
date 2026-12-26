import {
  buildWatchIcs,
  reminderTitle,
  validReminder,
  type Reminder,
} from "./calendar.ts";
import { ids, title, archiveYear, type Race } from "./model.ts";

const plan: Reminder[] = [];
export function planner(year: number, selected?: Race) {
  return `<span class="kicker">Personal calendar</span><h2>Plan a watch day</h2>
 <p>${year === archiveYear ? "Watch dates are personal reminders." : "This edition has no official dates for " + year + "."} Pick your own day to revisit a race. Import the downloaded file into your calendar to add all-day entries. No alarm is set.</p>
 <form id="watch" class="plan">
 <label>Archive page<select id="watch-event"><option value="">${year} season</option>${year === archiveYear ? ids.map((id) => `<option value="${id}" ${id === selected ? "selected" : ""}>${title(id)}</option>`).join("") : ""}</select></label>
 <label>Your watch date<input required id="watch-date" type="date" min="1900-01-01" max="9998-12-31"></label>
 <button type="submit">Add watch day</button></form>
 <p id="watch-status" role="status"></p>
 <h3>Watch list · all seasons</h3><div id="watch-list"></div>
 <button id="save-calendar" type="button" hidden>Download calendar (.ics)</button>
 <p class="sub">This list clears on reload. Download the file to keep your reminders. No dates are sent to a server.</p>`;
}
export function mountPlanner(year: number) {
  const form = document.querySelector<HTMLFormElement>("#watch")!;
  const save = document.querySelector<HTMLButtonElement>("#save-calendar")!;
  const list = document.querySelector<HTMLElement>("#watch-list")!;
  const status = document.querySelector<HTMLElement>("#watch-status")!;
  const date = document.querySelector<HTMLInputElement>("#watch-date")!;
  const event = document.querySelector<HTMLSelectElement>("#watch-event")!;
  function redraw() {
    list.innerHTML = plan.length
      ? `<ul class="reminders">${plan.map((r) => `<li><div>${reminderTitle(r)}<br><strong>${r.day}</strong></div><button type="button" class="light" aria-label="Remove ${reminderTitle(r)} on ${r.day}">Remove</button></li>`).join("")}</ul>`
      : "<p>No watch days added yet.</p>";
    save.hidden = !plan.length;
    list.querySelectorAll("button").forEach(
      (button, index) =>
        (button.onclick = () => {
          plan.splice(index, 1);
          redraw();
          status.textContent = "Watch day removed.";
          (
            list.querySelectorAll("button")[Math.min(index, plan.length - 1)] ??
            date
          ).focus();
        }),
    );
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const r: Reminder = {
      year,
      id: (event.value || null) as Race | null,
      day: date.value,
    };
    if (!validReminder(r)) {
      status.textContent = "Choose a valid event and date.";
      return;
    }
    if (
      plan.some((x) => x.day === r.day && x.year === r.year && x.id === r.id)
    ) {
      status.textContent = "Already on your watch list.";
      return;
    }
    plan.push(r);
    plan.sort((a, b) => a.day.localeCompare(b.day));
    redraw();
    status.textContent = `Added ${reminderTitle(r)} for ${r.day}.`;
  };
  save.onclick = () => {
    const blob = new Blob([buildWatchIcs(plan)], {
      type: "text/calendar;charset=utf-8",
    });
    const link = document.createElement("a");
    link.download = "raceiq-watch-days.ics";
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  };
  redraw();
}
