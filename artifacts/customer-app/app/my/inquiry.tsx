import React, { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useResponsive, DESKTOP_NAV_HEIGHT } from "@/lib/responsive";
import { D_TOKENS } from "@/lib/desktopStyles";

const PRIMARY = "#2DB25E";

const BOT_AVATAR_BG = "#2DB25E";

type MsgType = "bot" | "user" | "chip-group";

interface ChatMsg {
  id: string;
  type: MsgType;
  content?: string;
  chips?: string[];
  time: string;
}

function nowTime(): string {
  const d = new Date();
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${m}`;
}

const INITIAL_MSGS: ChatMsg[] = [
  {
    id: "welcome",
    type: "bot",
    content:
      "모든 수선의 시작, 수선집입니다.\n\n고객님, 이용 중 궁금한 점이 있으신가요? 원하시는 문의 버튼을 눌러주세요.\n\n기본 상담 운영시간\n평일 10:00 - 22:00\n주말 · 공휴일 10:00 - 19:00\n*점심시간 12:00 - 13:00\n\n*운영 시간 외 문의는\n익일 순차적으로 답변드릴 예정입니다.",
    time: nowTime(),
  },
  {
    id: "options",
    type: "chip-group",
    chips: ["유저 전용  수선집 이용 문의", "전문가 전용  매장 관리자 문의"],
    time: nowTime(),
  },
];

export default function InquiryScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const [messages, setMessages] = useState<ChatMsg[]>(INITIAL_MSGS);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const scrollRef = useRef<ScrollView>(null);

  const addMsg = (msg: ChatMsg) => {
    setMessages((prev) => [...prev, msg]);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);
  };

  const handleChipSelect = (chip: string) => {
    if (selectedOption) return;
    setSelectedOption(chip);

    const userMsg: ChatMsg = {
      id: `user-${Date.now()}`,
      type: "user",
      content: chip,
      time: nowTime(),
    };
    setMessages((prev) => [...prev.slice(0, -1), userMsg]);

    setTimeout(() => {
      const isUser = chip.startsWith("유저");
      addMsg({
        id: `bot-resp-${Date.now()}`,
        type: "bot",
        content: "안녕하세요 고객님\n도움이 필요한 내용을 아래에서 선택해주세요",
        time: nowTime(),
      });
      setTimeout(() => {
        const chips = isUser
          ? ["예약 날짜/시간 변경", "예약 취소 문의", "이용 방법 문의", "결제 문의", "그 외 문의", "이전으로"]
          : ["매장 등록 문의", "매장 관리 문의", "정산 문의", "기타 문의", "이전으로"];
        addMsg({
          id: `chips-${Date.now()}`,
          type: "chip-group",
          chips,
          time: nowTime(),
        });
      }, 400);
    }, 600);
  };

  const handleSubChip = (chip: string) => {
    if (chip === "이전으로") {
      setMessages(INITIAL_MSGS);
      setSelectedOption(null);
      return;
    }
    addMsg({
      id: `user-sub-${Date.now()}`,
      type: "user",
      content: chip,
      time: nowTime(),
    });
    setTimeout(() => {
      addMsg({
        id: `bot-sub-${Date.now()}`,
        type: "bot",
        content: `"${chip}"에 대한 문의를 접수했습니다.\n담당자가 순차적으로 답변드리겠습니다.\n\n추가로 궁금한 사항이 있으신가요?`,
        time: nowTime(),
      });
    }, 600);
  };

  const sendMessage = () => {
    const text = input.trim();
    if (!text) return;
    setInput("");
    addMsg({ id: `user-${Date.now()}`, type: "user", content: text, time: nowTime() });
    setTimeout(() => {
      addMsg({
        id: `bot-${Date.now()}`,
        type: "bot",
        content: "문의 내용을 접수했습니다. 운영시간 내 순차적으로 답변드리겠습니다.",
        time: nowTime(),
      });
    }, 800);
  };

  const chatMessages = (
    <>
      {messages.map((msg) => {
        if (msg.type === "bot") {
          return (
            <View key={msg.id} style={styles.botRow}>
              <View style={styles.botAvatar}>
                <Feather name="scissors" size={16} color="#fff" />
              </View>
              <View style={styles.botBubble}>
                <Text style={styles.botTxt}>{msg.content}</Text>
                <Text style={styles.msgTime}>{msg.time}</Text>
              </View>
            </View>
          );
        }
        if (msg.type === "user") {
          return (
            <View key={msg.id} style={styles.userRow}>
              <View style={[styles.userBubble, selectedOption && msg.id.startsWith("user-") && styles.userBubbleSelected]}>
                <Text style={styles.userBubbleTxt}>{msg.content}</Text>
              </View>
            </View>
          );
        }
        if (msg.type === "chip-group") {
          const isFirst = msg.id === "options";
          return (
            <View key={msg.id} style={styles.chipGroupRow}>
              {msg.chips?.map((chip) => (
                <Pressable
                  key={chip}
                  style={[styles.chipBtn, chip === "이전으로" && styles.chipBtnBack]}
                  onPress={() => (isFirst ? handleChipSelect(chip) : handleSubChip(chip))}
                >
                  <Text style={[styles.chipBtnTxt, chip === "이전으로" && styles.chipBtnTxtBack]}>
                    {chip}
                  </Text>
                </Pressable>
              ))}
            </View>
          );
        }
        return null;
      })}
      <View style={{ height: 16 }} />
    </>
  );

  return (
    <KeyboardAvoidingView
      style={isDesktop ? [deskInq.root, { paddingTop: DESKTOP_NAV_HEIGHT }] : styles.root}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {!isDesktop && <View style={{ height: insets.top, backgroundColor: "#fff" }} />}
      {!isDesktop && <AppHeader title="1:1 문의" onBack={() => router.back()} />}

      {isDesktop ? (
        <>
          {/* LEFT INFO PANEL — 360px */}
          <View style={deskInq.leftPanel}>
            {/* Back nav */}
            <Pressable style={deskInq.backRow} onPress={() => router.back()}>
              <Feather name="arrow-left" size={15} color="#6B7280" />
              <Text style={deskInq.backTxt}>마이수선</Text>
            </Pressable>

            {/* Brand hero */}
            <View style={deskInq.brandBlock}>
              <View style={deskInq.brandIcon}>
                <Feather name="scissors" size={26} color="#fff" />
              </View>
              <Text style={deskInq.brandTitle}>수선집 고객센터</Text>
              <Text style={deskInq.brandSub}>무엇이든 도와드리겠습니다</Text>
            </View>

            {/* Hours */}
            <View style={deskInq.infoCard}>
              <View style={deskInq.infoRow}>
                <View style={deskInq.infoIconWrap}>
                  <Feather name="clock" size={15} color={PRIMARY} />
                </View>
                <View style={{ gap: 2 }}>
                  <Text style={deskInq.infoLabel}>운영 시간</Text>
                  <Text style={deskInq.infoTxt}>평일 10:00 – 22:00</Text>
                  <Text style={deskInq.infoTxt}>주말·공휴일 10:00 – 19:00</Text>
                </View>
              </View>
              <View style={deskInq.dividerLine} />
              <View style={deskInq.infoRow}>
                <View style={deskInq.infoIconWrap}>
                  <Feather name="info" size={15} color={PRIMARY} />
                </View>
                <View style={{ gap: 2 }}>
                  <Text style={deskInq.infoLabel}>점심 시간</Text>
                  <Text style={deskInq.infoTxt}>12:00 – 13:00 (응답 지연)</Text>
                </View>
              </View>
              <View style={deskInq.dividerLine} />
              <View style={deskInq.infoRow}>
                <View style={deskInq.infoIconWrap}>
                  <Feather name="alert-circle" size={15} color={PRIMARY} />
                </View>
                <View style={{ gap: 2 }}>
                  <Text style={deskInq.infoLabel}>운영 시간 외</Text>
                  <Text style={deskInq.infoTxt}>익일 순차 답변 예정</Text>
                </View>
              </View>
            </View>

            {/* Quick topics */}
            <View style={deskInq.topicBlock}>
              <Text style={deskInq.topicHeading}>자주 묻는 문의</Text>
              {["예약 날짜/시간 변경", "예약 취소 문의", "결제 문의", "매장 등록 문의", "정산 문의"].map((t) => (
                <View key={t} style={deskInq.topicRow}>
                  <Feather name="chevron-right" size={13} color="#9CA3AF" />
                  <Text style={deskInq.topicTxt}>{t}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* RIGHT CHAT PANE */}
          <View style={deskInq.rightPane}>
            {/* Chat header */}
            <View style={deskInq.chatHeader}>
              <View style={deskInq.chatAvatarWrap}>
                <Feather name="scissors" size={18} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={deskInq.chatTitle}>수선집 고객센터</Text>
                <View style={deskInq.onlineRow}>
                  <View style={deskInq.onlineDot} />
                  <Text style={deskInq.onlineTxt}>평일 10:00–22:00 · 주말 10:00–19:00</Text>
                </View>
              </View>
            </View>

            {/* Messages */}
            <ScrollView
              ref={scrollRef}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={deskInq.chatContent}
              keyboardShouldPersistTaps="handled"
            >
              {chatMessages}
            </ScrollView>

            {/* Input bar */}
            <View style={deskInq.inputBar}>
              <TextInput
                style={deskInq.textInput}
                placeholder="내용을 입력하세요..."
                placeholderTextColor="#AAA"
                value={input}
                onChangeText={setInput}
                multiline
                maxLength={500}
                onSubmitEditing={sendMessage}
              />
              <Pressable
                style={[deskInq.sendBtn, !input.trim() && deskInq.sendBtnOff]}
                onPress={sendMessage}
                disabled={!input.trim()}
              >
                <Feather name="send" size={17} color={input.trim() ? "#fff" : "#AAA"} />
              </Pressable>
            </View>
          </View>
        </>
      ) : (
        <>
          <ScrollView
            ref={scrollRef}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.chatContent}
            keyboardShouldPersistTaps="handled"
          >
            {chatMessages}
          </ScrollView>
          <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
            <TextInput
              style={styles.textInput}
              placeholder="내용을 입력하세요"
              placeholderTextColor="#AAA"
              value={input}
              onChangeText={setInput}
              multiline
              maxLength={500}
              onSubmitEditing={sendMessage}
            />
            <Pressable
              style={[styles.sendBtn, !input.trim() && styles.sendBtnDisabled]}
              onPress={sendMessage}
              disabled={!input.trim()}
            >
              <Feather name="send" size={18} color={input.trim() ? "#fff" : "#AAA"} />
            </Pressable>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const deskInq = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#F0F2F5",
  },

  /* ── LEFT PANEL ── */
  leftPanel: {
    width: 360,
    flexShrink: 0,
    backgroundColor: "#fff",
    borderRightWidth: 1,
    borderRightColor: "#E4E7EC",
    paddingHorizontal: 28,
    paddingTop: 24,
    paddingBottom: 32,
    gap: 24,
  },

  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  backTxt: { fontSize: 14, color: "#6B7280", fontWeight: "500" },

  brandBlock: {
    alignItems: "flex-start",
    gap: 10,
  },
  brandIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
    letterSpacing: -0.4,
  },
  brandSub: { fontSize: 14, color: "#6B7280" },

  infoCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E4E7EC",
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 14,
  },
  infoRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  infoIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  infoLabel: { fontSize: 12, fontWeight: "700", color: "#374151", marginBottom: 2 },
  infoTxt: { fontSize: 13, color: "#6B7280", lineHeight: 18 },
  dividerLine: { height: 1, backgroundColor: "#E4E7EC", marginHorizontal: -20 },

  topicBlock: { gap: 8 },
  topicHeading: { fontSize: 13, fontWeight: "700", color: "#374151", marginBottom: 4 },
  topicRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 5,
  },
  topicTxt: { fontSize: 13, color: "#6B7280" },

  /* ── RIGHT CHAT PANE ── */
  rightPane: {
    flex: 1,
    backgroundColor: "#F5F6F8",
  },
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 18,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F5",
    gap: 14,
  },
  chatAvatarWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  chatTitle: { fontSize: 16, fontWeight: "700", color: "#111827", letterSpacing: -0.2 },
  onlineRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  onlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#22C55E" },
  onlineTxt: { fontSize: 12, color: "#9CA3AF" },

  chatContent: { padding: 24, gap: 16 },

  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F2F5",
    gap: 10,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 12,
    backgroundColor: "#F5F6F8",
    borderWidth: 1,
    borderColor: "#E8EAED",
    paddingHorizontal: 16,
    paddingVertical: 11,
    fontSize: 14,
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  sendBtnOff: { backgroundColor: "#E5E7EB", shadowOpacity: 0 },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F5F6F8" },
  deskBg: { backgroundColor: "#F0F2F5" },
  deskOuter: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 40,
    paddingTop: 28,
    paddingBottom: 32,
  },
  deskPageHeader: {
    width: "100%",
    maxWidth: 760,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },
  deskBackBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  deskBackTxt: { fontSize: 14, color: "#555", fontWeight: "500" },
  deskPageTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111",
    letterSpacing: -0.4,
  },
  deskInner: {
    flex: 1,
    width: "100%",
    maxWidth: 760,
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E4E7EC",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 4,
  },
  deskChatHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 18,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F5",
    gap: 14,
  },
  deskChatAvatarWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  deskChatHeaderText: { flex: 1, gap: 4 },
  deskChatStatusRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  deskOnlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#22C55E",
  },
  deskChatTitle: { fontSize: 16, fontWeight: "700" as const, color: "#111827", letterSpacing: -0.2 },
  deskChatSub: { fontSize: 12, color: "#9CA3AF" },
  deskChatContent: { padding: 24, gap: 16 },
  deskInputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F2F5",
    gap: 10,
  },
  deskTextInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 12,
    backgroundColor: "#F5F6F8",
    borderWidth: 1,
    borderColor: "#E8EAED",
    paddingHorizontal: 16,
    paddingVertical: 11,
    fontSize: 14,
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },
  deskSendBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "700", color: "#1A1A1A" },

  chatContent: { padding: 16, gap: 12 },

  botRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  botAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  botBubble: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderTopLeftRadius: 4,
    padding: 14,
    maxWidth: "80%",
    gap: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  botTxt: { fontSize: 14, color: "#1A1A1A", lineHeight: 22 },
  msgTime: { fontSize: 11, color: "#AAA" },

  userRow: { alignItems: "flex-end" },
  userBubble: {
    backgroundColor: "#E0E2E6",
    borderRadius: 14,
    borderTopRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: "72%",
  },
  userBubbleSelected: { backgroundColor: "#3A3A3A" },
  userBubbleTxt: { fontSize: 14, color: "#1A1A1A" },

  chipGroupRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 4,
  },
  chipBtn: {
    backgroundColor: "#fff",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: "#D0D2D6",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  chipBtnBack: { borderColor: PRIMARY },
  chipBtnTxt: { fontSize: 13, fontWeight: "500", color: "#1A1A1A" },
  chipBtnTxtBack: { color: PRIMARY },

  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 12,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#EBEBEB",
    gap: 8,
  },
  textInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    borderRadius: 20,
    backgroundColor: "#F5F6F8",
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { backgroundColor: "#E4E6EA" },
});
