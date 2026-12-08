// Resolves herdr-app's modules to the registration's stand-in (tests/setup.test.js).
const HOST = new URL("./host.mjs", import.meta.url).href;
export async function resolve(spec, ctx, next) {
  if (spec === "gpui-kit" || spec === "gpui-base" || spec === "herdr") return { url: HOST, shortCircuit: true };
  return next(spec, ctx);
}
