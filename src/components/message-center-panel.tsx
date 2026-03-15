import { useEffect } from "react";
import { X } from "lucide-react";

type MessageCenterPanelProps = { isZh: boolean; onClose: () => void };

export function MessageCenterPanel({ isZh, onClose }: MessageCenterPanelProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="message-center-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={isZh ? "消息中心" : "Message center"}>
      <div className="message-center-panel" onClick={(e) => e.stopPropagation()}>
        <div className="message-center-header">
          <h2>{isZh ? "消息中心" : "Message Center"}</h2>
          <button type="button" className="message-center-close" onClick={onClose} aria-label={isZh ? "关闭" : "Close"}>
            <X size={18} />
          </button>
        </div>
        <div className="message-center-body">
          <p className="message-center-hint">
            {isZh ? "这里将存放提醒、以及与机器人对接的各种消息提示。" : "Reminders and bot messages will appear here."}
          </p>
          <ul className="message-center-list">
            <li className="message-center-item message-center-item--placeholder">
              {isZh ? "暂无消息" : "No messages yet"}
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
