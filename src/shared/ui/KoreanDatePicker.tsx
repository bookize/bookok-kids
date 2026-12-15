import { useState } from "react";
import { FlatList, Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Calendar as CalendarIcon, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react-native";

/* ───────────── 공용 선택 상자(웹 <select> 대체) ───────────── */

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  /** 값이 없을 때 보여줄 문구(웹의 첫 <option value="">) */
  placeholder?: string;
  /** 목록 창 제목. 없으면 placeholder */
  title?: string;
  disabled?: boolean;
  /** 오른쪽 고정 단위 글자(년/월/일). 없으면 아래 화살표 */
  suffix?: string;
  className?: string;
  textClassName?: string;
  accessibilityLabel?: string;
}

const ROW_HEIGHT = 48;

/** 누르면 목록 창이 열리는 선택 상자. 웹 <select> 와 같은 값/표시 규칙. */
export function SelectField({
  value,
  options,
  onChange,
  placeholder,
  title,
  disabled = false,
  suffix,
  className = "w-full p-3 bg-white rounded-xl border border-gray-200",
  textClassName = "text-sm font-bold text-gray-900",
  accessibilityLabel,
}: SelectFieldProps) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  const list: SelectOption[] = placeholder !== undefined ? [{ value: "", label: placeholder }, ...options] : options;
  const selectedIndex = Math.max(0, list.findIndex((o) => o.value === value));

  return (
    <>
      <Pressable
        onPress={() => !disabled && setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title ?? placeholder}
        accessibilityValue={{ text: current?.label ?? placeholder ?? "" }}
        className={`min-h-11 flex-row items-center justify-between ${className} ${disabled ? "opacity-50" : ""}`}
      >
        <Text numberOfLines={1} className={`flex-1 ${textClassName} ${current ? "" : "text-gray-500"}`}>
          {current?.label ?? placeholder ?? ""}
        </Text>
        {suffix ? <Text className="ml-1 text-xs font-bold text-gray-400">{suffix}</Text> : <ChevronDown size={16} color="#9CA3AF" />}
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <View className="flex-1 items-center justify-center px-6" style={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }}>
          <Pressable className="absolute inset-0 bg-black/50" onPress={() => setOpen(false)} accessibilityLabel="닫기" accessibilityRole="button" />
          <View className="w-full max-w-sm rounded-3xl bg-white py-3" style={{ maxHeight: "70%" }}>
            {title || placeholder ? <Text className="px-5 pb-2 pt-1 text-base font-black text-gray-900">{title ?? placeholder}</Text> : null}
            <FlatList
              data={list}
              keyExtractor={(o) => o.value || "__empty"}
              initialScrollIndex={selectedIndex > 3 ? selectedIndex - 2 : 0}
              getItemLayout={(_, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
              renderItem={({ item }) => {
                const selected = item.value === value;
                return (
                  <Pressable
                    onPress={() => {
                      setOpen(false);
                      if (item.value !== value) onChange(item.value);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={{ height: ROW_HEIGHT }}
                    className={`flex-row items-center justify-between px-5 active:bg-gray-50 ${selected ? "bg-green-50" : ""}`}
                  >
                    <Text className={`text-[15px] ${selected ? "font-black text-green-700" : item.value ? "font-bold text-gray-800" : "font-medium text-gray-400"}`}>{item.label}</Text>
                    {selected ? <Check size={18} color="#16A34A" /> : null}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

/* ───────────── 한국식 생년월일 선택기 ───────────── */

interface KoreanDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (dateStr: string) => void;
  disabled?: boolean;
  id?: string;
  name?: string;
  placeholder?: string;
  className?: string;
}

const parseValue = (val: string) => {
  if (!val || !/^\d{4}-\d{2}-\d{2}$/.exec(val)) return { year: "", month: "", day: "" };
  const [y, m, d] = val.split("-");
  return { year: String(parseInt(y, 10)), month: String(parseInt(m, 10)), day: String(parseInt(d, 10)) };
};

// 선택한 연·월의 마지막 날짜
const getMaxDays = (yStr: string, mStr: string) => {
  if (!yStr || !mStr) return 31;
  return new Date(parseInt(yStr, 10), parseInt(mStr, 10), 0).getDate();
};

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

/** 연/월/일 선택 + 달력으로 고르기(기존 웹 KoreanDatePicker 와 같은 동작). 값은 YYYY-MM-DD. */
export default function KoreanDatePicker({ value, onChange, disabled = false, id, placeholder = "출생일 선택 (연/월/일)", className = "" }: KoreanDatePickerProps) {
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const parsed = parseValue(value);
  const [selectedYear, setSelectedYear] = useState(parsed.year);
  const [selectedMonth, setSelectedMonth] = useState(parsed.month);
  const [selectedDay, setSelectedDay] = useState(parsed.day);

  const currentRealYear = new Date().getFullYear();
  const [viewYear, setViewYear] = useState(parsed.year ? parseInt(parsed.year, 10) : currentRealYear - 5);
  const [viewMonth, setViewMonth] = useState(parsed.month ? parseInt(parsed.month, 10) : 1);

  // value 가 바뀌면 내부 상태를 맞춘다(렌더 중 이전 값 비교)
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    const p = parseValue(value);
    setSelectedYear(p.year);
    setSelectedMonth(p.month);
    setSelectedDay(p.day);
    if (p.year && p.month) {
      setViewYear(parseInt(p.year, 10));
      setViewMonth(parseInt(p.month, 10));
    }
  }

  // 2000년 ~ 올해
  const minYear = 2000;
  const years = Array.from({ length: currentRealYear - minYear + 1 }, (_, i) => currentRealYear - i);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const days = Array.from({ length: getMaxDays(selectedYear, selectedMonth) }, (_, i) => i + 1);

  const yearOptions = years.map((y) => ({ value: String(y), label: `${y}년` }));
  const monthOptions = months.map((m) => ({ value: String(m), label: `${m}월` }));
  const dayOptions = days.map((d) => ({ value: String(d), label: `${d}일` }));

  const emitChange = (y: string, m: string, d: string) => {
    if (!(y && m && d)) return onChange("");
    const picked = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    // 기존 웹 입력의 max=오늘 과 같이 미래 날짜는 오늘로 맞춘다
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    onChange(picked > today ? today : picked);
  };

  const handleYearChange = (y: string) => {
    setSelectedYear(y);
    const newMax = getMaxDays(y, selectedMonth);
    let newDay = selectedDay;
    if (selectedDay && parseInt(selectedDay, 10) > newMax) {
      newDay = String(newMax);
      setSelectedDay(newDay);
    }
    emitChange(y, selectedMonth, newDay);
  };

  const handleMonthChange = (m: string) => {
    setSelectedMonth(m);
    const newMax = getMaxDays(selectedYear, m);
    let newDay = selectedDay;
    if (selectedDay && parseInt(selectedDay, 10) > newMax) {
      newDay = String(newMax);
      setSelectedDay(newDay);
    }
    emitChange(selectedYear, m, newDay);
  };

  const handleDayChange = (d: string) => {
    setSelectedDay(d);
    emitChange(selectedYear, selectedMonth, d);
  };

  const selectDate = (y: string, m: string, d: string) => {
    setSelectedYear(y);
    setSelectedMonth(m);
    setSelectedDay(d);
    emitChange(y, m, d);
    setIsCalendarOpen(false);
  };

  const isComplete = !!(selectedYear && selectedMonth && selectedDay);
  const ageText = isComplete ? `만 ${currentRealYear - parseInt(selectedYear, 10)}세` : "";

  // 달력 격자
  const firstDayOfWeek = new Date(viewYear, viewMonth - 1, 1).getDay();
  const daysInViewMonth = new Date(viewYear, viewMonth, 0).getDate();
  const cells: (number | null)[] = [...Array.from({ length: firstDayOfWeek }, () => null), ...Array.from({ length: daysInViewMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((p) => p - 1);
      setViewMonth(12);
    } else setViewMonth((p) => p - 1);
  };
  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((p) => p + 1);
      setViewMonth(1);
    } else setViewMonth((p) => p + 1);
  };

  const columnClass = "w-full p-3 bg-white rounded-xl border border-gray-200";

  return (
    <View nativeID={id} className={`w-full ${className}`}>
      <View className="gap-2">
        {/* 연 / 월 / 일 선택 */}
        <View className="flex-row gap-2">
          <View className="flex-1">
            <SelectField value={selectedYear} options={yearOptions} onChange={handleYearChange} placeholder="연도 선택" disabled={disabled} suffix="년" className={columnClass} />
          </View>
          <View className="flex-1">
            <SelectField value={selectedMonth} options={monthOptions} onChange={handleMonthChange} placeholder="월 선택" disabled={disabled} suffix="월" className={columnClass} />
          </View>
          <View className="flex-1">
            <SelectField value={selectedDay} options={dayOptions} onChange={handleDayChange} placeholder="일 선택" disabled={disabled} suffix="일" className={columnClass} />
          </View>
        </View>

        {/* 달력 열기 + 선택 결과 미리보기 */}
        <View className="flex-row items-center justify-between rounded-xl border border-gray-100 bg-gray-50 px-3 py-1">
          <Pressable
            onPress={() => !disabled && setIsCalendarOpen(!isCalendarOpen)}
            disabled={disabled}
            accessibilityRole="button"
            className="min-h-11 flex-row items-center gap-1.5"
          >
            <CalendarIcon size={14} color="#16A34A" />
            <Text className="text-xs font-bold text-green-700">{isCalendarOpen ? "달력 닫기" : "달력으로 선택하기"}</Text>
          </Pressable>
          {isComplete ? (
            <View className="flex-row items-center gap-1.5">
              <View className="rounded-full bg-green-100 px-2 py-0.5">
                <Text className="text-[11px] font-black text-green-600">{ageText}</Text>
              </View>
              <Text className="text-xs font-bold text-gray-700">
                {selectedYear}년 {selectedMonth}월 {selectedDay}일
              </Text>
            </View>
          ) : (
            <Text className="text-xs font-medium text-gray-400">{placeholder}</Text>
          )}
        </View>
      </View>

      {/* 달력(웹의 팝오버 → 아래로 펼침) */}
      {isCalendarOpen ? (
        <View
          className="mt-2 rounded-2xl border border-gray-100 bg-white p-4"
          style={{ shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}
        >
          <View className="mb-4 flex-row items-center justify-between">
            <Pressable onPress={handlePrevMonth} accessibilityRole="button" accessibilityLabel="이전 달" className="h-11 w-11 items-center justify-center rounded-lg active:bg-gray-100">
              <ChevronLeft size={18} color="#4B5563" />
            </Pressable>
            <View className="flex-row items-center gap-2">
              <SelectField
                value={String(viewYear)}
                options={yearOptions}
                onChange={(v) => setViewYear(parseInt(v, 10))}
                title="연도 선택"
                className="rounded-lg border border-gray-200 bg-gray-50 px-2 py-1"
                textClassName="text-xs font-bold text-gray-900"
              />
              <SelectField
                value={String(viewMonth)}
                options={monthOptions}
                onChange={(v) => setViewMonth(parseInt(v, 10))}
                title="월 선택"
                className="rounded-lg border border-gray-200 bg-gray-50 px-2 py-1"
                textClassName="text-xs font-bold text-gray-900"
              />
            </View>
            <Pressable onPress={handleNextMonth} accessibilityRole="button" accessibilityLabel="다음 달" className="h-11 w-11 items-center justify-center rounded-lg active:bg-gray-100">
              <ChevronRight size={18} color="#4B5563" />
            </Pressable>
          </View>

          {/* 요일 */}
          <View className="mb-2 flex-row">
            {WEEK.map((w, i) => (
              <Text key={w} className={`flex-1 text-center text-xs font-bold ${i === 0 ? "text-red-500" : i === 6 ? "text-blue-500" : "text-gray-600"}`}>
                {w}
              </Text>
            ))}
          </View>

          {/* 날짜 */}
          {Array.from({ length: cells.length / 7 }, (_, row) => (
            <View key={row} className="flex-row">
              {cells.slice(row * 7, row * 7 + 7).map((dNum, col) => {
                if (dNum === null) return <View key={`e-${row}-${col}`} className="flex-1 p-0.5" />;
                const isSelected = String(viewYear) === selectedYear && String(viewMonth) === selectedMonth && String(dNum) === selectedDay;
                const color = isSelected ? "text-white" : col === 0 ? "text-red-500" : col === 6 ? "text-blue-500" : "text-gray-800";
                return (
                  <View key={dNum} className="flex-1 p-0.5">
                    <Pressable
                      onPress={() => selectDate(String(viewYear), String(viewMonth), String(dNum))}
                      accessibilityRole="button"
                      accessibilityLabel={`${viewYear}년 ${viewMonth}월 ${dNum}일`}
                      accessibilityState={{ selected: isSelected }}
                      className={`h-10 items-center justify-center rounded-xl ${isSelected ? "bg-green-600" : "active:bg-gray-100"}`}
                    >
                      <Text className={`text-xs font-bold ${color}`}>{dNum}</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ))}

          <View className="mt-4 flex-row items-center justify-between border-t border-gray-100 pt-1">
            <Pressable
              onPress={() => {
                const now = new Date();
                selectDate(String(now.getFullYear()), String(now.getMonth() + 1), String(now.getDate()));
              }}
              accessibilityRole="button"
              className="min-h-11 justify-center"
            >
              <Text className="text-xs font-bold text-gray-500">오늘 날짜 선택</Text>
            </Pressable>
            <Pressable onPress={() => setIsCalendarOpen(false)} accessibilityRole="button" className="min-h-11 flex-row items-center gap-1">
              <Check size={14} color="#16A34A" />
              <Text className="text-xs font-bold text-green-600">확인</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}
