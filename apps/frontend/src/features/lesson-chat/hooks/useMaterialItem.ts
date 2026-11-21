import { useQuery } from "@tanstack/react-query";

import { useContent } from "@/features/content/hooks/useContent";
import type { ContentItem } from "@/features/content/types";

import { getVersionBody, versionBodyKey } from "../api/versions";

/**
 * A material as its type's page reads it, at one version. The newest version is the item itself;
 * an earlier one is the item with that version's body. A class test keeps its questions outside
 * its versions, so it is always the item as it is.
 */
export function useMaterialItem(
  contentId: string,
  version: number,
): { item: ContentItem | null; isLoading: boolean } {
  const current = useContent(contentId);
  const older = current.data !== undefined && version !== current.data.version && current.data.type !== "class-test";
  const body = useQuery({
    queryKey: versionBodyKey(contentId, version),
    queryFn: () => getVersionBody(contentId, version),
    enabled: older,
  });
  if (!current.data) return { item: null, isLoading: current.isLoading };
  if (!older) return { item: current.data, isLoading: false };
  return {
    item: body.data ? { ...current.data, version, content: body.data.content } : null,
    isLoading: body.isLoading,
  };
}
