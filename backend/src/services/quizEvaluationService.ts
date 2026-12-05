import { Question, QuestionType } from '@prisma/client';

export interface AnswerConfigPayload {
  options?: string[];
  correctAnswers: string[];
  explanation?: string;
  allowPartial?: boolean;
}

export interface EvaluatedAnswerRecord {
  attemptId: string;
  questionId: string;
  submittedAnswer: string;
  awardedMarks: number;
  feedback: string;
}

export interface QuizEvaluationResult {
  totalAwardedMarks: number;
  totalPossibleMarks: number;
  roundedPercentage: number;
  isPassed: boolean;
  requiresManualGrading: boolean;
  evaluatedAnswersData: EvaluatedAnswerRecord[];
}

/**
 * Pure Domain Service for Question Selection, Sanitization, and Server-Side Assessment Evaluation.
 */
export const quizEvaluationService = {
  selectQuestionsForAttempt<T extends { id: string }>(
    questions: T[],
    randomizeQuestions?: boolean,
    questionDrawCount?: number | null
  ): T[] {
    const pool = [...questions];
    if (randomizeQuestions) {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = pool[i]!;
        pool[i] = pool[j]!;
        pool[j] = tmp;
      }
    }
    if (questionDrawCount && questionDrawCount > 0 && questionDrawCount < pool.length) {
      return pool.slice(0, questionDrawCount);
    }
    return pool;
  },

  sanitizeQuestionsForStudent(questions: Question[]) {
    return questions.map((q) => {
      let options: string[] = [];
      try {
        const cfg = JSON.parse(q.answerConfig);
        options = cfg.options || [];
      } catch {
        // ignore invalid JSON config
      }

      return {
        id: q.id,
        questionType: q.questionType,
        questionText: q.questionText,
        marks: q.marks,
        ordering: q.ordering,
        category: (q as any).category ?? null,
        difficulty: (q as any).difficulty ?? 'INTERMEDIATE',
        options,
      };
    });
  },

  evaluateObjectiveAttempt(params: {
    attemptId: string;
    questions: Question[];
    answersMap: Map<string, unknown>;
    isLate: boolean;
    passingPercentage?: number;
  }): QuizEvaluationResult {
    const { attemptId, questions, answersMap, isLate, passingPercentage = 70 } = params;
    let totalAwardedMarks = 0.0;
    let totalPossibleMarks = 0.0;
    let requiresManualGrading = false;
    const evaluatedAnswersData: EvaluatedAnswerRecord[] = [];

    for (const question of questions) {
      totalPossibleMarks += question.marks;
      const submitted = answersMap.get(question.id);

      let parsedConfig: AnswerConfigPayload = { correctAnswers: [] };
      try {
        parsedConfig = JSON.parse(question.answerConfig);
      } catch {
        // ignore malformed config
      }

      const correctSet = new Set(
        (parsedConfig.correctAnswers || [])
          .map((ans) => String(ans).trim().toLowerCase())
          .filter(Boolean)
      );

      const isSubjective =
        question.questionType === QuestionType.LONG_ANSWER ||
        (question.questionType === QuestionType.SHORT_ANSWER && correctSet.size === 0);

      if (isSubjective && !isLate) {
        requiresManualGrading = true;
        evaluatedAnswersData.push({
          attemptId,
          questionId: question.id,
          submittedAnswer: JSON.stringify(submitted ?? ''),
          awardedMarks: 0,
          feedback: 'Pending manual trainer evaluation.',
        });
        continue;
      }

      const optionsList = (parsedConfig.options || []).map((opt) =>
        typeof opt === 'object' && opt !== null
          ? String((opt as any).text ?? (opt as any).id ?? '')
          : String(opt)
      );

      const resolveToNormalized = (val: unknown): string => {
        if (val === undefined || val === null) return '';
        const str = String(val).trim().toLowerCase();
        const num = Number(val);
        if (!isNaN(num) && Number.isInteger(num) && num >= 0 && num < optionsList.length) {
          const optAtIdx = optionsList[num];
          if (optAtIdx) {
            return optAtIdx.trim().toLowerCase();
          }
        }
        return str;
      };

      let awardedMarks = 0;
      let isCorrect = false;

      if (submitted !== undefined && submitted !== null && !isLate) {
        if (Array.isArray(submitted)) {
          const submittedSet = new Set(submitted.map((s) => resolveToNormalized(s)));

          if (parsedConfig.allowPartial && correctSet.size > 0) {
            let correctCount = 0;
            let incorrectCount = 0;

            for (const item of submittedSet) {
              if (correctSet.has(item)) {
                correctCount++;
              } else {
                incorrectCount++;
              }
            }

            const netCorrect = Math.max(0, correctCount - incorrectCount);
            const fraction = netCorrect / correctSet.size;
            awardedMarks = Math.round(fraction * question.marks * 100) / 100;
            isCorrect = awardedMarks === question.marks;
          } else if (
            submittedSet.size === correctSet.size &&
            [...submittedSet].every((s) => correctSet.has(s))
          ) {
            isCorrect = true;
            awardedMarks = question.marks;
          }
        } else {
          const normalized = resolveToNormalized(submitted);
          if (correctSet.has(normalized)) {
            isCorrect = true;
            awardedMarks = question.marks;
          }
        }
      }

      if (isLate) {
        awardedMarks = 0;
      }

      totalAwardedMarks += awardedMarks;

      const explanation = parsedConfig.explanation;
      const feedback = isLate
        ? 'Attempt timed out. (0 marks).'
        : isCorrect
        ? `Correct (+${awardedMarks} marks).${explanation ? ` Explanation: ${explanation}` : ''}`
        : awardedMarks > 0
        ? `Partially correct (+${awardedMarks}/${question.marks} marks).${explanation ? ` Explanation: ${explanation}` : ''}`
        : `Incorrect (0 marks).${explanation ? ` Correct answer explanation: ${explanation}` : ''}`;

      evaluatedAnswersData.push({
        attemptId,
        questionId: question.id,
        submittedAnswer: JSON.stringify(submitted ?? ''),
        awardedMarks,
        feedback,
      });
    }

    const scorePercentage =
      totalPossibleMarks > 0 ? (totalAwardedMarks / totalPossibleMarks) * 100 : 0;
    const roundedPercentage = Math.round(scorePercentage * 10) / 10;
    const isPassed = !isLate && !requiresManualGrading && roundedPercentage >= passingPercentage;

    return {
      totalAwardedMarks,
      totalPossibleMarks,
      roundedPercentage,
      isPassed,
      requiresManualGrading,
      evaluatedAnswersData,
    };
  },
};
