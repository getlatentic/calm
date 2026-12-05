import { useEffect, useRef, useState } from "react";

import { uploadAttachment } from "@/shared/api/attachments";

function revokePreview(url: null | string) {
  if (url) {
    URL.revokeObjectURL(url);
  }
}

/** One optional image attachment: uploads the picked file, keeps a local preview of it, and reports its id. */
export function useAttachmentUpload({
  value,
  kind,
  onChange,
}: {
  kind: string;
  onChange: (attachmentId: null | string) => void;
  value: null | string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<null | string>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<null | string>(null);

  useEffect(() => () => revokePreview(previewUrl), [previewUrl]);

  const select = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const result = await uploadAttachment(file, kind);
      revokePreview(previewUrl);
      setPreviewUrl(URL.createObjectURL(file));
      onChange(result.attachment_id);
    } catch (err) {
      setError((err as Error).message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const clear = () => {
    revokePreview(previewUrl);
    setPreviewUrl(null);
    onChange(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  return { inputRef, previewUrl, uploading, error, showAttached: Boolean(value) && !uploading, select, clear };
}
