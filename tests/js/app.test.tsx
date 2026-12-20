// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { installFakeCanvas } from "./support/canvas";
import {
  click,
  el,
  enter,
  frontend,
  mass,
  open,
  param,
  query,
  text,
  unmount,
  until,
} from "./support/app";
import { installWorker } from "./support/worker";

// Mirrors DEFAULT_GALAXY_SIZE in application.tsx.
const DEFAULT_SIZE = "500";

beforeAll(() => {
  installFakeCanvas();
  installWorker();
});
afterEach(unmount);

describe("default view", () => {
  it("renders the controls and keeps instrumentation out", async () => {
    await open();
    expect(el<HTMLInputElement>("input-galaxy-size").value).toBe(DEFAULT_SIZE);
    expect(text("stat-ticks")).toBe("0");
    for (const id of ["btn-init", "btn-reset", "btn-ui-toggle"]) expect(query(id)).not.toBeNull();
    for (const id of ["input-seed-mass", "btn-tick", "stat-sn", "stat-phase-mixed"]) {
      expect(query(id)).toBeNull();
    }
    expect(document.querySelector("table")).toBeNull();
  });

  it("shows the lifecycle counters and single-step in debug mode", async () => {
    await open("?debug=1");
    expect(query("btn-tick")).not.toBeNull();
    for (const stat of [
      "sn",
      "planetary-nebulae",
      "phase-mixed",
      "red-giants",
      "white-dwarfs",
      "neutron-stars",
      "core-collapse",
      "type-ia",
      "grb",
      "associations",
    ]) {
      expect(text(`stat-${stat}`)).toBe("0");
    }
  });

  it("hides the controls behind a toggle that rides ui=0", async () => {
    await open();
    const hidden = () => el("controls").classList.contains("hidden");
    expect(hidden()).toBe(false);
    await click("btn-ui-toggle");
    expect(hidden()).toBe(true);
    expect(param("ui")).toBe("0");
    await click("btn-ui-toggle");
    expect(hidden()).toBe(false);
    expect(param("ui")).toBeNull();

    await open("?ui=0");
    expect(hidden()).toBe(true);
  });
});

describe("generate, seed and URL", () => {
  it("flows URL params into the controls and writes back only the shareable ones", async () => {
    await open("?seed=42&size=30");
    expect(el<HTMLInputElement>("input-galaxy-size").value).toBe("30");
    await click("btn-init");
    expect(document.querySelector("#dataviz canvas")).not.toBeNull();
    expect(param("seed")).toBe("42");
    expect(param("size")).toBe("30");
    expect(param("mass")).toBeNull();
    expect(param("dt")).toBeNull();
  });

  it("builds the grid at the size typed into the field", async () => {
    await open("?size=50");
    await enter("input-galaxy-size", "20");
    await click("btn-init");
    expect(mass()).toHaveLength(20 * 20);
  });

  it("rolls a new seed per generate unless locked", async () => {
    await open("?size=20");
    await click("btn-init");
    const first = param("seed");
    await click("btn-init");
    expect(first).not.toBeNull();
    expect(param("seed")).not.toBe(first);

    await open("?seed=12345&size=20&lock=1");
    await click("btn-init");
    await click("btn-init");
    expect(param("seed")).toBe("12345");
    expect(param("lock")).toBe("1");
  });

  it("reproduces the same mass field from the same URL seed", async () => {
    await open("?seed=12345&size=20");
    await click("btn-init");
    const first = mass();
    await open("?seed=12345&size=20");
    await click("btn-init");
    expect(mass()).toEqual(first);
  });

  it("carries the scenario in the permalink, both ways", async () => {
    await open("?size=20");
    const options = [...el<HTMLSelectElement>("select-scenario").options].map((o) => o.value);
    expect(options).toEqual(["0", "1", "2", "3"]);
    await enter("select-scenario", "0");
    await click("btn-init");
    expect(param("scenario")).toBe("bang-ring");

    await open("?scenario=irregular-elliptical");
    expect(el<HTMLSelectElement>("select-scenario").value).toBe("3");
  });

  it("seeds a different universe and frame rate per scenario", async () => {
    await open("?seed=7&size=40&lock=1");
    const fields: number[][] = [];
    const rates: string[] = [];
    for (const scenario of ["1", "2"]) {
      await enter("select-scenario", scenario);
      await click("btn-init");
      fields.push(mass());
      rates.push(document.querySelector("#dataviz")!.getAttribute("data-frame-rate")!);
    }
    expect(fields[0]).not.toEqual(fields[1]);
    expect(rates[0]).not.toBe(rates[1]);
  });
});

describe("ticking", () => {
  const frame = () => {
    const host = document.querySelector("#dataviz")!;
    return [host.getAttribute("data-frame-angle"), host.getAttribute("data-frame-rate")];
  };

  it("steps the sim, turns the frame and stamps the tick into the URL", async () => {
    await open("?debug=1&size=50");
    await click("btn-init");
    expect(frame()[0]).toBe("0.000000");
    await click("btn-tick");
    await click("btn-tick");
    await until(() => expect(text("stat-ticks")).toBe("2"));
    expect(Number(frame()[0])).toBeGreaterThan(0);
    expect(Number(frame()[1])).toBeCloseTo((16 * 0.0085) / Math.sqrt(50), 8);
    expect(param("t")).toBe("2");
  });

  it("reconstructs the exact tick from a seed + t permalink with no clicks", async () => {
    const load = async () => {
      await open("?seed=12345&size=50&t=25");
      await until(() => expect(text("stat-ticks")).toBe("25"));
      return { mass: mass(), frame: frame() };
    };
    const first = await load();
    expect(Number(first.frame[0])).toBeGreaterThan(0);
    expect(await load()).toEqual(first);
  });

  it("resets to tick zero of the same seed, dropping t", async () => {
    await open("?seed=12345&size=50&t=25");
    await until(() => expect(text("stat-ticks")).toBe("25"));
    const evolved = mass();

    await click("btn-reset");
    expect(text("stat-ticks")).toBe("0");
    expect(param("t")).toBeNull();
    expect(param("seed")).toBe("12345");
    const first = mass();
    expect(first).not.toEqual(evolved);
    expect(first.some((m) => m > 0)).toBe(true);

    await click("btn-reset");
    expect(mass()).toEqual(first);
  });
});

describe("live run in the worker", () => {
  const sleep = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
  const playFor = async (ms: number) => {
    await click("btn-run");
    expect(text("btn-run")).toBe("pause");
    await sleep(ms);
    await click("btn-run");
    await until(() => expect(text("btn-run")).toBe("play"));
  };

  it("advances through the worker and hands a steppable galaxy back on pause", async () => {
    await open("?debug=1&seed=12345&size=50");
    await click("btn-init");
    const before = mass();
    await playFor(600);

    const ran = Number(text("stat-ticks"));
    expect(ran).toBeGreaterThan(0);
    await until(() => expect(param("t")).toBe(String(ran)));
    expect(frontend().tickCount()).toBe(ran);
    expect(mass()).not.toEqual(before);
    // Sub-cell gas motion survives the worker round trip.
    const offsets = frontend().fracXArray() as Float32Array;
    expect(offsets.some((x: number) => Math.abs(x) > 0.001)).toBe(true);

    await click("btn-tick");
    await until(() => expect(text("stat-ticks")).toBe(String(ran + 1)));
  });

  it("keeps stars across the worker round trip", async () => {
    await open("?seed=12345&size=50");
    await click("btn-init");
    frontend().spawnStar(30, 25, 0, 0.5, 40);
    frontend().spawnStar(20, 25, 0, -0.5, 80);
    await playFor(300);

    expect(frontend().starCount()).toBe(2);
    const stars = frontend().starRenderArray() as Float32Array;
    expect(stars.length / frontend().starCount()).toBe(7);
    expect(stars[0]).toBeGreaterThan(0);
    expect(stars[0]).toBeLessThan(50);
  });
});
