export function maskName(name: string | null | undefined): string {
  if (!name || name.trim() === "") return "익명님";
  const trimmed = name.trim();
  if (trimmed.length === 1) return trimmed + "님";
  return trimmed[0] + "*".repeat(trimmed.length - 1) + "님";
}
