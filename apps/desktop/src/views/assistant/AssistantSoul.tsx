// An assistant's personality (SOUL.md) in its panel: read here, and a field to change it.
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { TextArea } from "@/components/ui/TextArea";
import type { GookoClient } from "../../client.ts";
import { Markdown } from "../../components/Markdown.tsx";
import { useT } from "../../i18n.ts";
import { panelStyles as styles } from "./assistantPanel.styles.ts";
import { PanelSection } from "./PanelSection.tsx";
import type { SoulDraft } from "./soulDrafts.ts";
import type { ProfileChange } from "./useAssistantProfile.ts";

/** The most the server takes. */
const MAX_CHARS = 20_000;

export function AssistantSoul({
  client,
  soul,
  draft,
  onDraft,
  save,
}: {
  client: GookoClient;
  soul: string;
  /** What is being written; none while it is only read. Held by the panel: another tab in between loses nothing. */
  draft: SoulDraft | undefined;
  onDraft: (draft: SoulDraft | undefined) => void;
  save: (change: ProfileChange) => Promise<boolean>;
}) {
  const t = useT();
  const [saving, setSaving] = useState(false);
  const close = () => onDraft(undefined);
  const submit = async () => {
    if (draft === undefined || saving) return;
    if (draft.text.trim() === draft.before.trim()) return close();
    setSaving(true);
    const done = await save({ soul: draft.text, soulBefore: draft.before });
    setSaving(false);
    // A refused one stays in the field.
    if (done) close();
  };

  if (draft !== undefined) {
    return (
      <div {...stylex.props(styles.section)}>
        <TextArea
          aria-label={t("assistants.soul")}
          autoFocus
          value={draft.text}
          disabled={saving}
          minRows={10}
          maxRows={24}
          maxLength={MAX_CHARS}
          onChange={(e) => onDraft({ ...draft, text: e.target.value })}
          onSubmitShortcut={() => void submit()}
        />
        <div {...stylex.props(styles.soulActions)}>
          <Button size="sm" variant="secondary" disabled={saving} onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" loading={saving} onClick={() => void submit()}>
            {t("settings.save")}
          </Button>
        </div>
      </div>
    );
  }
  // Its title is the name, which stands at the top already.
  const shown = soul.replace(/^\s*#\s.*\n/, "").trim();
  const edit = (
    <Button
      size="sm"
      variant={shown ? "ghost" : "secondary"}
      xstyle={shown ? styles.edit : undefined}
      onClick={() => onDraft({ before: soul, text: soul.trim() })}
    >
      {t("common.edit")}
    </Button>
  );
  if (!shown) return <EmptyState bare title={t("assistants.soulEmpty")} text={t("assistants.soulPlaceholder")} xstyle={styles.empty} action={edit} />;
  return (
    <PanelSection title={t("assistants.soul")} action={edit}>
      <div {...stylex.props(styles.card)}>
        <div dir="auto" className={`gooko-panel-prose ${stylex.props(styles.prose).className}`}>
          <Markdown client={client} document>
            {shown}
          </Markdown>
        </div>
      </div>
    </PanelSection>
  );
}
