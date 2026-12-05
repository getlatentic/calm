import { type ChangeEvent, type InputHTMLAttributes, useRef } from "react";

import { Button } from "@/shared/components/ui/button";

import { filesOfFolder } from "../lib/folderFiles";
import type { PluginFiles } from "../types";

/** React's input types do not know the folder-picking attribute. */
const folderAttributes = {
  webkitdirectory: "",
} as InputHTMLAttributes<HTMLInputElement>;

const BUTTON_LOOK = { type: "button", size: "sm" } as const;

type Props = {
  label: string;
  variant?: "default" | "outline";
  busy?: boolean;
  /** Why the picker is unavailable; it is disabled while this is set. */
  frozenReason?: string;
  /** What happens with the picked folder's files; a folder that cannot be read is a problem. */
  onPick: {
    files: (files: PluginFiles) => void;
    problem: (problem: string) => void;
  };
};

/** A button that opens the folder picker and hands on the folder's text files. */
export function FolderPicker({
  label,
  variant = "outline",
  busy,
  frozenReason,
  onPick,
}: Props) {
  const input = useRef<HTMLInputElement>(null);

  const picked = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    try {
      onPick.files(await filesOfFolder(Array.from(list)));
    } catch (error) {
      onPick.problem(error instanceof Error ? error.message : String(error));
    } finally {
      if (input.current) input.current.value = "";
    }
  };
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    picked(event.target.files).catch(() => undefined);
  };
  const state = {
    disabled: frozenReason !== undefined,
    title: frozenReason,
    isLoading: busy,
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        data-testid="plugin-folder-input"
        {...folderAttributes}
        onChange={handleChange}
      />
      <Button
        {...BUTTON_LOOK}
        {...state}
        variant={variant}
        onClick={() => input.current?.click()}
      >
        {label}
      </Button>
    </>
  );
}
