import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { usePathname } from "expo-router";
import LoginModal from "./LoginModal";
import { trackEvent } from "@shared/lib/analytics";

interface LoginModalContextType {
  isModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
}

const LoginModalContext = createContext<LoginModalContextType | undefined>(undefined);

/** 어디서든 openLoginModal() 로 로그인 모달을 띄운다(기존 웹과 같은 API) */
export function LoginModalProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const openLoginModal = useCallback(() => {
    trackEvent("login_modal_open", { trigger_path: pathname || "/" });
    setIsModalOpen(true);
  }, [pathname]);
  const closeLoginModal = useCallback(() => setIsModalOpen(false), []);

  return (
    <LoginModalContext.Provider value={{ isModalOpen, openLoginModal, closeLoginModal }}>
      {children}
      <LoginModal isOpen={isModalOpen} onClose={closeLoginModal} />
    </LoginModalContext.Provider>
  );
}

export const useLoginModal = () => {
  const ctx = useContext(LoginModalContext);
  if (ctx === undefined) throw new Error("useLoginModal must be used within a LoginModalProvider");
  return ctx;
};
