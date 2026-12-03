import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import { Menu } from "@mantine/core";
import { IconH4, IconH5, IconH6, IconLetterH } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

// Heading levels beyond upstream's H1–H3 (extensions.ts configures levels 1–10).
const LEVELS = [4, 5, 6, 7, 8, 9, 10] as const;
const ICONS: Record<number, typeof IconLetterH> = { 4: IconH4, 5: IconH5, 6: IconH6 };

export const EXTRA_HEADING_LABELS = [
  "Heading 4",
  "Heading 5",
  "Heading 6",
  "Heading 7",
  "Heading 8",
  "Heading 9",
  "Heading 10",
] as const;

type ExtraHeadingLabel = (typeof EXTRA_HEADING_LABELS)[number];

export function useExtraHeadingLabel(
  editor: Editor | null,
): ExtraHeadingLabel | null {
  const level = useEditorState({
    editor,
    selector: (ctx) =>
      LEVELS.find((l) => ctx.editor?.isActive("heading", { level: l })) ?? null,
  });
  return level ? (`Heading ${level}` as ExtraHeadingLabel) : null;
}

// Rendered inside upstream's BlockTypeMenuItems (only while the menu is open),
// so editor.can() sees the current selection.
export function ExtraHeadingItems({ editor }: { editor: Editor }) {
  const { t } = useTranslation();

  return (
    <>
      {LEVELS.map((level) => {
        const Icon = ICONS[level] ?? IconLetterH;
        return (
          <Menu.Item
            key={level}
            leftSection={<Icon size={16} />}
            disabled={!editor.can().toggleHeading({ level } as any)}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level } as any).run()
            }
          >
            {t("Heading {{level}}", { level })}
          </Menu.Item>
        );
      })}
    </>
  );
}
