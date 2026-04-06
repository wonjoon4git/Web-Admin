function getOrigin(): string {
  if (typeof window !== "undefined") return window.location.origin;
  return `https://${process.env.EXPO_PUBLIC_DOMAIN ?? ""}`;
}

export function getApiBaseUrl(): string {
  return `${getOrigin()}/api/app`;
}

export function getPublicApiBaseUrl(): string {
  return `${getOrigin()}/api/public`;
}
