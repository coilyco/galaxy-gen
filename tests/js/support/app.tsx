// Mounts the real app over the real engine and renderer, at a chosen URL.
import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { expect, vi } from "vitest";
import { Interface } from "../../../src/js/lib/application";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;

export async function until(assertion: () => void, timeout = 30_000) {
  await vi.waitFor(
    async () => {
      await act(() => new Promise((r) => setTimeout(r, 5)));
      assertion();
    },
    { timeout, interval: 5 }
  );
}

export async function unmount() {
  if (root) await act(async () => root!.unmount());
  root = null;
  document.body.replaceChildren();
}

export async function open(search = "") {
  await unmount();
  window.history.replaceState(null, "", `/${search}`);
  const container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  await act(async () => root!.render(<Interface />));
  await until(() => expect(el("app").getAttribute("data-wasm-ready")).toBe("true"));
}

export function query<T extends HTMLElement = HTMLElement>(testId: string): T | null {
  return document.querySelector<T>(`[data-testid="${testId}"]`);
}

export function el<T extends HTMLElement = HTMLElement>(testId: string): T {
  const found = query<T>(testId);
  if (!found) throw new Error(`no element with data-testid="${testId}"`);
  return found;
}

export async function click(testId: string) {
  await act(async () => el(testId).click());
}

/// React tracks the DOM value itself, so a plain assignment is ignored.
export async function enter(testId: string, value: string) {
  const node = el<HTMLInputElement | HTMLSelectElement>(testId);
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), "value")!.set!;
  await act(async () => {
    setter.call(node, value);
    const type = node instanceof HTMLSelectElement ? "change" : "input";
    node.dispatchEvent(new Event(type, { bubbles: true }));
  });
}

export const text = (testId: string) => el(testId).textContent;
export const param = (name: string) => new URL(window.location.href).searchParams.get(name);
export const frontend = () => (window as any).__galaxyGen.frontend;
export const mass = (): number[] => Array.from(frontend().massArray() as Uint16Array);
