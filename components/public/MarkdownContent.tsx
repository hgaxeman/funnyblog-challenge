import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { renderPostTemplate, type PostTemplateValues } from "@/lib/post-template";

export function MarkdownContent({
  content,
  templateValues,
}: {
  content: string;
  templateValues?: PostTemplateValues;
}) {
  return (
    <ReactMarkdown
      remarkPlugins={templateValues ? [remarkGfm, [renderPostTemplate, templateValues]] : [remarkGfm]}
    >
      {content}
    </ReactMarkdown>
  );
}
