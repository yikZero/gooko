// An assistant's personality (SOUL.md) in its panel: read here, and a field to change it.
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/TextArea";
import type { GookoClient } from "../../client.ts";
import { Markdown } from "../../components/Markdown.tsx";
import { useT } from "../../i18n.ts";
import { panelStyles as styles } from "./assistantPanel.styles.ts";
import { PanelSection } from "./PanelSection.tsx";

/** The most the server takes. */
const MAX_CHARS = 20_000;

export function AssistantSoul({ client, soul, save }: { client: GookoClient; soul: string; save: (soul: string) => Promise<boolean> }) {
  const t = useT();
  const [draft, setDraft] = useState<string>();
  const [saving, setSaving] = useState(false);
  // Its title is the name, which stands at the top already.
  const shown = soul.replace(/^\s*#\s.*\n/, "").trim();

  const submit = async () => {
    if (draft === undefined || saving) return;
    if (draft.trim() === soul.trim()) {
      setDraft(undefined);
      return;
    }
    setSaving(true);
    const done = await save(draft);
    setSaving(false);
    // A refused one stays in the field.
    if (done) setDraft(undefined);
  };

  if (draft !== undefined) {
    return (
      <PanelSection title={t("assistants.soul")}>
        <TextArea
          aria-label={t("assistants.soul")}
          autoFocus
          value={draft}
          minRows={8}
          maxRows={24}
          maxLength={MAX_CHARS}
          onChange={(e) => setDraft(e.target.value)}
          onSubmitShortcut={() => void submit()}
        />
        <div {...stylex.props(styles.soulActions)}>
          <Button size="sm" variant="secondary" disabled={saving} onClick={() => setDraft(undefined)}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" loading={saving} onClick={() => void submit()}>
            {t("settings.save")}
          </Button>
        </div>
      </PanelSection>
    );
  }
  return (
    <PanelSection
      title={t("assistants.soul")}
      action={
        <Button size="sm" variant="ghost" onClick={() => setDraft(soul.trim())}>
          {t("common.edit")}
        </Button>
      }
    >
      {shown ? (
        <div dir="auto" className="gooko-panel-prose">
          <Markdown client={client} document>
            {shown}
          </Markdown>
        </div>
      ) : (
        <p {...stylex.props(styles.quiet)}>{t("assistants.soulPlaceholder")}</p>
      )}
    </PanelSection>
  );
}
