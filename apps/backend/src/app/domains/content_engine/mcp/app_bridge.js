"use strict";

// ── The host, over postMessage (MCP Apps) ────────────────────────────────
// A page asks the host with `request`, hears each tool result through `onToolResult`, and
// starts with `startApp`, which takes the host's theme and tells it the page's height.
const PROTOCOL_VERSION = "2026-01-26";
let nextId = 1;
const pending = new Map();
const toolResultListeners = [];

function send(message) { window.parent.postMessage({ jsonrpc: "2.0", ...message }, "*"); }

function request(method, params) {
  const id = nextId++;
  send({ id, method, params });
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

function onToolResult(listener) { toolResultListeners.push(listener); }

window.addEventListener("message", (event) => {
  const message = event.data;
  if (!message || message.jsonrpc !== "2.0") return;
  if (message.id !== undefined && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    message.error ? reject(new Error(message.error.message)) : resolve(message.result);
    return;
  }
  if (message.method === "ui/notifications/tool-result") {
    toolResultListeners.forEach((listener) => listener(message.params || {}));
  }
});

// The structured result of a tool, or the JSON its text carries for a host without one.
function resultOf(params) {
  if (params.structuredContent) return params.structuredContent;
  const text = (params.content || []).find((block) => block.type === "text");
  return text ? JSON.parse(text.text) : null;
}

async function startApp(appInfo) {
  const result = await request("ui/initialize", {
    protocolVersion: PROTOCOL_VERSION,
    appInfo,
    appCapabilities: {},
  });
  const context = (result && result.hostContext) || {};
  const variables = (context.styles && context.styles.variables) || {};
  Object.entries(variables).forEach(([name, cssValue]) =>
    document.documentElement.style.setProperty(name, cssValue)
  );
  if (context.theme) document.documentElement.dataset.theme = context.theme;
  send({ method: "ui/notifications/initialized", params: {} });
  // The host sizes the frame to the page, so it is told whenever the page's height changes.
  let reported = 0;
  new ResizeObserver(() => {
    const height = Math.ceil(document.body.getBoundingClientRect().height);
    if (height === reported) return;
    reported = height;
    send({ method: "ui/notifications/size-changed", params: { height } });
  }).observe(document.body);
  return result || {};
}
