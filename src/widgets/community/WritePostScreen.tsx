import { useState } from "react";
import { KeyboardAvoidingView, Pressable, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { File } from "expo-file-system";
import { Check, ChevronDown, ChevronLeft, Lock } from "lucide-react-native";
import { useAuth } from "@features/auth/AuthContext";
import { ApiError, apiErrorMessage } from "@shared/lib/api";
import { COMMUNITY_IMAGE_MAX_BYTES, createPost, POST_CATEGORIES, uploadCommunityImage, type CommunityImageType, type PostCategory } from "@shared/api/community";
import { storage } from "@shared/lib/storage";
import { trackEvent } from "@shared/lib/analytics";
import Screen from "@shared/ui/Screen";
import BottomSheet from "@shared/ui/BottomSheet";
import { useToast } from "@shared/ui/Toast";
import AppHeader from "@widgets/layout/AppHeader";
import ChildSafetyBanner from "@shared/ui/ChildSafetyBanner";
import ParentalGateModal from "@shared/ui/ParentalGateModal";

const CATEGORIES = POST_CATEGORIES;

type PickedImage = { uri: string; name: string; mimeType?: string };

/** 서버가 받는 형식(JPEG·PNG)만 고른다. 실제 형식은 서버가 파일 앞부분으로 다시 확인한다 */
const imageContentType = (image: PickedImage): CommunityImageType | null => {
  const mime = image.mimeType?.toLowerCase();
  if (mime === "image/jpeg" || mime === "image/jpg") return "image/jpeg";
  if (mime === "image/png") return "image/png";
  if (mime) return null;
  const ext = image.name.split(".").pop()?.toLowerCase();
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  return null;
};

/** 새 게시글 작성(보호자 확인 후 등록) */
export default function WritePostScreen() {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<PostCategory>("유아동 독서 고민");
  const [content, setContent] = useState("");
  const [imageFile, setImageFile] = useState<PickedImage | null>(null);
  const [loading, setLoading] = useState(false);
  const [showCategorySheet, setShowCategorySheet] = useState(false);

  // 보호자 소셜 기능 허용 여부
  const [isSocialEnabled] = useState(() => storage.getItemSync("bookok_parental_social_enabled") !== "false");
  const [showParentalGate, setShowParentalGate] = useState(false);

  const handlePickImage = async () => {
    try {
      // 서버는 JPEG·PNG 5MB 까지만 받는다. iOS HEIC 는 호환 모드로 JPEG 로 받고, 품질을 낮춰 용량을 줄인다
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: false,
        quality: 0.8,
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const name = asset.fileName || asset.uri.split("/").pop() || "image.jpg";
      setImageFile({ uri: asset.uri, name, mimeType: asset.mimeType });
    } catch (e) {
      console.error("Image pick failed:", e);
    }
  };

  const onFormSubmitClick = () => {
    if (!isSocialEnabled) {
      toast.error("보호자에 의해 소셜 기능(글쓰기)이 차단(제한)되어 있습니다. 마이페이지 자녀 보호 기능에서 허용할 수 있습니다.");
      return;
    }
    if (!title.trim() || !content.trim()) {
      toast.error("제목과 내용을 모두 입력해주세요.");
      return;
    }
    setShowParentalGate(true);
  };

  const executeSubmit = async () => {
    if (!title || !content || !user) return;
    setLoading(true);

    let imageKey: string | null = null;

    if (imageFile) {
      try {
        const file = new File(imageFile.uri);
        const contentType = imageContentType(imageFile);
        if (!contentType) {
          toast.error("JPG·PNG 이미지만 올릴 수 있어요.");
          setLoading(false);
          return;
        }
        if (file.size > COMMUNITY_IMAGE_MAX_BYTES) {
          toast.error("이미지는 5MB 이하만 올릴 수 있어요.");
          setLoading(false);
          return;
        }
        // 파일 바이트를 그대로 보낸다(서버가 위치·기기 정보를 지우고 비공개 버킷에 저장)
        imageKey = await uploadCommunityImage(await file.arrayBuffer(), contentType);
      } catch (e) {
        console.warn("Image upload failed:", e instanceof ApiError ? `${e.status} ${e.code}` : e);
        const message =
          e instanceof ApiError && e.code === "invalid_image"
            ? "JPG·PNG 이미지만 올릴 수 있어요."
            : e instanceof ApiError && e.code === "image_too_large"
              ? "이미지는 5MB 이하만 올릴 수 있어요."
              : e instanceof ApiError && (e.status === 429 || e.status === 503 || e.code === "community_terms_required")
                ? apiErrorMessage(e)
                : "이미지 업로드에 실패했습니다. 잠시 후 다시 시도하거나 이미지를 제외하고 작성해주세요.";
        toast.error(message);
        setLoading(false);
        return;
      }
    }

    try {
      await createPost({ title: title.trim(), content: content.trim(), category, imageKey });
    } catch (e) {
      toast.error(
        e instanceof ApiError && e.code === "community_terms_required"
          ? "커뮤니티 이용 규약에 동의해야 글을 쓸 수 있어요. 커뮤니티 화면에서 동의해 주세요."
          : apiErrorMessage(e, "글 작성에 실패했습니다."),
      );
      setLoading(false);
      return;
    }

    trackEvent("community_post_create", {
      category,
      has_image: Boolean(imageKey),
    });
    toast.success("글이 등록되었습니다.");
    router.navigate("/community");
  };

  const disabledCls = !isSocialEnabled ? "opacity-50" : "";

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-surface">
      <Screen header={<AppHeader />} contentClassName="px-6 py-12 pb-16">
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.navigate("/community"))} accessibilityRole="button" className="mb-8 min-h-11 flex-row items-center gap-2 self-start">
          <ChevronLeft size={20} color="#9CA3AF" />
          <Text className="font-bold text-gray-400">취소하고 돌아가기</Text>
        </Pressable>

        <Text className="mb-6 text-3xl font-black text-gray-900">새 게시글 작성</Text>

        {/* 구글 플레이 가족 정책 아동 안전 배너 */}
        <ChildSafetyBanner className="mb-6" />

        {!isSocialEnabled && (
          <View className="mb-6 flex-row items-center gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4">
            <Lock size={18} color="#B91C1C" />
            <Text className="flex-1 text-xs font-bold text-red-700">현재 보호자 설정에 의해 소셜 기능(글쓰기)이 차단되어 있습니다. 마이페이지 자녀 보호 기능 설정에서 허용으로 변경하실 수 있습니다.</Text>
          </View>
        )}

        <View className="gap-6 rounded-[40px] border border-gray-100 bg-white p-6" style={{ shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>
          <View>
            <Text className="mb-2 ml-1 text-xs font-bold uppercase tracking-wider text-gray-400">카테고리</Text>
            <Pressable
              onPress={() => setShowCategorySheet(true)}
              disabled={!isSocialEnabled}
              accessibilityRole="button"
              accessibilityLabel={`카테고리: ${category}`}
              className={`w-full flex-row items-center justify-between rounded-xl bg-gray-50 px-5 py-4 ${disabledCls}`}
            >
              <Text className="font-bold text-gray-900">{category}</Text>
              <ChevronDown size={18} color="#6B7280" />
            </Pressable>
          </View>

          <View>
            <Text className="mb-2 ml-1 text-xs font-bold uppercase tracking-wider text-gray-400">제목</Text>
            <TextInput
              value={title}
              maxLength={100}
              onChangeText={setTitle}
              editable={isSocialEnabled}
              placeholder="제목을 입력하세요 (실명, 전화번호 등 개인정보 공유 금지)"
              placeholderTextColor="#9CA3AF"
              accessibilityLabel="제목"
              className={`w-full rounded-xl bg-gray-50 px-5 py-4 font-bold text-gray-900 ${disabledCls}`}
            />
          </View>

          <View>
            <Text className="mb-2 ml-1 text-xs font-bold uppercase tracking-wider text-gray-400">사진 첨부</Text>
            <View className="flex-row items-center gap-4">
              <Pressable onPress={handlePickImage} disabled={!isSocialEnabled} accessibilityRole="button" className={`min-h-11 flex-row items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-5 py-3 active:bg-gray-100 ${disabledCls}`}>
                <Text className="text-sm font-bold text-gray-500">📷 사진 선택</Text>
              </Pressable>
              {imageFile && (
                <Text numberOfLines={1} className="flex-1 text-xs font-bold text-green-600">
                  {imageFile.name}
                </Text>
              )}
            </View>
            {imageFile && (
              <View className="relative mt-4 h-64 w-full max-w-sm overflow-hidden rounded-xl bg-gray-100">
                <Image source={{ uri: imageFile.uri }} contentFit="cover" accessibilityLabel="Preview" style={{ width: "100%", height: "100%" }} />
                <Pressable
                  onPress={() => setImageFile(null)}
                  accessibilityRole="button"
                  accessibilityLabel="사진 삭제"
                  hitSlop={10}
                  className="absolute right-2 top-2 rounded-full bg-black/50 p-1 active:bg-black/70"
                >
                  <View style={{ transform: [{ rotate: "45deg" }] }}>
                    <ChevronLeft size={16} color="#FFFFFF" />
                  </View>
                </Pressable>
              </View>
            )}
          </View>

          <View>
            <Text className="mb-2 ml-1 text-xs font-bold uppercase tracking-wider text-gray-400">내용</Text>
            <TextInput
              value={content}
              maxLength={5000}
              onChangeText={setContent}
              editable={isSocialEnabled}
              multiline
              placeholder="내용을 입력하세요. (주의: 성명, 전화번호, 주소 등 개인식별정보 작성 시 즉시 삭제 및 제재 조치됩니다.)"
              placeholderTextColor="#9CA3AF"
              accessibilityLabel="내용"
              className={`h-80 w-full rounded-xl bg-gray-50 px-5 py-4 font-medium text-gray-900 ${disabledCls}`}
              style={{ textAlignVertical: "top" }}
            />
          </View>

          <Pressable
            onPress={onFormSubmitClick}
            disabled={loading || !isSocialEnabled}
            accessibilityRole="button"
            className={`mt-4 w-full items-center rounded-2xl py-5 active:bg-green-700 ${loading || !isSocialEnabled ? "bg-gray-300" : "bg-green-600"}`}
          >
            <Text className="font-black text-white">{loading ? "등록 중..." : "보호자 확인 후 게시글 등록하기"}</Text>
          </Pressable>
        </View>
      </Screen>

      {/* 카테고리 선택(웹 select) */}
      <BottomSheet open={showCategorySheet} onClose={() => setShowCategorySheet(false)} label="카테고리 선택">
        <Text className="mb-3 text-base font-black text-gray-900">카테고리</Text>
        {CATEGORIES.map((c) => (
          <Pressable
            key={c}
            onPress={() => {
              setCategory(c);
              setShowCategorySheet(false);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: c === category }}
            className="min-h-12 flex-row items-center justify-between border-b border-gray-50 py-3"
          >
            <Text className={`text-[15px] ${c === category ? "font-black text-green-700" : "font-bold text-gray-700"}`}>{c}</Text>
            {c === category ? <Check size={18} color="#16A34A" /> : null}
          </Pressable>
        ))}
      </BottomSheet>

      {/* 등록 전 보호자 확인 */}
      <ParentalGateModal
        isOpen={showParentalGate}
        onClose={() => setShowParentalGate(false)}
        onSuccess={executeSubmit}
        title="게시글 등록 전 보호자 확인"
        description="아동 보호 및 구글 플레이 가족 정책 기준에 따라 게시글 등록 전 성인 확인을 진행합니다."
      />
    </KeyboardAvoidingView>
  );
}
