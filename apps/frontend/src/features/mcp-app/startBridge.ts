import { AppBridge, PostMessageTransport } from "@modelcontextprotocol/ext-apps/app-bridge";

import type { LoadedView } from "./useMcpView";

import { hostStyles } from "./hostStyles";
import { isOpenableLink, viewDocument } from "./uiResource";
import { commentFromMessage, deliverComment } from "./viewMessage";

const HOST = { name: "plan-to-tutor-web", version: "1" };

type BridgeEvents = {
  onDocument: (document: string) => void;
  onHeight: (height: number) => void;
  onShown: () => void;
};

type Lifecycle = { isLive: () => boolean; markStarted: () => void };

/** What a page tells the host: that it is ready, and how tall it is. */
function listenToView(bridge: AppBridge, view: LoadedView, life: Lifecycle, events: BridgeEvents) {
  bridge.addEventListener("initialized", () => {
    life.markStarted();
    void bridge.sendToolInput({ arguments: view.input });
    void bridge.sendToolResult(view.result).then(() => {
      if (life.isLive()) {
        events.onShown();
      }
    });
  });
  bridge.addEventListener("sizechange", ({ height }) => {
    if (height && life.isLive()) {
      events.onHeight(Math.ceil(height));
    }
  });
}

/** What a page may ask of the host: to take its comments and to open web links. */
function requestHandlers(view: LoadedView): Pick<AppBridge, "onmessage" | "onopenlink"> {
  return {
    // A comment the view sends is the teacher's own message: the chat of this content takes it,
    // shows it, and answers it, as it does a message typed there.
    onmessage: (params) => {
      const comment = commentFromMessage(params, view.input.content_id);
      return Promise.resolve(comment && deliverComment(comment) ? {} : { isError: true });
    },
    onopenlink: ({ url }) => {
      if (!isOpenableLink(url)) {
        return Promise.resolve({ isError: true });
      }
      window.open(url, "_blank", "noopener,noreferrer");
      return Promise.resolve({});
    },
  };
}

/** A view that has started is told it is going before the bridge stops listening. */
function closeBridge(bridge: AppBridge, started: boolean) {
  if (!started) {
    void bridge.close();
    return;
  }
  void bridge
    .teardownResource({})
    .catch(() => undefined)
    .finally(() => bridge.close());
}

/** Connects a bridge to the frame's window, then hands over the page to load; `stop` ends it. */
export function startBridge(target: Window, view: LoadedView, events: BridgeEvents) {
  let live = true;
  let started = false;
  // No client is given, so the bridge does not pass the view's own tool or resource requests on
  // to the server as the teacher: a view can ask the host only for what the host handles below.
  const bridge = new AppBridge(
    null,
    HOST,
    { openLinks: {}, message: { text: {} } },
    { hostContext: { theme: "light", displayMode: "inline", styles: { variables: hostStyles() } } },
  );
  const life: Lifecycle = {
    isLive: () => live,
    markStarted: () => {
      started = true;
    },
  };
  listenToView(bridge, view, life, events);
  Object.assign(bridge, requestHandlers(view));
  // The listener is attached before the page is loaded, so its first message is heard.
  void bridge.connect(new PostMessageTransport(target, target)).then(() => {
    if (live) {
      events.onDocument(viewDocument(view.html, view.csp));
    }
  });
  const stop = () => {
    live = false;
    closeBridge(bridge, started);
  };
  return { bridge, stop };
}
