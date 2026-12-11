import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import { Quiz, QuestionType, PracticeQuizQuestion, DifficultyLevel } from '../../types/lms';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import {
  HelpCircle,
  ArrowLeft,
  PlusCircle,
  Sparkles,
  Edit,
  Trash2,
  ChevronUp,
  ChevronDown,
  CheckCircle2,
  CheckSquare,
  Square,
  Lightbulb,
  X,
  Plus,
} from 'lucide-react';

export const QuizQuestionsPage: React.FC = () => {
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Manual Question Authoring Modal
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<any | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [questionType, setQuestionType] = useState<QuestionType>('MULTIPLE_CHOICE');
  const [marks, setMarks] = useState<number>(5);
  const [qCategory, setQCategory] = useState('');
  const [qDifficulty, setQDifficulty] = useState<DifficultyLevel>('INTERMEDIATE');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [correctAnswers, setCorrectAnswers] = useState<string[]>([]);
  const [explanation, setExplanation] = useState('');
  const [submittingQuestion, setSubmittingQuestion] = useState(false);

  // Reusable Question Bank Import Modal
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [bankLoading, setBankLoading] = useState(false);
  const [bankQuestions, setBankQuestions] = useState<any[]>([]);
  const [selectedBankIds, setSelectedBankIds] = useState<string[]>([]);
  const [bankImporting, setBankImporting] = useState(false);

  // AI Question Generation Modal & Review Workflow
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiCount, setAiCount] = useState<number>(3);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiGeneratedList, setAiGeneratedList] = useState<PracticeQuizQuestion[]>([]);
  const [selectedAiIndices, setSelectedAiIndices] = useState<number[]>([]);
  const [aiImporting, setAiImporting] = useState(false);

  // Delete Question Target
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  const fetchQuiz = useCallback(async () => {
    if (!quizId) return;
    setLoading(true);
    setError(null);

    try {
      const res = await api.get<any>(`/api/v1/quizzes/${quizId}`);
      const q: Quiz = res?.quiz || res?.data?.quiz || res?.data || res;
      setQuiz(q);

      // Extract raw questions
      const rawQuestions: any[] = (q as any).questions || [];
      // Parse answerConfig if available
      const parsed = rawQuestions.map((item) => {
        let conf: any = {};
        if (item.answerConfig) {
          try {
            conf = typeof item.answerConfig === 'string' ? JSON.parse(item.answerConfig) : item.answerConfig;
          } catch {
            // fallback
          }
        }
        return {
          ...item,
          options: conf.options || item.options?.map((o: any) => o.text || o) || [],
          correctAnswers: conf.correctAnswers || [],
          explanation: conf.explanation || '',
        };
      });

      setQuestions(parsed);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch quiz questions.');
    } finally {
      setLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    fetchQuiz();
  }, [fetchQuiz]);

  // Open Question Authoring Modal
  const handleOpenAddQuestion = () => {
    setEditingQuestion(null);
    setQuestionText('');
    setQuestionType('MULTIPLE_CHOICE');
    setMarks(5);
    setQCategory('');
    setQDifficulty('INTERMEDIATE');
    setOptions(['Option A', 'Option B', 'Option C', 'Option D']);
    setCorrectAnswers(['Option A']);
    setExplanation('');
    setQuestionModalOpen(true);
  };

  const handleOpenEditQuestion = (q: any) => {
    setEditingQuestion(q);
    setQuestionText(q.questionText || q.text || '');
    setQuestionType(q.questionType || 'MULTIPLE_CHOICE');
    setMarks(q.marks || 5);
    setQCategory(q.category || '');
    setQDifficulty(q.difficulty || 'INTERMEDIATE');
    const existingOpts = Array.isArray(q.options)
      ? q.options.map((o: any) => (typeof o === 'string' ? o : o.text || ''))
      : ['True', 'False'];
    setOptions(existingOpts.length >= 2 ? existingOpts : ['Option A', 'Option B']);
    setCorrectAnswers(Array.isArray(q.correctAnswers) ? q.correctAnswers : [q.correctAnswers || '']);
    setExplanation(q.explanation || '');
    setQuestionModalOpen(true);
  };

  const handleOpenBankModal = async () => {
    setBankModalOpen(true);
    setBankLoading(true);
    setSelectedBankIds([]);
    try {
      const res = await api.get<any>('/api/v1/instructor/question-bank');
      const list = res?.questions || res?.data?.questions || [];
      setBankQuestions(Array.isArray(list) ? list : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load reusable question bank.');
    } finally {
      setBankLoading(false);
    }
  };

  const handleImportFromBank = async () => {
    if (!quizId || selectedBankIds.length === 0) return;
    setBankImporting(true);
    try {
      await api.post(`/api/v1/quizzes/${quizId}/questions/import`, {
        questionIds: selectedBankIds,
      });
      setBankModalOpen(false);
      setSuccessMsg(`Imported ${selectedBankIds.length} question(s) from your Question Bank.`);
      await fetchQuiz();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to import questions.');
    } finally {
      setBankImporting(false);
    }
  };

  // Option list helpers
  const handleOptionChange = (index: number, val: string) => {
    const updated = [...options];
    const oldVal = updated[index];
    updated[index] = val;
    setOptions(updated);

    // If this option was selected as correct, update it
    if (oldVal !== undefined && correctAnswers.includes(oldVal)) {
      setCorrectAnswers((prev) => prev.map((ans) => (ans === oldVal ? val : ans)));
    }
  };

  const handleAddOption = () => {
    if (options.length < 6) {
      setOptions([...options, `Option ${String.fromCharCode(65 + options.length)}`]);
    }
  };

  const handleRemoveOption = (index: number) => {
    if (options.length > 2) {
      const removed = options[index];
      const updated = options.filter((_, i) => i !== index);
      setOptions(updated);
      if (removed !== undefined) {
        setCorrectAnswers((prev) => prev.filter((a) => a !== removed));
      }
    }
  };

  const toggleCorrectAnswer = (optText: string) => {
    if (questionType === 'MULTIPLE_CHOICE' || questionType === 'MULTIPLE_SELECT') {
      // Toggle in list
      if (correctAnswers.includes(optText)) {
        if (correctAnswers.length > 1) {
          setCorrectAnswers(correctAnswers.filter((a) => a !== optText));
        }
      } else {
        setCorrectAnswers([...correctAnswers, optText]);
      }
    } else {
      // Single choice / True-False
      setCorrectAnswers([optText]);
    }
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionText.trim()) return;

    setSubmittingQuestion(true);
    setError(null);
    setSuccessMsg(null);

    const isTextType = questionType === 'SHORT_ANSWER' || questionType === 'LONG_ANSWER';
    const cleanOptions =
      questionType === 'TRUE_FALSE'
        ? ['True', 'False']
        : isTextType
        ? []
        : options.map((o) => o.trim()).filter(Boolean);

    const payload = {
      questionText: questionText.trim(),
      questionType,
      marks: Number(marks) || 5,
      category: qCategory.trim() || null,
      difficulty: qDifficulty,
      isReusable: true,
      options: cleanOptions,
      correctAnswers: questionType === 'LONG_ANSWER' ? [] : correctAnswers.filter(Boolean),
      explanation: explanation.trim() || undefined,
    };

    try {
      if (editingQuestion) {
        await api.patch(`/api/v1/quizzes/questions/${editingQuestion.id}`, payload);
        setSuccessMsg('Question updated successfully.');
      } else {
        await api.post(`/api/v1/quizzes/${quizId}/questions`, payload);
        setSuccessMsg('Question added successfully.');
      }

      setQuestionModalOpen(false);
      await fetchQuiz();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save question.');
    } finally {
      setSubmittingQuestion(false);
    }
  };

  // Reorder Questions
  const handleReorder = async (direction: 'UP' | 'DOWN', currentIndex: number) => {
    const list = [...questions];
    const targetIndex = direction === 'UP' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= list.length) return;

    const temp = list[currentIndex];
    list[currentIndex] = list[targetIndex];
    list[targetIndex] = temp;

    const payload = {
      questions: list.map((q, idx) => ({
        questionId: q.id,
        ordering: idx + 1,
      })),
    };

    try {
      await api.post(`/api/v1/quizzes/${quizId}/questions/reorder`, payload);
      await fetchQuiz();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to reorder questions.');
    }
  };

  // Delete Question
  const handleDeleteQuestion = async () => {
    if (!deleteTarget) return;
    setDeleteSubmitting(true);
    try {
      await api.delete(`/api/v1/quizzes/questions/${deleteTarget.id}`);
      setSuccessMsg('Question removed from assessment.');
      setDeleteTarget(null);
      await fetchQuiz();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete question.');
    } finally {
      setDeleteSubmitting(false);
    }
  };

  // AI Question Generation & Review Workflow
  const handleOpenAiModal = () => {
    setAiTopic(quiz?.title || '');
    setAiCount(3);
    setAiGeneratedList([]);
    setSelectedAiIndices([]);
    setAiModalOpen(true);
  };

  const handleGenerateAiQuestions = async () => {
    if (!aiTopic.trim()) return;
    setAiGenerating(true);
    setError(null);

    try {
      const res = await api.post<any>('/api/v1/ai/generate-quiz', {
        topic: aiTopic.trim(),
        count: aiCount,
        courseId: quiz?.courseId,
      });

      const list: PracticeQuizQuestion[] =
        res?.questions || res?.data?.questions || res?.data || (Array.isArray(res) ? res : []);
      setAiGeneratedList(list);
      // Select all by default for review
      setSelectedAiIndices(list.map((_, i) => i));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to generate practice questions with AI.');
    } finally {
      setAiGenerating(false);
    }
  };

  const toggleAiSelect = (idx: number) => {
    if (selectedAiIndices.includes(idx)) {
      setSelectedAiIndices(selectedAiIndices.filter((i) => i !== idx));
    } else {
      setSelectedAiIndices([...selectedAiIndices, idx]);
    }
  };

  const handleImportSelectedAiQuestions = async () => {
    if (selectedAiIndices.length === 0) return;
    setAiImporting(true);
    setError(null);

    try {
      const selected = selectedAiIndices.map((idx) => aiGeneratedList[idx]);
      let importedCount = 0;

      for (const item of selected) {
        if (!item) continue;
        await api.post(`/api/v1/quizzes/${quizId}/questions`, {
          questionText: item.questionText,
          questionType: 'MULTIPLE_CHOICE',
          marks: 5,
          options: item.options,
          correctAnswers: [item.correctAnswer],
          explanation: item.explanation,
        });
        importedCount++;
      }

      setSuccessMsg(`Successfully reviewed and imported ${importedCount} AI questions into quiz.`);
      setAiModalOpen(false);
      await fetchQuiz();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to import AI questions.');
    } finally {
      setAiImporting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading assessment questions..." className="py-24" />;
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                if (quiz?.courseId) {
                  navigate(`/instructor/courses/${quiz.courseId}/quizzes`);
                } else {
                  navigate('/instructor/courses');
                }
              }}
              className="gap-1 text-slate-500 hover:text-slate-800 -ml-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Course Quizzes
            </Button>
            <span className="text-slate-300">/</span>
            <span className="text-xs font-semibold text-slate-500 truncate max-w-xs">{quiz?.title}</span>
          </div>

          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Question Bank & Ordering</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Author questions, set answer keys and feedback explanations, sequence questions, or generate questions via AI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleOpenBankModal()}
            className="gap-1.5 text-slate-700"
          >
            Import from Bank
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleOpenAiModal}
            className="gap-1.5 text-purple-700 border-purple-300 hover:bg-purple-50"
          >
            <Sparkles className="w-4 h-4 text-purple-600" />
            Generate with AI
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenAddQuestion}
            className="gap-1.5 bg-purple-600 hover:bg-purple-500 text-white border-none shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            Add Question
          </Button>
        </div>
      </div>

      {successMsg && (
        <Alert variant="success" title="Success">
          {successMsg}
        </Alert>
      )}

      {error && (
        <Alert variant="danger" title="Error">
          {error}
        </Alert>
      )}

      {/* Questions List */}
      {questions.length === 0 ? (
        <EmptyState
          icon={<HelpCircle className="w-10 h-10 text-slate-400" />}
          title="No Questions in Assessment"
          description="Add multiple-choice or true/false questions manually, or use the AI question generator to seed questions."
          actionLabel="Add Question Manually"
          onAction={handleOpenAddQuestion}
        />
      ) : (
        <div className="space-y-4">
          {questions.map((q, idx) => (
            <Card key={q.id} className="overflow-hidden border-slate-200 hover:shadow-sm transition-shadow">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-lg bg-purple-100 text-purple-800 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                      {idx + 1}
                    </span>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" size="sm" className="text-[10px] font-mono">
                          {q.questionType}
                        </Badge>
                        <Badge variant="outline" size="sm" className="text-[10px]">
                          {q.marks || 5} Marks
                        </Badge>
                      </div>

                      <h2 className="text-sm font-bold text-slate-900 leading-snug">
                        {q.questionText || q.text}
                      </h2>
                    </div>
                  </div>

                  {/* Ordering and Action Buttons */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="flex items-center border border-slate-200 rounded-md overflow-hidden bg-white">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleReorder('UP', idx)}
                        className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed"
                        title="Move question up"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === questions.length - 1}
                        onClick={() => handleReorder('DOWN', idx)}
                        className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed border-l border-slate-200"
                        title="Move question down"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleOpenEditQuestion(q)}
                      title="Edit question"
                    >
                      <Edit className="w-3.5 h-3.5 text-slate-500" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setDeleteTarget(q)}
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      title="Delete question"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Question Options */}
                {Array.isArray(q.options) && q.options.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                    {q.options.map((opt: any, optIdx: number) => {
                      const optText = typeof opt === 'string' ? opt : opt.text || '';
                      const isCorrect = q.correctAnswers?.includes(optText);

                      return (
                        <div
                          key={optIdx}
                          className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                            isCorrect
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-white border border-slate-300 flex items-center justify-center text-[10px] font-bold text-slate-600 shrink-0">
                              {String.fromCharCode(65 + optIdx)}
                            </span>
                            <span>{optText}</span>
                          </div>

                          {isCorrect && (
                            <Badge variant="success" size="sm" className="text-[10px] uppercase">
                              Correct Answer
                            </Badge>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Explanation */}
                {q.explanation && (
                  <div className="p-3 bg-purple-50/50 border border-purple-200 rounded-lg text-xs text-purple-900 flex items-start gap-2">
                    <Lightbulb className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Instructor Rationale:</span> {q.explanation}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Question Create/Edit Modal */}
      {questionModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => !submittingQuestion && setQuestionModalOpen(false)}
          title={editingQuestion ? 'Edit Assessment Question' : 'Add Assessment Question'}
          size="lg"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuestionModalOpen(false)}
                disabled={submittingQuestion}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveQuestion}
                disabled={
                  submittingQuestion ||
                  !questionText.trim() ||
                  (questionType !== 'LONG_ANSWER' && correctAnswers.length === 0)
                }
              >
                {submittingQuestion ? 'Saving...' : editingQuestion ? 'Update Question' : 'Add Question'}
              </Button>
            </div>
          }
        >
          <form onSubmit={handleSaveQuestion} className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">Question Type</label>
                <select
                  value={questionType}
                  onChange={(e) => {
                    const newType = e.target.value as QuestionType;
                    setQuestionType(newType);
                    if (newType === 'TRUE_FALSE') {
                      setOptions(['True', 'False']);
                      setCorrectAnswers(['True']);
                    }
                  }}
                  className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-slate-800"
                >
                  <option value="MULTIPLE_CHOICE">Multiple Choice (Single Correct)</option>
                  <option value="MULTIPLE_SELECT">Multiple Select (All That Apply)</option>
                  <option value="TRUE_FALSE">True / False</option>
                  <option value="SHORT_ANSWER">Short Answer</option>
                  <option value="LONG_ANSWER">Long-Form Essay (Manual Grading)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">Question Marks (Points)</label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={marks}
                  onChange={(e) => setMarks(parseInt(e.target.value, 10) || 5)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Topic / Category (Optional)"
                value={qCategory}
                onChange={(e) => setQCategory(e.target.value)}
                placeholder="e.g. Workplace Ethics"
              />
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">Difficulty</label>
                <select
                  value={qDifficulty}
                  onChange={(e) => setQDifficulty(e.target.value as DifficultyLevel)}
                  className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
                >
                  <option value="BEGINNER">BEGINNER</option>
                  <option value="INTERMEDIATE">INTERMEDIATE</option>
                  <option value="ADVANCED">ADVANCED</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                Question Text <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                placeholder="Write the assessment question prompt clearly..."
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                className="w-full p-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-slate-800"
                required
              />
            </div>

            {/* Options / Key Management */}
            {questionType === 'SHORT_ANSWER' ? (
              <Input
                label="Expected Exact Short Answer (Leave empty for manual grading)"
                value={correctAnswers[0] || ''}
                onChange={(e) => setCorrectAnswers(e.target.value ? [e.target.value] : [])}
                placeholder="e.g. STAR method"
              />
            ) : questionType === 'LONG_ANSWER' ? (
              <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3">
                Long-form responses are held for manual trainer review and feedback after submission.
              </p>
            ) : questionType === 'MULTIPLE_CHOICE' || questionType === 'MULTIPLE_SELECT' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700">
                    Question Options & Select Correct Key(s) <span className="text-rose-500">*</span>
                  </label>
                  {options.length < 6 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={handleAddOption}
                      className="text-purple-700 gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Option
                    </Button>
                  )}
                </div>

                <div className="space-y-2">
                  {options.map((opt, i) => {
                    const isCorrect = correctAnswers.includes(opt) && opt.trim() !== '';

                    return (
                      <div key={i} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleCorrectAnswer(opt)}
                          disabled={!opt.trim()}
                          className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-colors shrink-0 ${
                            isCorrect
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white border-slate-300 text-slate-400 hover:border-slate-400'
                          }`}
                          title={isCorrect ? 'Correct Answer (Click to toggle)' : 'Mark as Correct Answer'}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>

                        <Input
                          type="text"
                          value={opt}
                          onChange={(e) => handleOptionChange(i, e.target.value)}
                          placeholder={`Option ${String.fromCharCode(65 + i)}`}
                          className="text-xs"
                          required
                        />

                        {options.length > 2 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveOption(i)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
                            title="Remove option"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  Select Correct True / False Answer
                </label>
                <div className="flex items-center gap-4">
                  {['True', 'False'].map((tf) => (
                    <label key={tf} className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                      <input
                        type="radio"
                        name="tfAnswer"
                        value={tf}
                        checked={correctAnswers.includes(tf)}
                        onChange={() => setCorrectAnswers([tf])}
                        className="text-purple-600 focus:ring-purple-500"
                      />
                      {tf}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Explanation / Rationale */}
            <div className="space-y-1 pt-1">
              <label className="block text-xs font-bold text-slate-700">
                Pedagogical Explanation & Feedback (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="Explain why the correct answer is correct. This is revealed to students after assessment submission..."
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                className="w-full p-2.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-slate-800"
              />
            </div>
          </form>
        </Modal>
      )}

      {/* AI Practice Question Generator & Review Modal */}
      {aiModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => !aiGenerating && !aiImporting && setAiModalOpen(false)}
          title="AI Assessment Question Generator"
          size="xl"
          footer={
            <div className="flex items-center justify-between w-full">
              <span className="text-xs text-slate-500">
                {aiGeneratedList.length > 0 &&
                  `${selectedAiIndices.length} of ${aiGeneratedList.length} question(s) selected for import`}
              </span>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAiModalOpen(false)}
                  disabled={aiGenerating || aiImporting}
                >
                  Cancel
                </Button>

                {aiGeneratedList.length > 0 && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleImportSelectedAiQuestions}
                    disabled={aiImporting || selectedAiIndices.length === 0}
                    className="gap-1.5 bg-purple-600 hover:bg-purple-500 text-white"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {aiImporting ? 'Importing...' : `Add Selected (${selectedAiIndices.length}) to Quiz`}
                  </Button>
                )}
              </div>
            </div>
          }
        >
          <div className="space-y-5 py-2">
            {/* Generator Prompt Box */}
            <div className="p-4 bg-purple-50/70 border border-purple-200 rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-purple-900 font-bold text-xs">
                <Sparkles className="w-4 h-4 text-purple-600" />
                Prompt AI to Draft Assessment Questions
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-3">
                  <Input
                    type="text"
                    placeholder="Enter academic topic or competency (e.g., Workplace Ethics and Email Greetings)"
                    value={aiTopic}
                    onChange={(e) => setAiTopic(e.target.value)}
                    className="text-xs bg-white"
                    disabled={aiGenerating}
                  />
                </div>

                <div>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={handleGenerateAiQuestions}
                    disabled={aiGenerating || !aiTopic.trim()}
                    className="w-full bg-purple-700 hover:bg-purple-600 text-white gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {aiGenerating ? 'Generating...' : 'Generate (3)'}
                  </Button>
                </div>
              </div>
            </div>

            {/* Generated Questions Review Workflow */}
            {aiGenerating && (
              <LoadingSpinner size="md" message="Consulting academic AI model to generate curriculum questions..." className="py-12" />
            )}

            {!aiGenerating && aiGeneratedList.length > 0 && (
              <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-xs font-bold text-slate-800">
                    Review Generated Questions & Select for Assessment
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedAiIndices(aiGeneratedList.map((_, i) => i))}
                      className="text-[11px] text-purple-700 hover:underline font-semibold"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedAiIndices([])}
                      className="text-[11px] text-slate-500 hover:underline"
                    >
                      Deselect All
                    </button>
                  </div>
                </div>

                {aiGeneratedList.map((item, idx) => {
                  const isSelected = selectedAiIndices.includes(idx);

                  return (
                    <div
                      key={idx}
                      onClick={() => toggleAiSelect(idx)}
                      className={`p-4 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'border-purple-500 bg-purple-50/30 ring-1 ring-purple-500/20'
                          : 'border-slate-200 hover:border-slate-300 bg-white opacity-60'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 text-purple-600 shrink-0">
                          {isSelected ? (
                            <CheckSquare className="w-5 h-5 text-purple-600" />
                          ) : (
                            <Square className="w-5 h-5 text-slate-400" />
                          )}
                        </div>

                        <div className="space-y-2 w-full">
                          <p className="text-xs font-bold text-slate-900 leading-snug">
                            {idx + 1}. {item.questionText}
                          </p>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            {item.options.map((opt, oIdx) => {
                              const isCorrect = opt === item.correctAnswer;
                              return (
                                <div
                                  key={oIdx}
                                  className={`p-2 rounded-lg border flex items-center justify-between text-[11px] ${
                                    isCorrect
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold'
                                      : 'bg-white border-slate-200 text-slate-700'
                                  }`}
                                >
                                  <span>{opt}</span>
                                  {isCorrect && (
                                    <span className="text-[10px] text-emerald-700 uppercase font-mono">
                                      Key
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {item.explanation && (
                            <p className="text-[11px] text-slate-500 italic bg-white p-2 rounded-lg border border-slate-100">
                              <span className="font-semibold text-purple-800 not-italic">Rationale:</span> {item.explanation}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Delete Question Confirmation Modal */}
      {deleteTarget && (
        <Modal
          isOpen={true}
          onClose={() => !deleteSubmitting && setDeleteTarget(null)}
          title="Delete Assessment Question"
          size="sm"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteSubmitting}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleDeleteQuestion}
                disabled={deleteSubmitting}
              >
                {deleteSubmitting ? 'Deleting...' : 'Delete Question'}
              </Button>
            </div>
          }
        >
          <p className="text-xs text-slate-600 py-2 leading-relaxed">
            Are you sure you want to remove this question from the assessment? Existing student attempts already evaluated will keep their recorded scores.
          </p>
        </Modal>
      )}

      {/* Import from Reusable Question Bank Modal */}
      {bankModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => !bankImporting && setBankModalOpen(false)}
          title="Import Reusable Questions from Question Bank"
          size="lg"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button variant="outline" size="sm" onClick={() => setBankModalOpen(false)} disabled={bankImporting}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleImportFromBank()}
                disabled={bankImporting || selectedBankIds.length === 0}
              >
                {bankImporting ? 'Importing...' : `Import Selected (${selectedBankIds.length})`}
              </Button>
            </div>
          }
        >
          <div className="space-y-3 max-h-[60vh] overflow-y-auto py-2">
            {bankLoading ? (
              <LoadingSpinner size="md" message="Loading question bank..." className="py-8" />
            ) : bankQuestions.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">
                No reusable questions found in your courses yet.
              </p>
            ) : (
              bankQuestions.map((bq) => {
                const checked = selectedBankIds.includes(bq.id);
                return (
                  <label
                    key={bq.id}
                    className={`p-3 rounded-lg border flex items-start gap-3 cursor-pointer text-xs ${
                      checked ? 'border-purple-500 bg-purple-50/60' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedBankIds((prev) =>
                          prev.includes(bq.id) ? prev.filter((id) => id !== bq.id) : [...prev, bq.id]
                        )
                      }
                      className="mt-0.5 rounded border-slate-300 text-purple-600"
                    />
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" size="sm" className="text-[10px]">{bq.questionType}</Badge>
                        {bq.category && <Badge variant="info" size="sm" className="text-[10px]">{bq.category}</Badge>}
                        <Badge variant="outline" size="sm" className="text-[10px]">{bq.difficulty}</Badge>
                        <span className="text-slate-400">{bq.marks} pts</span>
                      </div>
                      <p className="font-semibold text-slate-900">{bq.questionText}</p>
                      <p className="text-[11px] text-slate-500">From: {bq.courseTitle} — {bq.quizTitle}</p>
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};
