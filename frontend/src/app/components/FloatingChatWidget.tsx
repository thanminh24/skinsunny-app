import { useState, useRef, useEffect } from "react";
import { MessageCircle, X, Send, Minimize2 } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface Message {
  id: string;
  type: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
}

export function FloatingChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      type: "assistant",
      content: "Xin chào! Tôi là trợ lý chăm sóc da AI của SkinSunny. Tôi có thể giúp gì cho bạn hôm nay?",
      timestamp: new Date(),
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = () => {
    if (!inputValue.trim()) return;

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      type: "user",
      content: inputValue,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");

    // Simulate assistant typing
    setIsTyping(true);
    setTimeout(() => {
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content: "Cảm ơn bạn đã hỏi! Tôi đang phân tích câu hỏi của bạn. Tính năng này sẽ được kết nối với AI backend trong phiên bản tiếp theo.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
      setIsTyping(false);
    }, 1500);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {/* Floating Launcher Button - Bottom Right */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsOpen(true)}
            className="fixed bottom-6 right-6 z-50"
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "9999px",
              background: "#FF9494",
              color: "#000000",
              boxShadow: "0 8px 24px rgba(255, 148, 148, 0.3)",
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MessageCircle className="w-8 h-8" strokeWidth={1.5} />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Expanded Chat Window - Desktop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-6 right-6 z-50 hidden md:flex flex-col"
            style={{
              width: "400px",
              height: isMinimized ? "64px" : "600px",
              maxHeight: "80vh",
              background: "#FFFFFF",
              borderRadius: "28px",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.12)",
              border: "1px solid rgba(0, 0, 0, 0.08)",
              overflow: "hidden",
            }}
          >
            {/* Chat Header */}
            <div
              className="flex items-center justify-between px-6 py-4"
              style={{
                borderBottom: isMinimized ? "none" : "1px solid rgba(0, 0, 0, 0.08)",
                background: "#FFF4F2",
              }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center"
                  style={{ background: "#FF9494" }}
                >
                  <MessageCircle
                    className="w-5 h-5"
                    style={{ color: "#000000" }}
                    strokeWidth={1.5}
                  />
                </div>
                <div>
                  <h3
                    className="font-bold text-sm"
                    style={{ color: "#000000" }}
                  >
                    Trợ lý AI SkinSunny
                  </h3>
                  <p
                    className="text-xs"
                    style={{ color: "rgba(0, 0, 0, 0.60)" }}
                  >
                    {isTyping ? "Đang nhập..." : "Luôn sẵn sàng hỗ trợ"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsMinimized(!isMinimized)}
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    padding: "4px",
                    borderRadius: "8px",
                  }}
                  className="hover:bg-white"
                >
                  <Minimize2
                    className="w-4 h-4"
                    style={{ color: "rgba(0, 0, 0, 0.60)" }}
                    strokeWidth={1.5}
                  />
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    padding: "4px",
                    borderRadius: "8px",
                  }}
                  className="hover:bg-white"
                >
                  <X
                    className="w-4 h-4"
                    style={{ color: "rgba(0, 0, 0, 0.60)" }}
                    strokeWidth={1.5}
                  />
                </button>
              </div>
            </div>

            {!isMinimized && (
              <>
                {/* Messages Area */}
                <div
                  className="flex-1 overflow-y-auto px-6 py-4 space-y-4"
                  style={{ background: "#FFF4F2" }}
                >
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${
                        message.type === "user" ? "justify-end" : "justify-start"
                      }`}
                    >
                      <div
                        className="max-w-[80%] rounded-2xl px-4 py-3"
                        style={{
                          background:
                            message.type === "user"
                              ? "#FF9494"
                              : message.type === "system"
                              ? "#F1D1D3"
                              : "#FFFFFF",
                          color: "#000000",
                          border:
                            message.type === "user"
                              ? "none"
                              : "1px solid rgba(0, 0, 0, 0.08)",
                        }}
                      >
                        <p className="text-sm leading-relaxed">
                          {message.content}
                        </p>
                        <p
                          className="text-xs mt-1"
                          style={{ color: "rgba(0, 0, 0, 0.38)" }}
                        >
                          {message.timestamp.toLocaleTimeString("vi-VN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    </div>
                  ))}

                  {/* Typing Indicator */}
                  {isTyping && (
                    <div className="flex justify-start">
                      <div
                        className="rounded-2xl px-4 py-3"
                        style={{
                          background: "#FFFFFF",
                          border: "1px solid rgba(0, 0, 0, 0.08)",
                        }}
                      >
                        <div className="flex gap-1">
                          <motion.div
                            className="w-2 h-2 rounded-full"
                            style={{ background: "rgba(0, 0, 0, 0.38)" }}
                            animate={{ y: [0, -6, 0] }}
                            transition={{
                              duration: 0.6,
                              repeat: Infinity,
                              delay: 0,
                            }}
                          />
                          <motion.div
                            className="w-2 h-2 rounded-full"
                            style={{ background: "rgba(0, 0, 0, 0.38)" }}
                            animate={{ y: [0, -6, 0] }}
                            transition={{
                              duration: 0.6,
                              repeat: Infinity,
                              delay: 0.2,
                            }}
                          />
                          <motion.div
                            className="w-2 h-2 rounded-full"
                            style={{ background: "rgba(0, 0, 0, 0.38)" }}
                            animate={{ y: [0, -6, 0] }}
                            transition={{
                              duration: 0.6,
                              repeat: Infinity,
                              delay: 0.4,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Disclaimer */}
                <div
                  className="px-6 py-2"
                  style={{
                    background: "#F1D1D3",
                    borderTop: "1px solid rgba(0, 0, 0, 0.08)",
                  }}
                >
                  <p
                    className="text-xs text-center"
                    style={{ color: "rgba(0, 0, 0, 0.60)" }}
                  >
                    ⚠️ Thông tin chỉ mang tính tham khảo, không thay thế tư vấn y tế
                  </p>
                </div>

                {/* Input Composer */}
                <div
                  className="px-6 py-4"
                  style={{
                    background: "#FFFFFF",
                    borderTop: "1px solid rgba(0, 0, 0, 0.08)",
                  }}
                >
                  <div className="flex items-end gap-2">
                    <input
                      type="text"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyPress={handleKeyPress}
                      placeholder="Nhập câu hỏi của bạn..."
                      className="flex-1 px-4 py-3 rounded-full text-sm outline-none"
                      style={{
                        background: "#FFF4F2",
                        border: "1px solid rgba(0, 0, 0, 0.08)",
                        color: "#000000",
                      }}
                    />
                    <button
                      onClick={handleSend}
                      disabled={!inputValue.trim()}
                      className="w-10 h-10 rounded-full flex items-center justify-center transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-lg"
                      style={{
                        background: "#FF9494",
                        color: "#000000",
                        border: "none",
                      }}
                    >
                      <Send className="w-5 h-5" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Sheet */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-50 flex flex-col md:hidden"
            style={{ background: "#FFF4F2" }}
          >
            {/* Mobile Header */}
            <div
              className="flex items-center justify-between px-6 py-4"
              style={{
                background: "#FFFFFF",
                borderBottom: "1px solid rgba(0, 0, 0, 0.08)",
              }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center"
                  style={{ background: "#FF9494" }}
                >
                  <MessageCircle
                    className="w-5 h-5"
                    style={{ color: "#000000" }}
                    strokeWidth={1.5}
                  />
                </div>
                <div>
                  <h3 className="font-bold" style={{ color: "#000000" }}>
                    Trợ lý AI SkinSunny
                  </h3>
                  <p
                    className="text-xs"
                    style={{ color: "rgba(0, 0, 0, 0.60)" }}
                  >
                    {isTyping ? "Đang nhập..." : "Luôn sẵn sàng hỗ trợ"}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsOpen(false)}
                style={{
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                <X
                  className="w-6 h-6"
                  style={{ color: "rgba(0, 0, 0, 0.60)" }}
                  strokeWidth={1.5}
                />
              </button>
            </div>

            {/* Mobile Messages */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${
                    message.type === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className="max-w-[80%] rounded-2xl px-4 py-3"
                    style={{
                      background:
                        message.type === "user"
                          ? "#FF9494"
                          : message.type === "system"
                          ? "#F1D1D3"
                          : "#FFFFFF",
                      color: "#000000",
                      border:
                        message.type === "user"
                          ? "none"
                          : "1px solid rgba(0, 0, 0, 0.08)",
                    }}
                  >
                    <p className="text-sm leading-relaxed">{message.content}</p>
                    <p
                      className="text-xs mt-1"
                      style={{ color: "rgba(0, 0, 0, 0.38)" }}
                    >
                      {message.timestamp.toLocaleTimeString("vi-VN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              ))}

              {isTyping && (
                <div className="flex justify-start">
                  <div
                    className="rounded-2xl px-4 py-3"
                    style={{
                      background: "#FFFFFF",
                      border: "1px solid rgba(0, 0, 0, 0.08)",
                    }}
                  >
                    <div className="flex gap-1">
                      <motion.div
                        className="w-2 h-2 rounded-full"
                        style={{ background: "rgba(0, 0, 0, 0.38)" }}
                        animate={{ y: [0, -6, 0] }}
                        transition={{ duration: 0.6, repeat: Infinity, delay: 0 }}
                      />
                      <motion.div
                        className="w-2 h-2 rounded-full"
                        style={{ background: "rgba(0, 0, 0, 0.38)" }}
                        animate={{ y: [0, -6, 0] }}
                        transition={{
                          duration: 0.6,
                          repeat: Infinity,
                          delay: 0.2,
                        }}
                      />
                      <motion.div
                        className="w-2 h-2 rounded-full"
                        style={{ background: "rgba(0, 0, 0, 0.38)" }}
                        animate={{ y: [0, -6, 0] }}
                        transition={{
                          duration: 0.6,
                          repeat: Infinity,
                          delay: 0.4,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Mobile Disclaimer */}
            <div
              className="px-6 py-3"
              style={{
                background: "#F1D1D3",
                borderTop: "1px solid rgba(0, 0, 0, 0.08)",
              }}
            >
              <p
                className="text-xs text-center"
                style={{ color: "rgba(0, 0, 0, 0.60)" }}
              >
                ⚠️ Thông tin chỉ mang tính tham khảo, không thay thế tư vấn y tế
              </p>
            </div>

            {/* Mobile Input */}
            <div
              className="px-6 py-4"
              style={{
                background: "#FFFFFF",
                borderTop: "1px solid rgba(0, 0, 0, 0.08)",
              }}
            >
              <div className="flex items-end gap-2">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Nhập câu hỏi của bạn..."
                  className="flex-1 px-4 py-3 rounded-full text-sm outline-none"
                  style={{
                    background: "#FFF4F2",
                    border: "1px solid rgba(0, 0, 0, 0.08)",
                    color: "#000000",
                  }}
                />
                <button
                  onClick={handleSend}
                  disabled={!inputValue.trim()}
                  className="w-12 h-12 rounded-full flex items-center justify-center transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    background: "#FF9494",
                    color: "#000000",
                    border: "none",
                  }}
                >
                  <Send className="w-5 h-5" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
