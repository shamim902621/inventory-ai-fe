"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, CircleAlert, Clock3, Database, RefreshCw, Wrench } from "lucide-react";

import { listAgentDefinitions, listAgentRuns, listConversations } from "@/services/api";
import type { AgentDefinition, AgentRun, ConversationSummary } from "@/types/enterprise";

function formatDate(value: string): string {
  return new Date(value).toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function AgentStatus({ status }: { status: string }) {
  const active = status === "Running";
  const failed = status === "Failed";
  const noRuns = status === "No runs yet";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-[10px] font-medium ${
      active
        ? "bg-[#fff4df] text-[#8a5c15]"
        : failed
          ? "bg-[#fff0f0] text-[#9b4545]"
          : noRuns
            ? "bg-[#f0f2f4] text-[#7b8490]"
            : "bg-[#edf2ee] text-[#547160]"
    }`}>
      <span className={`size-1.5 rounded-full ${active ? "bg-[#b7791f]" : failed ? "bg-[#c45a5a]" : noRuns ? "bg-[#9aa4ae]" : "bg-[#668a76]"}`} />
      {status}
    </span>
  );
}

export function AgentRunsPage() {
  const [definitions, setDefinitions] = useState<AgentDefinition[]>([]);
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const [agentList, runList] = await Promise.all([
        listAgentDefinitions(),
        listAgentRuns(30),
      ]);
      setDefinitions(agentList);
      setRuns(runList);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load agent execution data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 2500);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const activeRuns = runs.filter((run) => run.status === "running");
  const activeAgents = new Set(
    activeRuns.flatMap((run) => (run.current_agent ?? "").split(",").map((name) => name.trim()).filter(Boolean)),
  );

  return (
    <section className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-7 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#65717d]">Workflow observability</p>
          <h2 className="mt-1 text-[24px] font-semibold tracking-[-0.02em] text-[#202124]">AI Agents</h2>
          <p className="mt-1 text-[13px] text-[#68737e]">
            Live execution state, tool calls, data sources, timings, and errors recorded by the backend.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-[#d9dfe5] bg-white px-3 text-[12px] font-medium text-[#53606c] hover:bg-[#f8fafb] disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-md border border-[#f0d7d7] bg-[#fff7f7] px-3 py-2.5 text-[12px] text-[#8f3d3d]">
          {error}
        </div>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {definitions.map((agent) => {
          const lastRun = runs.find((run) => run.events.some((event) => event.agent_name === agent.name));
          const lastEvent = lastRun?.events.find((event) => event.agent_name === agent.name);
          const status = activeAgents.has(agent.name)
            ? "Running"
            : lastEvent?.status === "failed"
              ? "Failed"
              : lastEvent
                ? "Completed"
                : "No runs yet";
          return (
            <article key={agent.name} className="rounded-md border border-[#e1e5e9] bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-[13px] font-semibold text-[#29343a]">{agent.title}</h3>
                  <p className="mt-1 text-[11px] leading-5 text-[#6b7580]">{agent.responsibility}</p>
                </div>
                <AgentStatus status={status} />
              </div>
              {lastEvent && (
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-[#edf0f2] pt-3 text-[10px] text-[#707b86]">
                  <span className="inline-flex items-center gap-1"><Database size={12} />{lastEvent.data_source || "No external data source"}</span>
                  <span className="inline-flex items-center gap-1"><Clock3 size={12} />{lastEvent.duration_ms} ms</span>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <div className="mt-8 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-[16px] font-semibold text-[#29343a]">Execution history</h3>
          <p className="mt-1 text-[12px] text-[#737d87]">Persisted LangGraph runs and agent events.</p>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[#66717d]" role="status" aria-live="polite">
          <Activity size={14} className="text-[#527493]" />
          {activeRuns.length ? `${activeRuns.length} run${activeRuns.length === 1 ? "" : "s"} active` : "No active runs"}
        </div>
      </div>

      {activeRuns.map((run) => (
        <div key={run.id} className="mt-3 rounded-md border border-[#eadfcb] bg-[#fffaf0] px-3.5 py-3 text-[12px] text-[#715723]">
          <span className="font-semibold">Currently executing:</span>{" "}
          {run.current_agent || "Agent event starting"} · {run.user_query}
        </div>
      ))}

      <div className="mt-3 space-y-3">
        {loading && runs.length === 0 ? (
          <div className="rounded-md border border-[#e1e5e9] bg-white px-4 py-10 text-center text-[12px] text-[#7b8490]">Loading execution history…</div>
        ) : runs.length === 0 ? (
          <div className="rounded-md border border-[#e1e5e9] bg-white px-4 py-10 text-center text-[12px] text-[#7b8490]">No agent runs have been recorded yet.</div>
        ) : runs.map((run) => (
          <details key={run.id} className="rounded-md border border-[#e1e5e9] bg-white">
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3 text-[12px]">
              <span className="min-w-[220px] flex-1 font-medium text-[#35414c]">{run.user_query}</span>
              <span className="text-[10px] text-[#7b8490]">{formatDate(run.started_at)}</span>
              <AgentStatus status={run.status === "running" ? "Running" : run.status === "failed" ? "Failed" : "Completed"} />
              <span className="inline-flex items-center gap-1 text-[10px] text-[#737d87]"><Clock3 size={12} />{run.duration_ms} ms</span>
            </summary>
            <div className="border-t border-[#edf0f2] px-4 py-3">
              <p className="text-[10px] text-[#727d88]">
                Intent: <span className="font-medium text-[#48545f]">{run.detected_intent}</span>
                <span className="mx-2">·</span>
                Selected: <span className="font-medium text-[#48545f]">{run.selected_agents.join(", ")}</span>
              </p>
              <div className="mt-3 space-y-2">
                {run.events.map((event, index) => (
                  <div key={`${event.agent_name}-${index}`} className="rounded border border-[#edf0f2] bg-[#fbfcfd] px-3 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold capitalize text-[#35414c]">{event.agent_name} agent</span>
                        <AgentStatus status={event.status === "running" ? "Running" : event.status === "failed" ? "Failed" : "Completed"} />
                      </div>
                      <span className="text-[10px] text-[#7b8490]">{event.duration_ms} ms</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-[#707b86]">
                      <span className="inline-flex items-center gap-1"><Database size={11} />{event.data_source || "No data source recorded"}</span>
                      {event.tool_calls.length > 0 && <span className="inline-flex items-center gap-1"><Wrench size={11} />{event.tool_calls.map((call) => `${call.tool}${typeof call.records === "number" ? ` (${call.records})` : ""}`).join(", ")}</span>}
                    </div>
                    {event.error_message && (
                      <p className="mt-2 flex items-start gap-1.5 text-[10px] leading-4 text-[#9b4545]">
                        <CircleAlert size={12} className="mt-0.5 shrink-0" />
                        {event.error_message}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

export function ConversationHistoryPage({
  onSelect,
}: {
  onSelect: (sessionId: string) => void;
}) {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setConversations(await listConversations());
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load conversations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <section className="mx-auto w-full max-w-[1000px] px-4 py-6 sm:px-7 lg:px-10">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#65717d]">Saved sessions</p>
          <h2 className="mt-1 text-[24px] font-semibold tracking-[-0.02em] text-[#202124]">Conversation History</h2>
          <p className="mt-1 text-[13px] text-[#68737e]">Conversations are stored in the local PostgreSQL database.</p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-[#d9dfe5] bg-white px-3 text-[12px] font-medium text-[#53606c] hover:bg-[#f8fafb] disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>
      {error && <div role="alert" className="mt-4 rounded-md border border-[#f0d7d7] bg-[#fff7f7] px-3 py-2.5 text-[12px] text-[#8f3d3d]">{error}</div>}
      <div className="mt-5 space-y-2">
        {loading && conversations.length === 0 ? (
          <div className="rounded-md border border-[#e1e5e9] bg-white px-4 py-10 text-center text-[12px] text-[#7b8490]">Loading conversations…</div>
        ) : conversations.length === 0 ? (
          <div className="rounded-md border border-[#e1e5e9] bg-white px-4 py-10 text-center text-[12px] text-[#7b8490]">No saved conversations yet.</div>
        ) : conversations.map((conversation) => (
          <button
            key={conversation.session_id}
            type="button"
            onClick={() => onSelect(conversation.session_id)}
            className="flex w-full items-center justify-between gap-4 rounded-md border border-[#e1e5e9] bg-white px-4 py-3 text-left transition hover:border-[#c5d0dc] hover:bg-[#fbfcfd] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#42698f]"
          >
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium text-[#35414c]">{conversation.title}</span>
              <span className="mt-1 block text-[10px] text-[#858e98]">Updated {formatDate(conversation.updated_at)}</span>
            </span>
            <span className="shrink-0 text-[11px] font-medium text-[#456989]">Open</span>
          </button>
        ))}
      </div>
    </section>
  );
}
