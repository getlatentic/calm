import type { ReactNode, RefObject } from "react";

import { useAttachmentUpload } from "@/shared/hooks/useAttachmentUpload";

import { Button } from "./button";
import { ErrorText, MutedText } from "./Text";

function PreviewRow({ children }: { children: ReactNode }) {
  return <div className="flex items-start gap-3">{children}</div>;
}

function AttachmentPreview({ url, onRemove }: { url: string; onRemove: () => void }) {
  return (
    <PreviewRow>
      <img src={url} alt="Attached original" className="max-h-32 rounded-sm border border-input" />
      <Button variant="ghost" size="sm" onClick={onRemove} className="hover:text-destructive">
        Remove
      </Button>
    </PreviewRow>
  );
}

function FilePicker({
  inputRef,
  disabled,
  onPick,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  disabled: boolean;
  onPick: (file: File | undefined) => void;
}) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept="image/png,image/jpeg,image/webp,image/gif"
      disabled={disabled}
      onChange={(event) => onPick(event.target.files?.[0])}
      className="block text-sm text-muted-foreground file:mr-3 file:border file:border-input file:bg-(--surface-2) file:px-3 file:py-1 file:text-xs file:font-semibold"
    />
  );
}

function AttachmentPicker({
  previewUrl,
  inputRef,
  uploading,
  onPick,
  onRemove,
}: {
  previewUrl: string | null;
  inputRef: RefObject<HTMLInputElement | null>;
  uploading: boolean;
  onPick: (file: File | undefined) => void;
  onRemove: () => void;
}) {
  if (previewUrl) return <AttachmentPreview url={previewUrl} onRemove={onRemove} />;
  return <FilePicker inputRef={inputRef} disabled={uploading} onPick={onPick} />;
}

function FieldLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-2">{children}</div>;
}

function FieldLabelText({ children }: { children: ReactNode }) {
  return <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{children}</span>;
}

function AttachedNote({ children }: { children: ReactNode }) {
  return <p className="text-xs text-primary">{children}</p>;
}

/**
 * Optional image attachment: pick a photo of the original (a marked answer sheet
 * or a paper lesson plan), upload it, and hold its opaque id. Provenance only —
 * never required. Shows a local preview after selection.
 */
export function AttachmentField({
  value,
  kind,
  label,
  onChange,
}: {
  value: string | null;
  kind: string;
  label: string;
  onChange: (attachmentId: string | null) => void;
}) {
  const upload = useAttachmentUpload({ value, kind, onChange });

  return (
    <FieldLayout>
      <FieldLabelText>{label}</FieldLabelText>
      <AttachmentPicker
        previewUrl={upload.previewUrl}
        inputRef={upload.inputRef}
        uploading={upload.uploading}
        onPick={(file) => {
          void upload.select(file);
        }}
        onRemove={upload.clear}
      />
      {upload.uploading && <MutedText size="xs">Uploading…</MutedText>}
      {upload.showAttached && <AttachedNote>Attached ✓</AttachedNote>}
      {upload.error && <ErrorText size="xs">{upload.error}</ErrorText>}
    </FieldLayout>
  );
}
