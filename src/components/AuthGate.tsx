import React from 'react';
import { ArrowRight, Globe, Layers, Lock, ShieldCheck } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { Button } from './ui';

export function AuthGate() {
  const { t, language, setLanguage, signInGoogle, enterDemoPreview } = useNexus();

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

          {/* Right Auth Actions Panel */}
          <div className="lg:col-span-7 p-8 flex flex-col justify-center">
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">{t.auth.subtitle}</h2>
            <p className="text-sm text-[#64748B] mt-2 leading-relaxed">{t.auth.googleHint}</p>

            <div className="mt-6 space-y-3">
              <Button variant="primary" onClick={signInGoogle} className="w-full py-2.5">
                {t.common.signInGoogle}
                <ArrowRight className="w-4 h-4" />
              </Button>
              <p className="text-xs text-[#64748B] leading-relaxed">{t.auth.emailNotice}</p>
            </div>

            <div className="mt-8 pt-6 border-t border-[#E2E8F0]">
              <h3 className="text-sm font-display font-semibold text-[#0F172A]">{t.auth.demoOptionTitle}</h3>
              <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{t.auth.demoOptionDesc}</p>
              <Button variant="secondary" onClick={enterDemoPreview} className="mt-4 w-full py-2.5">
                {t.common.enterDemoPreview}
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
