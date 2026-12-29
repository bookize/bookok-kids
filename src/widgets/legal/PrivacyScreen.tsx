import { Text, View } from "react-native";
import { Bullets, LegalLayout, P, Section } from "./LegalLayout";

const CONSIGNEES: [string, string][] = [
  ["OpenAI, Inc.", "독서 성향 분석 및 리포트 생성을 위한 데이터 처리 (비식별화 데이터 권장)"],
  ["Google LLC (Gemini)", "도서 추천 알고리즘 및 텍스트 분석 처리"],
  ["예스이십사(주) (YES24)", "도서 정보 검색 및 연동 서비스 제공"],
];

/** 개인정보 처리방침 */
export default function PrivacyScreen() {
  return (
    <LegalLayout title="개인정보 처리방침" date="시행일자: 2026년 5월 11일">
      <Section title="1. 개인정보의 수집 항목 및 방법">
        <P>&apos;북콕&apos;(이하 &apos;회사&apos;)은 소셜 로그인을 통한 회원가입 및 서비스 제공을 위해 아래와 같은 개인정보를 수집합니다.</P>
        <Bullets
          items={[
            ["소셜 로그인 (구글, 카카오, 애플):", "이름, 이메일 주소, 프로필 이미지, 서비스 식별자(UID)"],
            ["자녀 정보 (선택):", "자녀의 별명, 연령(나이), 성별"],
            ["서비스 이용 과정:", "독서 기록, 관심 도서, AI 분석 데이터, 서비스 방문 기록, 기기 정보"],
          ]}
        />
      </Section>

      <Section title="2. 개인정보의 이용 목적">
        <P>회사는 수집한 개인정보를 다음의 목적을 위해 활용합니다.</P>
        <Bullets
          items={[
            "사용자 식별 및 회원 관리",
            "AI를 활용한 독서 성향 분석 및 맞춤형 도서 추천 (OpenAI, Gemini API 활용)",
            "YES24 Open API를 통한 도서 정보 제공 및 검색 기능",
            "서비스 개선 및 신규 기능 개발을 위한 통계 분석",
          ]}
        />
      </Section>

      <Section title="3. 개인정보의 제3자 제공 및 위탁">
        <P>회사는 원활한 서비스 제공을 위해 아래와 같이 외부 전문 업체에 개인정보 처리를 위탁하고 있습니다.</P>
        <View className="mt-4 overflow-hidden rounded-xl border border-gray-100">
          <View className="flex-row bg-gray-50">
            <Text className="w-[38%] px-4 py-3 text-xs font-bold uppercase text-gray-500">수탁업체</Text>
            <Text className="flex-1 px-4 py-3 text-xs font-bold uppercase text-gray-500">위탁 업무 내용</Text>
          </View>
          {CONSIGNEES.map(([name, task]) => (
            <View key={name} className="flex-row border-t border-gray-100 bg-white">
              <Text className="w-[38%] px-4 py-3 text-sm text-gray-700">{name}</Text>
              <Text className="flex-1 px-4 py-3 text-sm text-gray-600">{task}</Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="3-1. 외부 쇼핑몰(예스24) 이동 안내">
        <P>
          서비스 내 &quot;구매하기&quot; 버튼을 누르면 예스24 웹사이트로 이동하며, 이후의 주문·결제 및 개인정보 처리에는 예스24의 개인정보처리방침이 적용됩니다. 회사는 구매자의 주문·결제 정보를 수집하거나 보관하지 않습니다. 해당 링크는 예스24 애드온 제휴 링크로, 구매가 이루어지면 회사가 예스24로부터 수수료를 지급받을 수 있습니다.
        </P>
      </Section>

      <Section title="4. 개인정보의 보유 및 이용기간">
        <P>사용자의 개인정보는 원칙적으로 회원 탈퇴 시 지체 없이 파기합니다. 단, 관계법령에 의해 보존할 필요가 있는 경우 해당 법령에서 정한 기간 동안 보관합니다.</P>
      </Section>

      <Section title="5. 이용자의 권리와 행사방법">
        <P>
          이용자는 언제든지 자신의 개인정보를 조회하거나 수정할 수 있으며, 회원 탈퇴를 통해 개인정보 이용에 대한 동의를 철회할 수 있습니다. 자녀 정보의 경우 법정대리인(부모)이 동일한 권리를 행사할 수 있습니다.
        </P>
      </Section>

      <Section title="6. 개인정보 보호책임자">
        <P>
          개인정보 처리에 관한 문의사항은 아래 연락처로 연락 주시기 바랍니다.{"\n"}- 담당 부서: 서비스 운영팀{"\n"}- 개인정보 보호책임자: 이승준{"\n"}- 이메일: axw0208@gmail.com
        </P>
      </Section>
    </LegalLayout>
  );
}
