// What an assistant remembers, in its panel: the newest notes by day, each leading to the talk it came from, and the files
// they are sorted into, which open over the panel. Read only: it keeps them in order itself, and is told what is wrong.
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { FoldChevron } from "@/components/ui/Fold";
import { IconButton } from "@/components/ui/IconButton";
import { ScrollArea } from "@/components/ui/ScrollArea";
import { Loading, Skeleton } from "@/components/ui/Skeleton";
import { sx } from "@/components/ui/sx";
import { IconChevronLeftMedium, IconChevronRightMedium, IconFileText } from "@/icons/central";
import type { MemoryNote } from "../../../../../src/protocol.ts";
import { plainPreview } from "../../../../../src/shared/plain-preview.ts";
import type { GookoClient } from "../../client.ts";
import { Markdown } from "../../components/Markdown.tsx";
import { useT } from "../../i18n.ts";
import { Icon } from "../../icon.tsx";
import { useDayName } from "../history/useDayName.ts";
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
  onGoToDay,
  onOpenFile,
}: {
  client: GookoClient;
  conversationId: string;
  name: string;
  onGoTo: (seq: number) => void;
  /** To what was said on a day (`2026-12-24`). */
  onGoToDay: (day: string) => void;
  onOpenFile: (path: string) => void;
}) {
  const t = useT();
  const { data, error } = useAssistantMemory(client, conversationId);
  const dayName = useDayName();
  const [allNotes, setAllNotes] = useState(false);
  const notes = data?.notes ?? [];
  const files = data?.files ?? [];
  if (error && !data) return <EmptyState bare title={t("settings.loadFailed")} text={errorText(error)} xstyle={styles.empty} />;
  if (!data) return null;
  if (notes.length === 0 && files.length === 0) return <EmptyState bare title={t("assistants.memoryEmpty", { name })} xstyle={styles.empty} />;
  const days = byDay(allNotes ? notes : notes.slice(0, NOTES_AT_FIRST));
  return (
    <div {...stylex.props(styles.groups)}>
      {notes.length > 0 && (
        <PanelSection title={t("assistants.memoryRecent")}>
          {days.map(({ day, notes: noted }) => (
            <div key={day ?? ""} {...stylex.props(styles.day)}>
              {day && <h4 {...stylex.props(styles.dayTitle)}>{dayName(day)}</h4>}
              <ul {...stylex.props(styles.card)}>
                {noted.map((note, i) => (
                  <li key={`${note.seq ?? ""}:${note.text}`} {...stylex.props(i > 0 && styles.divided)}>
                    <NoteRow note={note} onGoTo={onGoTo} onGoToDay={onGoToDay} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {notes.length > NOTES_AT_FIRST && (
            <button type="button" aria-expanded={allNotes} {...stylex.props(styles.more)} onClick={() => setAllNotes((was) => !was)}>
              {t(allNotes ? "tool.showLess" : "tool.showAll")}
            </button>
          )}
        </PanelSection>
      )}
      {files.length > 0 && (
        <PanelSection title={t("assistants.memoryFiles")}>
          <ul {...stylex.props(styles.card)}>
            {files.map((file, i) => (
              <li key={file.path} {...stylex.props(i > 0 && styles.divided)}>
                <button type="button" {...stylex.props(styles.item, styles.fileRow)} onClick={() => onOpenFile(file.path)}>
                  <Icon icon={IconFileText} size={16} className={sx(styles.fileIcon)} />
                  <span dir="auto" title={file.title} {...stylex.props(styles.fileTitle)}>
                    {file.title}
                  </span>
                  <Icon icon={IconChevronRightMedium} size={12} className={sx(styles.rowArrow)} />
                </button>
              </li>
            ))}
          </ul>
        </PanelSection>
      )}
    </div>
  );
}

/** Notes in their order, those of one day together. */
function byDay(notes: readonly MemoryNote[]): { readonly day: string | undefined; readonly notes: MemoryNote[] }[] {
  const days = new Map<string | undefined, MemoryNote[]>();
  for (const note of notes) days.set(note.day, [...(days.get(note.day) ?? []), note]);
  return [...days].map(([day, noted]) => ({ day, notes: noted }));
}

/** Two lines of it; pressed, all of it, and the way to the talk it came from. */
function NoteRow({ note, onGoTo, onGoToDay }: { note: MemoryNote; onGoTo: (seq: number) => void; onGoToDay: (day: string) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { seq, day } = note;
  // One the assistant wrote down by itself names no message: the day's talk is as near as it gets.
  const source =
    seq !== undefined
      ? { label: t("history.locate"), go: () => onGoTo(seq) }
      : day !== undefined
        ? { label: t("assistants.memoryDay"), go: () => onGoToDay(day) }
        : undefined;
  return (
    <>
      <button type="button" aria-expanded={open} {...stylex.props(styles.item, styles.note)} onClick={() => setOpen((was) => !was)}>
        <span dir="auto" {...stylex.props(styles.noteText, open && styles.noteOpen)}>
          {plainPreview(note.text)}
        </span>
        <FoldChevron open={open} down xstyle={[styles.rowArrow, styles.noteArrow]} />
      </button>
      {open && source && (
        <button type="button" {...stylex.props(styles.more, styles.source)} onClick={source.go}>
          {source.label}
        </button>
      )}
    </>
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
