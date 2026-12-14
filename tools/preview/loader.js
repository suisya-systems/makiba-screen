// Resolves herdr-app's modules to the preview's stand-in (tools/preview/host.js).
const HOST = new URL("./host.js", import.meta.url).href;
export async function resolve(spec, ctx, next) {
  if (spec === "gpui-kit" || spec === "gpui-base" || spec === "herdr") return { url: HOST, shortCircuit: true };
  return next(spec, ctx);
}
