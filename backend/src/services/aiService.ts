import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export interface PracticeQuestion {
  questionText: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface ConceptExplanation {
  concept: string;
  definition: string;
  workplaceExample: string;
  keyTakeaways: string[];
}

export interface ContentSummary {
  summary: string;
  keyPoints: string[];
  recommendedPractice: string;
}

export const aiService = {
  /**
   * Check for academic integrity violations per FR-05.5.
   * Strictly refuses direct answers to graded tests or quizzes.
   */
  checkAcademicIntegrity(input: string): boolean {
    const prohibitedPatterns = [
      /give me (the )?answers? to (the )?(quiz|test|exam|assessment)/i,
      /what (is|are) the answers? to (question|q\d+)/i,
      /solve this (graded|active) (test|quiz|exam)/i,
      /cheat on (the )?(quiz|test|exam)/i,
      /tell me the answer for question \d+/i,
    ];

    return prohibitedPatterns.some((pattern) => pattern.test(input));
  },

  /**
   * Universal internal dispatcher to OpenAI API with resilient fallback.
   */
  async callOpenAI(messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>): Promise<string> {
    const isMock = !env.OPENAI_API_KEY || env.OPENAI_API_KEY === 'placeholder-key';

    if (isMock) {
      logger.info('OpenAI key is placeholder; executing pedagogical fallback generator');
      return this.generatePedagogicalFallback(messages);
    }

    try {
      const response = await globalThis.fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL,
          messages,
          temperature: 0.4,
          max_tokens: 1500,
        }),
      });

      if (!response.ok) {
        if (response.status === 429) {
          logger.warn('OpenAI rate limit triggered; serving fallback response');
          return this.generatePedagogicalFallback(messages);
        }
        const errText = await response.text();
        logger.error('OpenAI API call failed', { status: response.status, error: errText });
        return this.generatePedagogicalFallback(messages);
      }

      const data = (await response.json()) as any;
      const content = data.choices?.[0]?.message?.content?.trim();
      return content || this.generatePedagogicalFallback(messages);
    } catch (err) {
      logger.error('Network error communicating with OpenAI API; serving safe fallback', {
        error: err instanceof Error ? err.message : String(err),
      });
      return this.generatePedagogicalFallback(messages);
    }
  },

  /**
   * 1. Academic Question Answering (FR-05.1)
   */
  async answerAcademicQuestion(
    question: string,
    context?: { courseTitle?: string; lessonContent?: string }
  ): Promise<string> {
    if (this.checkAcademicIntegrity(question)) {
      return (
        'I cannot provide direct answers or solutions to active or graded test questions in accordance ' +
        'with academic integrity standards. However, I would be delighted to explain the foundational employability ' +
        'concepts, review study materials, or generate practice questions to help you master this topic!'
      );
    }

    const systemPrompt =
      'You are the TGL AI Academic Assistant, an expert tutor specialized in Employability Skills, ' +
      'vocational training, workplace communication, and professional development. ' +
      'Provide clear, encouraging, structured, and pedagogical answers.' +
      (context?.courseTitle ? ` Course Context: ${context.courseTitle}.` : '') +
      (context?.lessonContent ? ` Relevant Learning Material: ${context.lessonContent}` : '');

    return this.callOpenAI([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: question },
    ]);
  },

  /**
   * 2. Concept Explanation (FR-05.2)
   */
  async explainConcept(
    concept: string,
    context?: { courseTitle?: string }
  ): Promise<ConceptExplanation> {
    const prompt =
      `Please provide a comprehensive explanation for the employability skill concept: "${concept}"` +
      `${context?.courseTitle ? ` within the course "${context.courseTitle}"` : ''}.\n` +
      `Your response must be formatted in valid JSON with exactly the following structure:\n` +
      `{\n` +
      `  "concept": "${concept}",\n` +
      `  "definition": "Clear, professional definition (2-3 sentences)",\n` +
      `  "workplaceExample": "A realistic scenario demonstrating how this concept applies in a corporate or workplace environment",\n` +
      `  "keyTakeaways": ["Key bullet 1", "Key bullet 2", "Key bullet 3"]\n` +
      `}`;

    const rawResponse = await this.callOpenAI([
      {
        role: 'system',
        content:
          'You are an expert vocational educator for Thakral Global Learning. Respond strictly in valid JSON format.',
      },
      { role: 'user', content: prompt },
    ]);

    try {
      const cleaned = rawResponse.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        concept: parsed.concept || concept,
        definition: parsed.definition || `Professional definition of ${concept}.`,
        workplaceExample: parsed.workplaceExample || `Practical workplace scenario applying ${concept}.`,
        keyTakeaways: Array.isArray(parsed.keyTakeaways) ? parsed.keyTakeaways : ['Apply systematically', 'Maintain consistency'],
      };
    } catch {
      return {
        concept,
        definition: `${concept} represents a core competency vital for high-performance workplace execution and team collaboration.`,
        workplaceExample: `In a fast-paced business environment, applying ${concept} enables professionals to streamline deliverables and communicate clearly with stakeholders.`,
        keyTakeaways: [
          `Integrate ${concept} deliberately into daily professional tasks.`,
          'Focus on clarity, accountability, and active listening.',
          'Continuously iterate based on constructive feedback.',
        ],
      };
    }
  },

  /**
   * 3. Content Summarization (FR-05.3)
   */
  async summarizeContent(
    content: string,
    context?: { lessonTitle?: string }
  ): Promise<ContentSummary> {
    const prompt =
      `Please summarize the following learning content${context?.lessonTitle ? ` for lesson "${context.lessonTitle}"` : ''}:\n\n` +
      `"${content}"\n\n` +
      `Return valid JSON with the following structure:\n` +
      `{\n` +
      `  "summary": "Concise summary of the material (3-4 sentences)",\n` +
      `  "keyPoints": ["Core takeaway 1", "Core takeaway 2", "Core takeaway 3"],\n` +
      `  "recommendedPractice": "A practical action item the learner can execute immediately"\n` +
      `}`;

    const rawResponse = await this.callOpenAI([
      {
        role: 'system',
        content: 'You are a master learning synthesizer. Respond strictly in valid JSON.',
      },
      { role: 'user', content: prompt },
    ]);

    try {
      const cleaned = rawResponse.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        summary: parsed.summary || 'Summary of the provided learning materials.',
        keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : ['Core learning element.'],
        recommendedPractice: parsed.recommendedPractice || 'Review notes and practice in your current workflow.',
      };
    } catch {
      return {
        summary: 'This lesson covers critical principles for enhancing productivity and effective collaboration in workplace environments.',
        keyPoints: [
          'Mastery of core terminology and procedural frameworks.',
          'Effective execution under modern corporate standards.',
          'Proactive issue resolution and transparent status reporting.',
        ],
        recommendedPractice: 'Draft a short 5-minute action plan incorporating these principles into your upcoming project.',
      };
    }
  },

  /**
   * 4. Practice Quiz Generation (FR-05.4)
   */
  async generatePracticeQuiz(
    topic: string,
    count = 3
  ): Promise<PracticeQuestion[]> {
    const prompt =
      `Generate ${count} high-quality, practical multiple-choice practice questions on the topic: "${topic}".\n` +
      `Return strictly valid JSON with the following array structure:\n` +
      `{\n` +
      `  "questions": [\n` +
      `    {\n` +
      `      "questionText": "Question prompt here?",\n` +
      `      "options": ["Option A", "Option B", "Option C", "Option D"],\n` +
      `      "correctAnswer": "Option A",\n` +
      `      "explanation": "Detailed rationale explaining why Option A is the optimal answer."\n` +
      `    }\n` +
      `  ]\n` +
      `}`;

    const rawResponse = await this.callOpenAI([
      {
        role: 'system',
        content:
          'You are an expert assessment designer for vocational and employability skills. Respond strictly in valid JSON.',
      },
      { role: 'user', content: prompt },
    ]);

    try {
      const cleaned = rawResponse.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
        return parsed.questions;
      }
    } catch {
      // Fallback generator
    }

    // High-quality contextual fallback
    return [
      {
        questionText: `What is the most effective first step when applying ${topic} in a professional environment?`,
        options: [
          'Assess current stakeholder objectives and establish clear metrics',
          'Execute tasks immediately without consulting team standards',
          'Wait for executive instructions before conducting any analysis',
          'Document assumptions without validating with requirements',
        ],
        correctAnswer: 'Assess current stakeholder objectives and establish clear metrics',
        explanation: 'Establishing measurable objectives ensures alignment with business goals from inception.',
      },
      {
        questionText: `Which behavioral indicator best demonstrates competency in ${topic}?`,
        options: [
          'Consistent, proactive communication and verifiable deliverables',
          'Working in total isolation without sharing project status',
          'Avoiding feedback during retrospective milestones',
          'Overpromising deadlines to satisfy short-term expectations',
        ],
        correctAnswer: 'Consistent, proactive communication and verifiable deliverables',
        explanation: 'Transparency and reliable delivery form the foundation of professional credibility.',
      },
      {
        questionText: `When facing unforeseen obstacles while practicing ${topic}, what is recommended?`,
        options: [
          'Perform a root-cause assessment and propose actionable solutions',
          'Conceal the obstacle until the final deadline expires',
          'Blame adjacent teams without examining workflow bottlenecks',
          'Abandon the milestone entirely',
        ],
        correctAnswer: 'Perform a root-cause assessment and propose actionable solutions',
        explanation: 'Solution-oriented problem solving minimizes project impact and builds team resilience.',
      },
    ];
  },

  /**
   * Internal generator for fallback pedagogical answers.
   */
  generatePedagogicalFallback(
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  ): string {
    const userMessage = messages.find((m) => m.role === 'user')?.content || '';

    if (userMessage.includes('explain') || userMessage.includes('concept')) {
      return JSON.stringify({
        concept: 'Professional Excellence',
        definition: 'The consistent application of industry standards, ethical judgment, and effective communication.',
        workplaceExample: 'Leading a project retrospective with constructive feedback and transparent data.',
        keyTakeaways: [
          'Set explicit performance expectations.',
          'Communicate progress frequently.',
          'Embrace continuous learning.',
        ],
      });
    }

    return (
      `Thank you for asking about "${userMessage.slice(0, 80)}...". ` +
      'In professional employability training, the key is to connect theoretical principles with verifiable workplace practice. ' +
      'Focus on structured execution, active communication, and iterative refinement to achieve consistent results.'
    );
  },
};
