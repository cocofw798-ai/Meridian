/** Text colour that reads well on a background colour (#rrggbb), by WCAG contrast. */
export function inkOn(hex: string): "#ffffff" | "#18181b" {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  const onWhite = 1.05 / (lum + 0.05);
  const onDark = (lum + 0.05) / (0.0098 + 0.05);
  return onWhite >= onDark ? "#ffffff" : "#18181b";
}
