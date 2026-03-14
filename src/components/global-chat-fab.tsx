import { MessageCircle } from "lucide-react";
import { useGlobalChat } from "../contexts/global-chat-context";
import { GlobalChatPanel } from "./global-chat-panel";

type GlobalChatFabProps = { isZh: boolean };

export function GlobalChatFab({ isZh }: GlobalChatFabProps) {
  const { isOpen, setOpen } = useGlobalChat();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!isOpen)}
        className="global-chat-fab"
        aria-label={isZh ? "打开情境聊天" : "Open contextual chat"}
      >
        <MessageCircle size={20} />
      </button>
      {isOpen && (
        <GlobalChatPanel
          isZh={isZh}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
