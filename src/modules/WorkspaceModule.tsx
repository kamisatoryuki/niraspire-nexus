import React, { useState } from 'react';
import { Hash, Plus, Send } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { formatLocaleDate } from '../lib/i18n';
import { Button, Input, Modal, PageHeader, cn } from '../components/ui';

export function WorkspaceModule() {
  const {
    mode,
    t,
    language,
    state,
    activeConversationId,
    setActiveConversationId,
    addConversation,
    sendMessage,
  } = useNexus();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [chanOpen, setChanOpen] = useState(false);
  const [chanName, setChanName] = useState('');

  const activeConv =
    state.conversations.find((c) => c.id === activeConversationId) || state.conversations[0];
  const threadMessages = activeConv
    ? state.messages.filter((m) => m.conversationId === activeConv.id)
    : [];

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !draft.trim() || sending) return;
    setSending(true);
    try {
      const res = await sendMessage(activeConv.id, draft);
      if (res.ok) setDraft('');
    } finally {
      setSending(false);
    }
  };

  const renderDeliveryLabel = (status?: 'sending' | 'persisted' | 'failed') => {
    if (status === 'sending') return 'Sending…';
    if (status === 'failed') return 'Failed to save';
    return mode === 'cloud' ? 'Synced' : 'Preview only';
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
          {state.conversations.length === 0 ? (
            <p className="text-xs text-[#64748B] px-2 py-2">No channels yet. Create one to start collaborating.</p>
          ) : (
            <div className="space-y-0.5">
              {state.conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setActiveConversationId(conv.id)}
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
          )}
        </div>

        {/* Thread Area */}
        <div className="md:col-span-9 flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
            <h2 className="text-sm font-display font-semibold text-[#0F172A]">
              #{activeConv?.name || 'no-channel'}
            </h2>
            <span className="text-xs text-[#64748B]">
              {mode === 'cloud' ? 'Live Firestore sync' : 'Demo preview (local)'}
            </span>
          </div>

          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[420px]">
            {!activeConv ? (
              <p className="text-xs text-[#64748B] py-8 text-center">Create a channel first to persist messages.</p>
            ) : threadMessages.length === 0 ? (
              <p className="text-xs text-[#64748B] py-8 text-center">No messages in this channel yet.</p>
            ) : (
              threadMessages.map((msg) => (
                <div key={msg.id} className="space-y-0.5">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-semibold text-[#0F172A]">{msg.senderName}</span>
                    <span className="text-[11px] text-[#94A3B8] tabular-nums">
                      {formatLocaleDate(msg.createdAt, language)}
                    </span>
                    <span
                      className={cn(
                        'text-[11px]',
                        msg.deliveryStatus === 'failed'
                          ? 'text-[#DC2626]'
                          : msg.deliveryStatus === 'sending'
                          ? 'text-[#D97706]'
                          : 'text-[#64748B]'
                      )}
                    >
                      · {renderDeliveryLabel(msg.deliveryStatus)}
                    </span>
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
              disabled={!activeConv || sending}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={activeConv ? t.workspace.messagePlaceholder : 'Create a channel first…'}
              className="flex-1 rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] disabled:bg-[#F8FAFC]"
            />
            <Button type="submit" variant="primary" size="md" disabled={!activeConv || !draft.trim() || sending}>
              <Send className="w-4 h-4" />
              {sending ? 'Sending…' : t.workspace.send}
            </Button>
          </form>
        </div>
      </div>

      <Modal open={chanOpen} onOpenChange={setChanOpen} title={t.workspace.newChannel}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!chanName.trim()) return;
            const res = await addConversation(chanName.trim(), 'global');
            if (res.ok) {
              setChanName('');
              setChanOpen(false);
            }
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
