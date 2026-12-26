// A desktop release's notes (the subset releaseNotesText.ts reads): `###` groups as <h3> (a settings card's section
// title is the <h2>), paragraphs, lists, bold and code. Text only: nothing in the notes becomes markup of its own.
// The sidebar's one line is plainReleaseSummary (releaseNotesText.ts).

import * as stylex from "@stylexjs/stylex";
import { Fragment } from "react";
import { colors, fontSize, lineHeight, radii, typography } from "@/theme/tokens.stylex";
import type { ReleaseBlock, ReleaseInline } from "../releaseNotesText.ts";

const styles = stylex.create({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
    color: colors.text,
    overflowWrap: "anywhere",
  },
  heading: {
    margin: 0,
    marginTop: 4,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
    fontWeight: 600,
    color: colors.strong,
  },
  first: {
    marginTop: 0,
  },
  paragraph: {
    margin: 0,
  },
  list: {
    margin: 0,
    paddingInlineStart: 16,
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  strong: {
    fontWeight: 600,
    color: colors.strong,
  },
  code: {
    fontFamily: typography.mono,
    fontSize: "0.92em",
    paddingInline: 4,
    paddingBlock: 2,
    borderRadius: radii.xs,
    backgroundColor: colors.chip,
    // CJK–Latin spacing is for prose: a command is spaced as typed.
    textAutospace: "no-autospace",
  },
});

function Inline({ parts }: { parts: ReleaseInline[] }) {
  return (
    <>
      {parts.map((part, i) =>
        part.kind === "strong" ? (
          <strong key={i} {...stylex.props(styles.strong)}>
            {part.text}
          </strong>
        ) : part.kind === "code" ? (
          <code key={i} {...stylex.props(styles.code)}>
            {part.text}
          </code>
        ) : (
          <Fragment key={i}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

export function ReleaseNotesView({ blocks, id }: { blocks: ReleaseBlock[]; id?: string }) {
  return (
    <div id={id} {...stylex.props(styles.root)}>
      {blocks.map((block, i) =>
        block.kind === "heading" ? (
          <h3 key={i} {...stylex.props(styles.heading, i === 0 && styles.first)}>
            <Inline parts={block.inline} />
          </h3>
        ) : block.kind === "paragraph" ? (
          <p key={i} {...stylex.props(styles.paragraph)}>
            <Inline parts={block.inline} />
          </p>
        ) : (
          <ul key={i} {...stylex.props(styles.list)}>
            {block.items.map((item, j) => (
              <li key={j}>
                <Inline parts={item} />
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}
