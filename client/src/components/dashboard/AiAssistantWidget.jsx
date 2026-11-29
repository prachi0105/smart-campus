import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import StatusBadge from '../common/StatusBadge';

const INITIAL_MESSAGES = [
  {
    id: 1,
    sender: 'Admin',
    text: 'How many laptops are available in CSE?',
  },
  {
    id: 2,
    sender: 'AI',
    text: 'There are 25 available laptops in the CSE department.',
  },
];

function buildAssistantReply(query) {
  const lower = query.toLowerCase();
  if (lower.includes('repair') || lower.includes('maint')) {
    return 'There are 35 assets under maintenance, including 2 high-priority tickets (MNT-409 in CSE and MNT-406 in IT Cell).';
  }
  if (lower.includes('notice') || lower.includes('event')) {
    return '3 notices are currently active: End-Semester Lab Asset Audit (Urgent), Annual Tech Symposium 2026, and Campus Wi-Fi Firmware Upgrade.';
  }
  if (lower.includes('damage')) {
    return 'There are 15 damaged assets recorded (1.2% of total inventory). You can inspect or retire them in Asset Inventory.';
  }
  if (lower.includes('user')) {
    return '850 campus users are registered across Super Admin, Department Admin, Faculty, and Student roles (+18 this term).';
  }
  return 'Currently 780 of 1,250 campus assets are available, 420 are assigned, and 35 active maintenance tickets exist across departments.';
}

/**
 * Compact AI Campus Assistant widget embedded in the Super Admin Dashboard.
 */
export default function AiAssistantWidget() {
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [prompt, setPrompt] = useState('');
  const threadRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = (text) => {
    const clean = text.trim();
    if (!clean) return;
    const adminMsg = { id: Date.now(), sender: 'Admin', text: clean };
    const aiMsg = {
      id: Date.now() + 1,
      sender: 'AI',
      text: buildAssistantReply(clean),
    };
    setMessages((prev) => [...prev, adminMsg, aiMsg]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    sendMessage(prompt);
    setPrompt('');
  };

  return (
    <article className="xl:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant/90 rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200 ease-out flex flex-col justify-between gap-4">
      <header className="flex items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
        <button
          type="button"
          onClick={() => navigate('/ai-assistant')}
          className="flex items-center gap-2.5 text-left group"
          title="Open full Campus AI Assistant"
        >
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-light-on-primary shadow-md shadow-blue-600/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
              smart_toy
            </span>
          </div>
          <div>
            <h3 className="font-title text-title-md text-light-on-surface group-hover:text-light-primary transition-colors">
              AI Campus Assistant
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Instant inventory &amp; notice queries
            </p>
          </div>
        </button>
        <StatusBadge label="Online" tone="success" />
      </header>

      {/* Conversation Thread */}
      <div
        ref={threadRef}
        className="flex-1 flex flex-col gap-3 overflow-y-auto max-h-64 p-3 rounded-lg bg-light-surface-container-low/70 border border-light-outline-variant/60"
      >
        {messages.map((msg) =>
          msg.sender === 'Admin' ? (
            <div key={msg.id} className="flex flex-col items-end gap-1">
              <span className="font-label text-label-sm text-light-outline">Admin</span>
              <div className="px-3.5 py-2.5 rounded-xl rounded-tr-sm bg-gradient-to-r from-blue-600 to-indigo-600 text-light-on-primary max-w-[90%] shadow-sm">
                <p className="font-body text-body-sm text-balance">{msg.text}</p>
              </div>
            </div>
          ) : (
            <div key={msg.id} className="flex flex-col items-start gap-1">
              <span className="font-label text-label-sm text-light-primary">AI Assistant</span>
              <div className="px-3.5 py-2.5 rounded-xl rounded-tl-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface max-w-[95%] shadow-xs">
                <p className="font-body text-body-sm">{msg.text}</p>
              </div>
            </div>
          )
        )}
      </div>

      {/* Quick Suggestions & Compact Prompt Input */}
      <div className="pt-2 border-t border-light-outline-variant flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {['Pending repairs?', 'Active notices?', 'Asset summary?'].map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => sendMessage(chip)}
              className="px-2.5 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary hover:bg-light-primary-container/40 hover:text-light-primary transition-colors duration-state-change ease-state-change"
            >
              <span className="font-label text-label-sm">{chip}</span>
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            aria-label="Ask AI Campus Assistant"
            placeholder="Ask about assets, labs, or notices..."
            className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body text-light-on-surface placeholder:text-light-outline focus:outline-none focus:bg-light-surface-container-lowest focus:ring-2 focus:ring-light-primary/30 focus:border-light-primary"
          />
          <button
            type="submit"
            aria-label="Send query"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-light-on-primary shadow-sm hover:shadow-md transition-all duration-state-change ease-state-change shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              send
            </span>
          </button>
        </form>
      </div>
    </article>
  );
}
