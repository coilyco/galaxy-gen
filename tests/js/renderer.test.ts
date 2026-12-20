// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { CanvasCall, installFakeCanvas, VIEWPORT } from "./support/canvas";
import * as dataviz from "../../src/js/lib/dataviz";
import { Frontend, Scenario } from "../../src/js/lib/galaxy";
import { buildStarfield } from "../../src/js/lib/starfield";

vi.mock("../../src/js/lib/starfield", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../src/js/lib/starfield")>();
  return { ...real, buildStarfield: vi.fn(real.buildStarfield) };
});

let calls: CanvasCall[];
beforeAll(() => {
  calls = installFakeCanvas();
});

function view(search: string, fe: Frontend, scenario = Scenario.IrregularSpiral, seed = 12345n) {
  window.history.replaceState(null, "", `/${search}`);
  document.body.innerHTML = '<div id="dataviz"></div>';
  dataviz.initViz(fe, scenario, seed);
  dataviz.initData(fe);
  const host = document.getElementById("dataviz")!;
  return { host, canvas: host.querySelector("canvas")! };
}

function seeded(size = 50, seed = 12345n, scenario = Scenario.IrregularSpiral) {
  const fe = new Frontend(size);
  fe.seedWith(25, seed, scenario);
  return fe;
}

const wheel = (canvas: HTMLCanvasElement, times: number) => {
  for (let i = 0; i < times; i++) {
    canvas.dispatchEvent(
      new WheelEvent("wheel", {
        deltaY: -200,
        clientX: VIEWPORT.width / 2,
        clientY: VIEWPORT.height / 2,
        cancelable: true,
      })
    );
  }
};

const drag = (canvas: HTMLCanvasElement, dx: number, dy: number) => {
  const at = (type: string, x: number, y: number) =>
    canvas.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y }));
  at("pointerdown", 500, 400);
  at("pointermove", 500 + dx, 400 + dy);
  at("pointerup", 500 + dx, 400 + dy);
};

const cam = (host: HTMLElement) =>
  ["tx", "ty", "zoom"].map((k) => host.getAttribute(`data-cam-${k}`));
const IDENTITY = ["0.00", "0.00", "1.0000"];

describe("camera", () => {
  it("zooms on wheel, pans on drag and restores on double-click in debug mode", () => {
    const { host, canvas } = view("?debug=1", seeded());
    expect(cam(host)).toEqual(IDENTITY);

    wheel(canvas, 5);
    const zoomed = cam(host);
    expect(Number(zoomed[2])).toBeGreaterThan(1.1);

    drag(canvas, -100, -80);
    const panned = cam(host);
    expect(panned[2]).toBe(zoomed[2]);
    expect(panned).not.toEqual(zoomed);

    canvas.dispatchEvent(new MouseEvent("dblclick"));
    expect(cam(host)).toEqual(IDENTITY);
    expect(dataviz.getCamera()).toEqual({ tx: 0, ty: 0, zoom: 1 });
  });

  it("is inert without the debug flag", () => {
    const { host, canvas } = view("", seeded());
    wheel(canvas, 6);
    drag(canvas, -100, -80);
    expect(cam(host)).toEqual(IDENTITY);
  });
});

describe("seeded backdrop", () => {
  beforeEach(() => {
    vi.mocked(buildStarfield).mockClear();
  });

  it("is built once, then blitted unmoved under every later frame", () => {
    const fe = seeded();
    const { canvas } = view("", fe);
    const sky = vi.mocked(buildStarfield).mock.results[0].value as HTMLCanvasElement;

    calls.length = 0;
    for (let i = 0; i < 5; i++) {
      fe.tick(0.5);
      dataviz.updateData(fe, fe.tickCount());
    }
    expect(buildStarfield).toHaveBeenCalledTimes(1);

    const frames = calls.filter((c) => c.canvas === canvas);
    const blits = frames.flatMap((c, i) =>
      c.method === "drawImage" && c.args[0] === sky ? [i] : []
    );
    expect(blits).toHaveLength(5);
    // Nothing translates or rotates between a frame's reset and its sky blit.
    for (const i of blits) {
      const reset = frames.map((c) => c.method).lastIndexOf("setTransform", i);
      const between = frames.slice(reset, i).map((c) => c.method);
      expect(between).not.toContain("rotate");
      expect(between).not.toContain("translate");
    }
  });
});

describe("quasar", () => {
  it("draws jets past the viewport while active and none after", () => {
    const seed = 409007255426557616n;
    const fe = seeded(50, seed, Scenario.IrregularElliptical);
    const { host } = view("", fe, Scenario.IrregularElliptical, seed);
    const read = (name: string) => Number(host.getAttribute(`data-quasar-${name}`));
    const advance = (to: number) => {
      while (fe.tickCount() < to) fe.tick(0.5);
      dataviz.updateData(fe, to);
    };

    advance(1100);
    expect(read("activity")).toBeGreaterThan(0.95);
    expect(read("age")).toBeGreaterThan(0);
    expect(read("reach")).toBeGreaterThanOrEqual(
      Math.hypot(window.innerWidth, window.innerHeight) - 1
    );
    expect(read("packets")).toBeGreaterThanOrEqual(2);

    advance(1400);
    expect(read("activity")).toBe(0);
    expect(read("packets")).toBe(0);
  });
});

describe("star age ramp", () => {
  it("spreads the measured population across the ramp", () => {
    // Measured at t=1500: ages 4 to 700, median 244, p95 516.
    const buckets = [4, 244, 516, 700].map((age) => dataviz.starAgeBucket(age));
    expect(buckets).toEqual([...buckets].sort((a, b) => a - b));
    expect(buckets[0]).toBeLessThan(4);
    expect(buckets[2]).toBeGreaterThan(16);
    expect(new Set(buckets).size).toBe(4);
  });
});
