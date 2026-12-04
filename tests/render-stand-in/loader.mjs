// Resolves herdr-app's modules to the stand-in, and main.js's structure.js
// to the counting one.
const HOST = new URL("./host.mjs", import.meta.url).href;
const STRUCTURE = new URL("./structure-count.mjs", import.meta.url).href;
export async function resolve(spec, ctx, next) {
  if (spec === "gpui-kit" || spec === "gpui-base" || spec === "herdr") return { url: HOST, shortCircuit: true };
  if (spec === "./structure.js" && ctx.parentURL && ctx.parentURL.endsWith("/makiba-screen/main.js")) return { url: STRUCTURE, shortCircuit: true };
  return next(spec, ctx);
}
