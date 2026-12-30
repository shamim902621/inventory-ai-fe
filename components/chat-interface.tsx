"use client";

import {
  AudioLines,
  LoaderCircle,
  Mic,
  MicOff,
  MessageSquareText,
  Pause,
  Play,
  Plus,
  Send,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  ApiRequestError,
  clearConversation,
  createConversation,
  getConversation,
  sendChat,
  transcribeAudio,
} from "@/services/api";
import type { ChatMessage, ConversationMessageResponse } from "@/types/chat";

type LoadedConversation = {
  sessionId: string;
  messages: ConversationMessageResponse[];
};

function createMessage(
  role: ChatMessage["role"],
  content: string,
  createdAt = new Date().toISOString(),
): ChatMessage {
  return { id: crypto.randomUUID(), role, content, createdAt };
}

function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function inlineContent(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index} className="font-semibold text-[#202124]">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={index} className="rounded bg-[#f1f3f5] px-1.5 py-0.5 font-mono text-[0.9em] text-[#315575]">{part.slice(1, -1)}</code>;
    }
    return part;
  });
}

function isBullet(line: string): boolean {
  return /^\s*[-*]\s+/.test(line);
}

function isNumberedItem(line: string): boolean {
  return /^\s*\d+[.)]\s+/.test(line);
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?[\s:|-]+\|?\s*$/.test(line) && line.includes("-");
}

function tableCells(line: string): string[] {
  return line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
}

function MessageContent({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (line.trim().startsWith("```")) {
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        codeLines.push(lines[index]);
        index += 1;
      }
      index += 1;
      blocks.push(
        <pre key={`code-${index}`} className="my-3 overflow-x-auto rounded-md bg-[#f1f3f5] p-3 font-mono text-[12px] leading-5 text-[#29343a]">
          <code>{codeLines.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    if (line.includes("|") && index + 1 < lines.length && isTableSeparator(lines[index + 1])) {
      const headers = tableCells(line);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].includes("|")) {
        rows.push(tableCells(lines[index]));
        index += 1;
      }
      blocks.push(
        <div key={`table-${index}`} className="my-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr>{headers.map((cell, cellIndex) => (
                <th key={cellIndex} className="border-b border-[#dfe3e8] px-3 py-2 font-semibold text-[#374151]">
                  {inlineContent(cell)}
                </th>
              ))}</tr>
            </thead>
            <tbody>{rows.map((row, rowIndex) => (
              <tr key={rowIndex}>{headers.map((_, cellIndex) => (
                <td key={cellIndex} className="border-b border-[#e9ecef] px-3 py-2 text-[#4b5563]">
                  {inlineContent(row[cellIndex] ?? "")}
                </td>
              ))}</tr>
            ))}</tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (isBullet(line)) {
      const items: string[] = [];
      while (index < lines.length && isBullet(lines[index])) {
        items.push(lines[index].replace(/^\s*[-*]\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ul key={`list-${index}`} className="my-2 list-disc space-y-1 pl-5 marker:text-[#7b8794]">
          {items.map((item, itemIndex) => <li key={itemIndex}>{inlineContent(item)}</li>)}
        </ul>,
      );
      continue;
    }

    if (isNumberedItem(line)) {
      const items: string[] = [];
      while (index < lines.length && isNumberedItem(lines[index])) {
        items.push(lines[index].replace(/^\s*\d+[.)]\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ol key={`ordered-${index}`} className="my-2 list-decimal space-y-1 pl-5 marker:text-[#7b8794]">
          {items.map((item, itemIndex) => <li key={itemIndex}>{inlineContent(item)}</li>)}
        </ol>,
      );
      continue;
    }

    if (/^#{1,4}\s+/.test(line)) {
      const heading = line.replace(/^#{1,4}\s+/, "");
      blocks.push(<h4 key={`heading-${index}`} className="mb-1 mt-3 font-semibold text-[#202124]">{inlineContent(heading)}</h4>);
      index += 1;
      continue;
    }

    const paragraph = [line.trim()];
    index += 1;
    while (
      index < lines.length
      && lines[index].trim()
      && !lines[index].trim().startsWith("```")
      && !isBullet(lines[index])
      && !isNumberedItem(lines[index])
      && !/^#{1,4}\s+/.test(lines[index])
      && !(lines[index].includes("|") && index + 1 < lines.length && isTableSeparator(lines[index + 1]))
    ) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push(<p key={`paragraph-${index}`} className="my-2 leading-7">{inlineContent(paragraph.join(" "))}</p>);
  }

  return <div className="break-words">{blocks}</div>;
}

async function loadOrCreateConversation(): Promise<LoadedConversation> {
  const savedSession = localStorage.getItem("jonah-session-id");
  if (savedSession) {
    const savedMessages = await getConversation(savedSession);
    if (savedMessages !== null) {
      return { sessionId: savedSession, messages: savedMessages };
    }
    localStorage.removeItem("jonah-session-id");
  }

  const created = await createConversation();
  localStorage.setItem("jonah-session-id", created.session_id);
  return { sessionId: created.session_id, messages: [] };
}

export function ChatInterface() {
  const [sessionId, setSessionId] = useState("");
  const [sessionReady, setSessionReady] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [recording, setRecording] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const initializationRef = useRef<Promise<LoadedConversation> | null>(null);
  const sessionTransitionRef = useRef(false);

  const stopAudio = useCallback(() => {
    utteranceRef.current = null;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
    setPaused(false);
  }, []);

  useEffect(() => {
    let active = true;
    initializationRef.current ??= loadOrCreateConversation();
    void initializationRef.current
      .then(({ sessionId: activeSession, messages: savedMessages }) => {
        if (!active) return;
        setSessionId(activeSession);
        setMessages(savedMessages.map((message) => ({
          id: crypto.randomUUID(),
          role: message.role,
          content: message.content,
          createdAt: message.created_at,
        })));
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not start a conversation.");
        }
      })
      .finally(() => {
        if (active) setSessionReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, thinking]);

  useEffect(
    () => () => {
      recorderRef.current?.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      window.speechSynthesis?.cancel();
    },
    [],
  );

  const speakMessage = useCallback(
    (message: ChatMessage) => {
      if (!voiceEnabled) return;
      stopAudio();
      setError("");
      if (!("speechSynthesis" in window)) {
        setError("Speech playback is not supported by this browser.");
        return;
      }

      const utterance = new SpeechSynthesisUtterance(message.content);
      utterance.lang = /[\u0900-\u097f]/u.test(message.content)
        ? "hi-IN"
        : navigator.language || "en-US";
      utterance.onend = () => {
        if (utteranceRef.current === utterance) {
          utteranceRef.current = null;
          setSpeakingId(null);
          setPaused(false);
        }
      };
      utterance.onerror = () => {
        if (utteranceRef.current === utterance) {
          utteranceRef.current = null;
          setSpeakingId(null);
          setPaused(false);
          setError("Browser speech playback failed. Check available speech voices and try again.");
        }
      };
      utteranceRef.current = utterance;
      setSpeakingId(message.id);
      setPaused(false);
      window.speechSynthesis.speak(utterance);
    },
    [stopAudio, voiceEnabled],
  );

  const sendMessage = useCallback(
    async (content: string) => {
      const message = content.trim();
      if (!message || !sessionId || !sessionReady || thinking) return;
      stopAudio();
      setError("");
      const userMessage = createMessage("user", message);
      setMessages((current) => [...current, userMessage]);
      setInput("");
      setThinking(true);
      try {
        let result;
        try {
          result = await sendChat(sessionId, message, voiceEnabled);
        } catch (cause) {
          if (!(cause instanceof ApiRequestError) || cause.status !== 404) throw cause;

          const created = await createConversation();
          localStorage.setItem("jonah-session-id", created.session_id);
          setSessionId(created.session_id);
          result = await sendChat(created.session_id, message, voiceEnabled);
        }
        const response = createMessage("assistant", result.reply);
        setMessages((current) => [...current, response]);
        if (voiceEnabled) await speakMessage(response);
      } catch (cause) {
        setMessages((current) => current.filter((item) => item.id !== userMessage.id));
        setError(cause instanceof Error ? cause.message : "Jonah could not respond. Please try again.");
      } finally {
        setThinking(false);
      }
    },
    [sessionId, sessionReady, speakMessage, stopAudio, thinking, voiceEnabled],
  );

  const submitText = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(input);
  };

  const handleComposerKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(input);
    }
  };

  const toggleRecording = async () => {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError("This browser does not support microphone recording. Try a current version of Chrome, Edge, or Firefox.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/webm",
        "audio/ogg;codecs=opus",
      ].find((candidate) => MediaRecorder.isTypeSupported(candidate));
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setRecording(false);
        const recordingBlob = new Blob(chunks, { type: recorder.mimeType });
        if (!recordingBlob.size) {
          setError("No audio was recorded. Please try again.");
          return;
        }
        setThinking(true);
        try {
          const transcript = await transcribeAudio(recordingBlob);
          await sendMessage(transcript);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Could not transcribe the recording.");
        } finally {
          setThinking(false);
        }
      };
      recorder.onerror = () => {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setRecording(false);
        setError("Recording failed. Check microphone access and try again.");
      };
      recorder.start();
      setRecording(true);
    } catch (cause) {
      const reason = cause instanceof DOMException && cause.name === "NotAllowedError"
        ? "Microphone permission was denied. Allow microphone access in your browser settings."
        : "Could not access the microphone. Check the device connection and browser permissions.";
      setError(reason);
    }
  };

  const startNewConversation = async () => {
    if (!sessionReady || sessionTransitionRef.current) return;
    sessionTransitionRef.current = true;
    const previousSession = sessionId;
    let activeSession = sessionId;
    setSessionReady(false);
    stopAudio();
    try {
      const created = await createConversation();
      activeSession = created.session_id;
      localStorage.setItem("jonah-session-id", created.session_id);
      setSessionId(created.session_id);
      setMessages([]);
      setError("");

      if (previousSession) {
        try {
          await clearConversation(previousSession);
        } catch (cause) {
          setError(
            cause instanceof Error
              ? `New conversation started, but the previous one could not be deleted: ${cause.message}`
              : "New conversation started, but the previous one could not be deleted.",
          );
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start a new conversation.");
    } finally {
      setSessionReady(Boolean(activeSession));
      sessionTransitionRef.current = false;
    }
  };

  const clearCurrentConversation = async () => {
    if (!sessionId || !sessionReady || sessionTransitionRef.current) return;
    sessionTransitionRef.current = true;
    const previousSession = sessionId;
    let activeSession = sessionId;
    setSessionReady(false);
    stopAudio();
    try {
      const created = await createConversation();
      activeSession = created.session_id;
      localStorage.setItem("jonah-session-id", created.session_id);
      setSessionId(created.session_id);
      setMessages([]);
      setError("");

      try {
        await clearConversation(previousSession);
      } catch (cause) {
        setError(
          cause instanceof Error
            ? `Conversation cleared, but the previous session could not be deleted: ${cause.message}`
            : "Conversation cleared, but the previous session could not be deleted.",
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not clear this conversation.");
    } finally {
      setSessionReady(Boolean(activeSession));
      sessionTransitionRef.current = false;
    }
  };

  const toggleVoice = () => {
    if (voiceEnabled) stopAudio();
    setVoiceEnabled(!voiceEnabled);
  };

  const statusLabel = !sessionReady
    ? "Starting"
    : recording
      ? "Listening"
      : thinking
        ? "Processing"
        : speakingId
          ? "Speaking"
          : "Available";
  const statusColor = !sessionReady
    ? "bg-[#9aa4ae]"
    : recording
      ? "bg-[#c45a5a]"
      : thinking
        ? "bg-[#b7791f]"
        : "bg-[#3f8068]";
  const currentTitle = messages.find((message) => message.role === "user")?.content
    ?? "New conversation";
  const demoQuestionGroups = [
    {
      label: "Purchase orders",
      questions: [
        "Which purchase orders are delayed?",
        "Show the remaining quantity on delayed orders.",
        "Which suppliers have delayed deliveries?",
        "Show the status of PO-1001.",
        "Are any shipments delayed?",
      ],
    },
    {
      label: "Inventory",
      questions: [
        "Show low-stock products in Delhi.",
        "Which products need replenishment?",
        "Show inventory across all warehouses.",
        "Compare available stock to minimum stock.",
        "Which low-stock products also have delayed orders?",
      ],
    },
    {
      label: "Supply chain",
      questions: [
        "Compare Oracle purchase orders with ASAP inventory.",
        "Give me a supply-chain risk summary.",
        "Which suppliers should we follow up with?",
        "Show delayed shipments.",
        "Summarize inventory and shipment risks.",
      ],
    },
  ];
  const quickQuestions = [
    demoQuestionGroups[0].questions[0],
    demoQuestionGroups[1].questions[0],
    demoQuestionGroups[2].questions[0],
    demoQuestionGroups[2].questions[1],
  ];
  const demoQuestionCount = demoQuestionGroups.reduce((count, group) => count + group.questions.length, 0);

  return (
    <main className="h-full min-h-0 bg-white text-[#202124]">
      <div className="flex h-full min-h-0">
        <aside className="hidden h-full w-[260px] shrink-0 flex-col border-r border-[#e5e7eb] bg-white px-3 py-4 md:flex">
          <div className="flex items-center gap-3 px-2 pb-6">
            <div className="grid size-9 place-items-center rounded-md bg-[#e2e8ef] text-[#315575]">
              <AudioLines size={18} strokeWidth={1.8} />
            </div>
            <div>
              <div className="text-[14px] font-semibold tracking-[0.01em] text-[#202124]">Jonah AI</div>
              <div className="mt-0.5 text-[11px] text-[#6b7280]">Supply chain workspace</div>
            </div>
          </div>

          <button
            type="button"
            onClick={startNewConversation}
            disabled={thinking || recording || !sessionReady}
            className="flex h-10 items-center justify-center gap-2 rounded-md border border-[#d7dce2] bg-white px-3 text-[13px] font-medium text-[#273746] shadow-sm transition hover:bg-[#f9fbfc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#42698f] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={16} />
            New conversation
          </button>

          <div className="mt-6 px-2 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#737d87]">
            Current session
          </div>
          <div className="mt-2 flex items-center gap-2 rounded-md border border-[#dce3e9] bg-[#e8edf2] px-2.5 py-2.5">
            <MessageSquareText size={15} className="shrink-0 text-[#4c6782]" />
            <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-[#2c3b49]" title={currentTitle}>
              {currentTitle}
            </span>
            <button
              type="button"
              onClick={() => void clearCurrentConversation()}
              disabled={thinking || recording || !sessionReady}
              className="grid size-7 shrink-0 place-items-center rounded text-[#7b8794] transition hover:bg-white hover:text-[#a34444] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#42698f] disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Delete current conversation"
              title="Delete current conversation"
            >
              <Trash2 size={14} />
            </button>
          </div>
          <section className="mt-5 border-t border-[#dfe3e8] px-2 pt-4" aria-labelledby="demo-data-heading">
            <div className="flex items-center justify-between gap-2">
              <h2 id="demo-data-heading" className="text-[12px] font-semibold text-[#354351]">Demo data</h2>
              <span className="text-[10px] text-[#737d87]">80 rows</span>
            </div>
            <p className="mt-2 text-[11px] leading-[1.55] text-[#68737e]">
              15 suppliers, products, purchase orders, inventory records, and shipments across 5 warehouses. Demo data only.
            </p>
          </section>

          <div className="mt-5 flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between px-2">
              <h2 className="text-[10px] font-semibold uppercase tracking-[0.09em] text-[#737d87]">Try a question</h2>
              <span className="text-[10px] tabular-nums text-[#8a939d]">{demoQuestionCount}</span>
            </div>
            <nav aria-label="Questions about demo data" className="mt-2 min-h-0 flex-1 space-y-4 overflow-y-auto px-1 pb-3">
              {demoQuestionGroups.map((group) => (
                <section key={group.label} aria-label={group.label}>
                  <h3 className="px-1.5 pb-1.5 text-[10px] font-medium text-[#7b8490]">{group.label}</h3>
                  <ul className="space-y-0.5">
                    {group.questions.map((question) => (
                      <li key={question}>
                        <button
                          type="button"
                          onClick={() => void sendMessage(question)}
                          disabled={thinking || recording || !sessionReady}
                          className="w-full rounded px-1.5 py-1.5 text-left text-[11px] leading-[1.45] text-[#4b5661] transition hover:bg-white hover:text-[#26394b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#42698f] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {question}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </nav>
          </div>
        </aside>

        <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex min-h-[60px] shrink-0 items-center justify-between border-b border-[#e5e7eb] bg-white px-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid size-8 shrink-0 place-items-center rounded-md bg-[#e8edf2] text-[#315575] md:hidden">
                <AudioLines size={17} />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-[15px] font-semibold text-[#202124]">Supply chain assistant</h1>
                <p className="mt-0.5 hidden text-[11px] text-[#737d87] sm:block">Ask about orders, suppliers, inventory, and shipments</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-4">
              <div className="flex items-center gap-2 text-[12px] text-[#59636e]" role="status" aria-live="polite">
                <span className={`size-2 rounded-full ${statusColor}`} />
                <span className="hidden sm:inline">{statusLabel}</span>
              </div>
              <button
                type="button"
                onClick={toggleVoice}
                className="grid size-9 place-items-center rounded-md text-[#5b6570] transition hover:bg-[#f1f3f5] hover:text-[#283746] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#42698f]"
                aria-label={voiceEnabled ? "Disable spoken responses" : "Enable spoken responses"}
                title={voiceEnabled ? "Spoken responses on" : "Spoken responses off"}
              >
                {voiceEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
              </button>
              <button
                type="button"
                onClick={startNewConversation}
                disabled={thinking || recording || !sessionReady}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#345b7e] px-3 text-[12px] font-medium text-white transition hover:bg-[#294b69] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#345b7e] disabled:cursor-not-allowed disabled:opacity-50 md:hidden"
              >
                <Plus size={15} />
                New
              </button>
            </div>
          </header>

          <div className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <div className="mx-auto w-full max-w-[860px] px-3 py-6 sm:px-7 sm:py-9">
                {messages.length === 0 ? (
                  <div className="mx-auto max-w-[700px] pt-8 sm:pt-14">
                    <p className="text-[12px] font-medium text-[#627181]">JONAH AI</p>
                    <h2 className="mt-3 text-[24px] font-semibold tracking-[-0.025em] text-[#202124] sm:text-[28px]">
                      How can I help with your supply chain?
                    </h2>
                    <p className="mt-2 max-w-[580px] text-[14px] leading-6 text-[#68737e]">
                      Ask a question about the connected demo scenarios, or use the microphone to speak.
                    </p>
                    <div className="mt-7 grid gap-2 sm:grid-cols-2">
                      {quickQuestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => void sendMessage(suggestion)}
                          disabled={thinking || !sessionReady}
                          className="min-h-[46px] rounded-md border border-[#e1e5e9] bg-white px-3.5 py-2.5 text-left text-[12px] leading-5 text-[#4b5661] transition hover:border-[#c5d0dc] hover:bg-[#fbfcfd] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#42698f] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-7">
                    {messages.map((message) => (
                      <article
                        key={message.id}
                        className={`group flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
                      >
                        {message.role === "assistant" && (
                          <div className="mt-1 grid size-7 shrink-0 place-items-center rounded-md border border-[#dfe5eb] bg-white text-[#42627f]">
                            <AudioLines size={15} />
                          </div>
                        )}
                        <div className={`min-w-0 ${message.role === "user" ? "max-w-[min(78%,620px)]" : "max-w-[min(88%,700px)] flex-1"}`}>
                          <div className={`mb-1.5 flex items-center gap-2 text-[11px] text-[#7b8490] ${message.role === "user" ? "justify-end" : ""}`}>
                            <span className="font-medium text-[#59636e]">{message.role === "user" ? "You" : "Jonah"}</span>
                            <span aria-hidden="true">·</span>
                            <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                          </div>
                          <div className={message.role === "user"
                            ? "rounded-lg bg-[#f1f3f5] px-4 py-2.5 text-[14px] leading-6 text-[#273746]"
                            : "text-[14px] leading-7 text-[#343b42]"}
                          >
                            <MessageContent content={message.content} />
                          </div>
                          {message.role === "assistant" && voiceEnabled && (
                            <div className="mt-2 flex items-center gap-1 opacity-70 transition group-hover:opacity-100">
                              <button
                                type="button"
                                onClick={() => {
                                  if (speakingId === message.id && utteranceRef.current) {
                                    if (paused) {
                                      window.speechSynthesis.resume();
                                      setPaused(false);
                                    } else {
                                      window.speechSynthesis.pause();
                                      setPaused(true);
                                    }
                                  } else {
                                    void speakMessage(message);
                                  }
                                }}
                                className="inline-flex h-7 items-center gap-1.5 rounded px-2 text-[11px] text-[#66717d] transition hover:bg-[#eef1f4] hover:text-[#345b7e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#42698f]"
                                aria-label={speakingId === message.id && !paused ? "Pause response" : "Replay response"}
                              >
                                {speakingId === message.id && !paused ? <Pause size={13} /> : <Play size={13} />}
                                {speakingId === message.id && !paused ? "Pause" : "Replay"}
                              </button>
                              {speakingId === message.id && (
                                <button
                                  type="button"
                                  onClick={stopAudio}
                                  className="inline-flex h-7 items-center gap-1.5 rounded px-2 text-[11px] text-[#66717d] transition hover:bg-[#eef1f4] hover:text-[#a34444] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#42698f]"
                                  aria-label="Stop spoken response"
                                >
                                  <Square size={11} fill="currentColor" />
                                  Stop
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </article>
                    ))}
                    {thinking && (
                      <div className="flex items-center gap-3 pl-10 text-[13px] text-[#64717d]" role="status" aria-live="polite">
                        <LoaderCircle size={15} className="animate-spin text-[#527493]" />
                        Jonah is preparing a response…
                      </div>
                    )}
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>

            <div className="shrink-0 border-t border-[#e5e7eb] bg-white px-3 py-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:px-6 sm:py-4">
              <div className="mx-auto max-w-[780px]">
                {error && (
                  <div role="alert" className="mb-3 flex items-start justify-between gap-3 rounded-md border border-[#f0d7d7] bg-[#fff7f7] px-3.5 py-2.5 text-[12px] leading-5 text-[#8f3d3d]">
                    <span>{error}</span>
                    <button
                      type="button"
                      onClick={() => setError("")}
                      aria-label="Dismiss error"
                      className="grid size-6 shrink-0 place-items-center rounded text-[#8f3d3d] hover:bg-[#f8eaea] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#a34444]"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
                {recording && (
                  <div className="mb-2 flex items-center gap-2 text-[12px] text-[#9b4545]" role="status" aria-live="polite">
                    <span className="size-2 rounded-full bg-[#c45a5a]" />
                    Recording — select the microphone again when you are finished.
                  </div>
                )}
                <form
                  onSubmit={submitText}
                  className="rounded-lg border border-[#d9dfe5] bg-white shadow-sm transition focus-within:border-[#8aa2ba] focus-within:ring-2 focus-within:ring-[#dce6ef]"
                >
                  <textarea
                    rows={2}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={handleComposerKey}
                    placeholder={recording ? "Recording… select the microphone to finish" : "Ask Jonah about purchase orders, suppliers or inventory..."}
                    disabled={recording || thinking || !sessionReady}
                    className="max-h-32 min-h-[54px] w-full resize-y bg-transparent px-4 pt-3 text-[14px] leading-6 text-[#202124] outline-none placeholder:text-[#929aa3] disabled:opacity-60"
                    aria-label="Message Jonah"
                  />
                  <div className="flex items-center justify-between border-t border-[#eef0f2] px-2.5 py-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void toggleRecording()}
                        disabled={thinking || !sessionReady}
                        className={`inline-flex h-8 items-center gap-2 rounded-md px-2.5 text-[12px] font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#42698f] disabled:cursor-not-allowed disabled:opacity-50 ${
                          recording
                            ? "bg-[#fbebeb] text-[#9b4545] hover:bg-[#f7dddd]"
                            : "text-[#59636e] hover:bg-[#f1f3f5] hover:text-[#283746]"
                        }`}
                        aria-label={recording ? "Stop voice recording" : "Start voice recording"}
                        title={recording ? "Stop recording" : "Speak to Jonah"}
                      >
                        {recording ? <MicOff size={15} /> : <Mic size={15} />}
                        <span className="hidden sm:inline">{recording ? "Stop recording" : "Speak"}</span>
                      </button>
                      <span className="hidden text-[11px] text-[#939ba4] sm:inline">Enter to send · Shift + Enter for a new line</span>
                    </div>
                    <button
                      type="submit"
                      disabled={!input.trim() || thinking || !sessionReady}
                      className="grid size-8 place-items-center rounded-md bg-[#345b7e] text-white transition hover:bg-[#294b69] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#345b7e] disabled:cursor-not-allowed disabled:bg-[#d9dfe5] disabled:text-[#929aa3]"
                      aria-label="Send message"
                    >
                      <Send size={15} />
                    </button>
                  </div>
                </form>
                <p className="mt-2 text-center text-[10px] text-[#8a939d]">
                  Responses are based on the connected demo data and may need verification.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
