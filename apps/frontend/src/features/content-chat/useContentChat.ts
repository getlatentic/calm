import type { Client } from "@modelcontextprotocol/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { connectMcp } from "@/features/mcp-app/mcpClient";

import { bubblesOf, parseChat } from "./chatState";

const POLL_MS = 3000;

/**
 * The conversation about one piece of content, read while the chat is open and written to by
 * comments: each goes to the content's agent, which answers in the background. The page's own
 * copy of the content is read again when a new version is saved.
 */
export function useContentChat(contentId: string, open: boolean) {
  const queryClient = useQueryClient();
  const connection = useRef<Promise<Client> | null>(null);
  const connect = () => (connection.current ??= connectMcp());
  const [sent, setSent] = useState<string[]>([]);
  const answered = useRef(0);
  const version = useRef<number | null>(null);

  useEffect(
    () => () => {
      const closing = connection.current;
      connection.current = null;
      void closing?.then((client) => client.close()).catch(() => undefined);
    },
    []
  );

  const state = useQuery({
    queryKey: ["contentChat", contentId],
    enabled: open,
    refetchInterval: open ? POLL_MS : false,
    queryFn: async () => {
      const result = await (await connect()).callTool({
        name: "conversation_state",
        arguments: { content_id: contentId },
      });
      const parsed = parseChat(result);
      if (result.isError || !parsed) throw new Error("The conversation could not be read.");
      return parsed;
    },
  });

  const turns = state.data?.turns.length;
  useEffect(() => {
    if (turns === undefined) return;
    const grown = turns - answered.current;
    answered.current = turns;
    if (grown > 0) setSent((pending) => pending.slice(grown));
  }, [turns]);

  const saved = state.data?.version;
  useEffect(() => {
    if (saved === undefined) return;
    if (version.current !== null && version.current !== saved) {
      void queryClient.invalidateQueries({ queryKey: ["content"] });
    }
    version.current = saved;
  }, [saved, queryClient]);

  const send = useMutation({
    mutationFn: async (comment: string) => {
      const result = await (await connect()).callTool({
        name: "comment_on_content",
        arguments: { content_id: contentId, comment },
      });
      if (result.isError) {
        const first = result.content[0];
        throw new Error(first && "text" in first ? first.text : "The comment was refused.");
      }
    },
    onMutate: (comment) => setSent((pending) => [...pending, comment]),
    onError: () => setSent((pending) => pending.slice(0, -1)),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ["contentChat", contentId] }),
  });

  return {
    bubbles: bubblesOf(state.data ?? null, sent),
    isLoading: state.isLoading,
    isError: state.isError,
    working: Boolean(state.data?.working) || sent.length > 0,
    send: send.mutate,
    sending: send.isPending,
    sendError: send.error instanceof Error ? send.error.message : null,
  };
}
