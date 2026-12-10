import React from "react";
import Markdown, { type Components } from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import remarkBreaks from "remark-breaks";
import {
  rehypeRichTextStyles,
  richTextSchema,
} from "../utils/rich-text-styles";

const styledComponents: Components = {
  table: ({ node: _node, ...props }) => (
    <div className="rich-text-table">
      <table {...props} />
    </div>
  ),
};

export default function RichText({
  children,
  allowStyles = false,
}: {
  children: string;
  allowStyles?: boolean;
}) {
  return (
    <Markdown
      remarkPlugins={[remarkBreaks]}
      components={allowStyles ? styledComponents : undefined}
      // Sanitize after parsing HTML, including HTML embedded in Markdown.
      rehypePlugins={
        allowStyles
          ? [rehypeRaw, rehypeRichTextStyles, [rehypeSanitize, richTextSchema]]
          : [rehypeRaw, rehypeSanitize]
      }
    >
      {children}
    </Markdown>
  );
}
