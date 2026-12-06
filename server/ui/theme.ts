export type Theme = "light" | "dark";

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

/** 预览页的主题：地址里写了 theme=dark 或 theme=light 就照它，没写就跟随系统。 */
export function previewTheme(params: URLSearchParams): Theme {
  const asked = params.get("theme");
  if (isTheme(asked)) return asked;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
