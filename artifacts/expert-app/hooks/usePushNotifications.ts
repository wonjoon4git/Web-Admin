import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { useAuth } from "@/contexts/AuthContext";
import { getApiBaseUrl } from "@/utils/api";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function requestPermissionAndGetToken(): Promise<string | null> {
  if (Platform.OS === "web") return null;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    console.log("[push] 알림 권한이 거부되었습니다.");
    return null;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "기본 알림",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#2DB25E",
      sound: "default",
    });
  }

  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    const tokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    return tokenData.data;
  } catch (err) {
    console.error("[push] 푸시 토큰 발급 실패:", err);
    return null;
  }
}

async function savePushToken(pushToken: string, authToken: string) {
  try {
    const BASE_URL = getApiBaseUrl();
    const res = await fetch(`${BASE_URL}/expert/push-token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ pushToken }),
    });
    if (!res.ok) {
      console.error("[push] 토큰 저장 실패:", res.status);
    }
  } catch (err) {
    console.error("[push] 토큰 저장 오류:", err);
  }
}

/** 앱 최초 실행 시 권한 요청 (로그인 불필요) */
export function useRequestPushPermissionOnLaunch() {
  useEffect(() => {
    if (Platform.OS === "web") return;
    // 권한 요청만 수행 (토큰 저장은 로그인 후 usePushNotifications에서 처리)
    Notifications.getPermissionsAsync().then(({ status }) => {
      if (status !== "granted") {
        Notifications.requestPermissionsAsync().catch(console.error);
      }
      if (Platform.OS === "android") {
        Notifications.setNotificationChannelAsync("default", {
          name: "기본 알림",
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: "#2DB25E",
          sound: "default",
        }).catch(console.error);
      }
    });
  }, []);
}

/** 로그인 후 토큰 등록 및 알림 리스너 설정 */
export function usePushNotifications() {
  const { token } = useAuth();
  const notificationListener = useRef<Notifications.EventSubscription | null>(null);
  const responseListener = useRef<Notifications.EventSubscription | null>(null);
  const registered = useRef(false);

  useEffect(() => {
    if (!token || Platform.OS === "web") return;
    if (registered.current) return;
    registered.current = true;

    requestPermissionAndGetToken().then((pushToken) => {
      if (pushToken) {
        savePushToken(pushToken, token);
      }
    });

    notificationListener.current = Notifications.addNotificationReceivedListener(
      (notification) => {
        console.log("[push] 알림 수신:", notification.request.content.title);
      }
    );

    responseListener.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        console.log("[push] 알림 탭:", response.notification.request.content.data);
      }
    );

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
      registered.current = false;
    };
  }, [token]);
}
