import React, { useState, useRef } from 'react';
import { Quiz, QuizStore } from '../types';
import { DEFAULT_FINAL_ROUNDS, loadQuizStore, sanitizeQuiz, saveQuizStore } from '../data/defaultQuizzes';
import { IconArrowLeft, IconCheck, IconPlus, IconTrash } from './Icons';
import { parseOfflineQaText } from '../utils/questionGenerator';

interface EditorViewProps {
  onBack: () => void;
}

const LETTERS = ['A', 'B', 'C', 'D'];
const plural = new Intl.PluralRules('en');
const pluralQuestion = (n: number) => `${n} ${plural.select(n) === 'one' ? 'question' : 'questions'}`;

export const EditorView: React.FC<EditorViewProps> = ({ onBack }) => {
  const [store, setStore] = useState<QuizStore>(() => loadQuizStore());
  const [selectedId, setSelectedId] = useState<string | null>(
    () => store.activeQuizId || store.quizzes[0]?.id || null
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const [activeTab, setActiveTab] = useState<'questions' | 'final' | 'import'>('questions');
  const [genNotes, setGenNotes] = useState('');
  const [genError, setGenError] = useState('');

  const selectedQuiz = store.quizzes.find((q) => q.id === selectedId) || null;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2200);
  };

  const commitStore = (next: QuizStore, toast?: string) => {
    setStore(next);
    saveQuizStore(next);
    if (toast) showToast(toast);
  };

  const updateSelected = (updater: (q: Quiz) => Quiz) => {
    if (!selectedQuiz) return;
    const next: QuizStore = {
      ...store,
      quizzes: store.quizzes.map((q) => (q.id === selectedQuiz.id ? updater(q) : q))
    };
    setStore(next);
  };

  const appendGeneratedQuestions = (newQuestions: Quiz['questions']) => {
    if (!selectedQuiz) return;
    const next: QuizStore = {
      ...store,
      quizzes: store.quizzes.map((q) =>
        q.id === selectedQuiz.id ? { ...q, questions: [...q.questions, ...newQuestions] } : q
      )
    };
    commitStore(next, `Added ${pluralQuestion(newQuestions.length)}!`);
    setGenError('');
  };

  const handleImportOfflineQa = () => {
    setGenError('');
    if (!genNotes.trim()) {
      setGenError('Paste your formatted Q&A text first.');
      return;
    }
    try {
      const parsed = parseOfflineQaText(genNotes);
      appendGeneratedQuestions(parsed);
      setGenNotes('');
    } catch (err: any) {
      setGenError(err?.message || 'Could not parse Q&A text.');
    }
  };

  const createNewQuiz = () => {
    const newQuiz: Quiz = {
      id: 'quiz-' + Date.now(),
      title: 'New Trivia Quiz',
      description: '',
      questions: [
        {
          id: 'q-' + Date.now(),
          prompt: 'Sample Question 1?',
          options: ['Choice A', 'Choice B', 'Choice C', 'Choice D'],
          correctIndex: 0,
          timeLimit: 20
        }
      ]
    };
    const next: QuizStore = { ...store, quizzes: [...store.quizzes, newQuiz] };
    setSelectedId(newQuiz.id);
    commitStore(next, 'New quiz created!');
  };

  const deleteCurrentQuiz = () => {
    if (!selectedQuiz || store.quizzes.length <= 1) return;
    if (!window.confirm(`Delete "${selectedQuiz.title}"?`)) return;
    const remaining = store.quizzes.filter((q) => q.id !== selectedQuiz.id);
    const nextActive = store.activeQuizId === selectedQuiz.id ? remaining[0]?.id || null : store.activeQuizId;
    setSelectedId(remaining[0]?.id || null);
    commitStore({ activeQuizId: nextActive, quizzes: remaining }, 'Quiz deleted');
  };

  const exportQuiz = () => {
    if (!selectedQuiz) return;
    const blob = new Blob([JSON.stringify(selectedQuiz, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedQuiz.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateTag = new Date().toISOString().slice(0, 10);
    a.download = `last-scholar-backup-${dateTag}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Full backup (.json) downloaded!');
  };

  const importQuiz = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result));
        if (raw && Array.isArray(raw.quizzes) && raw.quizzes.length > 0) {
          const importedQuizzes = raw.quizzes
            .map((q: any, i: number) => sanitizeQuiz(q, i))
            .filter((q: Quiz | null): q is Quiz => q !== null);
          if (importedQuizzes.length === 0) {
            showToast('Invalid backup JSON: no valid quizzes found.');
            return;
          }
          const byId = new Map(store.quizzes.map((q) => [q.id, q]));
          for (const q of importedQuizzes) {
            byId.set(q.id, q);
          }
          const merged = Array.from(byId.values());
          const nextActive =
            typeof raw.activeQuizId === 'string' && byId.has(raw.activeQuizId)
              ? raw.activeQuizId
              : store.activeQuizId;
          const next: QuizStore = { activeQuizId: nextActive, quizzes: merged };
          setSelectedId(importedQuizzes[0].id);
          commitStore(next, `Restored ${importedQuizzes.length} quiz${importedQuizzes.length === 1 ? '' : 'zes'} from backup!`);
          return;
        }
        const candidate: any = Array.isArray(raw)
          ? { title: file.name.replace(/\.json$/i, ''), questions: raw }
          : raw;
        const sanitized = sanitizeQuiz(candidate);
        if (!sanitized) {
          showToast('Invalid quiz JSON: needs a questions array.');
          return;
        }
        sanitized.id = 'quiz-' + Date.now();
        const next: QuizStore = { ...store, quizzes: [...store.quizzes, sanitized] };
        setSelectedId(sanitized.id);
        commitStore(next, `Imported "${sanitized.title}"!`);
      } catch {
        showToast('Could not read JSON file.');
      } finally {
        inputEl.value = '';
      }
    };
    reader.readAsText(file);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <header className="app-header" style={{ position: 'sticky', top: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-secondary btn-sm" onClick={onBack}>
            <IconArrowLeft size={14} /> Back
          </button>
          <h1 style={{ margin: 0, fontSize: '1.1rem', letterSpacing: '-0.02em' }}>Question Editor</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
            Import .json
            <input type="file" accept=".json" style={{ display: 'none' }} onChange={importQuiz} />
          </label>
          {selectedQuiz && (
            <button className="btn btn-secondary btn-sm" onClick={exportQuiz}>
              Export .json
            </button>
          )}
          <button className="btn btn-secondary btn-sm" onClick={exportBackup} title="Download full backup of all quizzes">
            Backup All .json
          </button>
          <button
            className="btn btn-gold btn-sm"
            disabled={!selectedQuiz || selectedQuiz.id === store.activeQuizId}
            onClick={() => selectedQuiz && commitStore({ ...store, activeQuizId: selectedQuiz.id }, 'Set as active game quiz!')}
          >
            <IconCheck size={14} /> {selectedQuiz?.id === store.activeQuizId ? 'Active' : 'Set Active'}
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => commitStore(store, 'Quiz saved!')}>
            Save
          </button>
        </div>
      </header>

      <div className="editor-layout">
        <aside
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            padding: 18,
            position: 'sticky',
            top: 84,
            maxHeight: 'calc(100dvh - 108px)',
            overflowY: 'auto'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>My Quizzes</h2>
            <button className="btn btn-primary" style={{ padding: '7px 12px', fontSize: '0.85rem' }} onClick={createNewQuiz}>
              <IconPlus size={14} /> New
            </button>
          </div>
          {store.quizzes.map((q) => {
            const isSel = q.id === selectedId;
            const isAct = q.id === store.activeQuizId;
            return (
              <div
                key={q.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedId(q.id)}
                style={{
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  border: isSel ? '1px solid var(--gold)' : '1px solid transparent',
                  cursor: 'pointer',
                  marginBottom: 8,
                  background: isSel ? 'rgba(245, 158, 11, 0.1)' : 'var(--bg-elevated)',
                  transition: 'border-color 150ms var(--ease-out), background-color 150ms ease'
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: 4 }}>{q.title}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  <span className="tabular">{pluralQuestion(q.questions.length)}</span>
                  {isAct && <span className="badge badge-gold">Active</span>}
                </div>
              </div>
            );
          })}
        </aside>

        <main style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
          {!selectedQuiz ? (
            <div style={{ background: 'var(--bg-surface)', borderRadius: 'var(--radius-lg)', padding: 24 }}>
              Create a new quiz on the left to get started.
            </div>
          ) : (
            <>
              <div
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '20px 22px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10, flexWrap: 'wrap' }}>
                  <span className={`badge ${selectedQuiz.id === store.activeQuizId ? 'badge-gold' : 'badge-alive'}`}>
                    {selectedQuiz.id === store.activeQuizId ? 'Active Quiz' : 'Saved Draft'}
                  </span>
                  {store.quizzes.length > 1 && (
                    <button className="btn btn-ghost btn-sm" style={{ color: 'var(--crimson-bright)' }} onClick={deleteCurrentQuiz}>
                      <IconTrash size={14} /> Delete Quiz
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 700 }}>QUIZ TITLE</label>
                    <input
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-strong)',
                        color: 'var(--text-primary)'
                      }}
                      value={selectedQuiz.title}
                      onChange={(e) => updateSelected((q) => ({ ...q, title: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 700 }}>DESCRIPTION (OPTIONAL)</label>
                    <input
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-strong)',
                        color: 'var(--text-primary)'
                      }}
                      value={selectedQuiz.description || ''}
                      onChange={(e) => updateSelected((q) => ({ ...q, description: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              <div className="tab-bar" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'questions'}
                  className={`tab-btn${activeTab === 'questions' ? ' active' : ''}`}
                  onClick={() => setActiveTab('questions')}
                >
                  First Round ({selectedQuiz.questions.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'final'}
                  className={`tab-btn${activeTab === 'final' ? ' active' : ''}`}
                  onClick={() => setActiveTab('final')}
                >
                  Final Escape ({selectedQuiz.finalRounds?.length || 4})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'import'}
                  className={`tab-btn${activeTab === 'import' ? ' active' : ''}`}
                  onClick={() => setActiveTab('import')}
                >
                  Import / Export
                </button>
              </div>

              {activeTab === 'import' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-lg)',
                      padding: 20,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 12
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: '0.95rem' }}>JSON Quiz &amp; Full Backup Files</strong>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                        All quizzes are saved locally in your browser. Export or import a `.json` quiz or full backup so your data is never lost.
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <label className="btn btn-gold btn-sm" style={{ cursor: 'pointer' }}>
                        Import .json
                        <input type="file" accept=".json" style={{ display: 'none' }} onChange={importQuiz} />
                      </label>
                      <button className="btn btn-secondary btn-sm" onClick={exportQuiz}>
                        Export Quiz .json
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={exportBackup}>
                        Export Full Backup .json
                      </button>
                    </div>
                  </div>

                  <div
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-lg)',
                      padding: 20,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10
                    }}
                  >
                    <div>
                      <strong style={{ color: 'var(--gold-bright)', fontSize: '0.95rem' }}>
                        Paste Q&A Text (Offline)
                      </strong>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                        Separate each question with a blank line: Question, A) B) C) D), Answer: B, and optional Explanation:.
                      </div>
                    </div>

                    <textarea
                      rows={6}
                      placeholder={`1. Which gas do plants absorb?\nA) Oxygen\nB) Carbon Dioxide\nC) Nitrogen\nD) Helium\nAnswer: B\nExplanation: Plants absorb CO2 during photosynthesis.`}
                      value={genNotes}
                      onChange={(e) => setGenNotes(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-strong)',
                        color: 'var(--text-primary)',
                        resize: 'vertical',
                        fontFamily: 'inherit'
                      }}
                    />

                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <button className="btn btn-gold btn-sm" onClick={handleImportOfflineQa}>
                        Import Questions
                      </button>
                    </div>

                    {genError && (
                      <div style={{ color: 'var(--crimson-bright)', fontSize: '0.85rem', fontWeight: 600 }}>
                        {genError}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'questions' && selectedQuiz.questions.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    flexWrap: 'wrap',
                    padding: '10px 14px',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-md)'
                  }}
                >
                  <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)', marginRight: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Jump:
                  </span>
                  {selectedQuiz.questions.map((item, jIdx) => (
                    <button
                      key={item.id}
                      type="button"
                      className="btn btn-secondary btn-sm tabular"
                      style={{ minHeight: 28, padding: '3px 9px', fontSize: '0.76rem' }}
                      onClick={() => {
                        document.getElementById(`editor-q-${jIdx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                    >
                      Q{jIdx + 1}
                    </button>
                  ))}
                </div>
              )}

              {activeTab === 'questions' && selectedQuiz.questions.map((q, qIdx) => (
                <div
                  key={q.id}
                  id={`editor-q-${qIdx}`}
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-md)',
                    padding: '18px 20px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    scrollMarginTop: 88
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                    <strong className="tabular">Question {qIdx + 1}</strong>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <select
                        value={q.timeLimit || 20}
                        onChange={(e) =>
                          updateSelected((qz) => ({
                            ...qz,
                            questions: qz.questions.map((item, idx) =>
                              idx === qIdx ? { ...item, timeLimit: Number(e.target.value) } : item
                            )
                          }))
                        }
                        style={{
                          padding: '6px 10px',
                          borderRadius: 'var(--radius-sm)',
                          background: 'var(--bg-elevated)',
                          border: '1px solid var(--border-strong)',
                          color: 'var(--text-primary)'
                        }}
                      >
                        {[10, 15, 20, 30].map((t) => (
                          <option key={t} value={t}>
                            {t}s timer
                          </option>
                        ))}
                      </select>
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '6px 10px' }}
                        disabled={qIdx === 0}
                        onClick={() =>
                          updateSelected((qz) => {
                            const arr = [...qz.questions];
                            [arr[qIdx - 1], arr[qIdx]] = [arr[qIdx], arr[qIdx - 1]];
                            return { ...qz, questions: arr };
                          })
                        }
                      >
                        ↑
                      </button>
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '6px 10px' }}
                        disabled={qIdx === selectedQuiz.questions.length - 1}
                        onClick={() =>
                          updateSelected((qz) => {
                            const arr = [...qz.questions];
                            [arr[qIdx + 1], arr[qIdx]] = [arr[qIdx], arr[qIdx + 1]];
                            return { ...qz, questions: arr };
                          })
                        }
                      >
                        ↓
                      </button>
                      <button
                        className="btn btn-ghost"
                        style={{ color: 'var(--crimson-bright)', padding: '6px 10px' }}
                        onClick={() =>
                          updateSelected((qz) => ({
                            ...qz,
                            questions: qz.questions.filter((_, idx) => idx !== qIdx)
                          }))
                        }
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  <input
                    placeholder="Enter your trivia question..."
                    value={q.prompt}
                    onChange={(e) =>
                      updateSelected((qz) => ({
                        ...qz,
                        questions: qz.questions.map((item, idx) =>
                          idx === qIdx ? { ...item, prompt: e.target.value } : item
                        )
                      }))
                    }
                    style={{
                      width: '100%',
                      padding: '11px 14px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-strong)',
                      color: 'var(--text-primary)'
                    }}
                  />

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                    {q.options.map((opt, oIdx) => (
                      <div
                        key={oIdx}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          background: q.correctIndex === oIdx ? 'var(--emerald-dim)' : 'var(--bg-elevated)',
                          border: q.correctIndex === oIdx ? '1px solid var(--emerald)' : '1px solid var(--border-subtle)',
                          borderRadius: 'var(--radius-sm)',
                          padding: '6px 10px',
                          transition: 'border-color 150ms ease, background-color 150ms ease'
                        }}
                      >
                        <input
                          type="radio"
                          name={`correct-${qIdx}`}
                          checked={q.correctIndex === oIdx}
                          onChange={() =>
                            updateSelected((qz) => ({
                              ...qz,
                              questions: qz.questions.map((item, idx) =>
                                idx === qIdx ? { ...item, correctIndex: oIdx } : item
                              )
                            }))
                          }
                          title="Mark as correct answer"
                        />
                        <strong style={{ color: 'var(--gold-bright)' }}>{LETTERS[oIdx]}</strong>
                        <input
                          type="text"
                          placeholder={`Option ${LETTERS[oIdx]}`}
                          value={opt}
                          onChange={(e) =>
                            updateSelected((qz) => ({
                              ...qz,
                              questions: qz.questions.map((item, idx) => {
                                if (idx !== qIdx) return item;
                                const opts = [...item.options] as [string, string, string, string];
                                opts[oIdx] = e.target.value;
                                return { ...item, options: opts };
                              })
                            }))
                          }
                          style={{
                            flex: 1,
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--text-primary)',
                            padding: 4,
                            outline: 'none'
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <div>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 700, display: 'block', marginBottom: 4 }}>
                      REVIEW EXPLANATION (SHOWN AFTER ANSWER REVEAL — OPTIONAL)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Explain why the answer is right so students learn from mistakes..."
                      value={q.explanation || ''}
                      onChange={(e) =>
                        updateSelected((qz) => ({
                          ...qz,
                          questions: qz.questions.map((item, idx) =>
                            idx === qIdx ? { ...item, explanation: e.target.value } : item
                          )
                        }))
                      }
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-primary)',
                        resize: 'vertical',
                        fontFamily: 'inherit'
                      }}
                    />
                  </div>
                </div>
              ))}

              {activeTab === 'questions' && (
                <button
                  className="btn btn-secondary"
                  style={{ padding: 14, borderStyle: 'dashed' }}
                  onClick={() =>
                    updateSelected((qz) => ({
                      ...qz,
                      questions: [
                        ...qz.questions,
                        {
                          id: 'q-' + Date.now(),
                          prompt: '',
                          options: ['', '', '', ''],
                          correctIndex: 0,
                          timeLimit: 20
                        }
                      ]
                    }))
                  }
                >
                  + Add New Question
                </button>
              )}

              {activeTab === 'final' && (
              <div
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '20px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong style={{ fontSize: '1rem', color: 'var(--gold-bright)' }}>
                      Final Escape Rounds (2 Truths & 1 Lie)
                    </strong>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                      Students tap ALL true statements to sprint to the Exit. Leave empty to use the 4 default rounds.
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {selectedQuiz.finalRounds && selectedQuiz.finalRounds.length > 0 && (
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => updateSelected((qz) => ({ ...qz, finalRounds: undefined }))}
                      >
                        Reset to Default
                      </button>
                    )}
                    <button
                      className="btn btn-gold btn-sm"
                      onClick={() =>
                        updateSelected((qz) => ({
                          ...qz,
                          finalRounds: [
                            ...(qz.finalRounds?.length ? qz.finalRounds : DEFAULT_FINAL_ROUNDS.map((fr) => ({
                              prompt: fr.prompt,
                              statements: fr.statements.map((s) => ({ ...s }))
                            }))),
                            {
                              prompt: 'Tap ALL statements that are TRUE:',
                              statements: [
                                { text: '', isTrue: true },
                                { text: '', isTrue: false },
                                { text: '', isTrue: true }
                              ]
                            }
                          ]
                        }))
                      }
                    >
                      + Add Final Round
                    </button>
                  </div>
                </div>

                {(!selectedQuiz.finalRounds || selectedQuiz.finalRounds.length === 0) ? (
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    Currently using the {DEFAULT_FINAL_ROUNDS.length} built-in Final Escape rounds. Click <strong>+ Add Final Round</strong> to customize them for this quiz.
                  </div>
                ) : (
                  selectedQuiz.finalRounds.map((fr, frIdx) => (
                    <div
                      key={frIdx}
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-md)',
                        padding: 14,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                        <strong className="tabular" style={{ fontSize: '0.9rem' }}>Final Round {frIdx + 1}</strong>
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--crimson-bright)' }}
                          onClick={() =>
                            updateSelected((qz) => ({
                              ...qz,
                              finalRounds: (qz.finalRounds || []).filter((_, idx) => idx !== frIdx)
                            }))
                          }
                        >
                          Remove
                        </button>
                      </div>
                      <input
                        placeholder="Prompt (e.g., Tap ALL statements that are TRUE:)"
                        value={fr.prompt}
                        onChange={(e) =>
                          updateSelected((qz) => ({
                            ...qz,
                            finalRounds: (qz.finalRounds || []).map((item, idx) =>
                              idx === frIdx ? { ...item, prompt: e.target.value } : item
                            )
                          }))
                        }
                        style={{
                          width: '100%',
                          padding: '9px 12px',
                          borderRadius: 'var(--radius-sm)',
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-strong)',
                          color: 'var(--text-primary)'
                        }}
                      />
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {fr.statements.map((st, sIdx) => (
                          <div key={sIdx} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <button
                              type="button"
                              className={`btn btn-sm ${st.isTrue ? 'btn-gold' : 'btn-secondary'}`}
                              style={{
                                minWidth: 68,
                                background: st.isTrue ? 'var(--emerald-dim)' : 'var(--crimson-dim)',
                                color: st.isTrue ? 'var(--emerald)' : 'var(--crimson-bright)',
                                border: `1px solid ${st.isTrue ? 'var(--emerald)' : 'var(--crimson)'}`
                              }}
                              onClick={() =>
                                updateSelected((qz) => ({
                                  ...qz,
                                  finalRounds: (qz.finalRounds || []).map((item, idx) =>
                                    idx === frIdx
                                      ? {
                                          ...item,
                                          statements: item.statements.map((s, si) =>
                                            si === sIdx ? { ...s, isTrue: !s.isTrue } : s
                                          )
                                        }
                                      : item
                                  )
                                }))
                              }
                            >
                              {st.isTrue ? 'TRUE' : 'LIE'}
                            </button>
                            <input
                              placeholder={`Statement ${sIdx + 1}`}
                              value={st.text}
                              onChange={(e) =>
                                updateSelected((qz) => ({
                                  ...qz,
                                  finalRounds: (qz.finalRounds || []).map((item, idx) =>
                                    idx === frIdx
                                      ? {
                                          ...item,
                                          statements: item.statements.map((s, si) =>
                                            si === sIdx ? { ...s, text: e.target.value } : s
                                          )
                                        }
                                      : item
                                  )
                                }))
                              }
                              style={{
                                flex: 1,
                                padding: '8px 12px',
                                borderRadius: 'var(--radius-sm)',
                                background: 'var(--bg-surface)',
                                border: '1px solid var(--border-subtle)',
                                color: 'var(--text-primary)'
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
              )}
            </>
          )}
        </main>
      </div>

      <div className={`toast ${toastMsg ? 'show' : ''}`} role="status" aria-live="polite">
        {toastMsg || ''}
      </div>
    </div>
  );
};
