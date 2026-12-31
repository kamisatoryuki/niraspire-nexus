import React from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Globe, Layers, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { ROLE_LABELS } from '../lib/permissions';
import { formatLocaleDate } from '../lib/i18n';
import { Button } from './ui';

export function AuthGate() {
  const {
    mode,
    user,
    t,
    language,
    setLanguage,
    pendingInvite,
    acceptPendingInvitation,
    dismissPendingInvitation,
    signInGoogle,
    logout,
    enterDemoPreview,
  } = useNexus();

  const isInviteReview = mode === 'invite_review' && Boolean(pendingInvite);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="flex items-center justify-between gap-8 px-6 md:px-10 py-4 border-b border-[#E2E8F0] bg-white">
        <span className="font-display font-semibold text-base tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
          {t.brand.name}
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'id' : 'en')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] rounded-md border border-[#E2E8F0] bg-white"
            aria-label={t.common.language}
          >
            <Globe className="w-3.5 h-3.5" />
            {language === 'en' ? 'EN / ID' : 'ID / EN'}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 border border-[#E2E8F0] rounded-lg overflow-hidden bg-white shadow-xs items-stretch">
          {/* Left Navy Identity Panel */}
          <div className="lg:col-span-5 bg-[#0F172A] text-white p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#94A3B8] tracking-wide">{t.brand.org}</p>
              <h1 className="font-display text-2xl font-semibold tracking-tight mt-2 text-balance">
                {t.auth.title}
              </h1>
              <p className="text-sm text-[#CBD5E1] mt-3 leading-relaxed">{t.brand.tagline}</p>
            </div>

            <div className="space-y-4 mt-10 pt-6 border-t border-[#1E293B]">
              <div className="flex items-start gap-3">
                <Layers className="w-4 h-4 text-[#60A5FA] mt-0.5 shrink-0" />
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  12 unified studio modules sharing canonical clients, projects, docs, and audit logs.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-[#60A5FA] mt-0.5 shrink-0" />
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Organization-scoped Firestore security rules with 8-role RBAC and append-only finance.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Lock className="w-4 h-4 text-[#60A5FA] mt-0.5 shrink-0" />
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Server-side Gemini orchestration with human approval governance.
                </p>
              </div>
            </div>
          </div>

          {/* Right Auth / Invitation Review Panel */}
          <div className="lg:col-span-7 p-8 flex flex-col justify-center">
            {isInviteReview && pendingInvite ? (
              <div>
                <div className="flex items-center gap-2 text-[#0F172A]">
                  <UserPlus className="w-5 h-5 text-[#2563EB]" />
                  <h2 className="font-display text-lg font-semibold">Review Organization Invitation</h2>
                </div>
                <p className="text-sm text-[#64748B] mt-2 leading-relaxed">
                  Signed in as <span className="font-mono text-[#0F172A]">{user?.email || 'unknown'}</span>{' '}
                  {user?.emailVerified ? '(verified email)' : '(email not verified)'}. Confirm the invitation details before joining.
                </p>

                <dl className="mt-5 p-4 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] space-y-2 text-xs">
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#64748B]">Organization ID</dt>
                    <dd className="font-mono text-[#0F172A] break-all">{pendingInvite.orgId}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#64748B]">Invitation ID</dt>
                    <dd className="font-mono text-[#0F172A] break-all">{pendingInvite.inviteId}</dd>
                  </div>
                  {pendingInvite.invitation && (
                    <>
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#64748B]">Invited Email</dt>
                        <dd className="font-mono text-[#0F172A]">{pendingInvite.invitation.email}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#64748B]">Assigned Role</dt>
                        <dd className="font-medium text-[#0F172A]">
                          {ROLE_LABELS[pendingInvite.invitation.role]?.[language] || pendingInvite.invitation.role}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#64748B]">Status</dt>
                        <dd className="font-medium text-[#0F172A] capitalize">{pendingInvite.invitation.status}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#64748B]">Expires</dt>
                        <dd className="font-mono text-[#0F172A] tabular-nums">
                          {formatLocaleDate(pendingInvite.invitation.expiresAt, language)}
                        </dd>
                      </div>
                    </>
                  )}
                </dl>

                {pendingInvite.loading ? (
                  <p className="mt-4 text-xs text-[#64748B]">Verifying invitation with Firestore security rules...</p>
                ) : pendingInvite.valid ? (
                  <div className="mt-4 flex items-start gap-2.5 p-3 rounded-md border border-[#BBF7D0] bg-[#F0FDF4] text-xs text-[#166534]">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                    <p>
                      Invitation verified for your email address. Accepting atomically creates your active membership and records an activity log entry.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 flex items-start gap-2.5 p-3 rounded-md border border-[#FECACA] bg-[#FEF2F2] text-xs text-[#991B1B]">
                    <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                    <p>{pendingInvite.error || 'This invitation is not eligible for acceptance.'}</p>
                  </div>
                )}

                <div className="mt-6 flex flex-col gap-2.5">
                  <Button
                    variant="primary"
                    onClick={acceptPendingInvitation}
                    disabled={pendingInvite.loading || pendingInvite.accepting || !pendingInvite.valid}
                    className="w-full py-2.5"
                  >
                    {pendingInvite.accepting ? 'Accepting invitation...' : 'Accept Invitation'}
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={logout} className="flex-1">
                      Sign out / Switch account
                    </Button>
                    <Button variant="ghost" size="sm" onClick={dismissPendingInvitation} className="flex-1">
                      Dismiss invitation
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {pendingInvite && (
                  <div className="mb-5 p-3.5 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] text-xs text-[#1E3A8A]">
                    <p className="font-semibold flex items-center gap-1.5">
                      <UserPlus className="w-4 h-4" />
                      Organization invitation detected
                    </p>
                    <p className="mt-1 leading-relaxed">
                      You opened an invitation link for organization{' '}
                      <span className="font-mono font-medium">{pendingInvite.orgId}</span>. Sign in with the invited Google
                      account to verify and accept access. Private workspace records remain hidden until you accept.
                    </p>
                  </div>
                )}

                <h2 className="font-display text-lg font-semibold text-[#0F172A]">{t.auth.subtitle}</h2>
                <p className="text-sm text-[#64748B] mt-2 leading-relaxed">{t.auth.googleHint}</p>

                <div className="mt-6 space-y-3">
                  <Button variant="primary" onClick={signInGoogle} className="w-full py-2.5">
                    {t.common.signInGoogle}
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                  <p className="text-xs text-[#64748B] leading-relaxed">{t.auth.emailNotice}</p>
                </div>

                {!pendingInvite && (
                  <div className="mt-8 pt-6 border-t border-[#E2E8F0]">
                    <h3 className="text-sm font-display font-semibold text-[#0F172A]">{t.auth.demoOptionTitle}</h3>
                    <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{t.auth.demoOptionDesc}</p>
                    <Button variant="secondary" onClick={enterDemoPreview} className="mt-4 w-full py-2.5">
                      {t.common.enterDemoPreview}
                    </Button>
                  </div>
                )}

                {pendingInvite && (
                  <div className="mt-6 pt-4 border-t border-[#E2E8F0]">
                    <Button variant="ghost" size="sm" onClick={dismissPendingInvitation}>
                      Ignore invitation link and return to normal sign-in
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
