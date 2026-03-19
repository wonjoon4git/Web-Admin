import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

const PRIMARY = "#2DB25E";

export default function ProfileEditScreen() {
  const insets = useSafeAreaInsets();
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [bio, setBio] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("알림", "닉네임을 입력해주세요.");
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<{ user: { id: number; name: string; email: string } }>("/profile", {
        method: "PUT",
        body: JSON.stringify({ name: name.trim() }),
      });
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

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <PngIcon name="chevron-left" size={22} color="#1A1A1A" />
        </Pressable>
        <Text style={styles.headerTitle}>프로필 수정</Text>
        <View style={{ width: 22 }} />
      </View>

      <View style={styles.content}>
        <View style={styles.avatarWrap}>
          <View style={styles.avatar}>
            <Feather name="user" size={52} color="#C0C2C6" />
          </View>
          <Pressable style={styles.avatarAddBtn}>
            <Feather name="plus" size={14} color="#fff" />
          </Pressable>
        </View>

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
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  headerTitle: { flex: 1, fontSize: 16, fontWeight: "700", color: "#1A1A1A", textAlign: "center" },
  content: { flex: 1, paddingHorizontal: 24, paddingTop: 8 },
  avatarWrap: { alignSelf: "center", marginVertical: 28, position: "relative" },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#E8E9EC",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarAddBtn: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#1A1A1A",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  label: { fontSize: 14, fontWeight: "600", color: "#1A1A1A", marginBottom: 8, marginTop: 16 },
  input: {
    height: 52,
    borderWidth: 1,
    borderColor: "#D0D2D6",
    borderRadius: 10,
    paddingHorizontal: 16,
    fontSize: 15,
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },
  textarea: {
    height: 120,
    borderWidth: 1,
    borderColor: "#D0D2D6",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingTop: 14,
    fontSize: 15,
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  submitBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  submitBtnDisabled: { backgroundColor: "#C0C2C6" },
  submitBtnTxt: { fontSize: 16, fontWeight: "700", color: "#fff" },
});
