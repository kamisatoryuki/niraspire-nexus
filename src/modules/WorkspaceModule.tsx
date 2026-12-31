import React, { useState } from 'react';
import { Hash, Plus, Send } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { formatLocaleDate } from '../lib/i18n';
import { Button, Input, Modal, PageHeader, cn } from '../components/ui';

export function WorkspaceModule() {
  const { t, language, state, addConversation, sendMessage } = useNexus();
  const [selectedConvId, setSelectedConvId] = useState(state.conversations[0]?.id || '');
  const [draft, setDraft] = useState('');
  const [chanOpen, setChanOpen] = useState(false);
  const [chanName, setChanName] = useState('');

  const activeConv = state.conversations.find((c) => c.id === selectedConvId) || state.conversations[0];
  const threadMessages = activeConv ? state.messages.filter((m) => m.conversationId === activeConv.id) : [];

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !draft.trim()) return;
    sendMessage(activeConv.id, draft);
    setDraft('');
  };

  return (
    <div>
      <PageHeader
        title={t.nav.modules.workspace.title}
        description={t.nav.modules.workspace.desc}
        actions={
          <Button variant="primary" size="sm" onClick={() => setChanOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            {t.workspace.newChannel}
          </Button>
        }
      />

      <div className="bg-white border border-[#E2E8F0] rounded-lg grid grid-cols-1 md:grid-cols-12 min-h-[520px] overflow-hidden">
        {/* Channels Sidebar */}
        <div className="md:col-span-3 border-b md:border-b-0 md:border-r border-[#E2E8F0] p-3 bg-[#F8FAFC]">
          <p className="text-[11px] font-medium text-[#64748B] px-2 mb-2">{t.workspace.channels}</p>
          <div className="space-y-0.5">
            {state.conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => setSelectedConvId(conv.id)}
                className={cn(
                  'w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-xs font-medium transition-colors text-left',
                  activeConv?.id === conv.id
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:bg-[#E2E8F0]/60'
                )}
              >
                <Hash className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{conv.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Thread Area */}
        <div className="md:col-span-9 flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
            <h2 className="text-sm font-display font-semibold text-[#0F172A]">
              #{activeConv?.name || 'general'}
            </h2>
            <span className="text-xs text-[#64748B]">{t.workspace.realtimeSync}</span>
          </div>

          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[420px]">
            {threadMessages.length === 0 ? (
              <p className="text-xs text-[#64748B] py-8 text-center">No messages in this channel yet.</p>
            ) : (
              threadMessages.map((msg) => (
                <div key={msg.id} className="space-y-0.5">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-semibold text-[#0F172A]">{msg.senderName}</span>
                    <span className="text-[11px] text-[#94A3B8] tabular-nums">
                      {formatLocaleDate(msg.createdAt, language)}
                    </span>
                    <span className="text-[11px] text-[#64748B]">· {t.workspace.delivered}</span>
                  </div>
                  <p className="text-sm text-[#334155] leading-relaxed">{msg.body}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSend} className="p-4 border-t border-[#E2E8F0] flex items-center gap-2.5">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t.workspace.messagePlaceholder}
              className="flex-1 rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB]"
            />
            <Button type="submit" variant="primary" size="md" disabled={!draft.trim()}>
              <Send className="w-4 h-4" />
              {t.workspace.send}
            </Button>
          </form>
        </div>
      </div>

      <Modal open={chanOpen} onOpenChange={setChanOpen} title={t.workspace.newChannel}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!chanName.trim()) return;
            addConversation(chanName.trim(), 'global');
            setChanName('');
            setChanOpen(false);
          }}
        >
          <Input label="Channel Name" value={chanName} onChange={(e) => setChanName(e.target.value)} placeholder="product-design" required />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setChanOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" variant="primary">{t.common.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
