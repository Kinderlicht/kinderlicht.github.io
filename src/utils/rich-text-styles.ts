import type { Element, Root } from "hast";
import { defaultSchema } from "rehype-sanitize";

const color =
  /^(?:[a-z]+|#[\da-f]{3,4}|#[\da-f]{6}|#[\da-f]{8}|(?:rgb|hsl)a?\([\d.,%+\-\s/deg]+\))$/i;
const length = /^(?:0|\d*\.?\d+(?:px|pt|em|rem|%))$/i;
const styles: Record<string, RegExp> = {
  color,
  "background-color": color,
  "font-size": length,
  "font-weight": /^(?:normal|bold|bolder|lighter|[1-9]00)$/i,
  "font-style": /^(?:normal|italic|oblique)$/i,
  "text-align": /^(?:left|center|right|justify|start|end)$/i,
  "text-decoration":
    /^(?:none|(?:underline|overline|line-through)(?:\s+(?:underline|overline|line-through))*)$/i,
  "vertical-align":
    /^(?:baseline|sub|super|top|middle|bottom|text-top|text-bottom)$/i,
  "white-space": /^(?:normal|pre|pre-wrap|pre-line|break-spaces)$/i,
  "list-style-type":
    /^(?:disc|circle|square|decimal|lower-alpha|upper-alpha|lower-roman|upper-roman)$/i,
  "padding-left": length,
  "padding-right": length,
  width: length,
  height: length,
  "max-width": length,
  "border-color": color,
  "border-width": length,
  "border-style": /^(?:none|solid|dashed|dotted|double)$/i,
  "border-collapse": /^(?:collapse|separate)$/i,
};

// Only these value grammars may reach the sanitizer's style attribute.
// In particular, CSS URLs, custom properties, positioning and expressions cannot.
export function rehypeRichTextStyles() {
  return (tree: Root) => {
    function visit(node: Root | Element) {
      const properties = node.type === "element" ? node.properties : undefined;
      if (properties && typeof properties.style === "string") {
        const safe = properties.style.split(";").flatMap((declaration) => {
          const colon = declaration.indexOf(":");
          const property = declaration.slice(0, colon).trim().toLowerCase();
          const value = declaration.slice(colon + 1).trim();
          return colon > 0 &&
            Object.hasOwn(styles, property) &&
            styles[property].test(value)
            ? [`${property}: ${value}`]
            : [];
        });
        if (safe.length) properties.style = safe.join("; ");
        else delete properties.style;
      }
      for (const child of node.children) {
        if (child.type === "element") visit(child);
      }
    }
    visit(tree);
  };
}

export const richTextSchema = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames || []),
    "u",
    "caption",
    "colgroup",
    "col",
  ],
  attributes: {
    ...defaultSchema.attributes,
    "*": [...(defaultSchema.attributes?.["*"] || []), "style"],
  },
};
