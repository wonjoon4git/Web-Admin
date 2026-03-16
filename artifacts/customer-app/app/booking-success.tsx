import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Rect,
  Ellipse,
  Path,
  G,
  Line,
} from "react-native-svg";

const PRIMARY = "#2DB25E";

function RepairmanCharacter() {
  return (
    <Svg width={160} height={200} viewBox="0 0 160 200">
      {/* Shadow */}
      <Ellipse cx={80} cy={192} rx={32} ry={6} fill="rgba(0,0,0,0.08)" />

      {/* Legs */}
      <Rect x={60} y={142} width={18} height={38} rx={6} fill="#4A4A5A" />
      <Rect x={82} y={142} width={18} height={38} rx={6} fill="#4A4A5A" />

      {/* Shoes */}
      <Ellipse cx={69} cy={180} rx={13} ry={7} fill="#2A2A3A" />
      <Ellipse cx={91} cy={180} rx={13} ry={7} fill="#2A2A3A" />

      {/* Body / Apron */}
      <Rect x={48} y={92} width={64} height={58} rx={14} fill="#C0622A" />
      {/* Apron bib */}
      <Rect x={62} y={92} width={36} height={34} rx={8} fill="#D97B3A" />
      {/* Apron pocket */}
      <Rect x={67} y={114} width={26} height={10} rx={4} fill="#C0622A" />

      {/* Left arm */}
      <Rect x={28} y={96} width={22} height={14} rx={7} fill="#C0622A" />
      {/* Left hand */}
      <Circle cx={24} cy={103} r={8} fill="#F5C9A0" />

      {/* Right arm (holding magnifying glass) */}
      <Rect x={110} y={96} width={22} height={14} rx={7} fill="#C0622A" />
      {/* Right hand */}
      <Circle cx={136} cy={103} r={8} fill="#F5C9A0" />
      {/* Magnifying glass handle */}
      <Line
        x1={132}
        y1={110}
        x2={122}
        y2={122}
        stroke="#888"
        strokeWidth={4}
        strokeLinecap="round"
      />
      {/* Magnifying glass lens */}
      <Circle cx={137} cy={100} r={13} fill="none" stroke="#888" strokeWidth={3.5} />
      <Circle cx={137} cy={100} r={9} fill="rgba(150,210,255,0.35)" />
      <Circle cx={133} cy={96} r={3} fill="rgba(255,255,255,0.7)" />

      {/* Neck */}
      <Rect x={70} y={80} width={20} height={16} rx={4} fill="#F5C9A0" />

      {/* Head */}
      <Circle cx={80} cy={68} r={30} fill="#F5D5A8" />

      {/* Ears */}
      <Circle cx={50} cy={68} r={7} fill="#F2C490" />
      <Circle cx={110} cy={68} r={7} fill="#F2C490" />

      {/* Eyes */}
      <Circle cx={70} cy={65} r={4.5} fill="#333" />
      <Circle cx={90} cy={65} r={4.5} fill="#333" />
      {/* Eye whites */}
      <Circle cx={72} cy={63} r={1.5} fill="white" />
      <Circle cx={92} cy={63} r={1.5} fill="white" />

      {/* Cheeks */}
      <Circle cx={60} cy={74} r={7} fill="rgba(255,160,130,0.35)" />
      <Circle cx={100} cy={74} r={7} fill="rgba(255,160,130,0.35)" />

      {/* Mouth */}
      <Path
        d="M 72 78 Q 80 85 88 78"
        stroke="#C88"
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
      />

      {/* Nose */}
      <Circle cx={80} cy={73} r={2.5} fill="#E8A870" />

      {/* Hair (visible below cap) */}
      <Path
        d="M 52 52 Q 48 38 60 34"
        stroke="#6B4A2A"
        strokeWidth={5}
        fill="none"
        strokeLinecap="round"
      />
      <Path
        d="M 108 52 Q 112 38 100 34"
        stroke="#6B4A2A"
        strokeWidth={5}
        fill="none"
        strokeLinecap="round"
      />

      {/* Cap brim */}
      <Ellipse cx={80} cy={43} rx={34} ry={7} fill="#28A856" />

      {/* Cap body */}
      <Path
        d="M 46 43 Q 46 12 80 12 Q 114 12 114 43 Z"
        fill="#2DB25E"
      />

      {/* Cap button on top */}
      <Circle cx={80} cy={13} r={4} fill="#28A856" />

      {/* Cap visor shadow */}
      <Ellipse cx={84} cy={47} rx={24} ry={4} fill="rgba(0,0,0,0.10)" />
    </Svg>
  );
}

export default function BookingSuccessScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.body}>
        <View style={styles.illustrationWrap}>
          <RepairmanCharacter />
        </View>

        <Text style={styles.title}>예약 신청이 완료되었습니다</Text>
        <Text style={styles.subtitle}>
          전문가가 예약을 확인 중입니다.{"\n"}예약이 확정되면 알림으로 안내드릴게요.
        </Text>
      </View>

      <View style={styles.footer}>
        <Pressable
          style={styles.homeBtn}
          onPress={() => router.replace("/(tabs)")}
        >
          <Text style={styles.homeBtnText}>돌아가기</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    justifyContent: "space-between",
  },

  body: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 0,
  },

  illustrationWrap: {
    marginBottom: 32,
  },

  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1A1A1A",
    textAlign: "center",
    marginBottom: 12,
  },

  subtitle: {
    fontSize: 14,
    color: "#888",
    textAlign: "center",
    lineHeight: 22,
  },

  footer: {
    paddingHorizontal: 24,
  },
  homeBtn: {
    height: 54,
    backgroundColor: PRIMARY,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  homeBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
});
