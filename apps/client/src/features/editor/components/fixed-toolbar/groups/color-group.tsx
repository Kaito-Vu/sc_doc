import { FC, useEffect, useState } from "react";
import type { Editor } from "@tiptap/react";
import type { ToolbarState } from "../use-toolbar-state";
import {
  BackgroundColorSelector,
  TextColorSelector,
} from "@/ee/editor/background-color/background-color-selector";

interface Props {
  editor: Editor | null;
  state: ToolbarState | null;
}

export const ColorGroup: FC<Props> = ({ editor, state }) => {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  return (
    <>
      <TextColorSelector editor={editor} />
      <BackgroundColorSelector editor={editor} />
    </>
  );
};
