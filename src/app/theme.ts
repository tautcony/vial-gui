export const VIAL_THEME_NAMES = [
  "System",
  "Light",
  "Dark",
  "Arc",
  "Nord",
  "Olivia",
  "Dracula",
  "Bliss",
  "Catppuccin Latte",
  "Catppuccin Frappe",
  "Catppuccin Macchiato",
  "Catppuccin Mocha"
] as const;

export type VialThemeName = (typeof VIAL_THEME_NAMES)[number];

export function isVialThemeName(value: string): value is VialThemeName {
  return VIAL_THEME_NAMES.includes(value as VialThemeName);
}

