// Runs the real tick-worker module in-process: jsdom has no Worker.

import "../../../src/js/lib/tick-worker";

type Listener = ((event: { data: unknown }) => void) | null;

interface FakeWorker {
  onmessage: Listener;
  postMessage(data: unknown): void;
  terminate(): void;
}

let current: FakeWorker | null = null;

const later = (deliver: () => void) => void setTimeout(deliver, 0);
const toWorker = (data: unknown) => later(() => (window.onmessage as Listener)?.({ data }));

function InProcessWorker() {
  const worker: FakeWorker = {
    onmessage: null,
    postMessage: toWorker,
    terminate() {
      if (current === worker) current = null;
      toWorker({ type: "stop" });
    },
  };
  current = worker;
  return worker;
}

export function installWorker() {
  (globalThis as any).Worker = InProcessWorker;
  window.postMessage = ((data: unknown) =>
    later(() => current?.onmessage?.({ data }))) as typeof window.postMessage;
}
