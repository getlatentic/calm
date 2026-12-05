import type { AppBridge } from "@modelcontextprotocol/ext-apps/app-bridge";

import { useEffect, useRef, useState } from "react";

import type { LoadedView } from "./useMcpView";

import { startBridge } from "./startBridge";

const FIRST_HEIGHT = 160;

/**
 * Runs an MCP App's page in the frame it returns: the page has no access to this one, talks to it
 * only over postMessage, and is given the result it draws once it has started. `shown` is true
 * once it has drawn; `height` follows the page's own.
 */
export function useMcpBridge(view: LoadedView, revision: string) {
  const frame = useRef<HTMLIFrameElement>(null);
  const bridgeRef = useRef<AppBridge | null>(null);
  const [height, setHeight] = useState(FIRST_HEIGHT);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const iframe = frame.current;
    const target = iframe?.contentWindow;
    if (!iframe || !target) {
      return undefined;
    }
    const running = startBridge(target, view, {
      onShown: () => setShown(true),
      onHeight: setHeight,
      onDocument: (document) => {
        iframe.srcdoc = document;
      },
    });
    bridgeRef.current = running.bridge;
    return () => {
      bridgeRef.current = null;
      running.stop();
    };
  }, [view]);

  // The page draws what is on the server again when the item's version or status changes.
  const drawn = useRef(revision);
  useEffect(() => {
    const bridge = bridgeRef.current;
    if (drawn.current === revision || !bridge || !shown) {
      return;
    }
    drawn.current = revision;
    void view.client
      .callTool({ name: view.tool, arguments: view.input })
      .then((result) => bridge.sendToolResult(result))
      .catch(() => undefined);
  }, [revision, shown, view]);

  return { frame, height, shown };
}
