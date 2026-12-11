import React from "react";

interface FormattedQuizTextProps {
  text: string;
  variant?: "question" | "option" | "compact";
}

// Matches fenced code blocks, backtick inline code, HTML/JSX tags, or CSS prop: value; statements
const CODE_TOKEN_REGEX =
  /(```[\s\S]*?```|`[^`]+`|<\/?[a-zA-Z!][a-zA-Z0-9-]*(?:\s+[^<>]*?)?\/?>|[a-z-]+\s*:\s*[^;{}]+;)/g;

export const FormattedQuizText: React.FC<FormattedQuizTextProps> = ({
  text,
  variant = "question",
}) => {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const regex = new RegExp(CODE_TOKEN_REGEX.source, "g");

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];

    if (token.startsWith("```") && token.endsWith("```")) {
      const inner = token.replace(/^```[a-zA-Z]*\n?/, "").replace(/```$/, "").trim();
      parts.push(
        <pre
          key={`pre-${match.index}`}
          className={
            variant === "option"
              ? "mt-1.5 rounded-lg bg-black/35 px-3 py-2 text-left font-mono-code text-xs sm:text-sm text-white overflow-x-auto border border-white/20"
              : "my-3 rounded-xl bg-[#1A1336] px-4 py-3 text-left font-mono-code text-sm sm:text-base text-amber-200 overflow-x-auto border border-purple-200/20 shadow-inner"
          }
        >
          <code>{inner}</code>
        </pre>
      );
    } else {
      const cleanToken =
        token.startsWith("`") && token.endsWith("`") ? token.slice(1, -1) : token;

      const codeClass =
        variant === "option"
          ? "inline-block mx-0.5 rounded-md bg-black/30 px-2 py-0.5 font-mono-code text-[0.9em] font-semibold text-white border border-white/25 align-baseline"
          : variant === "compact"
          ? "inline-block mx-0.5 rounded bg-purple-950/10 px-1.5 py-0.5 font-mono-code text-[0.9em] font-semibold text-purple-900 border border-purple-900/15"
          : "inline-block mx-1 rounded-lg bg-[#241354] px-2.5 py-0.5 font-mono-code text-[0.9em] font-semibold text-amber-200 border border-purple-500/30 shadow-xs align-baseline";

      parts.push(
        <code key={`code-${match.index}`} className={codeClass}>
          {cleanToken}
        </code>
      );
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return <>{parts.length > 0 ? parts : text}</>;
};
