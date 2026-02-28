import { useEffect, useRef, useState } from "react";

import { JobUpdatePayload } from "@/features/lesson-plan/lib/compilerJobs";

type MessageHandlers = Record<string, (payload: JobUpdatePayload) => void>;

type JobStreamOptions = {
  url: string | null;
  enabled?: boolean;
  handlers?: MessageHandlers;
  onMessage?: (payload: JobUpdatePayload) => void;
  onError?: () => void;
  onOpen?: () => void;
  onClose?: () => void;
};

const parsePayload = (raw: string) => {
  try {
    return JSON.parse(raw) as JobUpdatePayload;
  } catch {
    return null;
  }
};

export const useJobStream = ({
  url,
  enabled = true,
  handlers,
  onMessage,
  onError,
  onOpen,
  onClose,
}: JobStreamOptions) => {
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(false);
  const handlersRef = useRef<MessageHandlers | undefined>(handlers);
  const onMessageRef = useRef<typeof onMessage>(onMessage);

  useEffect(() => {
    handlersRef.current = handlers;
    onMessageRef.current = onMessage;
  }, [handlers, onMessage]);

  useEffect(() => {
    if (!enabled || !url) return;
    const socket = new WebSocket(url);

    socket.onopen = () => {
      setConnected(true);
      setError(false);
      onOpen?.();
    };

    socket.onmessage = (event) => {
      const payload = parsePayload(event.data);
      if (!payload) return;
      const type = payload.type ?? "default";
      const handler = handlersRef.current?.[type] ?? onMessageRef.current;
      handler?.(payload);
    };

    socket.onerror = () => {
      setConnected(false);
      setError(true);
      onError?.();
    };

    socket.onclose = () => {
      setConnected(false);
      onClose?.();
    };

    return () => socket.close();
  }, [enabled, url, onClose, onError, onOpen]);

  return { connected, error };
};
