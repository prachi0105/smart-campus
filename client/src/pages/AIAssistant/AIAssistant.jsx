import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import {
  SUGGESTED_PROMPTS,
  formatAssistantGreeting,
  generateCampusAssistantReply,
  getFollowUpSuggestions,
} from '../../utils/aiAssistantEngine';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import MarkdownRenderer from '../../components/common/MarkdownRenderer';
import UserAvatar from '../../components/common/UserAvatar';

const INITIAL_SESSIONS = [
  {
    id: 'chat-1',
    title: 'New Campus Operations Session',
    time: 'Active now',
    messages: [],
  },
  {
    id: 'chat-2',
    title: 'Overdue Returns Check',
    time: 'Today, 09:15 AM',
    messages: [
      {
        id: 'm-1',
        role: 'user',
        text: 'Show overdue asset returns.',
        time: '09:15 AM',
      },
      {
        id: 'm-2',
        role: 'ai',
        text: 'There are 2 overdue asset return(s) right now:\n• ASN-500: Epson Projector (AST-2039) — Assigned to ECE Seminar Hall (ECE), expected 2026-11-18\n• ASN-496: CAD Workstation (AST-2031) — Assigned to Prof. Sanjay Patil (ME), expected 2026-11-15',
        time: '09:15 AM',
      },
    ],
  },
];

const WELCOME_CARDS = [
  {
    category: 'Asset Management',
    description: 'Check available equipment, utilization rates, and live inventory counts.',
    prompt: 'How many assets are available?',
    icon: 'inventory_2',
    accent: 'from-blue-500 to-blue-600',
    badgeBg: 'bg-blue-50 text-blue-700 border-blue-200/70',
  },
  {
    category: 'Maintenance Assistance',
    description: 'Inspect pending repair tickets, active service queues, and downed gear.',
    prompt: 'How many maintenance requests are pending?',
    icon: 'build',
    accent: 'from-indigo-500 to-indigo-600',
    badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
  },
  {
    category: 'Campus Announcements',
    description: 'Review published notices, exam schedules, and digital screen status.',
    prompt: 'Show recently published notices.',
    icon: 'campaign',
    accent: 'from-sky-500 to-blue-600',
    badgeBg: 'bg-sky-50 text-sky-700 border-sky-200/70',
  },
  {
    category: 'Department Information & Opportunities',
    description: 'Compare department asset allocations, overdue returns, and campus updates.',
    prompt: 'Which department has the most assets?',
    icon: 'domain',
    accent: 'from-blue-600 to-indigo-700',
    badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
  },
];

/**
 * Redesigned chat-first Campus AI Assistant connected to live AppContext datasets
 * and aiAssistantEngine.js.
 */
export default function AIAssistant() {
  const {
    assets,
    assignments,
    maintenanceRequests,
    notices,
    displayScreens,
    notifications,
    currentUser,
  } = useAppState();
  const toast = useToast();

  const storageKey = `smart_campus_ai_chats_${currentUser?._id || currentUser?.id || 'default'}`;

  const [sessions, setSessions] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback to initial sessions
    }
    return INITIAL_SESSIONS;
  });
  const [activeSessionId, setActiveSessionId] = useState(() => sessions[0]?.id || 'chat-1');
  const [feedbackByMsg, setFeedbackByMsg] = useState({});

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(sessions));
    } catch {
      // Ignore storage quota errors
    }
  }, [sessions, storageKey]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [chatError, setChatError] = useState('');
  const [lastFailedPrompt, setLastFailedPrompt] = useState('');
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const scrollAreaRef = useRef(null);
  const textareaRef = useRef(null);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || sessions[0],
    [sessions, activeSessionId]
  );

  const filteredSessions = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [sessions, historySearch]);

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [activeSession?.messages?.length, isLoading]);

  // Auto-resize composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [inputValue]);

  const formatTimeNow = () =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const handleStartNewChat = () => {
    const newId = `chat-${Date.now()}`;
    const newSession = {
      id: newId,
      title: 'New Campus Operations Session',
      time: 'Just now',
      messages: [],
    };
    setSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(newId);
    setChatError('');
    setLastFailedPrompt('');
    setMobileHistoryOpen(false);
    textareaRef.current?.focus();
  };

  const handleClearChat = () => {
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSession.id ? { ...s, messages: [] } : s))
    );
    setChatError('');
    setLastFailedPrompt('');
    setClearConfirmOpen(false);
    toast.success('Conversation cleared.');
  };

  const handleCommitRename = (id) => {
    const trimmed = renameDraft.trim();
    if (trimmed) {
      setSessions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, title: trimmed } : s))
      );
      toast.success('Conversation renamed.');
    }
    setRenamingId(null);
    setRenameDraft('');
  };

  const handleConfirmDeleteSession = () => {
    if (!deleteTarget) return;
    const remaining = sessions.filter((s) => s.id !== deleteTarget.id);
    if (remaining.length === 0) {
      const fresh = {
        id: `chat-${Date.now()}`,
        title: 'New Campus Operations Session',
        time: 'Active now',
        messages: [],
      };
      setSessions([fresh]);
      setActiveSessionId(fresh.id);
    } else {
      setSessions(remaining);
      if (activeSessionId === deleteTarget.id) {
        setActiveSessionId(remaining[0].id);
      }
    }
    setDeleteTarget(null);
    toast.success('Conversation deleted.');
  };

  const runAssistantReply = (promptText, targetSessionId, replaceMessageId = null, historySnapshot = []) => {
    setIsLoading(true);
    setTimeout(() => {
      try {
        const reply = generateCampusAssistantReply(promptText, {
          assets,
          assignments,
          maintenanceRequests,
          notices,
          displayScreens,
          notifications,
          currentUser,
          history: historySnapshot,
        });
        const nowTime = formatTimeNow();
        setSessions((prev) =>
          prev.map((s) => {
            if (s.id !== targetSessionId) return s;
            if (replaceMessageId) {
              return {
                ...s,
                time: 'Just now',
                messages: s.messages.map((m) =>
                  m.id === replaceMessageId ? { ...m, text: reply, time: nowTime } : m
                ),
              };
            }
            return {
              ...s,
              messages: [
                ...s.messages,
                {
                  id: `msg-${Date.now()}-a`,
                  role: 'ai',
                  text: reply,
                  time: nowTime,
                },
              ],
            };
          })
        );
      } catch (err) {
        setChatError(err.message || 'Unable to generate response. Please retry.');
        setLastFailedPrompt(promptText);
      } finally {
        setIsLoading(false);
      }
    }, 350);
  };

  const handleSendPrompt = (rawText) => {
    if (isLoading) return;
    const clean = String(rawText || '').trim();
    if (!clean) {
      setChatError('Please enter a question before sending.');
      return;
    }

    setChatError('');
    setLastFailedPrompt('');
    const nowTime = formatTimeNow();
    const targetSessionId = activeSession.id;

    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== targetSessionId) return s;
        const shouldRename =
          s.messages.length === 0 &&
          (s.title.startsWith('New Campus') || s.title.startsWith('Campus Inquiry'));
        return {
          ...s,
          title: shouldRename ? (clean.length > 36 ? `${clean.slice(0, 36)}...` : clean) : s.title,
          time: 'Just now',
          messages: [
            ...s.messages,
            { id: `msg-${Date.now()}-u`, role: 'user', text: clean, time: nowTime },
          ],
        };
      })
    );

    setInputValue('');
    runAssistantReply(clean, targetSessionId, null, activeSession?.messages || []);
  };

  const handleRegenerate = (aiMsgIndex) => {
    if (isLoading) return;
    const targetMsg = activeSession.messages[aiMsgIndex];
    if (!targetMsg || targetMsg.role !== 'ai') return;
    // Find nearest preceding user prompt
    let userPrompt = '';
    for (let i = aiMsgIndex - 1; i >= 0; i -= 1) {
      if (activeSession.messages[i].role === 'user') {
        userPrompt = activeSession.messages[i].text;
        break;
      }
    }
    if (!userPrompt) return;
    setChatError('');
    runAssistantReply(
      userPrompt,
      activeSession.id,
      targetMsg.id,
      activeSession.messages.slice(0, aiMsgIndex)
    );
  };

  const handleCopyReply = async (text) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      toast.success('Copied response to clipboard.');
    } catch {
      toast.error('Clipboard permission unavailable.');
    }
  };

  const greetingText = useMemo(
    () => formatAssistantGreeting(currentUser),
    [currentUser]
  );
  const lastAiMsgIndex = useMemo(() => {
    const msgs = activeSession?.messages || [];
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      if (msgs[i].role === 'ai') return i;
    }
    return -1;
  }, [activeSession?.messages]);

  const lastUserPrompt = useMemo(() => {
    const msgs = activeSession?.messages || [];
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      if (msgs[i].role === 'user') return msgs[i].text;
    }
    return '';
  }, [activeSession?.messages]);

  const followUpPrompts = useMemo(
    () => (lastAiMsgIndex >= 0 ? getFollowUpSuggestions(lastUserPrompt, currentUser?.role) : []),
    [lastAiMsgIndex, lastUserPrompt, currentUser?.role]
  );

  const renderHistorySidebarContent = () => (
    <div className="flex flex-col h-full bg-slate-50/70">
      <div className="p-3.5 border-b border-light-outline-variant space-y-3">
        <button
          type="button"
          onClick={handleStartNewChat}
          className="w-full h-10 px-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-sm shadow-blue-600/20 inline-flex items-center justify-center gap-2 font-label text-label-lg transition-all"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add_comment
          </span>
          <span>New Chat</span>
        </button>

        <div className="relative">
          <span
            className="material-symbols-outlined text-[17px] text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="text"
            value={historySearch}
            onChange={(e) => setHistorySearch(e.target.value)}
            placeholder="Search conversations..."
            aria-label="Search conversations"
            className="w-full h-9 pl-9 pr-8 rounded-lg bg-white border border-light-outline-variant font-body text-body-sm text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500"
          />
          {historySearch && (
            <button
              type="button"
              onClick={() => setHistorySearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-light-outline hover:text-light-on-surface"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
        <p className="px-2 py-1 font-label text-[11px] uppercase tracking-wider text-light-on-surface-variant">
          Conversations ({filteredSessions.length})
        </p>

        {filteredSessions.length === 0 ? (
          <p className="px-3 py-6 text-center font-body text-body-sm text-light-on-surface-variant">
            No matching conversations.
          </p>
        ) : (
          filteredSessions.map((s) => {
            const isActive = s.id === activeSession.id;
            const isRenaming = renamingId === s.id;

            return (
              <div
                key={s.id}
                className={`group rounded-xl px-3 py-2.5 transition-all border ${
                  isActive
                    ? 'bg-white border-blue-200 shadow-xs text-light-on-surface'
                    : 'border-transparent hover:bg-white/80 text-light-on-surface-variant'
                }`}
              >
                {isRenaming ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleCommitRename(s.id);
                    }}
                    className="flex items-center gap-1"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setRenamingId(null);
                          setRenameDraft('');
                        }
                      }}
                      onBlur={() => handleCommitRename(s.id)}
                      className="flex-1 min-w-0 h-7 px-2 rounded border border-blue-400 bg-white font-body text-body-sm text-light-on-surface focus:outline-none"
                    />
                  </form>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSessionId(s.id);
                        setChatError('');
                        setMobileHistoryOpen(false);
                      }}
                      className="flex-1 min-w-0 text-left"
                    >
                      <p className="font-label text-label-md text-light-on-surface truncate">
                        {s.title}
                      </p>
                      <p className="font-label text-[11px] text-light-outline mt-0.5">
                        {s.time} · {s.messages.length} msg{s.messages.length === 1 ? '' : 's'}
                      </p>
                    </button>

                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        title="Rename conversation"
                        aria-label={`Rename ${s.title}`}
                        onClick={() => {
                          setRenamingId(s.id);
                          setRenameDraft(s.title);
                        }}
                        className="p-1 rounded-md text-light-on-surface-variant hover:text-blue-600 hover:bg-blue-50"
                      >
                        <span className="material-symbols-outlined text-[15px]">edit</span>
                      </button>
                      <button
                        type="button"
                        title="Delete conversation"
                        aria-label={`Delete ${s.title}`}
                        onClick={() => setDeleteTarget(s)}
                        className="p-1 rounded-md text-light-on-surface-variant hover:text-light-error hover:bg-red-50"
                      >
                        <span className="material-symbols-outlined text-[15px]">delete</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Main Chat-First Workspace */}
      <div className="relative flex-1 flex overflow-hidden rounded-2xl border border-light-outline-variant bg-white shadow-[0_4px_24px_rgba(15,23,42,0.04)] min-h-[620px] max-h-[calc(100vh-140px)]">
        {/* Desktop Collapsible History Sidebar */}
        <aside
          className={`hidden lg:block shrink-0 border-r border-light-outline-variant transition-all duration-200 overflow-hidden ${
            sidebarOpen ? 'w-72' : 'w-0 border-r-0'
          }`}
        >
          <div className="w-72 h-full">{renderHistorySidebarContent()}</div>
        </aside>

        {/* Mobile/Tablet Slide-Over History Drawer */}
        {mobileHistoryOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
              onClick={() => setMobileHistoryOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-white shadow-xl border-r border-light-outline-variant">
              {renderHistorySidebarContent()}
            </aside>
          </div>
        )}

        {/* Primary Conversation Area */}
        <section className="flex-1 flex flex-col min-w-0 bg-gradient-to-b from-slate-50/40 via-white to-white">
          {/* Minimal Top Chat Bar */}
          <div className="px-4 sm:px-6 py-3 border-b border-light-outline-variant/80 bg-white/90 backdrop-blur-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                title={sidebarOpen ? 'Collapse history' : 'Expand history'}
                aria-label="Toggle conversation history sidebar"
                className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-lg border border-light-outline-variant text-light-on-surface-variant hover:bg-slate-50 hover:text-light-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[19px]">
                  {sidebarOpen ? 'left_panel_close' : 'left_panel_open'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMobileHistoryOpen(true)}
                aria-label="Open conversation history"
                className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-light-outline-variant text-light-on-surface-variant hover:bg-slate-50"
              >
                <span className="material-symbols-outlined text-[19px]">history</span>
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-title text-title-sm text-light-on-surface truncate">
                    {activeSession.title}
                  </h2>
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200/70 text-blue-700 font-label text-[11px] shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                    Live Campus Data
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleStartNewChat}
                className="lg:hidden h-8 px-2.5 rounded-lg bg-blue-600 text-white font-label text-label-sm inline-flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[16px]">add</span>
                <span>New</span>
              </button>
              <button
                type="button"
                disabled={!activeSession || activeSession.messages.length === 0}
                onClick={() => setClearConfirmOpen(true)}
                className="h-8 px-3 rounded-lg border border-light-outline-variant bg-white hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  delete_sweep
                </span>
                <span className="hidden sm:inline">Clear Chat</span>
              </button>
            </div>
          </div>

          {/* Scrollable Messages or Welcome Screen */}
          <div ref={scrollAreaRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
            <div className="max-w-3xl mx-auto space-y-6">
              {activeSession.messages.length === 0 ? (
                <div className="py-4 sm:py-8 space-y-8">
                  {/* Hero Greeting */}
                  <div className="text-center space-y-4">
                    <div className="relative inline-flex items-center justify-center">
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-blue-500/35 to-indigo-500/35 blur-xl animate-pulse"
                      />
                      <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-indigo-700 text-white shadow-lg shadow-blue-600/25 ring-4 ring-white flex items-center justify-center">
                        <span className="material-symbols-outlined text-[32px]" aria-hidden="true">
                          auto_awesome
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 max-w-xl mx-auto">
                      <h1 className="font-headline text-2xl sm:text-3xl font-semibold tracking-tight text-light-on-surface">
                        {greetingText}
                      </h1>
                      <p className="font-body text-body-md text-light-on-surface-variant leading-relaxed">
                        I’m your <span className="font-medium text-indigo-700">Campus AI Assistant</span> — connected to live inventory, maintenance queues, digital notices, and department allocations. Ask anything to get started.
                      </p>
                    </div>
                  </div>

                  {/* Four Suggestion Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {WELCOME_CARDS.map((card) => (
                      <button
                        key={card.category}
                        type="button"
                        onClick={() => handleSendPrompt(card.prompt)}
                        className="group text-left p-4 rounded-2xl border border-light-outline-variant bg-white hover:border-blue-300 hover:shadow-md hover:shadow-blue-600/5 transition-all duration-200 flex flex-col gap-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.accent} text-white flex items-center justify-center shadow-sm`}
                          >
                            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                              {card.icon}
                            </span>
                          </div>
                          <span className="material-symbols-outlined text-[18px] text-light-outline group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all">
                            arrow_forward
                          </span>
                        </div>
                        <div>
                          <h3 className="font-title text-title-sm text-light-on-surface group-hover:text-blue-700 transition-colors">
                            {card.category}
                          </h3>
                          <p className="font-body text-body-sm text-light-on-surface-variant mt-1 leading-snug">
                            {card.description}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Quick Prompt Chips */}
                  <div className="space-y-2.5 text-center">
                    <p className="font-label text-[11px] uppercase tracking-wider text-light-outline">
                      Try asking
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {SUGGESTED_PROMPTS.slice(4).map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => handleSendPrompt(prompt)}
                          className="px-3.5 py-1.5 rounded-full border border-light-outline-variant bg-slate-50/80 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 font-label text-label-sm text-light-on-surface-variant transition-colors"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {activeSession.messages.map((m, idx) =>
                    m.role === 'user' ? (
                      <div key={m.id} className="flex items-end justify-end gap-2.5">
                        <div className="max-w-[82%] sm:max-w-xl flex flex-col items-end gap-1">
                          <div className="px-4 py-3 rounded-2xl rounded-br-sm bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/15">
                            <p className="font-body text-[14px] leading-relaxed whitespace-pre-line">
                              {m.text}
                            </p>
                          </div>
                          <span className="font-label text-[11px] text-light-outline px-1">
                            {currentUser?.name || 'You'} · {m.time}
                          </span>
                        </div>
                        <UserAvatar
                          name={currentUser?.name}
                          avatarUrl={currentUser?.avatarUrl}
                          sizeClass="w-8 h-8"
                          textClass="text-label-md"
                        />
                      </div>
                    ) : (
                      <div key={m.id} className="space-y-2.5">
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm flex items-center justify-center shrink-0 mt-0.5">
                            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                              auto_awesome
                            </span>
                          </div>
                          <div className="flex-1 min-w-0 flex flex-col items-start gap-1.5">
                            <div className="w-full px-4 py-3.5 rounded-2xl rounded-tl-sm bg-slate-50/90 border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                              <MarkdownRenderer content={m.text} />
                            </div>
                            <div className="flex flex-wrap items-center gap-3 px-1">
                              <span className="font-label text-[11px] text-light-outline">
                                Campus AI · {m.time}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyReply(m.text)}
                                className="inline-flex items-center gap-1 font-label text-[11px] text-light-on-surface-variant hover:text-blue-600 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[14px]">content_copy</span>
                                <span>Copy</span>
                              </button>
                              <button
                                type="button"
                                disabled={isLoading}
                                onClick={() => handleRegenerate(idx)}
                                className="inline-flex items-center gap-1 font-label text-[11px] text-light-on-surface-variant hover:text-indigo-600 disabled:opacity-40 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[14px]">refresh</span>
                                <span>Regenerate</span>
                              </button>
                              <div className="inline-flex items-center gap-1 ml-1">
                                <button
                                  type="button"
                                  aria-label="Helpful response"
                                  onClick={() =>
                                    setFeedbackByMsg((p) => ({
                                      ...p,
                                      [m.id]: p[m.id] === 'up' ? null : 'up',
                                    }))
                                  }
                                  className={`p-1 rounded transition-colors ${
                                    feedbackByMsg[m.id] === 'up'
                                      ? 'text-emerald-600 bg-emerald-50'
                                      : 'text-light-outline hover:text-light-on-surface'
                                  }`}
                                >
                                  <span className="material-symbols-outlined text-[14px]">thumb_up</span>
                                </button>
                                <button
                                  type="button"
                                  aria-label="Not helpful response"
                                  onClick={() =>
                                    setFeedbackByMsg((p) => ({
                                      ...p,
                                      [m.id]: p[m.id] === 'down' ? null : 'down',
                                    }))
                                  }
                                  className={`p-1 rounded transition-colors ${
                                    feedbackByMsg[m.id] === 'down'
                                      ? 'text-light-error bg-red-50'
                                      : 'text-light-outline hover:text-light-on-surface'
                                  }`}
                                >
                                  <span className="material-symbols-outlined text-[14px]">thumb_down</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Suggested Follow-Ups after latest AI response */}
                        {idx === lastAiMsgIndex && !isLoading && followUpPrompts.length > 0 && (
                          <div className="pl-11 flex flex-wrap items-center gap-2">
                            {followUpPrompts.map((followUp) => (
                              <button
                                key={followUp}
                                type="button"
                                onClick={() => handleSendPrompt(followUp)}
                                className="px-3 py-1.5 rounded-full border border-blue-200/80 bg-blue-50/60 hover:bg-blue-100/70 hover:border-blue-300 text-blue-700 font-label text-label-sm transition-colors inline-flex items-center gap-1"
                              >
                                <span className="material-symbols-outlined text-[14px]">
                                  subdirectory_arrow_right
                                </span>
                                <span>{followUp}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  )}

                  {/* Typing Indicator */}
                  {isLoading && (
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[17px] animate-pulse" aria-hidden="true">
                          auto_awesome
                        </span>
                      </div>
                      <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-slate-50/90 border border-slate-200/80 flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-full bg-blue-600 animate-bounce"
                          style={{ animationDelay: '0ms' }}
                        />
                        <span
                          className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce"
                          style={{ animationDelay: '150ms' }}
                        />
                        <span
                          className="w-2 h-2 rounded-full bg-blue-500 animate-bounce"
                          style={{ animationDelay: '300ms' }}
                        />
                        <span className="font-body text-body-sm text-light-on-surface-variant ml-1.5">
                          Campus AI is thinking...
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}

              {chatError && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-light-error-container text-light-on-error-container border border-light-error/25"
                >
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">error</span>
                    <p className="font-body text-body-sm">{chatError}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {lastFailedPrompt && (
                      <button
                        type="button"
                        onClick={() => handleSendPrompt(lastFailedPrompt)}
                        className="px-3 py-1 rounded-lg bg-light-error text-light-on-error font-label text-label-sm"
                      >
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setChatError('')}
                      aria-label="Dismiss error"
                      className="p-1 rounded-lg hover:bg-light-on-error-container/10"
                    >
                      <span className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Floating Chat Composer */}
          <div className="px-4 sm:px-6 pb-4 pt-2 bg-gradient-to-t from-white via-white to-transparent">
            <div className="max-w-3xl mx-auto">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendPrompt(inputValue);
                }}
                className="flex items-end gap-2 p-2 pl-4 rounded-2xl bg-white border border-light-outline-variant shadow-[0_8px_30px_rgba(15,23,42,0.08)] focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all"
              >
                <label htmlFor="chat-input" className="sr-only">
                  Ask Campus AI Assistant
                </label>
                <textarea
                  ref={textareaRef}
                  id="chat-input"
                  rows={1}
                  disabled={isLoading}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendPrompt(inputValue);
                    }
                  }}
                  placeholder="Ask Campus AI anything about your campus..."
                  className="flex-1 py-2 bg-transparent border-0 font-body text-[14px] text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-0 resize-none max-h-40 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isLoading || !inputValue.trim()}
                  aria-label="Send message"
                  className="h-10 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 font-label text-label-md shrink-0 transition-all shadow-sm"
                >
                  <span className="hidden sm:inline">{isLoading ? 'Thinking...' : 'Send'}</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {isLoading ? 'hourglass_top' : 'arrow_upward'}
                  </span>
                </button>
              </form>
              <p className="text-center font-label text-[11px] text-light-outline mt-2">
                Press <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600">Enter</kbd> to send · <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600">Shift + Enter</kbd> for a new line
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Clear Chat Confirmation */}
      <ConfirmationDialog
        isOpen={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={handleClearChat}
        title="Clear Conversation"
        message="Clear all messages in the current chat session? You can still switch to other saved sessions."
        confirmLabel="Clear Chat"
        variant="danger"
      />

      {/* Delete Conversation Confirmation */}
      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteSession}
        title="Delete Conversation"
        message={`Delete "${deleteTarget?.title || 'this conversation'}"? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
