import { Platform } from "react-native";

function getOrigin(): string {
  if (Platform.OS === "web") return window.location.origin;
  return `https://${process.env.EXPO_PUBLIC_DOMAIN ?? ""}`;
}

export function getApiBaseUrl(): string {
  return `${getOrigin()}/api/app`;
}

export function getPublicApiBaseUrl(): string {
  return `${getOrigin()}/api/public`;
}
