// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { installFakeCanvas } from "./support/canvas";
import { click, el, open, text, unmount, until } from "./support/app";
import * as recorder from "../../src/js/lib/recorder";

// No WebCodecs outside a browser, so the MP4 container is a stand-in that logs
// the order the recorder drives it in.
const mp4 = vi.hoisted(() => ({ log: [] as string[] }));
vi.mock("mediabunny", () => ({
  canEncodeVideo: async () => true,
  QUALITY_HIGH: 1,
  Mp4OutputFormat: class {},
  BufferTarget: class {
    buffer = new ArrayBuffer(8);
  },
  CanvasSource: class {
    async add() {
      await new Promise((r) => setTimeout(r, 5));
      mp4.log.push("add");
    }
  },
  Output: class {
    target: unknown;
    constructor({ target }: { target: unknown }) {
      this.target = target;
    }
    addVideoTrack() {}
    async start() {}
    async finalize() {
      mp4.log.push("finalize");
    }
    async cancel() {}
  },
}));

const downloads: { name: string; blob: Blob }[] = [];

beforeAll(() => {
  installFakeCanvas();
  (globalThis as any).VideoEncoder = class {};
  let pending: Blob;
  URL.createObjectURL = (blob: Blob) => ((pending = blob), "blob:test");
  URL.revokeObjectURL = () => {};
  HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
    downloads.push({ name: this.download, blob: pending });
  };
});

beforeEach(async () => {
  downloads.length = 0;
  mp4.log.length = 0;
  await open("?debug=1&seed=12345&size=40");
});

afterEach(async () => {
  recorder.cancel();
  await unmount();
});

const bytesOf = (blob: Blob) =>
  new Promise<Uint8Array>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.readAsArrayBuffer(blob);
  });

/// Walk the GIF block structure. 0x2C also occurs inside pixel data, so a
/// naive byte scan would overcount frames.
function countFrames(bytes: Uint8Array): number {
  const table = (flags: number) => (flags & 0x80 ? 3 * (1 << ((flags & 0x07) + 1)) : 0);
  let i = 13 + table(bytes[10]);
  let frames = 0;
  const skipSubBlocks = () => {
    while (i < bytes.length && bytes[i] !== 0) i += bytes[i] + 1;
    i += 1;
  };
  while (i < bytes.length && bytes[i] !== 0x3b) {
    if (bytes[i] === 0x21) {
      i += 2;
    } else if (bytes[i] === 0x2c) {
      frames += 1;
      i += 10 + table(bytes[i + 9]) + 1;
    } else {
      break;
    }
    skipSubBlocks();
  }
  return frames;
}

/// One capture is due every 10 sim ticks.
async function step(times: number) {
  for (let i = 0; i < times; i++) await click("btn-tick");
}

async function stopAndDownload() {
  await click("btn-record");
  await until(() => expect(downloads).toHaveLength(1));
  return downloads[0];
}

describe("recording", () => {
  it("is gated until a galaxy exists", async () => {
    expect(el<HTMLButtonElement>("btn-record").disabled).toBe(true);
    await click("btn-init");
    expect(el<HTMLButtonElement>("btn-record").disabled).toBe(false);
    expect(text("btn-record")).toBe("record gif");
  });

  it("captures stepped frames and downloads a finished, permalink-named GIF", async () => {
    await click("btn-init");
    await click("btn-record");
    expect(text("btn-record")).toContain("stop (");
    await step(45);
    await until(() => expect(recorder.getStatus().frames).toBeGreaterThan(1));

    const { name, blob } = await stopAndDownload();
    expect(name).toBe("galaxy-12345-irregular-spiral-40.gif");
    const bytes = await bytesOf(blob);
    expect(new TextDecoder().decode(bytes.subarray(0, 6))).toBe("GIF89a");
    const width = bytes[6] | (bytes[7] << 8);
    expect(width).toBeGreaterThan(0);
    expect(width).toBeLessThanOrEqual(640);
    expect(bytes[bytes.length - 1]).toBe(0x3b);
    expect(countFrames(bytes)).toBeGreaterThan(1);
    await until(() => expect(text("btn-record")).toBe("record gif"));
  });

  it("switches format with the pills and locks them while capturing", async () => {
    await click("btn-init");
    const pill = (fmt: string) => el<HTMLButtonElement>(`btn-format-${fmt}`);
    expect(pill("gif").dataset.active).toBe("true");
    await until(() => expect(pill("mp4").disabled).toBe(false));
    await click("btn-format-mp4");
    expect(pill("mp4").dataset.active).toBe("true");
    expect(pill("gif").dataset.active).toBe("false");
    expect(text("btn-record")).toBe("record mp4");

    await click("btn-record");
    expect(pill("mp4").disabled).toBe(true);
    expect(pill("gif").disabled).toBe(true);
  });

  it("finalizes the MP4 only after every queued frame has landed", async () => {
    await click("btn-init");
    await until(() => expect(el<HTMLButtonElement>("btn-format-mp4").disabled).toBe(false));
    await click("btn-format-mp4");
    await click("btn-record");
    await step(45);
    const frames = recorder.getStatus().frames;
    expect(frames).toBeGreaterThan(1);

    const { name, blob } = await stopAndDownload();
    await act(async () => {});
    expect(name).toBe("galaxy-12345-irregular-spiral-40.mp4");
    expect(blob.type).toBe("video/mp4");
    expect(mp4.log).toEqual([...Array(frames).fill("add"), "finalize"]);
  });
});
