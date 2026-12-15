import { useEffect, useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance, type TextInputInstance } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BookOpen, ChevronLeft, MessageCircleHeart, Send, Sparkles } from "lucide-react-native";
import { useAuth } from "@features/auth/AuthContext";
import { useLoginModal } from "@features/auth/LoginModalContext";
import type { Book } from "@shared/types";
import { toBook } from "@shared/lib/book-mapper";
import { supabase, supabaseUrl, supabaseAnonKey } from "@shared/lib/supabase";
import { safeFetch } from "@shared/lib/api";
import { trackEvent } from "@shared/lib/analytics";
import { haptic } from "@shared/lib/native";
import { storage } from "@shared/lib/storage";
import Screen from "@shared/ui/Screen";
import MarkdownText from "@shared/ui/MarkdownText";
import ChatBookCard from "./ChatBookCard";
import TypingDots from "./TypingDots";

interface Message {
  role: "user" | "assistant" | "system";
  content: string;
  books?: Book[];
}

type ChatMode = "recommend" | "consult";

const DEFAULT_GREETING = "안녕하세요! 아이가 읽을 책을 추천받고 싶으신가요? 상황을 알려주시면 도서 추천과 전문가 조언을 해드릴게요!";

const CONSULT_QUICK_PROMPTS = [
  "책을 끝까지 집중해서 못 읽고 금방 딴짓을 해요 📖",
  "공룡이나 특정 분야 책만 편식해서 읽어요 🦖",
  "책을 읽고 난 후 대화나 소감 표현을 어려워해요 🗣️",
  "잠자리에서 읽기 좋은 독서 습관과 책을 추천해주세요 🌙",
];

const MODE_TABS = [
  { key: "recommend", label: "도서 추천", Icon: BookOpen },
  { key: "consult", label: "독서 솔루션", Icon: MessageCircleHeart },
] as const;

// 받침 있으면 '이'
const getJosa = (name: string) => {
  if (!name) return "";
  const lastChar = name.charCodeAt(name.length - 1);
  if (lastChar < 0xac00 || lastChar > 0xd7a3) return "";
  const hasLast = (lastChar - 0xac00) % 28 !== 0;
  return hasLast ? "이" : "";
};

/** AI 사서 채팅(도서 추천 / 독서 솔루션 상담) */
export default function ChatScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ mode?: string; fromLiteracy?: string }>();
  const { user, userProfile, children, activeChild: contextActiveChild, isInitialized, loading: authLoading } = useAuth();
  const { openLoginModal } = useLoginModal();
  const activeChild = contextActiveChild || (children && children.length > 0 ? children[0] : null);
  // recommend: 일반 도서 추천 채팅 / consult: 독서 고민 상담
  const [mode, setMode] = useState<ChatMode>("recommend");
  const [recentReadTitles, setRecentReadTitles] = useState<string[]>([]);
  const [topGenre, setTopGenre] = useState("미정");
  const [messages, setMessages] = useState<Message[]>([{ role: "assistant", content: DEFAULT_GREETING }]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isKeyboardActive, setIsKeyboardActive] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const inputRef = useRef<TextInputInstance>(null);

  const scrollToBottom = () => scrollRef.current?.scrollToEnd({ animated: true });

  // 사용자·자녀 이름으로 첫 인사 개인화
  useEffect(() => {
    if (mode !== "recommend") return;
    if (user) {
      const userName = userProfile?.nickname || user.email?.split("@")[0] || "학부모";
      const firstChild = children?.[0];
      let greeting = "";
      if (firstChild) {
        const childNameWithJosa = `${firstChild.name}${getJosa(firstChild.name)}`;
        greeting = `안녕하세요 ${userName}님!\n${childNameWithJosa}에게 추천할 책을 찾고 계세요?`;
      } else {
        greeting = `안녕하세요 ${userName}님!\n우리 아이에게 추천할 책을 찾고 계세요? 자녀 프로필을 등록하시면 더욱 개인화된 도서 추천을 받아보실 수 있어요.`;
      }
      setMessages((prev) => {
        const newMsgs = [...prev];
        if (newMsgs[0]) newMsgs[0] = { ...newMsgs[0], content: greeting };
        return newMsgs;
      });
    } else if (isInitialized && !user && !authLoading) {
      setMessages((prev) => {
        const newMsgs = [...prev];
        if (newMsgs[0]) {
          newMsgs[0] = {
            ...newMsgs[0],
            content: "안녕하세요! 북콕 키즈 AI 사서입니다.\n로그인하시면 우리 아이의 연령 and 성향에 딱 맞는 도서 추천과 맞춤 큐레이션을 경험하실 수 있어요. 로그인하시겠어요?",
          };
        }
        return newMsgs;
      });
    }
  }, [user, userProfile, children, isInitialized, authLoading, mode]);

  // 책 제목으로 YES24 도서 정보 조회
  const fetchBookByTitle = async (title: string): Promise<Book | null> => {
    try {
      const response = await safeFetch(`${supabaseUrl}/functions/v1/recommendations?query=${encodeURIComponent(title)}&apiType=ItemSearch`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseAnonKey}`,
        },
      });
      if (!response.ok) return null;
      const bookData = await response.json();
      const item = bookData?.item?.[0];
      if (!item) return null;
      return toBook(item);
    } catch (e) {
      console.error("Failed to fetch book for title:", title, e);
      return null;
    }
  };

  // 비로그인으로 들어오면 로그인 창을 띄우고 홈으로
  useEffect(() => {
    if (isInitialized && !user && !authLoading) {
      openLoginModal();
      router.navigate("/");
    }
  }, [user, isInitialized, authLoading, router, openLoginModal]);

  // 키보드 표시 여부(하단 안전영역 여백 처리)
  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", () => {
      setIsKeyboardActive(true);
      setTimeout(scrollToBottom, 150);
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      setIsKeyboardActive(false);
      setTimeout(scrollToBottom, 150);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const childName = activeChild ? activeChild.name : userProfile?.nickname ? `${userProfile.nickname} 부모님` : "부모님";

  const getConsultGreeting = () =>
    `◆ ${childName}의 독서 고민을 자세히 들려주세요!\n15년 경력 전문가가 ${childName}의 성향을 바탕으로 조언해 드릴게요.\nex) 저희 아이가 책 읽는 것을 너무 싫어해요. 어떻게 하면 책과 친해질 수 있을까요?`;

  const switchMode = (next: ChatMode) => {
    if (next === mode) return;
    setMode(next);
    setInput("");
    setMessages([{ role: "assistant", content: next === "consult" ? getConsultGreeting() : DEFAULT_GREETING }]);
  };

  // 독서 고민 상담용: 활성 자녀의 최근 읽은 책/선호 장르 로드
  useEffect(() => {
    if (!user || !activeChild) {
      setRecentReadTitles([]);
      setTopGenre("미정");
      return;
    }
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.from("read_books").select("observation_data, books(title, category)").eq("child_id", activeChild.id).order("read_date", { ascending: false }).limit(30);
      if (cancelled || error || !data) return;
      const titles: string[] = [];
      const genreCount = new Map<string, number>();
      for (const row of data as unknown as {
        observation_data?: { book_title?: string } | null;
        books?: { title?: string; category?: string } | { title?: string; category?: string }[] | null;
      }[]) {
        const book = Array.isArray(row.books) ? row.books[0] : row.books;
        const title = book?.title || row.observation_data?.book_title;
        if (title && !titles.includes(title)) titles.push(title);
        if (book?.category) genreCount.set(book.category, (genreCount.get(book.category) || 0) + 1);
      }
      const top = [...genreCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      setRecentReadTitles(titles.slice(0, 10));
      setTopGenre(top || "미정");
    })();
    return () => {
      cancelled = true;
    };
  }, [user, activeChild?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // 문해력 진단 등에서 상담 모드로 진입(/chat?mode=consult)
  useEffect(() => {
    if (params.mode !== "consult") return;
    setMode("consult");
    let prefill = "";
    try {
      prefill = storage.getItemSync("bookok_consult_prefill") || "";
      storage.removeItem("bookok_consult_prefill");
      if (!prefill && params.fromLiteracy === "1") {
        const raw = storage.getItemSync("bookok_literacy_consult_context");
        if (raw) {
          const ctx = JSON.parse(raw);
          prefill = `최근 문해력 진단(${ctx.grade_label || ""})에서 종합 ${ctx.total_bli_score}점(${ctx.bli_tier}, 읽기 속도 분당 ${ctx.effective_wpm}어절)이 나왔고, '${ctx.weakest_area_label}' 영역 보완이 필요하다고 나왔어요. 맞춤 지도 방법을 알려주세요.`;
          storage.removeItem("bookok_literacy_consult_context");
        }
      }
    } catch {
      /* ignore */
    }
    setMessages([{ role: "assistant", content: getConsultGreeting() }]);
    if (prefill) setInput(prefill);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNewChat = () => {
    haptic("medium");

    if (mode === "consult") {
      setMessages([{ role: "assistant", content: getConsultGreeting() }]);
      setInput("");
      return;
    }

    const userName = userProfile?.nickname || user?.email?.split("@")[0] || "학부모";
    const firstChild = children?.[0];

    let greeting = "";
    if (user) {
      if (firstChild) {
        greeting = `${userName}님 안녕하세요! ${firstChild.name}가 읽을 책 추천하고 계신가요? 상황 알려주시면 저희가 책 추천 혹은 전문가 조언을 해드릴게요!`;
      } else {
        greeting = `${userName}님 안녕하세요! 우리 아이가 읽을 책 추천하고 계신가요? 상황 알려주시면 저희가 책 추천 혹은 전문가 조언을 해드릴게요!`;
      }
    } else {
      greeting = DEFAULT_GREETING;
    }

    setMessages([{ role: "assistant", content: greeting }]);
    setInput("");
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    haptic("light");

    const userMessage: Message = { role: "user", content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);
    trackEvent("ai_chat_send", {
      chat_mode: mode,
      has_active_child: Boolean(activeChild),
    });

    try {
      let requestBody: string;
      if (mode === "consult") {
        const age = activeChild?.age || 0;
        const prompt = `
            당신은 15년 경력의 아동 독서 교육 전문가이자 발달 심리학자입니다.
            현재 자녀(${childName}, 나이: 만 ${age}세)의 독서 성향을 바탕으로 부모님의 독서 관련 고민에 답해주세요.

            [자녀의 실제 독서 프로필]
            - 이름: ${childName}
            - 나이: 만 ${age}세
            - 선호 독서 주제: ${topGenre}
            - 최근에 읽은 책들: [${recentReadTitles.join(", ") || "독서 기록이 없음"}]

            [부모님의 고민]
            "${userMessage.content}"

            [솔루션 작성 가이드라인]
            1. **15년 아동 독서 전문가**로서의 어조를 사용하고, 아동 발달학 및 독서치료 요소를 가볍게 녹여 신뢰감을 주세요.
            2. 고민을 해결할 수 있는 **구체적인 실천 전략 3가지**를 제안하되, 글머리 기호(-)로 작성하세요.
            3. 답변에는 실제 아이의 이름인 **'${childName}'**을 언급하여 부모님의 고민에 직접 응답한다는 인상을 주세요.
            4. 자녀의 최근 독서 성향(선호 장르나 최근 읽은 책)을 언급하며 솔루션과 연계해 조언해주세요.
            5. 핵심 행동 팁이나 키워드는 **굵게** 표시하세요.
            6. **[중요] 추천도서 태깅**:
               - 만약 답변 도중 추천하고 싶은 구체적인 아동 도서가 있다면, 답변 맨 마지막 줄에 반드시 \`[RECOMMENDED_BOOKS: 책제목1, 책제목2, ...]\` 형태로 추천한 도서들의 정확한 제목을 쉼표로 구분하여 기재해주세요.
               - 단, 가상의 책 제목이 아닌 실제 출판된 아동 도서의 정확한 제목이어야 합니다.
               - 예: [RECOMMENDED_BOOKS: 무지개 물고기, 언제나 사랑해]
            `;
        requestBody = JSON.stringify({ prompt, mode: "expert" });
      } else {
        requestBody = JSON.stringify({ messages: [...messages.map((m) => ({ role: m.role, content: m.content })), userMessage] });
      }

      const response = await safeFetch(`${supabaseUrl}/functions/v1/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseAnonKey,
        },
        body: requestBody,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP Error ${response.status}`);
      }

      const data = await response.json();
      const botMessage = typeof data.result === "string" ? { role: "assistant", content: data.result, books: undefined } : data.result;
      let content: string = botMessage.content || "";

      const loadedBooks: Book[] = (botMessage.books || data.books || []) as Book[];

      // 추천 도서 태그는 화면에서 지우고, 책이 없으면 제목으로 조회
      if (content.includes("[RECOMMENDED_BOOKS:")) {
        const match = content.match(/\[RECOMMENDED_BOOKS:\s*(.*?)\]/);
        if (match && loadedBooks.length === 0) {
          const identifiers = match[1]
            .split(",")
            .map((t: string) => t.trim())
            .filter(Boolean);
          for (const id of identifiers) {
            const book = await fetchBookByTitle(id);
            if (book) loadedBooks.push(book);
          }
        }
        content = content.replace(/\[RECOMMENDED_BOOKS:\s*(.*?)\]/g, "").trim();
      }

      setMessages((prev) => [
        ...prev,
        {
          role: botMessage.role || "assistant",
          content,
          books: loadedBooks.length > 0 ? loadedBooks : undefined,
        },
      ]);
    } catch (error) {
      console.error(error);
      setMessages((prev) => [...prev, { role: "assistant", content: "죄송해요, 잠시 통신 에러가 발생했습니다. 다시 말씀해 주시겠어요?" }]);
    } finally {
      setIsLoading(false);
    }
  };

  const canSend = !!input.trim() && !isLoading;

  const header = (
    <View className="bg-white" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between border-b border-gray-100 px-4 pb-1.5 pt-1.5">
        <View className="flex-row items-center gap-1">
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
            accessibilityRole="button"
            accessibilityLabel="뒤로 가기"
            className="-ml-2 h-11 w-11 items-center justify-center rounded-full active:bg-gray-100"
          >
            <ChevronLeft size={22} color="#374151" />
          </Pressable>
          <View>
            <View className="flex-row items-center gap-1">
              <Text className="text-[16px] font-black tracking-tight text-gray-900">북콕 키즈 AI 사서</Text>
              <View className="mt-0.5 h-1.5 w-1.5 rounded-full bg-cta" />
            </View>
            <Text className="mt-0.5 text-[10px] font-bold leading-none tracking-tighter text-cta">● 대화 중</Text>
          </View>
        </View>
        <Pressable
          onPress={handleNewChat}
          accessibilityRole="button"
          hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
          className="flex-row items-center gap-1 rounded-full bg-[#E8F5E9] px-2.5 py-1 active:scale-[0.98]"
        >
          <Sparkles size={12} color="#16A34A" fill="#16A34A" />
          <Text className="text-[11px] font-black tracking-tight text-cta">{mode === "consult" ? "새 상담" : "새 채팅"}</Text>
        </Pressable>
      </View>

      {/* 모드 전환: 도서 추천 / 독서 솔루션(고민 상담) */}
      <View className="border-b border-gray-100 bg-white px-4 py-2">
        <View className="flex-row gap-1 rounded-full bg-gray-100 p-1" accessibilityRole="tablist" accessibilityLabel="AI 사서 모드">
          {MODE_TABS.map(({ key, label, Icon }) => {
            const active = mode === key;
            return (
              <Pressable
                key={key}
                onPress={() => switchMode(key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                className={`min-h-9 flex-1 flex-row items-center justify-center gap-1.5 rounded-full py-1.5 ${active ? "bg-white" : ""}`}
                style={active ? { shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 } : undefined}
              >
                <Icon size={14} color={active ? "#16A34A" : "#9CA3AF"} />
                <Text className={`text-[13px] font-extrabold ${active ? "text-cta" : "text-gray-400"}`}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-[#F8F9FA]">
      <Screen header={header} scroll={false} constrain={false} className="bg-[#F8F9FA]">
        {/* 대화 내역 */}
        <ScrollView
          ref={scrollRef}
          className="flex-1 bg-[#F4F6F8]"
          contentContainerClassName="gap-5 p-4"
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={scrollToBottom}
        >
          {messages.map((msg, idx) => {
            const isUser = msg.role === "user";
            return (
              <View key={idx} className="gap-3">
                <View className={`flex-row ${isUser ? "justify-end" : "justify-start"}`}>
                  <View
                    className={`max-w-[85%] rounded-[24px] px-4 py-3.5 ${isUser ? "rounded-tr-none bg-ink" : "rounded-tl-none border border-gray-100 bg-white"}`}
                    style={{ shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}
                  >
                    {!isUser && msg.content.startsWith("◆") ? (
                      // 상담 인사: 첫 기호는 초록색
                      <Text className="text-[15px] leading-relaxed text-gray-800">
                        <Text className="font-black text-cta">{msg.content.slice(0, msg.content.indexOf(" ") + 1)}</Text>
                        <Text className="font-bold">{msg.content.slice(msg.content.indexOf(" ") + 1)}</Text>
                      </Text>
                    ) : !isUser ? (
                      <MarkdownText className="text-[15px] leading-relaxed text-gray-800">{msg.content.replace(/\[RECOMMENDED_BOOKS:.*?\]/g, "").trim()}</MarkdownText>
                    ) : (
                      <Text selectable className="text-[15px] leading-relaxed text-white">
                        {msg.content}
                      </Text>
                    )}
                  </View>
                </View>

                {/* 가로 추천 도서 카드 */}
                {msg.books && msg.books.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4" contentContainerClassName="gap-3 px-4 py-2">
                    {msg.books.map((book, bIdx) => (
                      <ChatBookCard
                        key={bIdx}
                        book={book}
                        onPress={() => {
                          if (book.id) {
                            trackEvent("book_card_click", {
                              source: "ai_chat",
                              book_id: String(book.id),
                              position: bIdx + 1,
                            });
                            router.push(`/book?id=${book.id}`);
                          }
                        }}
                      />
                    ))}
                  </ScrollView>
                )}
              </View>
            );
          })}

          {isLoading && (
            <View className="flex-row justify-start">
              <View className="rounded-[24px] rounded-tl-none border border-gray-100 bg-white px-5 py-4">
                <TypingDots />
              </View>
            </View>
          )}

          {mode === "consult" && messages.length <= 1 && (
            <View className="gap-1.5 pt-1">
              <Text className="ml-0.5 text-[11px] font-black text-gray-400">💡 자주 묻는 독서 고민 질문</Text>
              <View className="gap-1.5">
                {CONSULT_QUICK_PROMPTS.map((text) => (
                  <Pressable
                    key={text}
                    onPress={() => {
                      setInput(text);
                      inputRef.current?.focus();
                    }}
                    accessibilityRole="button"
                    className="min-h-11 justify-center rounded-2xl border border-gray-100 bg-white px-3.5 py-2.5 active:scale-[0.98]"
                  >
                    <Text className="text-xs font-bold text-gray-700">{text}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </ScrollView>

        {/* 입력창(키보드 위 고정) */}
        <View className="border-t border-gray-100 bg-white px-4 pt-3" style={{ paddingBottom: isKeyboardActive ? 12 : 12 + insets.bottom }}>
          <View className="w-full max-w-3xl flex-row items-center gap-2 self-center">
            <TextInput
              ref={inputRef}
              value={input}
              onChangeText={setInput}
              onSubmitEditing={handleSend}
              submitBehavior="submit"
              returnKeyType="send"
              placeholder={mode === "consult" ? `${childName}의 독서 고민을 들려주세요...` : "메시지를 입력하세요"}
              placeholderTextColor="#9CA3AF"
              accessibilityLabel="메시지 입력"
              className="flex-1 rounded-full border border-gray-100 bg-gray-50 px-5 py-3 text-base font-medium text-gray-900"
            />
            <Pressable
              onPress={handleSend}
              disabled={!canSend}
              accessibilityRole="button"
              accessibilityLabel="보내기"
              className={`h-11 w-11 items-center justify-center rounded-full ${canSend ? "bg-ink active:bg-gray-800" : "bg-gray-200 opacity-50"}`}
            >
              <Send size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
