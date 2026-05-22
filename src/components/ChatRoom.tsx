import React, { useState, useRef, useEffect } from "react";
import { ChatMessage } from "../types";
import { MessageSquare, Send, Sparkles, Server } from "lucide-react";

interface ChatRoomProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  currentUser: { username: string } | null;
}

export const ChatRoom: React.FC<ChatRoomProps> = ({ messages, onSendMessage, currentUser }) => {
  const [text, setText] = useState<string>("");
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSendMessage(text);
    setText("");
  };

  // Scroll to bottom helper
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-2xl flex flex-col h-[340px] overflow-hidden backdrop-blur-md">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-1.5">
          <MessageSquare className="w-4 h-4 text-rose-500" />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
            Social Chat Room
          </span>
        </div>
        <span className="flex items-center gap-1 text-[10px] text-emerald-500 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live
        </span>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg) => {
          const isMe = currentUser && msg.username === currentUser.username;
          const isSystem = msg.isSystem || msg.username.toLowerCase() === "system";

          if (isSystem) {
            return (
              <div
                key={msg.id}
                className="bg-rose-950/20 border border-rose-500/10 text-rose-300 rounded-xl p-2.5 text-[11px] leading-relaxed select-none"
              >
                <div className="flex items-center gap-1 font-mono font-bold uppercase mb-0.5 text-rose-400">
                  <Server className="w-3 h-3 text-rose-500" />
                  <span>System Broadcast</span>
                </div>
                {msg.message}
              </div>
            );
          }

          return (
            <div
              key={msg.id}
              className={`flex flex-col text-xs leading-relaxed max-w-[85%] ${
                isMe ? "ml-auto items-end" : "mr-auto items-start"
              }`}
            >
              <span className="text-[10px] text-slate-500 font-semibold mb-0.5 px-0.5">
                {msg.username} {isMe && <span className="text-[9px] text-rose-400 font-normal">(You)</span>}
              </span>
              <div
                className={`px-3 py-2 rounded-2xl break-words w-full ${
                  isMe
                    ? "bg-rose-600 text-white rounded-tr-none"
                    : "bg-slate-950 text-slate-200 rounded-tl-none border border-slate-850"
                }`}
              >
                {msg.message}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Bottom Form input */}
      <form onSubmit={handleSend} className="p-3 bg-slate-950 border-t border-slate-800/80 shrink-0">
        <div className="flex gap-2">
          <input
            id="chat-input"
            type="text"
            placeholder={
              currentUser 
                ? "Say something in chat..." 
                : "Log in/register to chat!"
            }
            disabled={!currentUser}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 text-white text-xs rounded-xl px-3.5 py-2 focus:border-rose-500 focus:outline-none disabled:opacity-40"
          />
          <button
            id="chat-send-submit"
            type="submit"
            disabled={!currentUser || !text.trim()}
            className="bg-rose-600 hover:bg-rose-500 disabled:opacity-30 text-white p-2.5 rounded-xl transition-all outline-none"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
};
export default ChatRoom;
