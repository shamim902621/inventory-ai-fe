"use client";

import { useState } from "react";
import {
  Activity,
  AudioLines,
  Boxes,
  Clock3,
  Database,
  MessageSquareText,
} from "lucide-react";

import { ChatInterface } from "@/components/chat-interface";
import { AgentRunsPage, ConversationHistoryPage } from "@/components/observability-pages";
import { RecordsPage } from "@/components/records-page";

type WorkspaceSection = "chat" | "oracle" | "asap" | "agents" | "history";

const sections: Array<{
  id: WorkspaceSection;
  label: string;
  mobileLabel: string;
  icon: typeof MessageSquareText;
}> = [
  { id: "chat", label: "Jonah Chat", mobileLabel: "Chat", icon: MessageSquareText },
  { id: "oracle", label: "Oracle ERP", mobileLabel: "Oracle", icon: Database },
  { id: "asap", label: "ASAP Inventory", mobileLabel: "ASAP", icon: Boxes },
  { id: "agents", label: "AI Agents", mobileLabel: "Agents", icon: Activity },
  { id: "history", label: "Conversation History", mobileLabel: "History", icon: Clock3 },
];

export function Workspace() {
  const [activeSection, setActiveSection] = useState<WorkspaceSection>("chat");
  const [chatKey, setChatKey] = useState(0);

  const openConversation = (sessionId: string) => {
    localStorage.setItem("jonah-session-id", sessionId);
    setChatKey((current) => current + 1);
    setActiveSection("chat");
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-white text-[#202124]">
      <header className="shrink-0 border-b border-[#e2e6ea] bg-white">
        <div className="flex min-h-[58px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-10">
          <div className="flex shrink-0 items-center gap-2.5">
            <div className="grid size-8 place-items-center rounded-md bg-[#e8edf2] text-[#315575]">
              <AudioLines size={17} />
            </div>
            <div>
              <div className="text-[13px] font-semibold text-[#202124]">Jonah AI</div>
              <div className="hidden text-[10px] text-[#79838e] sm:block">Supply chain workspace</div>
            </div>
          </div>
          <span className="hidden rounded border border-[#e1e5e9] bg-[#f7f8f9] px-2 py-1 text-[10px] font-medium text-[#68737e] sm:inline-flex">
            Prototype · demo data
          </span>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 sm:px-6 lg:px-9" aria-label="Workspace sections">
          {sections.map(({ id, label, mobileLabel, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveSection(id)}
              aria-current={activeSection === id ? "page" : undefined}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 border-b-2 px-2.5 text-[11px] font-medium transition sm:gap-2 sm:px-3 ${
                activeSection === id
                  ? "border-[#345b7e] text-[#2e5273]"
                  : "border-transparent text-[#737d87] hover:text-[#344555]"
              }`}
            >
              <Icon size={14} />
              <span className="sm:hidden">{mobileLabel}</span>
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </nav>
      </header>

      <div className={`min-h-0 flex-1 ${activeSection === "chat" ? "overflow-hidden" : "overflow-y-auto"}`}>
        {activeSection === "chat" && <ChatInterface key={chatKey} />}
        {activeSection === "oracle" && <RecordsPage system="oracle" />}
        {activeSection === "asap" && <RecordsPage system="asap" />}
        {activeSection === "agents" && <AgentRunsPage />}
        {activeSection === "history" && <ConversationHistoryPage onSelect={openConversation} />}
      </div>
    </div>
  );
}
