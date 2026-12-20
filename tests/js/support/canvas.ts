// jsdom has no 2D canvas. This one draws nothing and records every call, so
// tests assert on what the renderer asked for, never on pixels.

export interface CanvasCall {
  canvas: HTMLCanvasElement;
  method: string;
  args: unknown[];
}

export const VIEWPORT = { left: 0, top: 0, width: 1024, height: 768 };

export function installFakeCanvas(): CanvasCall[] {
  const calls: CanvasCall[] = [];
  const contexts = new WeakMap<HTMLCanvasElement, object>();
  let reads = 0;

  const fakeContext = (canvas: HTMLCanvasElement) => {
    const props: Record<string | symbol, unknown> = { canvas };
    return new Proxy(props, {
      get(target, key) {
        if (key in target) return target[key];
        return (...args: number[]) => {
          calls.push({ canvas, method: String(key), args });
          if (key === "createRadialGradient" || key === "createLinearGradient") {
            return { addColorStop() {} };
          }
          if (key === "getImageData") {
            const [, , width, height] = args;
            // A new shade per read, so consecutive captured frames differ.
            const data = new Uint8ClampedArray(width * height * 4).fill((reads += 40) % 256);
            return { data, width, height };
          }
          return undefined;
        };
      },
      set(target, key, value) {
        calls.push({ canvas, method: `set:${String(key)}`, args: [value] });
        target[key] = value;
        return true;
      },
    });
  };

  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
    if (!contexts.has(this)) contexts.set(this, fakeContext(this));
    return contexts.get(this);
  } as unknown as HTMLCanvasElement["getContext"];
  HTMLCanvasElement.prototype.getBoundingClientRect = () => VIEWPORT as DOMRect;
  HTMLCanvasElement.prototype.setPointerCapture = () => {};
  HTMLCanvasElement.prototype.releasePointerCapture = () => {};

  return calls;
}
