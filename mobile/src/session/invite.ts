export function inviteCode(text?: string | null) {
  return text?.match(/[?&]table=([A-Za-z0-9]{8})(?![A-Za-z0-9])/)?.[1].toUpperCase() ?? "";
}
