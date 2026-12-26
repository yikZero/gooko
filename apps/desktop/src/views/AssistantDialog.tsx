// A new assistant: name, look, what it is good at, personality, and a model of its own. Changed later in the panel beside
// its chat (assistant/AssistantPanel.tsx).
import * as stylex from "@stylexjs/stylex";
import { type KeyboardEvent, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Select } from "@/components/ui/Select";
import { TextArea } from "@/components/ui/TextArea";
import { TextField } from "@/components/ui/TextField";
import { sharedStyles } from "@/theme/shared.styles";
import { colors } from "@/theme/tokens.stylex";
import type { AssistantColor } from "../../../../src/shared/assistant-color.ts";
import type { AssistantInfo, GookoClient } from "../client.ts";
import { type AvatarDraft, avatarForSave } from "../components/AvatarPicker.tsx";
import { useT } from "../i18n.ts";
import { assistantChoices, type ModelChoices } from "../models.ts";
import { homeIdOf } from "../navigation.ts";
import { AssistantLookPicker } from "./AssistantLookPicker.tsx";

export interface AssistantDialogProps {
  client: GookoClient;
  models: ModelChoices;
  onClose: () => void;
  onCreated: (assistant: AssistantInfo) => void;
}

export function AssistantDialog({ client, models, onClose, onCreated }: AssistantDialogProps) {
  const t = useT();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [avatar, setAvatar] = useState<AvatarDraft>();
  const [color, setColor] = useState<AssistantColor>();
  const [soul, setSoul] = useState("");
  const [model, setModel] = useState("");
  const [thinking, setThinking] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const choices = assistantChoices(models, t);
  const thinkingLevels = choices.thinkingOptions(model, thinking);
  const chooseModel = (next: string) => {
    const change = choices.switchTo(next, thinking);
    setModel(change.model);
    setThinking(change.thinking);
  };

  const save = async () => {
    const trimmedName = name.trim();
    if (!trimmedName || saving) return;
    setError("");
    setSaving(true);
    try {
      const res = await client.request<{ assistant: AssistantInfo }>("save_assistant", {
        name: trimmedName,
        description: description.trim(),
        // It has no conversation yet: its picture goes up with its person's Gooko's uploads.
        ...(avatar ? { avatar: await avatarForSave(client, homeIdOf(client.conversations), avatar) } : {}),
        ...(color ? { color } : {}),
        soul,
        model,
        thinking,
      });
      onCreated(res.assistant);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setSaving(false);
    }
  };

  const isDirty = Boolean(name || description || avatar || color || soul || model || thinking);

  const onFormKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) {
      e.preventDefault();
      void save();
    }
  };

  return (
    <Dialog
      error={error}
      open
      closeOnBackdrop={!isDirty}
      onOpenChange={(open) => !open && !saving && onClose()}
      title={t("assistants.addTitle")}
      size="lg"
      closeLabel={t("common.close")}
      footer={
        <>
          <Button variant="secondary" disabled={saving} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="primary" disabled={!name.trim()} loading={saving} onClick={() => void save()}>
            {t("settings.save")}
          </Button>
        </>
      }
    >
      <form {...stylex.props(sharedStyles.form)} onSubmit={(e) => e.preventDefault()} onKeyDown={onFormKeyDown}>
        <div {...stylex.props(styles.formRow)}>
          <AssistantLookPicker
            client={client}
            owner="assistant"
            name={name.trim()}
            seed={name.trim().toLowerCase() || "new"}
            current={undefined}
            value={avatar}
            onChange={setAvatar}
            conversationId={undefined}
            color={color}
            onColorChange={setColor}
          />
          <div {...stylex.props(styles.formField, styles.formFieldGrow)}>
            <label {...stylex.props(styles.fieldLabel)} htmlFor="asst-name">
              {t("assistants.name")}
            </label>
            <TextField id="asst-name" data-autofocus="" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("assistants.namePlaceholder")} />
          </div>
        </div>

        <div {...stylex.props(styles.formRow)}>
          <div {...stylex.props(styles.formField, styles.formFieldGrow)}>
            <span {...stylex.props(styles.fieldLabel)}>{t("assistants.model")}</span>
            <Select aria-label={t("assistants.model")} value={model} options={choices.modelOptions(model)} onChange={chooseModel} />
          </div>
          {thinkingLevels.length > 0 && (
            <div {...stylex.props(styles.formField, styles.formFieldGrow)}>
              <span {...stylex.props(styles.fieldLabel)}>{t("settings.defaultThinking")}</span>
              <Select aria-label={t("settings.defaultThinking")} value={thinking} options={thinkingLevels} onChange={setThinking} />
            </div>
          )}
        </div>

        <div {...stylex.props(styles.formField)}>
          <label {...stylex.props(styles.fieldLabel)} htmlFor="asst-desc">
            {t("assistants.description")}
          </label>
          <TextField id="asst-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("assistants.descriptionPlaceholder")} />
        </div>

        <div {...stylex.props(styles.formField)}>
          <label {...stylex.props(styles.fieldLabel)} htmlFor="asst-soul">
            {t("assistants.soul")}
          </label>
          <TextArea
            id="asst-soul"
            minRows={6}
            maxRows={14}
            value={soul}
            onChange={(e) => setSoul(e.target.value)}
            onSubmitShortcut={() => void save()}
            placeholder={t("assistants.soulPlaceholder")}
          />
          <small {...stylex.props(styles.fieldHint)}>{t("assistants.soulHint")}</small>
        </div>
      </form>
    </Dialog>
  );
}

const styles = stylex.create({
  formRow: {
    display: "flex",
    alignItems: "flex-end",
    gap: 14,
    flexWrap: "wrap",
  },
  formField: {
    display: "flex",
    flexDirection: "column",
    gap: 5,
    minWidth: 0,
  },
  formFieldGrow: {
    flex: 1,
    minWidth: 200,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: 500,
    color: colors.strong,
  },
  fieldHint: {
    fontSize: 12,
    lineHeight: "17px",
    color: colors.muted,
  },
});
