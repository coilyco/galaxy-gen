// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from "vitest";
import { CanvasCall, installFakeCanvas } from "./support/canvas";
import { buildStarfield } from "../../src/js/lib/starfield";

let calls: CanvasCall[];
beforeAll(() => {
  calls = installFakeCanvas();
});

/// Everything one backdrop build asked the canvas to do.
function sky(seed: bigint) {
  calls.length = 0;
  const sprite = document.createElement("canvas");
  buildStarfield({
    width: 1280,
    height: 720,
    dpr: 1,
    seed,
    assets: {
      gasSprites: [[sprite], [sprite], [sprite]],
      dustSprite: sprite,
      starColors: ["rgb(1,1,1)", "rgb(2,2,2)", "rgb(3,3,3)", "rgb(4,4,4)"],
    },
  });
  return calls.map((c) => [c.method, ...c.args.filter((a) => typeof a !== "object")]);
}

describe("seeded starfield", () => {
  it("draws stars and haze over the base fill", () => {
    const drawn = sky(12345n).map(([method]) => method);
    expect(drawn).toContain("arc");
    expect(drawn).toContain("drawImage");
  });

  it("reproduces the same sky from the same seed", () => {
    expect(sky(777777n)).toEqual(sky(777777n));
  });

  it("gives a different sky to a different seed, high word included", () => {
    expect(sky(111111n)).not.toEqual(sky(222222n));
    expect(sky(1n)).not.toEqual(sky(1n + (1n << 32n)));
  });
});
