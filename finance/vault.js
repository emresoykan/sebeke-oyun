// A capability is shown once and held in memory while unlocked. The AES key
// never goes to the service. Separate HKDF contexts bind auth and encryption.
const enc = new TextEncoder();
const bytes = (n) => crypto.getRandomValues(new Uint8Array(n));
export function encode(a) {
  let text = "";
  for (let i = 0; i < a.length; i += 8192) text += String.fromCharCode(...a.subarray(i, i + 8192));
  return btoa(text).replaceAll("/", "_").replaceAll("+", "-").replaceAll("=", "");
}
const decode = (x) =>
  Uint8Array.from(atob(x.replaceAll("_", "/").replaceAll("-", "+")), (c) => c.charCodeAt(0));
export const newCode = () => encode(bytes(24));
export async function unlock(code) {
  if (!/^[a-zA-Z0-9_-]{32}$/.test(code)) throw Error("code");
  const material = await crypto.subtle.importKey("raw", decode(code), "HKDF", false, [
    "deriveKey",
    "deriveBits",
  ]);
  const params = (key) => ({
    name: "HKDF",
    salt: enc.encode("wattlas-vault-1"),
    info: enc.encode(key),
    hash: "SHA-256",
  });
  const key = await crypto.subtle.deriveKey(
    params("content"),
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  const token = encode(new Uint8Array(await crypto.subtle.deriveBits(params("remote"), material, 256)));
  return {
    token,
    async seal(text) {
      const iv = bytes(12);
      const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(text));
      return { iv: encode(iv), box: encode(new Uint8Array(ct)) };
    },
    async open(data) {
      return new TextDecoder().decode(
        await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode(data.iv) }, key, decode(data.box)),
      );
    },
  };
}
const API = import.meta.env?.VITE_WATTLAS_API || "";
export const onlineAvailable = Boolean(API);
export async function remote(route, method = "GET", token, payload) {
  if (!API) throw Error("unconfigured");
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (payload) headers["Content-Type"] = "application/json";
  const response = await fetch(API + "/v1/" + route, {
    method,
    headers,
    body: payload ? JSON.stringify(payload) : undefined,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw Error(String(response.status));
  return response.json();
}
