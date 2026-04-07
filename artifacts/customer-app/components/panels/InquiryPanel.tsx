import React, { useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";

const PRIMARY = "#2DB25E";
const BG = "#F5F6F8";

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
      "모든 수선의 시작, 수선집입니다.\n\n고객님, 이용 중 궁금한 점이 있으신가요? 원하시는 문의 버튼을 눌러주세요.\n\n기본 상담 운영시간\n평일 10:00 - 22:00\n주말 · 공휴일 10:00 - 19:00",
    time: nowTime(),
  },
  {
    id: "options",
    type: "chip-group",
    chips: ["유저 전용  수선집 이용 문의", "전문가 전용  매장 관리자 문의"],
    time: nowTime(),
  },
];

export function InquiryPanel() {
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
    const userMsg: ChatMsg = { id: `user-${Date.now()}`, type: "user", content: chip, time: nowTime() };
    setMessages((prev) => [...prev.slice(0, -1), userMsg]);
    setTimeout(() => {
      const isUser = chip.startsWith("유저");
      addMsg({ id: `bot-resp-${Date.now()}`, type: "bot", content: "안녕하세요 고객님\n도움이 필요한 내용을 아래에서 선택해주세요", time: nowTime() });
      setTimeout(() => {
        const chips = isUser
          ? ["예약 날짜/시간 변경", "예약 취소 문의", "이용 방법 문의", "결제 문의", "그 외 문의", "이전으로"]
          : ["매장 등록 문의", "매장 관리 문의", "정산 문의", "기타 문의", "이전으로"];
        addMsg({ id: `chips-${Date.now()}`, type: "chip-group", chips, time: nowTime() });
      }, 400);
    }, 600);
  };

  const handleSubChip = (chip: string) => {
    if (chip === "이전으로") {
      setMessages(INITIAL_MSGS);
      setSelectedOption(null);
      return;
    }
    addMsg({ id: `user-sub-${Date.now()}`, type: "user", content: chip, time: nowTime() });
    setTimeout(() => {
      addMsg({
        id: `bot-sub-${Date.now()}`,
        type: "bot",
        content: `"${chip}"에 대한 문의를 접수했습니다.\n담당자가 순차적으로 답변드리겠습니다.`,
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

  const canSend = input.trim().length > 0;

  return (
    <View style={s.root}>
      {/* Chat messages */}
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.chatContent}
        keyboardShouldPersistTaps="handled"
      >
        {messages.map((msg) => {
          if (msg.type === "bot") {
            return (
              <View key={msg.id} style={s.botRow}>
                <View style={s.botAvatar}>
                  <Feather name="scissors" size={13} color="#fff" />
                </View>
                <View style={s.botBubble}>
                  <Text style={s.botTxt}>{msg.content}</Text>
                  <Text style={s.msgTime}>{msg.time}</Text>
                </View>
              </View>
            );
          }
          if (msg.type === "user") {
            return (
              <View key={msg.id} style={s.userRow}>
                <View style={s.userBubble}>
                  <Text style={s.userBubbleTxt}>{msg.content}</Text>
                </View>
              </View>
            );
          }
          if (msg.type === "chip-group") {
            const isFirst = msg.id === "options";
            return (
              <View key={msg.id} style={s.chipGroupRow}>
                {msg.chips?.map((chip) => (
                  <Pressable
                    key={chip}
                    style={[s.chipBtn, chip === "이전으로" && s.chipBtnBack]}
                    onPress={() => (isFirst ? handleChipSelect(chip) : handleSubChip(chip))}
                  >
                    <Text style={[s.chipBtnTxt, chip === "이전으로" && s.chipBtnTxtBack]}>
                      {chip}
                    </Text>
                  </Pressable>
                ))}
              </View>
            );
          }
          return null;
        })}
        <View style={{ height: 12 }} />
      </ScrollView>

      {/* Input bar */}
      <View style={s.inputBar}>
        <TextInput
          style={s.textInput}
          placeholder="내용을 입력하세요"
          placeholderTextColor="#BABABA"
          value={input}
          onChangeText={setInput}
          multiline
          maxLength={500}
        />
        <Pressable
          style={[s.sendBtn, canSend && s.sendBtnActive]}
          onPress={sendMessage}
          disabled={!canSend}
        >
          <Feather name="send" size={17} color={canSend ? "#fff" : "#C8CDD6"} />
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, flexDirection: "column" },

  chatContent: { padding: 16, gap: 12 },

  // Bot message
  botRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  botAvatar: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: PRIMARY,
    alignItems: "center", justifyContent: "center",
    flexShrink: 0, marginTop: 2,
  },
  botBubble: {
    backgroundColor: "#fff",
    borderRadius: 14, borderTopLeftRadius: 4,
    padding: 12, maxWidth: "76%", gap: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  botTxt: { fontSize: 13.5, color: "#1A1A1A", lineHeight: 21 },
  msgTime: { fontSize: 10.5, color: "#BBBBBB" },

  // User message
  userRow: { alignItems: "flex-end" },
  userBubble: {
    backgroundColor: PRIMARY,
    borderRadius: 14, borderTopRightRadius: 4,
    paddingHorizontal: 13, paddingVertical: 9,
    maxWidth: "72%",
  },
  userBubbleTxt: { fontSize: 13.5, color: "#fff", lineHeight: 20 },

  // Quick-reply chips
  chipGroupRow: {
    flexDirection: "row", flexWrap: "wrap",
    justifyContent: "flex-end", gap: 7, marginTop: 4,
  },
  chipBtn: {
    backgroundColor: "#fff", borderRadius: 20,
    paddingHorizontal: 13, paddingVertical: 8,
    borderWidth: 1, borderColor: "#E0E2E6",
  },
  chipBtnBack: { borderColor: PRIMARY, backgroundColor: "#F0FBF5" },
  chipBtnTxt: { fontSize: 12.5, fontWeight: "500", color: "#333" },
  chipBtnTxtBack: { color: PRIMARY, fontWeight: "600" },

  // Input bar
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#EBEBEB",
    gap: 10,
  },
  textInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 14,
    color: "#1A1A1A",
    borderWidth: 1,
    borderColor: "#E8E9EC",
    outlineStyle: "none" as any,
    textAlignVertical: "top",
  },
  sendBtn: {
    width: 40, height: 40, borderRadius: 10,
    backgroundColor: "#E8E9EC",
    alignItems: "center", justifyContent: "center",
    flexShrink: 0,
    marginBottom: 0,
  },
  sendBtnActive: {
    backgroundColor: PRIMARY,
  },
});
