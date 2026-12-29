import { Text, View } from "react-native";

interface Props {
  children: string | null | undefined;
  /** 본문 글자 className */
  className?: string;
}

/**
 * AI 총평·채팅 답변용 간단한 마크다운 표시. 제목(#), 목록(-, *, 1.), 굵게(**), 문단만 지원한다.
 * 링크·이미지·HTML 은 그리지 않고 글자로만 보여 준다(기존 웹 renderSafeMarkdown 이 막던 것과 같다).
 */
export default function MarkdownText({ children, className = "text-[15px] leading-6 text-gray-700" }: Props) {
  const lines = (children || "").replace(/\r\n/g, "\n").split("\n");
  const blocks: { kind: "h" | "li" | "p"; text: string; marker?: string; level?: number }[] = [];
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    const h = /^(#{1,6})\s+(.*)$/.exec(line.trim());
    const ul = /^\s*[-*•]\s+(.*)$/.exec(line);
    const ol = /^\s*(\d+)[.)]\s+(.*)$/.exec(line);
    if (h) blocks.push({ kind: "h", text: h[2], level: h[1].length });
    else if (ul) blocks.push({ kind: "li", text: ul[1], marker: "•" });
    else if (ol) blocks.push({ kind: "li", text: ol[2], marker: `${ol[1]}.` });
    else blocks.push({ kind: "p", text: line.trim() });
  }

  const inline = (text: string) =>
    text
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/<[^>]+>/g, "")
      .split(/(\*\*[^*]+\*\*)/g)
      .filter(Boolean)
      .map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <Text key={i} className="font-bold text-gray-900">
            {part.slice(2, -2)}
          </Text>
        ) : (
          part.replace(/(^|\s)[*_]([^*_]+)[*_]/g, "$1$2")
        ),
      );

  return (
    <View className="gap-2">
      {blocks.map((b, i) =>
        b.kind === "h" ? (
          <Text key={i} className={`font-extrabold text-gray-900 ${b.level && b.level <= 2 ? "text-lg" : "text-base"} mt-1`} accessibilityRole="header">
            {inline(b.text)}
          </Text>
        ) : b.kind === "li" ? (
          <View key={i} className="flex-row gap-2 pl-1">
            <Text className={className}>{b.marker}</Text>
            <Text className={`flex-1 ${className}`}>{inline(b.text)}</Text>
          </View>
        ) : (
          <Text key={i} className={className}>
            {inline(b.text)}
          </Text>
        ),
      )}
    </View>
  );
}
