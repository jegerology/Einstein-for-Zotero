// Host-independent adapter only. No Zotero globals, storage, fetch or installer.
const key = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value) &&
  !/\s/.test(value);
const exact = (obj, fields) => obj !== null && typeof obj === "object" &&
  !Array.isArray(obj) && Object.keys(obj).length === fields.length &&
  fields.every(field => Object.hasOwn(obj, field));

export function capabilitiesState(document) {
  if (!exact(document, ["protocol", "service", "capabilities"]) ||
      document.protocol !== 1 || document.service !== "einstein")
    return "incompatible";
  const flags = document.capabilities;
  if (!exact(flags, ["exchange.preview", "exchange.submit", "models.infer", "updates.apply", "github.write"]) ||
      flags["exchange.preview"] !== true ||
      ["exchange.submit", "models.infer", "updates.apply", "github.write"].some(k => flags[k] !== false))
    return "incompatible";
  return "preview-only";
}

export function buildPreview(selection, options = {}) {
  if (options.userRequested !== true) throw new Error("explicit preview required");
  if (!exact(selection, ["source", "text"]) ||
      !exact(selection.source, ["library","item","attachment","page"]))
    throw new Error("invalid selection");
  const {library, item, attachment, page} = selection.source;
  if (![library,item,attachment].every(key) || !Number.isInteger(page) ||
      page < 1 || page > 100000 || typeof selection.text !== "string" ||
      !selection.text.trim() || /[\uD800-\uDFFF]/u.test(selection.text) ||
      new TextEncoder().encode(selection.text).length > 16384)
    throw new Error("invalid selection");
  return {protocol:1, source:{library,item,attachment,page}, text:selection.text};
}
