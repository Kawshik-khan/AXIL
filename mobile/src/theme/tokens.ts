/**
 * CommerceOS tokens for the owner app (the Bento set from the "CommerceOS Mobile — all screens" design):
 * lime signal, lilac panels, ink actions. Screens use these names, never raw colours.
 */
export const color = {
  bg: "#F5F6F3",
  card: "#FFFFFF",
  soft: "#FAFBF8",
  ink: "#202124",
  t2: "#62656C",
  line: "rgba(30,32,30,0.08)",
  line2: "rgba(30,32,30,0.14)",
  lime: "#C7F900",
  limeInk: "#3D4D00",
  signal: "#D8FF38",
  lilac: "#CFD0FD",
  lilacText: "#3C3D5C",
  lilacSoft: "#E9E9FE",
  lilacInk: "#3F3CA8",
  mint: "#DDF5E8",
  mintInk: "#0B5D3B",
  peach: "#FFE7D6",
  peachInk: "#8A3A0E",
  rose: "#FDE2E1",
  roseInk: "#9B1C14",
  sky: "#DCEBFF",
  skyInk: "#1D4ED8",
  action: "#16171A",
  warn: "#9A5B00",
  warnBg: "rgba(243,182,63,0.2)",
  warnLine: "rgba(154,91,0,0.28)",
  amber: "#F3B63F",
  bad: "#B42318",
  white: "#FFFFFF",
  whiteGlass: "rgba(255,255,255,0.6)",
  whiteStrong: "rgba(255,255,255,0.75)",
  whiteFaint: "rgba(255,255,255,0.12)",
  whiteMuted: "rgba(255,255,255,0.72)",
  mintTrack: "rgba(11,93,59,0.4)",
  lilacFill: "rgba(63,60,168,0.12)",
  scrim: "rgba(15,16,19,0.45)",
  switchOff: "#D9DCE0",
  dock: "rgba(255,255,255,0.92)",
  orbHi: "#FFFFFF",
  orbMid: "#8582F2",
  orbLow: "#2E2C7A",
  orbRing: "rgba(216,255,56,0.55)",
  shadow: "#000000",
} as const;

/** Channel tiles, as on the orders and inbox lists. */
export const channel: Record<string, { mark: string; color: string; label: string }> = {
  FACEBOOK: { mark: "f", color: "#0B5FCC", label: "Messenger" },
  MESSENGER: { mark: "f", color: "#0B5FCC", label: "Messenger" },
  WHATSAPP: { mark: "W", color: "#0B6E57", label: "WhatsApp" },
  INSTAGRAM: { mark: "IG", color: "#C1356A", label: "Instagram" },
  TELEGRAM: { mark: "T", color: "#1A6FA3", label: "Telegram" },
  WEBSITE: { mark: "www", color: "#2E3038", label: "Website" },
  WEB: { mark: "www", color: "#2E3038", label: "Website" },
};

export function channelOf(source: string | null | undefined) {
  const key = String(source ?? "").toUpperCase();
  for (const k of Object.keys(channel)) if (key.includes(k)) return channel[k];
  return { mark: key.slice(0, 2) || "•", color: "#2E3038", label: source ? String(source) : "Other" };
}

export const radius = { pill: 9999, tile: 24, panel: 28, field: 16 } as const;

/** A coloured bento tile: background and the ink used on it. */
export const tint = {
  lime: { bg: color.lime, fg: color.limeInk },
  lilac: { bg: color.lilac, fg: color.lilacText },
  lilacSoft: { bg: color.lilacSoft, fg: color.lilacInk },
  mint: { bg: color.mint, fg: color.mintInk },
  peach: { bg: color.peach, fg: color.peachInk },
  rose: { bg: color.rose, fg: color.roseInk },
  sky: { bg: color.sky, fg: color.skyInk },
  card: { bg: color.card, fg: color.t2 },
} as const;
export type Tint = keyof typeof tint;
