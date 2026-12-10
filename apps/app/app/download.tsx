import { useRouter } from "expo-router";
import { useEffect } from "react";
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

const WINDOWS_DOWNLOAD = "https://github.com/cararenatosdtuio-ui/Lantern/releases/download/beta-latest/LANTERN-Setup-0.2.0.exe";
const ANDROID_DOWNLOAD = "https://github.com/cararenatosdtuio-ui/Lantern/releases/download/beta-latest/app-debug.apk";
const IOS_STATUS = "https://github.com/cararenatosdtuio-ui/Lantern";
const HOME = "https://lantern-platform.onrender.com";

function openDirectDownload(url: string) {
  if (Platform.OS === "web") {
    window.location.assign(url);
    return;
  }
  void Linking.openURL(url);
}

type CardProps = {
  title: string;
  subtitle: string;
  detail: string;
  status: string;
  icon: string;
  accent: string;
  action: string;
  onPress: () => void;
};

function PlatformCard({ title, subtitle, detail, status, icon, accent, action, onPress }: CardProps) {
  return (
    <View style={s.card}>
      <View style={[s.iconBox, { borderColor: accent + "66", backgroundColor: accent + "1C" }]}>
        <Ionicons name={icon as never} size={30} color={accent} />
      </View>
      <View style={s.cardBody}>
        <Text style={s.name}>{title}</Text>
        <Text style={s.detail}>{subtitle}</Text>
        <View style={s.statusLine}>
          <View style={[s.statusDot, { backgroundColor: accent }]} />
          <Text style={s.status}>{status}</Text>
        </View>
        <Text style={s.note}>{detail}</Text>
        <Pressable style={s.downloadButton} onPress={onPress}>
          <Ionicons name="download-outline" size={17} color="#21152E" />
          <Text style={s.downloadButtonText}>{action}</Text>
          <Ionicons name="open-outline" size={15} color="#21152E" />
        </Pressable>
      </View>
    </View>
  );
}

export default function DownloadScreen() {
  const router = useRouter();
  useEffect(() => {
    if (Platform.OS !== "web") router.replace("/");
  }, [router]);
  if (Platform.OS !== "web") return null;
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content}>
        <Pressable onPress={() => router.replace("/")} style={s.backRow}>
          <Ionicons name="arrow-back" size={17} color="#CDB0F1" />
          <Text style={s.back}>LANTERN 홈으로</Text>
        </Pressable>

        <View style={s.brandRow}>
          <View style={s.brandIcon}><Ionicons name="aperture" size={24} color="#E8D9FF" /></View>
          <Text style={s.brandName}>LANTERN</Text>
        </View>
        <Text style={s.eyebrow}>PLAY ANYWHERE</Text>
        <Text style={s.title}>다운로드 센터</Text>
        <Text style={s.desc}>
          현재 테스트용으로 빌드에 성공한 Windows 설치 파일과 Android APK를 받을 수 있습니다.
          버튼을 누르면 설치 파일이 바로 다운로드됩니다. 테스트용 Windows EXE와 Android APK를 제공합니다.
        </Text>

        <PlatformCard
          title="Windows PC"
          subtitle="Windows 10 / 11 · 64-bit"
          status="빌드 성공 · 테스트 파일 준비됨"
          detail="설치 프로그램이 다운로드되면 LANTERN-Setup-0.2.0.exe를 실행하고 안내에 따라 설치하세요. 게시자 확인 경고가 표시될 수 있습니다."
          icon="logo-windows"
          accent="#76BFFF"
          action="Windows 설치 파일 받기"
          onPress={() => openDirectDownload(WINDOWS_DOWNLOAD)}
        />

        <PlatformCard
          title="Android"
          subtitle="Android 스마트폰 및 태블릿"
          status="빌드 성공 · 테스트 APK 준비됨"
          detail="APK 파일을 내려받은 후 파일을 열어 설치하세요. Android에서 출처를 알 수 없는 앱 설치 권한을 묻는 경우 브라우저에 설치 권한을 허용하세요."
          icon="logo-android"
          accent="#8BE2A2"
          action="Android APK 받기"
          onPress={() => openDirectDownload(ANDROID_DOWNLOAD)}
        />

        <PlatformCard
          title="iPhone · iPad"
          subtitle="iOS / iPadOS"
          status="네이티브 테스트 빌드 준비 전"
          detail="현재 iOS 설치 파일은 제공되지 않습니다. iPhone과 iPad에서는 브라우저 웹 버전을 이용할 수 있습니다."
          icon="logo-apple"
          accent="#D7CDE3"
          action="iOS 제작 상태 보기"
          onPress={() => Linking.openURL(IOS_STATUS)}
        />

        <View style={s.webCard}>
          <View style={s.webIcon}><Ionicons name="globe-outline" size={22} color="#DCC7F5" /></View>
          <View style={s.webCopy}>
            <Text style={s.webTitle}>웹 버전으로 바로 테스트</Text>
            <Text style={s.webDesc}>설치 없이 브라우저에서 LANTERN을 열 수 있습니다.</Text>
          </View>
          <Pressable style={s.webButton} onPress={() => Linking.openURL(HOME)}>
            <Text style={s.webButtonText}>웹사이트 열기</Text>
            <Ionicons name="open-outline" size={15} color="#EADFFF" />
          </Pressable>
        </View>

        <View style={s.help}>
          <Ionicons name="information-circle-outline" size={17} color="#BBA1D7" />
          <Text style={s.helpText}>
            설치 파일 버튼을 누르면 파일 다운로드가 바로 시작됩니다. 파일이 열리지 않으면 브라우저의 다운로드 차단 여부를 확인하세요.
          </Text>
        </View>
        <Text style={s.footer}>LANTERN BETA · WINDOWS & ANDROID TEST BUILDS</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#090810" },
  content: { width: "100%", maxWidth: 920, alignSelf: "center", padding: 24, paddingBottom: 70 },
  backRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 28 },
  back: { color: "#CDB0F1", fontWeight: "800", fontSize: 12 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 27 },
  brandIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: "#342347", borderWidth: 1, borderColor: "#73549B", alignItems: "center", justifyContent: "center" },
  brandName: { color: "#F5F0FC", fontSize: 17, fontWeight: "900", letterSpacing: 3 },
  eyebrow: { color: "#B78CFF", fontSize: 10, fontWeight: "900", letterSpacing: 3 },
  title: { color: "#FFF", fontSize: 34, fontWeight: "900", marginTop: 9 },
  desc: { color: "#A49BAF", fontSize: 13, lineHeight: 22, marginTop: 10, marginBottom: 25 },
  card: { flexDirection: "row", gap: 18, backgroundColor: "#15111F", borderWidth: 1, borderColor: "#342744", borderRadius: 18, padding: 20, marginBottom: 14 },
  iconBox: { width: 62, height: 62, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  cardBody: { flex: 1, minWidth: 0 },
  name: { color: "#FFF", fontSize: 19, fontWeight: "900" },
  detail: { color: "#93899F", fontSize: 11, marginTop: 5, lineHeight: 18 },
  statusLine: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 12 },
  statusDot: { width: 7, height: 7, borderRadius: 5 },
  status: { color: "#D9C7EB", fontSize: 11, fontWeight: "800" },
  note: { color: "#8F879A", fontSize: 11, lineHeight: 18, marginTop: 7 },
  downloadButton: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#D4B6F5", paddingHorizontal: 15, paddingVertical: 12, borderRadius: 9, marginTop: 15 },
  downloadButtonText: { color: "#21152E", fontWeight: "900", fontSize: 11 },
  webCard: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 13, backgroundColor: "#1B1525", borderWidth: 1, borderColor: "#49365E", borderRadius: 16, padding: 18, marginTop: 8 },
  webIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: "#342347", alignItems: "center", justifyContent: "center" },
  webCopy: { flex: 1, minWidth: 180 },
  webTitle: { color: "#FFF", fontWeight: "900", fontSize: 14 },
  webDesc: { color: "#A99DB4", fontSize: 10, marginTop: 5 },
  webButton: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: "#72598A" },
  webButtonText: { color: "#EADFFF", fontSize: 10, fontWeight: "800" },
  help: { flexDirection: "row", alignItems: "flex-start", gap: 9, marginTop: 20, padding: 14, borderRadius: 11, backgroundColor: "#17131D" },
  helpText: { color: "#A69BAF", flex: 1, fontSize: 10, lineHeight: 17 },
  footer: { color: "#665E72", fontSize: 9, letterSpacing: 1.1, textAlign: "center", marginTop: 27 }
});
