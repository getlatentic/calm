import { skipToken, useQuery } from "@tanstack/react-query";

import type { ContentItem } from "../types";

import { getVersionBody, versionBodyKey } from "../api/versionBody";
import { useContent } from "./useContent";

/**
 * A material as its type's page reads it, at one version (the newest when none is given). The newest version is the item itself;
 * an earlier one is the item with that version's body. A class test keeps its questions outside
 * its versions, so it is always the item as it is.
 */
export function useContentAt(
  contentId: string,
  version: null | number,
): { isLoading: boolean; item: ContentItem | null } {
  const current = useContent(contentId);
  const older =
    version !== null &&
    current.data !== undefined &&
    version !== current.data.version &&
    current.data.type !== "class-test";
  const body = useQuery({
    queryKey: versionBodyKey(contentId, version ?? 0),
    queryFn: older ? () => getVersionBody(contentId, version) : skipToken,
  });
  if (!current.data) {
    return { item: null, isLoading: current.isLoading };
  }
  if (!older) {
    return { item: current.data, isLoading: false };
  }
  return {
    item: body.data ? { ...current.data, version, content: body.data.content } : null,
    isLoading: body.isLoading,
  };
}
