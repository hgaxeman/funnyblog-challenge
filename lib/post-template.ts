import type { Root, RootContent } from "mdast";

export type PostTemplateValues = { author: string; category: string };

export function renderPostTemplate(values: PostTemplateValues) {
  return (tree: Root) => {
    function expand(node: Root | RootContent) {
      if (node.type === "text") {
        node.value = node.value.replace(
          /\{\{\s*(author|category)\s*\}\}/g,
          (_placeholder, key: "author" | "category") => values[key],
        );
      } else if ("children" in node) {
        for (const child of node.children) expand(child);
      }
    }

    expand(tree);
  };
}
