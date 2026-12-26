// What an assistant remembers, in its panel: the newest notes, each leading to the message it came from, and the files
// they are sorted into, which open over the panel. Read only: it keeps them in order itself, and is told what is wrong.
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { ScrollArea } from "@/components/ui/ScrollArea";
import { Loading, Skeleton } from "@/components/ui/Skeleton";
import { sx } from "@/components/ui/sx";
import { IconChevronLeftMedium, IconChevronRightMedium } from "@/icons/central";
import type { MemoryNote } from "../../../../../src/protocol.ts";
import type { GookoClient } from "../../client.ts";
import { Markdown } from "../../components/Markdown.tsx";
import { useT } from "../../i18n.ts";
import { Icon } from "../../icon.tsx";
import { shortDate } from "../../time.ts";
import { errorText } from "../settings/queries.ts";
import { panelStyles as styles } from "./assistantPanel.styles.ts";
import { PanelSection } from "./PanelSection.tsx";
import { useAssistantMemory, useMemoryFile } from "./useAssistantProfile.ts";

/** The rest on request: the files stay in sight. */
const NOTES_AT_FIRST = 5;

export function AssistantMemory({
  client,
  conversationId,
  name,
  onGoTo,
  onOpenFile,
}: {
  client: GookoClient;
  conversationId: string;
  name: string;
  onGoTo: (seq: number) => void;
  onOpenFile: (path: string) => void;
}) {
  const t = useT();
  const { data, error } = useAssistantMemory(client, conversationId);
  const [allNotes, setAllNotes] = useState(false);
  const notes = data?.notes ?? [];
  const files = data?.files ?? [];
  if (error && !data) return <EmptyState bare title={t("settings.loadFailed")} text={errorText(error)} xstyle={styles.empty} />;
  if (!data) return null;
  if (notes.length === 0 && files.length === 0) return <EmptyState bare title={t("assistants.memoryEmpty", { name })} xstyle={styles.empty} />;
  return (
    <div {...stylex.props(styles.groups)}>
      {notes.length > 0 && (
        <PanelSection title={t("assistants.memoryRecent")}>
          <ul {...stylex.props(styles.list)}>
            {(allNotes ? notes : notes.slice(0, NOTES_AT_FIRST)).map((note, i) => (
              <li key={`${note.seq ?? ""}:${i}`}>
                <NoteRow note={note} onGoTo={onGoTo} />
              </li>
            ))}
          </ul>
          {notes.length > NOTES_AT_FIRST && (
            <button type="button" aria-expanded={allNotes} {...stylex.props(styles.more)} onClick={() => setAllNotes((was) => !was)}>
              {t(allNotes ? "tool.showLess" : "tool.showAll")}
            </button>
          )}
        </PanelSection>
      )}
      {files.length > 0 && (
        <PanelSection title={t("assistants.memoryFiles")}>
          <ul {...stylex.props(styles.list)}>
            {files.map((file) => (
              <li key={file.path}>
                <button type="button" {...stylex.props(styles.item, styles.fileRow)} onClick={() => onOpenFile(file.path)}>
                  <span dir="auto" title={file.title} {...stylex.props(styles.fileTitle)}>
                    {file.title}
                  </span>
                  <span {...stylex.props(styles.fileMeta)}>{shortDate(file.updatedAt)}</span>
                  <Icon icon={IconChevronRightMedium} size={12} className={sx(styles.fileArrow)} />
                </button>
              </li>
            ))}
          </ul>
        </PanelSection>
      )}
    </div>
  );
}

function NoteRow({ note, onGoTo }: { note: MemoryNote; onGoTo: (seq: number) => void }) {
  const t = useT();
  const { seq } = note;
  const inside = (
    <>
      <span dir="auto" {...stylex.props(styles.noteText)}>
        {note.text}
      </span>
      {/* A day of the calendar, not a moment: noon keeps it that day in every time zone. */}
      {note.day && <span {...stylex.props(styles.fileMeta)}>{shortDate(new Date(`${note.day}T12:00:00`).getTime())}</span>}
    </>
  );
  if (seq === undefined) return <div {...stylex.props(styles.item, styles.note, styles.still)}>{inside}</div>;
  return (
    <button type="button" title={t("history.locate")} {...stylex.props(styles.item, styles.note)} onClick={() => onGoTo(seq)}>
      {inside}
    </button>
  );
}

export function MemoryFileView({ client, conversationId, path, onBack }: { client: GookoClient; conversationId: string; path: string; onBack: () => void }) {
  const t = useT();
  const { data, error } = useMemoryFile(client, conversationId, path);
  return (
    <section
      // A press on the text keeps the focus in here, so Esc is still about this file.
      tabIndex={-1}
      aria-label={data?.title ?? t("settings.memorySection")}
      {...stylex.props(styles.file)}
      onKeyDown={(e) => {
        // Not one meant for a menu or a picture opened from the text: those lie elsewhere in the page.
        if (e.key !== "Escape" || e.defaultPrevented || !e.currentTarget.contains(e.target as Node)) return;
        // One step back, not the whole drawer.
        e.preventDefault();
        e.stopPropagation();
        onBack();
      }}
    >
      <header {...stylex.props(styles.fileHead)}>
        <IconButton autoFocus icon={IconChevronLeftMedium} size="sm" label={t("common.back")} onClick={onBack} />
        <h2 dir="auto" title={data?.title} {...stylex.props(styles.fileName)}>
          {data?.title}
        </h2>
      </header>
      <ScrollArea fill fade xstyle={styles.scroll}>
        <div {...stylex.props(styles.fileBody)}>
          {data ? (
            <div dir="auto" className="gooko-panel-prose">
              <Markdown client={client} document>
                {data.text}
              </Markdown>
            </div>
          ) : error ? (
            <p {...stylex.props(styles.quiet)}>{errorText(error)}</p>
          ) : (
            <Loading label={t("chat.loading")} xstyle={styles.group}>
              <Skeleton width="90%" line />
              <Skeleton width="75%" line />
              <Skeleton width="82%" line />
            </Loading>
          )}
        </div>
      </ScrollArea>
    </section>
  );
}
