import React, { useState } from 'react';
import { CheckCircle2, Circle, Loader2, Sparkles } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { Button, PageHeader, StatusText, Surface } from '../components/ui';

export function LearningCenterModule() {
  const { mode, t, state, getAuthHeaders, toggleLessonComplete, recordQuizAttempt, pushToast } = useNexus();
  const [selectedId, setSelectedId] = useState(state.learningPaths[0]?.id || '');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [exerciseLoading, setExerciseLoading] = useState(false);
  const [exerciseText, setExerciseText] = useState('');

  const active = state.learningPaths.find((lp) => lp.id === selectedId) || state.learningPaths[0];
  const doneCount = active ? active.lessons.filter((l) => l.completed).length : 0;
  const pct = active && active.lessons.length ? Math.round((doneCount / active.lessons.length) * 100) : 0;

  const handleSubmitQuiz = () => {
    if (!active) return;
    let score = 0;
    for (const q of active.quiz) {
      if (answers[q.id] === q.correctIndex) score += 1;
    }
    recordQuizAttempt(active.id, score, active.quiz.length);
  };

  const handleGenerateExercise = async () => {
    if (!active || exerciseLoading) return;
    setExerciseLoading(true);
    setExerciseText('');
    try {
      if (mode !== 'cloud') {
        pushToast('Protected AI endpoints require signing in with a verified Firebase account.', 'error');
        return;
      }
      const headers = await getAuthHeaders();
      const res = await fetch('/api/ai/utility', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          organizationId: state.organization.id,
          task: 'learning_exercise',
          input: `${active.title} (${active.category}): ${active.description}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || 'Could not generate exercise.', 'error');
        return;
      }
      setExerciseText(data.output || '');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Network error.', 'error');
    } finally {
      setExerciseLoading(false);
    }
  };

  return (
    <div>
      <PageHeader title={t.nav.modules.learning.title} description={t.nav.modules.learning.desc} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-2.5">
          {state.learningPaths.map((lp) => {
            const done = lp.lessons.filter((l) => l.completed).length;
            const isSel = active?.id === lp.id;
            return (
              <button
                key={lp.id}
                type="button"
                onClick={() => {
                  setSelectedId(lp.id);
                  setAnswers({});
                  setExerciseText('');
                }}
                className={`w-full text-left p-4 rounded-lg border transition-colors ${
                  isSel ? 'bg-[#0F172A] text-white border-[#0F172A]' : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]'
                }`}
              >
                <p className={`text-xs ${isSel ? 'text-[#94A3B8]' : 'text-[#64748B]'}`}>{lp.category}</p>
                <p className="text-sm font-display font-semibold mt-1">{lp.title}</p>
                <p className={`text-xs mt-2 tabular-nums ${isSel ? 'text-[#CBD5E1]' : 'text-[#64748B]'}`}>
                  {done}/{lp.lessons.length} {t.learning.lessons.toLowerCase()}
                </p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 space-y-5">
          {active && (
            <>
              <Surface
                title={active.title}
                subtitle={`${active.category} · ${pct}% ${t.learning.completion}`}
                action={
                  <Button variant="secondary" size="sm" onClick={handleGenerateExercise} disabled={exerciseLoading}>
                    {exerciseLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    {t.learning.generateExerciseAI}
                  </Button>
                }
              >
                <div className="w-full h-2 bg-[#F1F5F9] rounded-full overflow-hidden mb-5">
                  <div className="h-full bg-[#2563EB] transition-all" style={{ width: `${pct}%` }} />
                </div>

                <div className="space-y-4">
                  {active.lessons.map((les) => (
                    <div key={les.id} className="border border-[#E2E8F0] rounded-lg p-4">
                      <button
                        type="button"
                        onClick={() => toggleLessonComplete(active.id, les.id)}
                        className="w-full flex items-center justify-between gap-2 text-left"
                      >
                        <span className="flex items-center gap-2 font-medium text-sm text-[#0F172A]">
                          {les.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
                          ) : (
                            <Circle className="w-4 h-4 text-[#94A3B8]" />
                          )}
                          {les.title}
                        </span>
                        <span className="text-xs text-[#64748B] tabular-nums">{les.durationMin} min</span>
                      </button>
                      <p className="text-xs text-[#475569] mt-2 leading-relaxed pl-6">{les.content}</p>
                    </div>
                  ))}
                </div>
              </Surface>

              {exerciseText && (
                <Surface title="Practice Exercise (AI Generated)">
                  <p className="text-sm text-[#334155] whitespace-pre-wrap leading-relaxed">{exerciseText}</p>
                </Surface>
              )}

              <Surface title={t.learning.quiz}>
                <div className="space-y-5">
                  {active.quiz.map((q) => (
                    <div key={q.id} className="space-y-2">
                      <p className="text-sm font-medium text-[#0F172A]">{q.question}</p>
                      <div className="space-y-1.5">
                        {q.options.map((opt, idx) => (
                          <label key={opt} className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                            <input
                              type="radio"
                              name={q.id}
                              checked={answers[q.id] === idx}
                              onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-3 border-t border-[#E2E8F0]">
                    <Button variant="primary" size="sm" onClick={handleSubmitQuiz}>
                      {t.learning.submitQuiz}
                    </Button>
                    {active.quizAttempts.length > 0 && (
                      <StatusText tone="positive">
                        Latest attempt: {active.quizAttempts[0].score}/{active.quizAttempts[0].total}
                      </StatusText>
                    )}
                  </div>
                </div>
              </Surface>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
