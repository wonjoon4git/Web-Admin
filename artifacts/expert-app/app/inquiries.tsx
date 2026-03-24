import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";

const ICON_BACK = require("../assets/images/expert-icon-chevron-left.png");

const PRIMARY = "#2DB25E";
const BORDER = "#EBEBEB";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

interface Inquiry {
  id: number;
  title: string;
  content: string;
  status: string;
  adminReply: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function InquiriesScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Inquiry | null>(null);

  const [newVisible, setNewVisible] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) { setLoading(false); return; }
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/inquiries`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const d = await res.json() as { inquiries: Inquiry[] };
        setInquiries(d.inquiries ?? []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function sendInquiry() {
    if (!newTitle.trim() || !newContent.trim()) {
      setError("제목과 내용을 모두 입력해주세요.");
      return;
    }
    setSending(true);
    setError("");
    try {
      const res = await fetch(`${BASE_URL}/expert/inquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title: newTitle.trim(), content: newContent.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError((err as { error?: string }).error || "전송에 실패했습니다.");
      } else {
        setDone(true);
        load();
      }
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setSending(false);
    }
  }

  function closeNew() {
    setNewVisible(false);
    setNewTitle("");
    setNewContent("");
    setError("");
    setDone(false);
  }

  function openNew() {
    setDone(false);
    setError("");
    setNewTitle("");
    setNewContent("");
    setNewVisible(true);
  }

  function fmt(iso: string) {
    const d = new Date(iso);
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
  }

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      {/* HEADER — reviews.tsx와 동일한 구조 */}
      <View style={s.header}>
        <Pressable
          style={s.headerSide}
          hitSlop={12}
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace("/(tabs)/my");
          }}
        >
          <Image source={ICON_BACK} style={s.backIcon} resizeMode="contain" />
        </Pressable>
        <Text style={s.headerTitle}>문의 내역</Text>
        <Pressable style={[s.headerSide, s.newBtn]} onPress={openNew}>
          <Text style={s.newBtnText}>+ 새 문의</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={s.center}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      ) : inquiries.length === 0 ? (
        <View style={s.center}>
          <Text style={s.emptyText}>문의 내역이 없습니다.</Text>
          <Pressable style={s.emptyBtn} onPress={openNew}>
            <Text style={s.emptyBtnText}>첫 문의 보내기</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
          {inquiries.map((inq) => (
            <Pressable key={inq.id} style={s.card} onPress={() => setSelected(inq)}>
              <View style={s.cardTop}>
                <View style={[s.statusBadge, inq.status === "RESOLVED" ? s.resolvedBadge : s.openBadge]}>
                  <Text style={[s.statusText, inq.status === "RESOLVED" ? s.resolvedText : s.openText]}>
                    {inq.status === "RESOLVED" ? "답변 완료" : "답변 대기"}
                  </Text>
                </View>
                <Text style={s.dateText}>{fmt(inq.createdAt)}</Text>
              </View>
              <Text style={s.cardTitle} numberOfLines={1}>{inq.title}</Text>
              <Text style={s.cardContent} numberOfLines={2}>{inq.content}</Text>
              {inq.adminReply ? (
                <View style={s.replyPreview}>
                  <Text style={s.replyLabel}>관리자 답변</Text>
                  <Text style={s.replyContent} numberOfLines={2}>{inq.adminReply}</Text>
                </View>
              ) : null}
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* 상세 모달 */}
      <Modal visible={!!selected} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={s.detailOverlay}>
          <View style={s.detailSheet}>
            <View style={s.detailHeader}>
              <Text style={s.detailTitle}>문의 상세</Text>
              <Pressable hitSlop={10} onPress={() => setSelected(null)}>
                <Text style={s.closeX}>✕</Text>
              </Pressable>
            </View>
            {selected && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={s.detailSection}>
                  <View style={[s.statusBadge, selected.status === "RESOLVED" ? s.resolvedBadge : s.openBadge, { alignSelf: "flex-start" }]}>
                    <Text style={[s.statusText, selected.status === "RESOLVED" ? s.resolvedText : s.openText]}>
                      {selected.status === "RESOLVED" ? "답변 완료" : "답변 대기"}
                    </Text>
                  </View>
                  <Text style={s.detailDate}>{fmt(selected.createdAt)}</Text>
                  <Text style={s.detailSubtitle}>제목</Text>
                  <Text style={s.detailBody}>{selected.title}</Text>
                  <Text style={s.detailSubtitle}>내용</Text>
                  <Text style={s.detailBody}>{selected.content}</Text>
                </View>
                {selected.adminReply ? (
                  <View style={s.detailReply}>
                    <Text style={s.detailReplyLabel}>관리자 답변</Text>
                    <Text style={s.detailReplyBody}>{selected.adminReply}</Text>
                  </View>
                ) : (
                  <View style={s.detailNoReply}>
                    <Text style={s.detailNoReplyText}>아직 답변이 등록되지 않았습니다.{"\n"}빠른 시일 내에 답변 드리겠습니다.</Text>
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* 새 문의 모달 */}
      <Modal visible={newVisible} transparent animationType="fade" onRequestClose={closeNew}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={s.modalOverlay}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ width: "100%" }}>
              <TouchableWithoutFeedback>
                <View style={s.modalCard}>
                  <Text style={s.modalTitle}>관리자에게 문의</Text>
                  {done ? (
                    <>
                      <Text style={s.doneText}>문의가 접수되었습니다.{"\n"}빠른 시일 내에 답변 드리겠습니다.</Text>
                      <Pressable style={s.submitBtn} onPress={closeNew}>
                        <Text style={s.submitBtnText}>확인</Text>
                      </Pressable>
                    </>
                  ) : (
                    <>
                      <Text style={s.inputLabel}>제목</Text>
                      <TextInput
                        style={s.textInput}
                        placeholder="문의 제목을 입력해주세요"
                        placeholderTextColor="#AAAAAA"
                        value={newTitle}
                        onChangeText={setNewTitle}
                        maxLength={100}
                        returnKeyType="next"
                      />
                      <Text style={s.inputLabel}>내용</Text>
                      <TextInput
                        style={[s.textInput, s.textArea]}
                        placeholder="문의 내용을 자세히 입력해주세요"
                        placeholderTextColor="#AAAAAA"
                        value={newContent}
                        onChangeText={setNewContent}
                        multiline
                        numberOfLines={5}
                        textAlignVertical="top"
                        maxLength={1000}
                      />
                      {!!error && <Text style={s.errorText}>{error}</Text>}
                      <View style={s.modalBtns}>
                        <Pressable style={s.cancelBtn} onPress={closeNew} disabled={sending}>
                          <Text style={s.cancelBtnText}>취소</Text>
                        </Pressable>
                        <Pressable style={[s.submitBtn, { flex: 1 }]} onPress={sendInquiry} disabled={sending}>
                          {sending
                            ? <ActivityIndicator color="#fff" size="small" />
                            : <Text style={s.submitBtnText}>문의 보내기</Text>
                          }
                        </Pressable>
                      </View>
                    </>
                  )}
                </View>
              </TouchableWithoutFeedback>
            </KeyboardAvoidingView>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  /* 헤더 — reviews.tsx와 동일 */
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerSide: { width: 40 },
  backIcon: { width: 10, height: 18, tintColor: "#222" },
  headerTitle: { fontSize: 16, fontWeight: "600", color: TEXT_MAIN },
  newBtn: { alignItems: "flex-end" },
  newBtnText: { fontSize: 13, fontWeight: "700", color: PRIMARY },

  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  emptyText: { fontSize: 15, color: TEXT_SUB },
  emptyBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: PRIMARY,
    borderRadius: 10,
  },
  emptyBtnText: { fontSize: 14, fontWeight: "600", color: "#fff" },

  list: { paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  card: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    padding: 16,
    backgroundColor: "#fff",
    gap: 6,
  },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { fontSize: 15, fontWeight: "700", color: TEXT_MAIN },
  cardContent: { fontSize: 13, color: TEXT_SUB, lineHeight: 19 },
  dateText: { fontSize: 12, color: "#AAAAAA" },

  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  openBadge: { backgroundColor: "#FFF3E0" },
  resolvedBadge: { backgroundColor: "#E8F7EE" },
  statusText: { fontSize: 11, fontWeight: "700" },
  openText: { color: "#E65100" },
  resolvedText: { color: PRIMARY },

  replyPreview: {
    marginTop: 4,
    backgroundColor: "#F0FAF4",
    borderRadius: 8,
    padding: 10,
    gap: 3,
    borderLeftWidth: 3,
    borderLeftColor: PRIMARY,
  },
  replyLabel: { fontSize: 11, fontWeight: "700", color: PRIMARY },
  replyContent: { fontSize: 12, color: "#444", lineHeight: 18 },

  detailOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  detailSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: "80%",
  },
  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  detailTitle: { fontSize: 17, fontWeight: "700", color: TEXT_MAIN },
  closeX: { fontSize: 18, color: TEXT_SUB },
  detailSection: { gap: 10, marginBottom: 16 },
  detailDate: { fontSize: 12, color: "#AAAAAA", marginTop: 4 },
  detailSubtitle: { fontSize: 12, fontWeight: "700", color: TEXT_SUB, marginTop: 4 },
  detailBody: { fontSize: 14, color: TEXT_MAIN, lineHeight: 22 },
  detailReply: {
    backgroundColor: "#F0FAF4",
    borderRadius: 12,
    padding: 14,
    gap: 6,
    borderLeftWidth: 3,
    borderLeftColor: PRIMARY,
    marginBottom: 20,
  },
  detailReplyLabel: { fontSize: 12, fontWeight: "700", color: PRIMARY },
  detailReplyBody: { fontSize: 14, color: "#333", lineHeight: 22 },
  detailNoReply: {
    backgroundColor: "#F8F8F8",
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
    alignItems: "center",
  },
  detailNoReplyText: { fontSize: 13, color: TEXT_SUB, textAlign: "center", lineHeight: 20 },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  modalCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 24,
    width: "100%",
    gap: 10,
  },
  modalTitle: { fontSize: 17, fontWeight: "700", color: TEXT_MAIN, marginBottom: 4 },
  inputLabel: { fontSize: 13, fontWeight: "600", color: TEXT_SUB, marginTop: 4 },
  textInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: TEXT_MAIN,
    backgroundColor: "#FAFAFA",
  },
  textArea: { height: 110, paddingTop: 10 },
  errorText: { fontSize: 12, color: "#E53935" },
  doneText: { fontSize: 15, color: TEXT_MAIN, textAlign: "center", lineHeight: 24, marginVertical: 12 },
  modalBtns: { flexDirection: "row", gap: 10, marginTop: 6 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: "center",
  },
  cancelBtnText: { fontSize: 15, fontWeight: "600", color: TEXT_SUB },
  submitBtn: {
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
});
