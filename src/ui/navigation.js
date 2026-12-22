import { places, outdoorLocation } from "../outdoors/layout";
import { destinations } from "../indoors/floors";
import { adminPlaces } from "../outdoors/admin";

const $ = (id) => document.getElementById(id);
const rooms = [...destinations, ...adminPlaces];
const names = [...places, ...rooms].map((p) => p[0]);
const key = "nutech-visited-v1";
function loadVisits() {
  try {
    return new Set(
      JSON.parse(localStorage.getItem(key)).filter((name) =>
        names.includes(name),
      ),
    );
  } catch {
    return new Set();
  }
}
export function directory(atlas, teleport, redraw, discovered) {
  const buttons = [];
  const visited = loadVisits();
  let current = -1,
    hover = -1;
  function highlight(index) {
    if (hover === index) return;
    buttons[hover]?.classList.remove("pointed");
    hover = index;
    buttons[hover]?.classList.add("pointed");
    redraw(index);
  }
  for (const [i, name] of names.entries()) {
    const outside = i < places.length,
      academic = !outside && i < places.length + destinations.length;
    const button = document.createElement("button");
    const n = document.createElement("span");
    n.className = "pin";
    if (outside) n.textContent = i + 1;
    else if (academic) {
      const f = destinations[i - places.length][3];
      n.textContent = f ? "L" + f : "G";
    } else {
      n.innerHTML =
        '<svg viewBox="0 0 24 24"><path d="M3 9h18L12 4zM6 12v5m6-5v5m6-5v5M3 20h18"/></svg>';
    }
    const label = document.createElement("span");
    label.textContent = name === "Reading Room" ? "Library Reading Room" : name;
    const tick = document.createElement("span");
    tick.className = "visited";
    tick.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg>';
    tick.setAttribute("aria-label", "Visited");
    tick.hidden = !visited.has(name);
    button.append(n, label, tick);
    button.onclick = () => teleport(i);
    if (outside) {
      button.onpointerenter = button.onfocus = () => highlight(i);
      button.onpointerleave = button.onblur = () => highlight(-1);
    }
    buttons.push(button);
    $(outside ? "places" : academic ? "indoorPlaces" : "adminPlaces").append(
      button,
    );
  }
  function report() {
    $("visits").textContent = visited.size + " / " + names.length + " visited";
    $("visitBar").style.width = (100 * visited.size) / names.length + "%";
  }
  function track(pos, area) {
    const index = area ? names.indexOf(area) : outdoorLocation(pos.x, pos.z);
    if (current === index) return;
    buttons[current]?.removeAttribute("aria-current");
    current = index;
    if (index < 0) return;
    buttons[index].setAttribute("aria-current", "location");
    if (visited.has(names[index])) return;
    visited.add(names[index]);
    buttons[index].lastChild.hidden = false;
    report();
    discovered(names[index], visited.size, names.length);
    try {
      localStorage.setItem(key, JSON.stringify([...visited]));
    } catch {}
  }
  report();
  const chart = $("big");
  function target(event) {
    const rect = chart.getBoundingClientRect();
    const x = ((event.clientX - rect.left) * chart.width) / rect.width;
    const y = ((event.clientY - rect.top) * chart.height) / rect.height;
    const hit = atlas.targets.find(
      ([u, v]) =>
        Math.hypot(u - x, v - y) <
        Math.max(32, (chart.width * 12) / rect.width),
    );
    return hit?.[2] ?? -1;
  }
  chart.onpointermove = (e) => {
    const pin = target(e);
    chart.style.cursor = pin >= 0 ? "pointer" : "default";
    highlight(pin);
  };
  chart.onpointerleave = () => highlight(-1);
  chart.onclick = (e) => {
    const pin = target(e);
    if (pin >= 0) teleport(pin);
  };
  return {
    track,
    reset: () => highlight(-1),
    get visited() {
      return visited.size;
    },
    total: names.length,
  };
}
