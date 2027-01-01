import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, Send, MessageCircle, Bot, UserRound, Sparkles, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { BottomNav } from "../components/BottomNav";
import { apiClient } from "../../lib/api-client";
import type { ChatMessageResponse, ChatSessionDetailResponse, ChatSessionResponse } from "../../lib/api-types";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

const TYPING_ID = "__typing__";

const suggestedQuestions = [
  "Lộ trình chăm sóc da hỗn hợp là gì?",
  "Cách kiểm soát dầu nhờn hiệu quả?",
  "Niacinamide có kết hợp với Vitamin C được không?",
  "Mụn đầu đen nên dùng sản phẩm gì?",
];

export function ChatPage() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => { scrollToBottom(); }, [messages]);

  useEffect(() => {
    if (!inputRef.current) return;
    inputRef.current.style.height = "44px";
    inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 132)}px`;
  }, [input]);

  // On mount: resume the latest session (with its messages) or create a fresh one
  useEffect(() => {
    async function initSession() {
      try {
        const { data: sessions } = await apiClient.get<ChatSessionResponse[]>("/chat/sessions");
        if (sessions.length > 0) {
          const latest = sessions[0];
          setSessionId(latest.id);
          const { data: detail } = await apiClient.get<ChatSessionDetailResponse>(`/chat/sessions/${latest.id}`);
          // Show last 20 messages (10 Q&A pairs) as history
          const history = detail.messages.slice(-20).map((m) => ({
            id: m.id,
            role: m.role as "user" | "assistant",
            content: m.content,
            timestamp: m.created_at,
          }));
          if (history.length > 0) setMessages(history);
        } else {
          const { data: newSession } = await apiClient.post<ChatSessionResponse>("/chat/sessions", {
            title: "Chat",
            session_type: "general",
          });
          setSessionId(newSession.id);
        }
      } catch {
        toast.error("Không thể tải lịch sử chat");
      }
    }
    initSession();
  }, []);

  const handleSend = async (text?: string) => {
    const content = text || input;
    if (!content.trim() || !sessionId) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: "user",
      content,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setMessages((prev) => [...prev, { id: TYPING_ID, role: "assistant", content: "...", timestamp: new Date().toISOString() }]);
    setInput("");
    setIsTyping(true);

    try {
      const { data } = await apiClient.post<ChatMessageResponse[]>(
        `/chat/sessions/${sessionId}/messages`,
        { content },
        { timeout: 120_000 },
      );
      const assistantMsg = data.find((m) => m.role === "assistant");
      if (assistantMsg) {
        // Replace typing bubble with actual reply in one atomic update
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== TYPING_ID),
          {
            id: assistantMsg.id,
            role: "assistant",
            content: assistantMsg.content,
            timestamp: assistantMsg.created_at,
          },
        ]);
      }
    } catch (err) {
      const isTimeout =
        (err as { code?: string })?.code === "ECONNABORTED" ||
        (err as { message?: string })?.message?.includes("timeout");
      toast.error(
        isTimeout
          ? "AI đang bận, vui lòng thử lại sau 30 giây"
          : "Lỗi gửi tin nhắn",
      );
    } finally {
      setMessages((prev) => prev.filter((m) => m.id !== TYPING_ID));
      setIsTyping(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const hasConversation = messages.some((message) => message.id !== TYPING_ID);
  const canSend = input.trim().length > 0 && Boolean(sessionId) && !isTyping;

  return (
    <div className="min-h-screen overflow-hidden" style={{ background: "#FFF4F2" }}>
      <div
        className="fixed inset-0 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(circle at 18% 10%, rgba(255,148,148,0.18) 0%, transparent 30%), radial-gradient(circle at 86% 18%, rgba(241,209,211,0.42) 0%, transparent 28%), linear-gradient(180deg, #FFF4F2 0%, #FFFFFF 100%)",
        }}
      />

      <div className="relative mx-auto flex h-[100dvh] w-full max-w-[1180px] flex-col px-0 md:px-5">
                  <button onClick={() => navigate(-1)} aria-label="Quay lại">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-full transition-all active:scale-95"
              style={{ background: "#FFF4F2", border: "1px solid #F1D1D3" }}
            >
              <ArrowLeft className="h-4 w-4" style={{ color: "#000" }} />
            </div>
          </button>


        <main className="flex min-h-0 flex-1 flex-col gap-3 px-3 py-3 md:px-0 md:py-5">
          {/* Messages panel */}
          <section
            className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[30px] md:rounded-[36px]"
            style={{
              background: "rgba(255,255,255,0.76)",
              backdropFilter: "blur(18px)",
              border: "1px solid rgba(0,0,0,0.06)",
              boxShadow: "0 20px 70px rgba(52,20,24,0.08)",
            }}
          >
            {/* Disclaimer */}
            <div className="flex-shrink-0 px-3 pt-3 md:px-5 md:pt-5">
              <div
                className="flex items-start gap-2 rounded-2xl px-4 py-3"
                style={{ background: "#FFF4F2", border: "1px solid #F1D1D3" }}
              >
                <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0" style={{ color: "#FF9494" }} />
                <p className="text-xs leading-relaxed" style={{ color: "rgba(0,0,0,0.60)" }}>
                  Thông tin AI chỉ mang tính tham khảo, không thay thế tư vấn y tế chuyên nghiệp. Hãy gặp bác sĩ da liễu cho các vấn đề nghiêm trọng.
                </p>
              </div>
            </div>

            {/* Messages */}
            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 md:px-5 md:py-6">
              {!hasConversation && (
                <div className="flex h-full min-h-[360px] items-center justify-center">
                  <div className="mx-auto max-w-[620px] text-center">
                    <div
                      className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[24px]"
                      style={{ background: "linear-gradient(135deg, #FF9494 0%, #F1D1D3 100%)", boxShadow: "0 18px 42px rgba(255,148,148,0.28)" }}
                    >
                      <MessageCircle className="h-8 w-8" style={{ color: "#000000" }} strokeWidth={1.6} />
                    </div>
                    <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em]" style={{ color: "#FF9494" }}>
                      SkinSunny AI
                    </p>
                    <h2 className="text-2xl font-bold leading-tight md:text-4xl" style={{ color: "#000000", letterSpacing: "-0.03em" }}>
                      Hôm nay bạn muốn hỏi gì về làn da?
                    </h2>
                    <p className="mx-auto mt-3 max-w-[480px] text-sm leading-relaxed md:text-base" style={{ color: "rgba(0,0,0,0.58)" }}>
                      Chọn một câu hỏi gợi ý hoặc nhập vấn đề da, routine, thành phần mỹ phẩm bạn đang quan tâm.
                    </p>

                    <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {suggestedQuestions.map((q) => (
                        <button
                          key={q}
                          onClick={() => handleSend(q)}
                          disabled={!sessionId || isTyping}
                          className="rounded-2xl px-4 py-3 text-left text-sm font-semibold transition-all active:scale-[0.98] disabled:opacity-50"
                          style={{ background: "#FFFFFF", border: "1px solid #F1D1D3", color: "rgba(0,0,0,0.72)", boxShadow: "0 8px 24px rgba(52,20,24,0.05)" }}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {hasConversation && (
                <div className="mx-auto flex max-w-[880px] flex-col gap-5">
                  {messages.map((message) => {
                    const isUser = message.role === "user";
                    const isTypingMessage = message.id === TYPING_ID;

                    return (
                      <div
                        key={message.id}
                        className={`flex items-end gap-2 md:gap-3 ${isUser ? "justify-end" : "justify-start"}`}
                      >
                        {!isUser && (
                          <div
                            className="mb-1 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full"
                            style={{ background: "#FFF4F2", border: "1px solid #F1D1D3" }}
                            aria-label="AI avatar"
                          >
                            <Bot className="h-4.5 w-4.5" style={{ color: "#FF9494" }} />
                          </div>
                        )}

                        <div className={`flex max-w-[82%] flex-col ${isUser ? "items-end" : "items-start"} md:max-w-[72%]`}>
                          <span
                            className="mb-1 px-1 text-[11px] font-medium"
                            style={{ color: "rgba(0,0,0,0.42)" }}
                          >
                            {isUser ? "Bạn" : "SkinSunny AI"}
                          </span>

                          {isTypingMessage ? (
                            <div
                              className="rounded-[24px] px-4 py-3"
                              style={{
                                background: "#FFFFFF",
                                border: "1px solid rgba(0,0,0,0.06)",
                                borderRadius: "8px 24px 24px 24px",
                                boxShadow: "0 10px 28px rgba(52,20,24,0.06)",
                              }}
                            >
                              <div className="flex items-center gap-3">
                                <div className="flex gap-1.5">
                                  {[0, 1, 2].map((i) => (
                                    <div
                                      key={i}
                                      className="h-2 w-2 animate-bounce rounded-full"
                                      style={{
                                        background: "#FF9494",
                                        animationDelay: `${i * 120}ms`,
                                      }}
                                    />
                                  ))}
                                </div>
                                <span className="text-xs" style={{ color: "rgba(0,0,0,0.45)" }}>AI đang suy nghĩ...</span>
                              </div>
                            </div>
                          ) : (
                            <div
                              className="rounded-[24px] px-4 py-3 md:px-5 md:py-4"
                              style={{
                                background: isUser ? "#FF9494" : "#FFFFFF",
                                color: "#000000",
                                border: isUser ? "1px solid rgba(255,148,148,0.45)" : "1px solid rgba(0,0,0,0.06)",
                                borderRadius: isUser ? "24px 24px 8px 24px" : "8px 24px 24px 24px",
                                boxShadow: isUser ? "0 12px 34px rgba(255,148,148,0.24)" : "0 10px 28px rgba(52,20,24,0.06)",
                              }}
                            >
                              <p className="whitespace-pre-wrap text-sm leading-relaxed md:text-[15px]" style={{ color: "inherit" }}>
                                {message.content}
                              </p>
                              <p
                                className="mt-1.5 text-[11px]"
                                style={{ color: isUser ? "rgba(0,0,0,0.48)" : "rgba(0,0,0,0.35)" }}
                              >
                                {new Date(message.timestamp).toLocaleTimeString("vi-VN", { hour: "numeric", minute: "2-digit" })}
                              </p>
                            </div>
                          )}
                        </div>

                        {isUser && (
                          <div
                            className="mb-1 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full"
                            style={{ background: "#FFFFFF", border: "1px solid #F1D1D3" }}
                            aria-label="User avatar"
                          >
                            <UserRound className="h-4.5 w-4.5" style={{ color: "#000000" }} />
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <div ref={messagesEndRef} />
                </div>
              )}

              {!hasConversation && <div ref={messagesEndRef} />}
            </div>

            {/* Suggested questions after conversation */}
            {input === "" && hasConversation && messages.length < 4 && (
              <div className="flex-shrink-0 px-3 pb-2 md:px-5">
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {suggestedQuestions.map((q) => (
                    <button
                      key={q}
                      onClick={() => handleSend(q)}
                      disabled={!sessionId || isTyping}
                      className="flex-shrink-0 rounded-full px-3.5 py-2 text-xs font-medium transition-all active:scale-95 disabled:opacity-50"
                      style={{ background: "#FFFFFF", border: "1.5px solid #F1D1D3", color: "rgba(0,0,0,0.65)" }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Input */}
            <div className="flex-shrink-0 px-3 pb-3 pt-2 md:px-5 md:pb-5">
              <div
                className="flex items-end gap-2 rounded-[26px] p-2"
                style={{
                  background: "rgba(255,255,255,0.96)",
                  border: "1px solid rgba(0,0,0,0.08)",
                  boxShadow: "0 14px 44px rgba(52,20,24,0.10)",
                }}
              >
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyPress}
                  placeholder="Hỏi về da của bạn..."
                  rows={1}
                  className="min-h-[44px] flex-1 resize-none rounded-[20px] px-4 py-3 text-sm outline-none md:text-[15px]"
                  style={{
                    background: "#FFF4F2",
                    border: "1px solid transparent",
                    color: "#000",
                    maxHeight: "132px",
                  }}
                />
                <button
                  onClick={() => handleSend()}
                  disabled={!canSend}
                  className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full transition-all disabled:opacity-40 active:scale-90"
                  style={{
                    background: canSend ? "#FF9494" : "#F1D1D3",
                    boxShadow: canSend ? "0 10px 24px rgba(255,148,148,0.28)" : "none",
                  }}
                  aria-label="Gửi tin nhắn"
                >
                  <Send className="h-5 w-5" style={{ color: "#000" }} strokeWidth={1.7} />
                </button>
              </div>
            </div>
          </section>
        </main>

        <BottomNav />
      </div>
    </div>
  );
}