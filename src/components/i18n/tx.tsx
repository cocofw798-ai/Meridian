import { Children, type ReactNode } from "react";
import { T } from "./lang-provider";

function wrap(text: string): ReactNode {
  const trimmed = text.trim();
  if (!trimmed) return text;
  const at = text.indexOf(trimmed);
  return (
    <>
      {text.slice(0, at)}
      <T>{trimmed}</T>
      {text.slice(at + trimmed.length)}
    </>
  );
}

/**
 * Translates the plain text in `node` (a button label, a heading) to the
 * app's language, leaving icons and other elements as they are.
 */
export function tx(node: ReactNode): ReactNode {
  if (typeof node === "string") return wrap(node);
  if (Array.isArray(node)) return Children.map(node, (child) => (typeof child === "string" ? wrap(child) : child));
  return node;
}
