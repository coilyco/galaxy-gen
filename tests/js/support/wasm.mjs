// The real engine, loaded from the `wasm-pack build` output.
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as bindings from "../../../pkg/galaxy_gen_backend_bg.js";

const bytes = await readFile(resolve(process.cwd(), "pkg/galaxy_gen_backend_bg.wasm"));
const { instance } = await WebAssembly.instantiate(bytes, {
  "./galaxy_gen_backend_bg.js": bindings,
});
bindings.__wbg_set_wasm(instance.exports);
instance.exports.__wbindgen_start();

export { Galaxy, Scenario } from "../../../pkg/galaxy_gen_backend_bg.js";
