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
  draft: string | undefined;
  onDraft: (draft: string | undefined) => void;
  save: (soul: string) => Promise<boolean>;
}) {
  const t = useT();
  const [saving, setSaving] = useState(false);
  const close = () => onDraft(undefined);
  const submit = async () => {
    if (draft === undefined || saving) return;
    if (draft.trim() === soul.trim()) return close();
    setSaving(true);
    const done = await save(draft);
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
          value={draft}
          minRows={10}
          maxRows={24}
          maxLength={MAX_CHARS}
          onChange={(e) => onDraft(e.target.value)}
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
  if (!shown) return <EmptyState bare title={t("assistants.soulEmpty")} text={t("assistants.soulPlaceholder")} xstyle={styles.empty} />;
  return (
    <div dir="auto" className="gooko-panel-prose">
      <Markdown client={client} document>
        {shown}
      </Markdown>
    </div>
  );
}
