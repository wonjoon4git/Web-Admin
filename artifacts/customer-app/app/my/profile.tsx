import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { getOrigin } from "@/lib/api";
import { useResponsive } from "@/lib/responsive";

const PRIMARY = "#2DB25E";

const PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");
const PLUS_ICON = require("../../assets/images/icon-plus-dark.png");

function getBaseUrl(): string {
  const domain = getOrigin();
  if (domain) return `https://${domain}`;
  return "";
}

function getStorageUrl(objectPath: string): string {
  return `${getBaseUrl()}/api/app/storage${objectPath}`;
}

export default function ProfileEditScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [bio, setBio] = useState("");
  const [loading, setLoading] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(
    user?.profileImageUrl ? getStorageUrl(user.profileImageUrl) : null
  );
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handlePickImage = () => {
    if (Platform.OS === "web") {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const { uploadURL, objectPath } = await apiFetch<{ uploadURL: string; objectPath: string }>(
        "/storage/uploads/request-url",
        {
          method: "POST",
          body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
        }
      );

      await fetch(uploadURL, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      });

      const data = await apiFetch<{ user: { id: number; name: string; email: string; profileImageUrl: string | null } }>(
        "/my/profile",
        {
          method: "PATCH",
          body: JSON.stringify({ profileImageUrl: objectPath }),
        }
      );
      await updateUser(data.user);
      setImageUri(getStorageUrl(objectPath));
    } catch (err: any) {
      Alert.alert("오류", err.message || "이미지 업로드에 실패했습니다.");
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("알림", "닉네임을 입력해주세요.");
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<{ user: { id: number; name: string; email: string; profileImageUrl: string | null } }>(
        "/my/profile",
        {
          method: "PATCH",
          body: JSON.stringify({ name: name.trim() }),
        }
      );
      await updateUser(data.user);
      Alert.alert("완료", "프로필이 수정되었습니다.", [
        { text: "확인", onPress: () => router.back() },
      ]);
    } catch (e: any) {
      Alert.alert("오류", e.message || "수정에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const formContent = (
    <>
      {Platform.OS === "web" && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={handleFileChange as any}
        />
      )}

      <Pressable style={styles.avatarWrap} onPress={handlePickImage}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.avatar} />
        ) : (
          <Image source={PLACEHOLDER} style={styles.avatar} />
        )}
        <View style={styles.avatarAddBtn}>
          {uploadingImage ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Image source={PLUS_ICON} style={{ width: 12, height: 12 }} resizeMode="contain" />
          )}
        </View>
      </Pressable>

      <Text style={styles.label}>닉네임</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="닉네임"
        placeholderTextColor="#C0C2C6"
        returnKeyType="next"
      />

      <Text style={styles.label}>자기 소개</Text>
      <TextInput
        style={styles.textarea}
        value={bio}
        onChangeText={setBio}
        placeholder="소개글을 작성해주세요"
        placeholderTextColor="#C0C2C6"
        multiline
        textAlignVertical="top"
      />
    </>
  );

  if (isDesktop) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }, styles.deskBg]}>
        <AppHeader title="프로필 수정" onBack={() => router.back()} />
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.deskScrollContent}
        >
          <View style={styles.deskCard}>
            <View style={styles.deskCardContent}>
              {formContent}
              <Pressable
                style={[styles.submitBtn, (!name.trim() || loading) && styles.submitBtnDisabled, { marginTop: 24 }]}
                onPress={handleSave}
                disabled={!name.trim() || loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.submitBtnTxt}>수정 완료</Text>
                )}
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader title="프로필 수정" onBack={() => router.back()} />
      <View style={styles.content}>
        {formContent}
      </View>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable
          style={[styles.submitBtn, (!name.trim() || loading) && styles.submitBtnDisabled]}
          onPress={handleSave}
          disabled={!name.trim() || loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.submitBtnTxt}>수정 완료</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  deskBg: { backgroundColor: "#F0F2F5" },
  deskScrollContent: { alignItems: "center", paddingVertical: 32, paddingHorizontal: 24, flexGrow: 1 },
  deskCard: {
    width: "100%",
    maxWidth: 720,
    backgroundColor: "#fff",
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  deskCardContent: { paddingHorizontal: hs(32), paddingVertical: vs(32) },
  content: { flex: 1, paddingHorizontal: hs(24), paddingTop: vs(8) },
  avatarWrap: { alignSelf: "center", marginVertical: vs(28), position: "relative" },
  avatar: {
    width: hs(100),
    height: hs(100),
    borderRadius: hs(50),
    backgroundColor: "#E8E9EC",
  },
  avatarAddBtn: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: hs(28),
    height: hs(28),
    borderRadius: hs(14),
    backgroundColor: "#1A1A1A",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  label: { fontSize: ms(14), fontWeight: "600", color: "#1A1A1A", marginBottom: vs(8), marginTop: vs(16) },
  input: {
    height: vs(52),
    borderWidth: 1,
    borderColor: "#D0D2D6",
    borderRadius: hs(10),
    paddingHorizontal: hs(16),
    fontSize: ms(15),
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },
  textarea: {
    height: vs(120),
    borderWidth: 1,
    borderColor: "#D0D2D6",
    borderRadius: hs(10),
    paddingHorizontal: hs(16),
    paddingTop: vs(14),
    fontSize: ms(15),
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },
  footer: {
    paddingHorizontal: hs(20),
    paddingTop: vs(12),
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  submitBtn: {
    backgroundColor: "#2DB25E",
    borderRadius: hs(14),
    paddingVertical: vs(16),
    alignItems: "center",
  },
  submitBtnDisabled: { backgroundColor: "#C0C2C6" },
  submitBtnTxt: { fontSize: ms(16), fontWeight: "700", color: "#fff" },
});
