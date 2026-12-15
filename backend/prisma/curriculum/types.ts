import { AssessmentType, LessonActivityType, QuestionType } from '@prisma/client';

export interface SubtopicLessonSpec {
  title: string;
  description: string;
  learningObjectives: string[];
  activityType: LessonActivityType;
  durationMinutes: number;
  content: string;
  resource?: {
    title: string;
    url: string;
  };
}

export interface ModuleCurriculumSpec {
  ordering: number;
  title: string;
  description: string;
  learningObjectives: string[];
  estimatedDurationMinutes: number;
  lessons: [SubtopicLessonSpec, SubtopicLessonSpec];
}

export interface QuizQuestionSpec {
  questionText: string;
  questionType: QuestionType;
  options: string[];
  correctAnswers: string[];
  explanation: string;
  marks: number;
}

export interface CourseQuizSpec {
  title: string;
  instructions: string;
  timeLimitMinutes: number;
  maxAttempts: number;
  passingPercentage: number;
  assessmentType: AssessmentType;
  moduleOrdering?: number;
  questions: QuizQuestionSpec[];
}

export interface PracticalAssignmentSpec {
  title: string;
  instructions: string;
  maxScore: number;
  moduleOrdering?: number;
}

export interface CompleteCourseCurriculumSpec {
  examCode: string;
  assessmentApproach: string;
  competencyCodes: string[];
  modules: [
    ModuleCurriculumSpec,
    ModuleCurriculumSpec,
    ModuleCurriculumSpec,
    ModuleCurriculumSpec,
    ModuleCurriculumSpec,
    ModuleCurriculumSpec
  ];
  quizzes: [CourseQuizSpec, CourseQuizSpec];
  assignment: PracticalAssignmentSpec;
}
