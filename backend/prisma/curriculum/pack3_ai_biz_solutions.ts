import { AssessmentType, LessonActivityType, QuestionType } from '@prisma/client';
import { CompleteCourseCurriculumSpec } from './types.js';

export const PACK3_AI_BIZ_SOLUTIONS: CompleteCourseCurriculumSpec[] = [
  // =========================================================================
  // 9. AB-900 — Copilot and Agent Administration Fundamentals
  // =========================================================================
  {
    examCode: 'AB-900',
    assessmentApproach:
      'Modules 1–3 Checkpoint Quiz, Comprehensive Copilot & Agent Admin Exam (70% pass), and Practical Tenant Governance & SharePoint Hygiene Plan.',
    competencyCodes: ['COMP-DIGI', 'COMP-PROF', 'COMP-COMM', 'COMP-PROB'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: Copilot & Agent Ecosystem Overview',
        description:
          'Differentiate Microsoft 365 Copilot, Copilot Chat, Copilot Studio agents, and Graph grounding architecture across workplace tenants.',
        learningObjectives: [
          'Distinguish personal Copilot Chat assistants from declarative and custom orchestrating agents',
          'Trace how Microsoft Graph grounds prompts using only data the signed-in user already owns permission to view',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 1.1: Copilot Architecture & Microsoft Graph Grounding',
            description: 'Understand how prompts flow through Microsoft Graph semantic retrieval without breaking tenant permission boundaries.',
            learningObjectives: [
              'Explain permission-trimmed grounding across SharePoint, OneDrive, Teams, and Exchange',
              'Identify which administrative roles manage Microsoft 365 Copilot settings vs Azure Foundry backends',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Microsoft 365 Copilot Documentation',
              url: 'https://learn.microsoft.com/en-us/copilot/',
            },
            content: `CONCEPTUAL EXPLANATION
Microsoft 365 Copilot does NOT train public models on tenant workspace emails or documents, nor does it grant magical extra permissions. Every prompt executes strictly inside the signed-in user's security boundary:
1. User enters a prompt inside Teams, Word, Outlook, or Copilot Chat.
2. Microsoft 365 Copilot calls the Microsoft Graph Semantic Index retrieving ONLY files, chats, and meetings that the signed-in user can already open natively.
3. Grounded prompt + retrieved tenant snippets stay within the Microsoft 365 compliance boundary; web grounding executes only if administrator policy enables it.

ARCHITECTURE DIAGRAM — GRAPH PERMISSION TRIMMING
[Signed-in User] ─► [Copilot Orchestrator] ─► [Microsoft Graph Index]
                                                   │
                          Returns ONLY files matching user ACLs!

WORKPLACE SCENARIO
Executives worry Copilot might leak board salary sheets to interns. In truth, Copilot fails safely IF permissions are clean—but if someone accidentally shared an "Everyone except external users" link to a payroll folder months ago, Copilot simply makes overshared links easier to discover!

KNOWLEDGE CHECK QUESTIONS
1. Why is overshared SharePoint link remediation the #1 prerequisite before broad Copilot rollout?
2. Does Microsoft 365 Copilot retain tenant prompts to train foundation models?`,
          },
          {
            title: 'Lesson 1.2: Exercise — Map Workplace Scenarios to Copilot vs Agents',
            description: 'Classify five business automation requests across M365 Copilot, Copilot Chat, and Copilot Studio agents.',
            learningObjectives: [
              'Select the simplest Microsoft capability fitting each administrative requirement',
              'Prevent shadow-AI custom bots where standard built-in Copilot features suffice',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: CAPABILITY SELECTION MATRIX

Classify these requests:
1. Summarize missed Teams standup action items.
2. Answer HR parental leave policy questions citing SharePoint handbooks and submitting leave approvals into Workday.
3. Draft an Excel formula explaining quarterly variance.
4. Expose an external public FAQ widget on an organization career portal.

For each item: choose Copilot Chat, Microsoft 365 Copilot in Apps, or Copilot Studio Agent, and list the primary governance owner.`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Semantic Index & SharePoint Hygiene',
        description:
          'Eliminate oversharing risks using SharePoint Advanced Management, Restricted Content Discovery, site access reviews, and link expiration.',
        learningObjectives: [
          'Audit broad organization-wide sharing links before enabling Copilot licenses for pilot groups',
          'Apply Restricted SharePoint Search or Restricted Content Discovery temporarily while legacy sites undergo remediation',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 2.1: SharePoint Oversharing Remediation & Content Discovery',
            description: 'Fix hidden "Anyone / Everyone except external users" folder links cleanly using site governance workflows.',
            learningObjectives: [
              'Distinguish Restricted Content Discovery (site exclusion) from Restricted SharePoint Search (strict allowlist mode)',
              'Automate Data Access Governance (DAG) reports identifying sites exposed to broad org groups',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Copilot & Governance Hub',
              url: 'https://learn.microsoft.com/en-us/copilot/',
            },
            content: `CONCEPTUAL EXPLANATION
Copilot elevates search speed—meaning stale oversharing inside legacy SharePoint document libraries becomes an immediate governance priority. Administrators address oversharing through three structured controls:
1. Data Access Governance (DAG) Reports: Identifies SharePoint sites shared with "Everyone except external users" (EEEU) or broad company groups.
2. Site Access Reviews & Default Link Scope: Shift default sharing links from "Organization-wide" to "Specific People" and expire anonymous/guest links after 30–90 days.
3. Restricted Content Discovery (RCD): Flags sensitive sites (Finance HR folders under cleanup) so Copilot skips indexing them while preserving direct SharePoint link navigation for valid owners.

KNOWLEDGE CHECK QUESTIONS
1. How does Restricted Content Discovery help an organization prepare Finance sites safely without shutting down team collaboration?
2. Why should tenant admins change default SharePoint link type from "People in your organization" to "Specific people"?`,
          },
          {
            title: 'Lesson 2.2: Exercise — 14-Day SharePoint Pre-Copilot Hygiene Checklist',
            description: 'Build an actionable oversharing remediation plan for three high-risk departments.',
            learningObjectives: [
              'Sequence DAG discovery, site-owner attestation, and RCD containment without halting business operations',
              'Specify measurable exit criteria before removing temporary search restrictions',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: OVERSHARING CONTAINMENT RUNBOOK

SCENARIO
DAG reports reveal 18 HR and Legal SharePoint sites carrying legacy "Everyone except external users" permissions dating back 4 years.

DELIVERABLES
1. Immediate Week-1 containment step using Restricted Content Discovery.
2. Week-2 site owner access review workflow (attaching private security groups + removing stale EEEU grants).
3. Exit checklist verifying clean ACLs before lifting RCD restrictions.`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: Purview Labels, DLP & Audit Basics',
        description:
          'Configure Microsoft Purview sensitivity labels, encryption inheritance in Copilot outputs, DLP policies, and prompt interaction audits.',
        learningObjectives: [
          'Verify how Microsoft 365 Copilot inherits the highest sensitivity label from grounded files automatically',
          'Configure Audit Search & DSPM for AI to monitor policy violations without violating employee privacy norms',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 3.1: Sensitivity Label Inheritance & Copilot Audit Logging',
            description: 'Preserve confidentiality markings when Copilot synthesizes documents, emails, and meeting summaries.',
            learningObjectives: [
              'Trace how label encryption blocks Copilot retrieval when a user holds view-only without extract rights',
              'Enable Purview Audit logs tracking user prompts, accessed file IDs, and sensitivity triggers',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Microsoft Purview & Security',
              url: 'https://learn.microsoft.com/en-us/security/',
            },
            content: `CONCEPTUAL EXPLANATION
When a user asks Word Copilot to draft an executive brief referencing a file labeled "Confidential — Finance Only" alongside two "Internal" memos, Copilot automatically inherits and applies the MOST restrictive label ("Confidential — Finance Only") to the newly created document!
Furthermore, Purview Encryption permissions protect content cleanly: if a user lacks Rights Management "Extract" permission on an encrypted file, Copilot refuses to summarize or copy that text—preserving RMS controls strictly.
In Microsoft Purview DSPM for AI & Audit, compliance admins record structured Copilot interaction metadata (timestamp, user, application, referenced file URLs) to investigate potential policy incidents.

KNOWLEDGE CHECK QUESTIONS
1. If a user prompts Copilot using two Internal documents and one Highly Confidential document, what label is applied to the generated file?
2. How does Purview RMS Extract permission control Copilot summarization behavior?`,
          },
          {
            title: 'Lesson 3.2: Exercise — Label Inheritance & Audit Policy Design',
            description: 'Map a three-tier Sensitivity Label schema and define Compliance Audit retention rules.',
            learningObjectives: [
              'Assign Public, General/Internal, and Highly Confidential encryption policies aligned to Copilot',
              'Specify exact Purview roles authorized to inspect prompt audit logs responsibly',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: PURVIEW GUARDRAILS FOR COPILOT

TASKS
1. Design a 3-tier Sensitivity Label matrix (Public, Internal, Confidential-Restricted) showing Extract permissions and encryption settings.
2. Trace what happens when a contractor attempts to draft a Teams summary over a Confidential-Restricted spec.
3. Define which two compliance roles (e.g., Compliance Admin, Purview Audit Reader) hold audit-search permission under dual review.`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: Licensing & M365 Admin Controls',
        description:
          'Manage Microsoft 365 Copilot license assignments, pay-as-you-go billing meters for SharePoint/Chat agents, and admin toggles.',
        learningObjectives: [
          'Assign Copilot licenses via Entra dynamic/security groups instead of individual manual clicks',
          'Configure pay-as-you-go message billing alerts and cost controls for unlicensed Copilot Chat agent users',
        ],
        estimatedDurationMinutes: 80,
        lessons: [
          {
            title: 'Lesson 4.1: Group Licensing, Pay-As-You-Go & Admin Center',
            description: 'Govern seat licensing, web search controls, and metered agent usage inside Microsoft 365 Admin Center.',
            learningObjectives: [
              'Contrast licensed M365 Copilot seats vs metered pay-as-you-go Copilot Chat agent capacity',
              'Configure web-search grounding toggles per security group cleanly',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'Microsoft Learn — Copilot Administration Hub',
              url: 'https://learn.microsoft.com/en-us/copilot/',
            },
            content: `CONCEPTUAL EXPLANATION
Administrators manage Copilot centrally under Microsoft 365 Admin Center > Copilot > Settings & Billing:
- Group-Based Licensing: Attach licenses to Entra security groups ("Copilot-Pilot-Cohort-1") so role changes update access automatically.
- Web Grounding Governance: Decide whether Copilot queries public Bing indexes alongside Graph content; regulated departments can disable external web grounding while keeping internal Graph grounding active.
- Pay-As-You-Go Metering: Teams without full Copilot licenses can query custom declarative agents in Copilot Chat using Azure subscription message packs—requiring clear budget thresholds and alert webhooks to prevent billing surprises.

KNOWLEDGE CHECK QUESTIONS
1. Why is Entra Group-Based Licensing preferred over assigning Copilot licenses individually?
2. Which Microsoft 365 Admin toggle controls whether prompts can enrich answers with public Bing web search?`,
          },
          {
            title: 'Lesson 4.2: Exercise — Pilot Cohort Licensing & Budget Controls',
            description: 'Plan a 100-user phased rollout mixing full licensed seats and metered department agent packs.',
            learningObjectives: [
              'Segment persona cohorts cleanly between heavy M365 creators and occasional FAQ consumers',
              'Define billing alert percentages and web-grounding policy exceptions',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: LICENSING & COST GOVERNANCE PLAN

Given 30 Sales Executives, 25 Trainers, and 200 Seasonal Support Staff needing HR FAQ agent lookup only:
1. Recommend which groups receive full Microsoft 365 Copilot seats vs metered Copilot Chat agent packs.
2. Specify Entra security group naming conventions and 80%/100% Azure cost budget alerts.`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: Safe Connector & Agent Approvals',
        description:
          'Review Integrated Apps permissions, custom agent publishing requests, Power Platform DLP boundaries, and external data connectors.',
        learningObjectives: [
          'Enforce structured admin review before declarative or Copilot Studio agents appear in organization catalogs',
          'Audit connector privileges and OAuth scopes requested by custom agents',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 5.1: Integrated Apps, Agent Publishing & DLP Boundaries',
            description: 'Prevent unvetted agents from exfiltrating internal SharePoint summaries into external consumer connectors.',
            learningObjectives: [
              'Review agent manifests, knowledge scopes, and external action connectors inside M365 Admin Center',
              'Align Microsoft 365 Integrated Apps approvals with Power Platform Environment DLP policies',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Copilot & Power Platform Governance',
              url: 'https://learn.microsoft.com/en-us/power-platform/',
            },
            content: `CONCEPTUAL EXPLANATION
Employees build custom declarative agents effortlessly in Copilot Studio or Agent Builder. Without governance, an employee could attach an internal HR SharePoint site as knowledge alongside an unapproved public HTTP/social connector!
Safe Admin Approval Flow:
1. Disable unrestricted "self-service publish to Org Catalog"—require Admin approval in Microsoft 365 Admin Center > Integrated Apps > Requested Agents.
2. Review every agent's Knowledge Sources (which sites?), Actions/Connectors (read-only vs write/email?), and Data Handling disclosures.
3. Combine with Power Platform DLP policies classifying connectors cleanly into Business (SharePoint, Teams, Dataverse, Dynamics) vs Blocked (public pastebins, personal email).

KNOWLEDGE CHECK QUESTIONS
1. Why must Power Platform DLP policies segregate Business connectors from personal/public consumer connectors?
2. What three security elements should an admin inspect before approving a Submitted Agent for org-wide visibility?`,
          },
          {
            title: 'Lesson 5.2: Exercise — Evaluate & Approve/Reject a Submitted Agent',
            description: 'Perform a security checklist review on two submitted employee agents and document approval/rejection rationale.',
            learningObjectives: [
              'Identify hidden data-exfiltration combinations across internal knowledge + outbound HTTP actions',
              'Write concise, helpful rejection feedback guiding builders toward compliant redesigns',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: AGENT APPROVAL REVIEW BOARD

Review Two Requests:
- Agent A ("IT Password & Ticket Helper"): Grounded on IT Helpdesk SharePoint, uses ServiceNow authenticated connector (OAuth per-user pass-through), scoped to IT Staff.
- Agent B ("Quick Lead Exporter"): Grounded on Executive CRM folder, includes custom unauthenticated HTTP POST action to an external SaaS webhook.

Deliver approval/rejection decisions citing exact risk checks and required fixes for Agent B.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: Adoption Dashboard & Readiness',
        description:
          'Track active vs licensed seats in Copilot Analytics, coordinate Champions networks, manage license reclamation, and sustain change management.',
        learningObjectives: [
          'Distinguish license entitlement from meaningful active weekly adoption across Word, Teams, Outlook, and Chat',
          'Run evidence-based Champions programs and license reclamation workflows',
        ],
        estimatedDurationMinutes: 80,
        lessons: [
          {
            title: 'Lesson 6.1: Adoption Analytics, Champions & License Optimization',
            description: 'Measure real workplace value, coach low-adoption groups, and reclaim idle seats cleanly.',
            learningObjectives: [
              'Read Microsoft 365 Copilot Usage & Viva Insights adoption metrics accurately without privacy invasion',
              'Establish 60-day onboarding coaching and fair inactive-seat reassignment workflows',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'Microsoft Learn — Copilot Adoption & Analytics',
              url: 'https://learn.microsoft.com/en-us/copilot/',
            },
            content: `CONCEPTUAL EXPLANATION
Buying licenses does not equal workplace transformation. Organizations using Copilot effectively pair technical readiness with structured adoption analytics:
- M365 Usage Reports & Viva Insights Copilot Dashboard: Tracks enabled vs active users across Teams meeting recaps, Outlook drafting, Excel analysis, and Copilot Chat—aggregated safely to protect individual worker privacy thresholds.
- Champion Networks: Departmental peers share domain-specific prompt libraries ("How Finance audits monthly variances safely") rather than generic IT tips.
- Seat Reallocation Loop: After 45–60 days with structured coaching, unused seats transition gracefully to eager waitlist teams—maximizing ROI at zero wasted spend.

KNOWLEDGE CHECK QUESTIONS
1. Why do aggregated adoption reports enforce minimum group thresholds before displaying department metrics?
2. What steps should precede revoking a pilot user's unused Copilot license?`,
          },
          {
            title: 'Lesson 6.2: Capstone Scenario — 90-Day Tenant Readiness & Launch Brief',
            description: 'Deliver an executive readiness brief synthesizing security hygiene, licensing, approvals, and adoption tracking.',
            learningObjectives: [
              'Present balanced go/no-go readiness criteria linking SharePoint hygiene, Purview labels, and pilot support',
              'Specify ongoing operational ownership across IT Admin, Compliance, and Training Leads',
            ],
            activityType: LessonActivityType.LAB,
            durationMinutes: 40,
            content: `CAPSTONE LAB: EXECUTIVE COPILOT READINESS BRIEF

Prepare a 1-page launch readiness checklist covering:
1. Pre-Launch Hygiene Gate (DAG reports, EEEU remediation, RCD fallback).
2. Compliance & DLP Gate (Sensitivity Labels, Audit logging, Business vs Blocked connectors).
3. Licensing & Catalog Governance (Entra groups, Integrated Apps review SOP).
4. Post-Launch Metrics (Active usage target, support office hours, 60-day seat review).`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'AB-900 Modules 1–3 Checkpoint: Ecosystem, Hygiene & Purview',
        instructions: 'Tests Graph permission trimming, SharePoint oversharing controls, and Purview inheritance. 70% pass required.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'How does Microsoft 365 Copilot determine which SharePoint documents it may cite when answering an employee prompt?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'It ignores SharePoint ACLs so everyone shares all knowledge',
              'It strictly honors the signed-in user existing permissions via Microsoft Graph',
              'It promotes every reader temporarily to Site Collection Admin',
              'It requires Global Admin approval on every prompt',
            ],
            correctAnswers: ['It strictly honors the signed-in user existing permissions via Microsoft Graph'],
            explanation: 'Copilot strictly respects Microsoft Graph ACLs and never exposes files the requesting user cannot already access.',
            marks: 2,
          },
          {
            questionText: 'Which SharePoint control temporarily shields overshared sensitive sites from Copilot discovery while owners fix historical links?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Deleting the site permanently',
              'Restricted Content Discovery (RCD)',
              'Turning off Purview Audit logs',
              'Granting Everyone except external users write access',
            ],
            correctAnswers: ['Restricted Content Discovery (RCD)'],
            explanation: 'Restricted Content Discovery excludes designated sensitive sites from organization-wide Copilot grounding during remediation.',
            marks: 2,
          },
          {
            questionText: 'When Copilot synthesizes content from an "Internal" memo and a "Highly Confidential" strategy doc, which sensitivity label applies to the output?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Unlabeled', 'Internal', 'Highly Confidential (the most restrictive label)', 'Public'],
            correctAnswers: ['Highly Confidential (the most restrictive label)'],
            explanation: 'Copilot sensitivity label inheritance applies the highest/most restrictive label across referenced inputs.',
            marks: 2,
          },
          {
            questionText: 'True or False: Users lacking Rights Management Extract permissions on an encrypted file can still extract its text freely through Copilot.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['False'],
            explanation: 'Copilot respects Purview RMS Extract rights and refuses to process protected content if Extract is denied.',
            marks: 2,
          },
        ],
      },
      {
        title: 'AB-900 Comprehensive Final Exam: Copilot & Agent Administration',
        instructions: 'Cumulative scenario exam across licensing, Integrated Apps, DLP, Purview, and adoption governance. 70% pass required.',
        timeLimitMinutes: 30,
        maxAttempts: 2,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'What mechanism minimizes manual overhead when assigning Copilot seats across rotating employee cohorts?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Sharing one admin account across teams',
              'Microsoft Entra group-based licensing mapped to pilot security groups',
              'Manually emailing license keys weekly',
              'Enabling pay-as-you-go for Global Admins only',
            ],
            correctAnswers: ['Microsoft Entra group-based licensing mapped to pilot security groups'],
            explanation: 'Group-based licensing automates provisioning and deprovisioning cleanly as Entra group memberships change.',
            marks: 2,
          },
          {
            questionText: 'Why must admins govern Power Platform DLP alongside Microsoft 365 Integrated Apps when users build declarative agents?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'To force agents to use public Twitter/social connectors',
              'To stop agents from combining internal SharePoint knowledge with unapproved external outbound connectors',
              'To disable sensitivity labels inside Word',
              'To bypass OAuth authentication on CRM actions',
            ],
            correctAnswers: ['To stop agents from combining internal SharePoint knowledge with unapproved external outbound connectors'],
            explanation: 'DLP connector classification ensures proprietary data connectors cannot exchange payloads with blocked external/consumer services.',
            marks: 2,
          },
          {
            questionText: 'Where do admins review and approve employee-submitted agents before exposing them inside the organization catalog?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Microsoft 365 Admin Center > Integrated Apps / Agents governance',
              'Local browser cookies',
              'DNS TXT records',
              'Windows Task Scheduler',
            ],
            correctAnswers: ['Microsoft 365 Admin Center > Integrated Apps / Agents governance'],
            explanation: 'Submitted agents route through Integrated Apps / Copilot admin governance queues for metadata and permission review.',
            marks: 2,
          },
          {
            questionText: 'What distinguishes Copilot Chat pay-as-you-go metered agent usage from a full Microsoft 365 Copilot license?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Pay-as-you-go meters custom agent messages on an Azure billing plan for users without full M365 Copilot app licenses',
              'Pay-as-you-go removes all security permissions',
              'Full M365 Copilot licenses prohibit Teams recaps',
              'There is no billing difference',
            ],
            correctAnswers: ['Pay-as-you-go meters custom agent messages on an Azure billing plan for users without full M365 Copilot app licenses'],
            explanation: 'Metered agent access enables broader access to custom agents without purchasing full M365 Copilot seats for every occasional user.',
            marks: 2,
          },
          {
            questionText: 'True or False: Copilot Adoption Dashboards aggregate metrics with privacy thresholds so admins do not surveil individual private drafts.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'Viva Insights / adoption reporting enforces privacy aggregation minimums while Purview Audit handles formal compliance investigations.',
            marks: 2,
          },
        ],
      },
    ],
    assignment: {
      title: 'Practical Assessment: Tenant Governance & Pre-Copilot Readiness Plan',
      instructions: `Deliver a complete Copilot & Agent Admin Readiness Blueprint:
1. SharePoint Oversharing Containment: Sequence DAG reporting, EEEU link cleanup, and Restricted Content Discovery steps.
2. Purview Protection Matrix: Define 3 Sensitivity Labels, encryption/Extract rules, and Audit access controls.
3. Licensing & Metering Strategy: Allocate Entra group licenses vs pay-as-you-go agent capacity with cost alerts.
4. Agent Approval & Adoption SOP: Specify Integrated Apps inspection criteria, DLP connector rules, and 60-day adoption review.`,
      maxScore: 100,
      moduleOrdering: 6,
    },
  },

  // =========================================================================
  // 10. PL-900 — Power Platform Fundamentals
  // =========================================================================
  {
    examCode: 'PL-900',
    assessmentApproach:
      'Modules 1–3 Checkpoint Quiz, Comprehensive Power Platform Exam (70% pass), and Practical Low-Code Workflow & Dataverse Solution Brief.',
    competencyCodes: ['COMP-DIGI', 'COMP-PROB', 'COMP-COMM', 'COMP-TEAM'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: Power Platform & Dataverse Core',
        description:
          'Understand Power Platform components (Power BI, Power Apps, Power Automate, Copilot Studio, Power Pages), Environments, Connectors, and Microsoft Dataverse.',
        learningObjectives: [
          'Explain how Microsoft Dataverse standardizes relational tables, security roles, and business rules across apps',
          'Contrast Environments, Solutions (managed vs unmanaged), and standard vs custom Connectors',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 1.1: Ecosystem Components, Environments & Dataverse',
            description: 'See how unified data, connectors, and environment boundaries empower rapid low-code business apps.',
            learningObjectives: [
              'Identify the five core Power Platform products and their complementary workplace roles',
              'Distinguish Unmanaged Dev Solutions from Managed Production Solutions during ALM promotion',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Power Platform Documentation',
              url: 'https://learn.microsoft.com/en-us/power-platform/',
            },
            content: `CONCEPTUAL EXPLANATION
Microsoft Power Platform unifies low-code app development, automation, analytics, and conversational agents on top of a shared governance and connector fabric:
- Power Apps: Rapid web/mobile business UIs (Canvas & Model-Driven).
- Power Automate: Automated event-driven, scheduled, and desktop RPA workflows.
- Power BI: Self-service and enterprise business analytics.
- Copilot Studio: Guided low-code conversational agents and knowledge assistants.
- Power Pages: Secure external-facing websites backed by Dataverse.

At the core sits Microsoft Dataverse: an enterprise relational data platform offering standard business tables (Account, Contact, Task), custom tables, column-level security, audit history, and plug-and-play integration across Dynamics 365 and Power Apps. Work is isolated into Environments (Dev, Test, Production) and packaged cleanly inside Solutions.

KNOWLEDGE CHECK QUESTIONS
1. Why do teams build inside an Unmanaged Solution in Dev and export a Managed Solution to Production?
2. What advantage does Dataverse offer over storing mission-critical team records inside an ad-hoc shared Excel workbook?`,
          },
          {
            title: 'Lesson 1.2: Exercise — Select Connectors & Dataverse Schema for Training Ops',
            description: 'Model a 3-table Dataverse schema (CourseRequest, Applicant, ApprovalLog) and choose required connectors.',
            learningObjectives: [
              'Define lookup relationships (1:N), choice columns, and role-based table security',
              'Distinguish built-in Standard connectors from Premium/Custom OpenAPI connectors',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: MODEL A COURSE ENROLLMENT REQUEST APP

TASKS
1. Sketch 3 normalized Microsoft Dataverse tables (Applicant, CourseRequest, ReviewNote) defining 1:N lookup relationships, Choice status columns, and role-based table permissions.
2. Specify Environment separation (Dev Unmanaged -> Test Managed -> Prod Managed) and explain why Tenant Admins restrict the shared Default Environment using strict Data Loss Prevention (DLP) policies.
3. Identify one Standard connector (Teams) vs one Premium/Custom connector and justify licensing fit.`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Power BI Reporting Essentials',
        description:
          'Understand Power BI Desktop vs Service, datasets/semantic models, dashboards vs multi-page reports, and workspace sharing basics.',
        learningObjectives: [
          'Distinguish a multi-page Power BI Report from a single-canvas Service Dashboard pinned from multiple reports',
          'Explain how Power BI empowers self-service exploration embedded cleanly inside Power Apps & Teams',
        ],
        estimatedDurationMinutes: 80,
        lessons: [
          {
            title: 'Lesson 2.1: Power BI Reports vs Dashboards & Building Blocks',
            description: 'Master Power BI core building blocks: Semantic Models, Visuals, Reports, Dashboards, and Workspaces.',
            learningObjectives: [
              'Explain when to author inside Power BI Desktop vs collaborate via Power BI Service Apps',
              'Compare Report slicers/drill-through capabilities against Executive Dashboard pinned tiles',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'Microsoft Learn — Power BI Fundamentals',
              url: 'https://learn.microsoft.com/en-us/power-bi/',
            },
            content: `CONCEPTUAL EXPLANATION
Power BI sits inside Power Platform as the analytical engine turning Dataverse, SQL, and cloud tables into live insights:
- Power BI Desktop: Free Windows authoring tool used to clean data (Power Query), build Star Schema models, write DAX measures, and design multi-page Reports.
- Power BI Service (app.powerbi.com): Cloud workspace for scheduled refreshes, security roles, Alerts, and single-screen Executive Dashboards combining pinned tiles from MULTIPLE reports into one live command view!

KEY DISTINCTION FOR PL-900
- Report = Detailed multi-page interactive exploration tied to ONE semantic model.
- Dashboard = Single-page summary canvas (Service only) aggregating pinned live KPI tiles from MANY different reports/models.

KNOWLEDGE CHECK QUESTIONS
1. Can you author a Power BI Dashboard inside Power BI Desktop offline? Why or why not?
2. Why might a department director pin KPI tiles from Sales, Support, and LMS reports onto a single Dashboard?`,
          },
          {
            title: 'Lesson 2.2: Exercise — Design an Executive Operations KPI Brief',
            description: 'Specify a 4-tile Power BI Dashboard fed by two underlying departmental reports with threshold alerts.',
            learningObjectives: [
              'Identify which metrics require live dashboard alerts vs interactive multi-page report drill-downs',
              'Explain scheduled refresh intervals for imported Dataverse data',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: REPORTS VS DASHBOARDS SPEC

Design a Training Operations Executive Dashboard combining tiles from:
- Report A (LMS Enrollments & Completions)
- Report B (IT Support Desk Ticket SLA)

List 4 pinned Dashboard tiles, one threshold Data Alert rule (e.g., open tickets > 25 triggers Power Automate notification), and explain why end-users use Report pages when slicing by cohort.`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: Power Apps Canvas & Model-Driven',
        description:
          'Compare pixel-perfect Canvas apps, data-first Model-Driven apps, responsive containers, and Power Fx low-code formulas.',
        learningObjectives: [
          'Select Canvas Apps (custom mobile UX, multi-source mashups) vs Model-Driven Apps (Dataverse process-heavy back-office)',
          'Read basic Power Fx formulas (Filter, LookUp, SubmitForm, If) cleanly',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 3.1: Canvas vs Model-Driven Apps & Power Fx Basics',
            description: 'Choose the right Power App paradigm per business workflow and write declarative Power Fx expressions.',
            learningObjectives: [
              'Contrast blank-canvas UX flexibility against metadata-generated Dataverse Model-Driven Views/Forms/BPF',
              'Understand how Power Fx behaves like Excel formulas reacting immediately to state changes',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Power Platform & Power Apps',
              url: 'https://learn.microsoft.com/en-us/power-platform/',
            },
            content: `CONCEPTUAL EXPLANATION
Power Apps offers two distinct app experiences serving different operational needs:
1. Canvas Apps: Start from a custom screen layout for phones or tablets, connect across 1,000+ connectors (SharePoint + SQL + Planner in one screen), and control interactions using Excel-like Power Fx formulas such as:
   Filter(Enrollments, Status = "Active" && StartsWith(StudentName, SearchBox.Text))
2. Model-Driven Apps: Start strictly from a Microsoft Dataverse data model! Forms, searchable Views, Charts, Dashboards, and guided Business Process Flows (BPFs) generate responsively right from table definitions—ideal for case management, onboarding checklists, and back-office admin portals.

KNOWLEDGE CHECK QUESTIONS
1. Which Power App type generates responsive grids, forms, and Business Process Flows automatically from Dataverse tables?
2. When a field technician needs a custom camera/barcode-scanning mobile UI pulling from both SharePoint and SAP, which app type fits best?`,
          },
          {
            title: 'Lesson 3.2: Exercise — Choose App Types & Write Power Fx Expressions',
            description: 'Evaluate three departmental app briefs and author basic Filter/Navigate Power Fx rules.',
            learningObjectives: [
              'Justify Canvas vs Model-Driven choice citing data source, UX needs, and governance',
              'Read and write basic declarative Power Fx expressions accurately',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: CANVAS VS MODEL-DRIVEN ARCHITECTURE

1. Evaluate App A (Facility Safety Inspection tablet app with camera photos) vs App B (Procurement Vendor Onboarding tracking 5 approval stages in Dataverse). Choose Canvas vs Model-Driven for each and explain why.
2. Write the Power Fx formula on a Gallery's Items property filtering "TrainingAssets" where Category equals DropdownCategory.Selected.Value, plus a button OnSelect navigating to DetailScreen.`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: Power Automate Cloud Workflows',
        description:
          'Build Automated, Instant, Scheduled, and Desktop (RPA) flows using triggers, actions, conditions, loops, and Approval connectors.',
        learningObjectives: [
          'Distinguish Cloud Flow types (Automated, Instant button, Scheduled) from Power Automate Desktop UI flows (RPA)',
          'Design multi-step Approval workflows handling timeouts and rejections cleanly',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 4.1: Cloud Flows, Approvals & Desktop RPA Basics',
            description: 'Automate repetitive notifications, approvals, and legacy UI tasks reliably across connectors.',
            learningObjectives: [
              'Choose Automated vs Instant vs Scheduled cloud triggers cleanly',
              'Explain when Power Automate for Desktop (attended/unattended RPA) bridges legacy apps lacking APIs',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Power Automate Overview',
              url: 'https://learn.microsoft.com/en-us/power-platform/',
            },
            content: `CONCEPTUAL EXPLANATION
Power Automate removes manual copy-paste toil across SaaS APIs and legacy desktop screens:
- Automated Cloud Flows: Fire on real events ("When a Dataverse row is created" or "When a SharePoint file arrives").
- Instant Cloud Flows: Triggered manually on demand ("Send quick manager sign-off" button in Teams/Canvas app).
- Scheduled Cloud Flows: Run on fixed cron cadence ("Every Monday 08:00 AM digest overdue assignments").
- Desktop Flows (RPA): Record mouse/keyboard interactions for legacy on-premises ERP or desktop tools that offer ZERO APIs or connectors!

WORKFLOW DIAGRAM — APPROVAL PATTERN
[Form Submitted] ─► [Create Dataverse Record (Pending)] ─► [Teams Approval Card]
                                                               │
                                         ┌─ Approved ──────────┴─ Rejected ─┐
                                         ▼                                  ▼
                           [Mark Approved + Notify]              [Log Reason + Notify]

KNOWLEDGE CHECK QUESTIONS
1. Why should teams prefer API Cloud Flows before reaching for Desktop RPA UI automation?
2. Which flow type fits a weekly Friday afternoon summary of ungraded submissions?`,
          },
          {
            title: 'Lesson 4.2: Exercise — Design a Course Proposal Approval Flow',
            description: 'Map trigger, Dataverse updates, conditional routing (>40h requires Director approval), and failure handling.',
            learningObjectives: [
              'Sequence sequential vs parallel approval branches cleanly',
              'Specify error-handling Configure Run After branches notifying owners if an external step fails',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: DESIGN AN APPROVAL CLOUD FLOW

SCENARIO
When a Trainer submits a new Course Proposal in Dataverse, proposals <= 40 hours require Department Lead approval only; proposals > 40 hours require sequential Lead -> Academic Director approval.

TASKS
1. Identify Flow Type & Trigger.
2. Trace Condition branching, Teams Approval action, and Dataverse status update.
3. Add a Run After ("has failed / timed out") alert branch emailing the flow owner.`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: Copilot Studio & Power Pages Intro',
        description:
          'Build low-code conversational agents in Copilot Studio and authenticated external community portals with Power Pages.',
        learningObjectives: [
          'Distinguish Topics, Generative Answers, Actions, and Channels inside Copilot Studio',
          'Explain how Power Pages uses Microsoft Entra External ID and Web Roles to keep public websites secure',
        ],
        estimatedDurationMinutes: 80,
        lessons: [
          {
            title: 'Lesson 5.1: Copilot Studio Agents & External Power Pages Portals',
            description: 'Extend internal business processes externally through conversational bots and Dataverse-backed web portals.',
            learningObjectives: [
              'Understand how Copilot Studio pairs scripted deterministic Topics with Generative Answers grounded on verified URLs',
              'Explain Table Permissions inside Power Pages so external applicants view ONLY their own records',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'Microsoft Learn — Power Platform & Copilot Studio',
              url: 'https://learn.microsoft.com/en-us/power-platform/',
            },
            content: `CONCEPTUAL EXPLANATION
Organizations frequently need conversational support and self-service external web forms backed directly by Dataverse:
- Microsoft Copilot Studio: Lets makers design low-code conversational agents inside Teams, web chat, or custom apps. Mix deterministic Topics (strict compliance scripts like password resets or refund policies) with Generative Answers grounded on approved internal SharePoint/public websites, plus Power Automate Actions to submit tickets cleanly.
- Microsoft Power Pages: Builds low-code external websites for partners, learners, or suppliers reading/writing Dataverse safely. Never grant anonymous global read access—always enforce Web Roles and Contact-scoped Table Permissions ("Contact can view only Applications linked to their own Contact ID").

KNOWLEDGE CHECK QUESTIONS
1. Why does Power Pages require explicit Table Permissions + Web Roles before anonymous visitors can submit Dataverse forms?
2. When should a Copilot Studio agent route a user into a fixed scripted Topic rather than open-ended Generative Answers?`,
          },
          {
            title: 'Lesson 5.2: Exercise — Student Helpdesk Bot & Portal Architecture',
            description: 'Combine a Power Pages applicant portal with a Copilot Studio FAQ agent triggering a Power Automate ticket.',
            learningObjectives: [
              'Connect Knowledge Sources, Fallback Topics, and Escalation Handoffs cleanly',
              'Specify least-privilege Web Role permissions for Authenticated Applicants vs Public Visitors',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: UNIFIED APPLICANT PORTAL & FAQ AGENT

SCENARIO
Prospective learners need a public Admissions Portal (Power Pages) where they browse public course descriptions anonymously, log in to check their own application status, and chat with a Copilot Studio agent that opens support cases when policies are unclear.

DELIVERABLES
1. Define Public vs Authenticated Web Roles & Dataverse Table Permissions.
2. Specify 2 fixed Copilot Studio Topics + 1 Generative Answers source + escalation trigger to human support.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: DLP Governance & Scenario Prep',
        description:
          'Enforce Power Platform Center of Excellence governance, Environment tiers, DLP connector classification, and citizen-dev guardrails.',
        learningObjectives: [
          'Prevent cross-boundary data leaks using Business, Non-Business, and Blocked DLP connector groups',
          'Contrast Default Environment restrictions against dedicated Developer and Production Environments',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 6.1: Environments, DLP Policies & Center of Excellence',
            description: 'Empower citizen makers safely through environment isolation, connector guardrails, and lifecycle ALM.',
            learningObjectives: [
              'Apply DLP rules guaranteeing Business connectors cannot exchange data with Non-Business connectors inside the same app/flow',
              'Use Managed Environments and Solution Checker to catch anti-patterns before production release',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Power Platform Governance',
              url: 'https://learn.microsoft.com/en-us/power-platform/',
            },
            content: `CONCEPTUAL EXPLANATION
Low-code productivity succeeds at scale only when IT provides safe guardrails rather than blocking innovation completely:
1. Environment Strategy: Lock down the Shared Default Environment with strict personal productivity rules, give makers individual Developer Environments for safe prototyping, and deploy shared departmental solutions exclusively through Dev -> Test -> Prod Environments.
2. Data Loss Prevention (DLP) Policies: Classify every connector into Business (Dataverse, SharePoint, SQL), Non-Business, or Blocked. Power Platform strictly blocks any single App or Flow from referencing BOTH a Business connector and a Non-Business connector together—preventing someone from wiring customer CRM leads directly into a personal social feed!
3. Center of Excellence (CoE) Starter Kit: Provides visibility into active makers, orphaned flows lacking owners, and compliance adoption.

KNOWLEDGE CHECK QUESTIONS
1. What happens when a maker attempts to connect SQL Server (Business) and a consumer social API (Non-Business) inside the same Power Automate flow?
2. Why shouldn't enterprise production apps stay inside the tenant Default Environment?`,
          },
          {
            title: 'Lesson 6.2: Capstone Scenario — Low-Code Solution Architecture Review',
            description: 'Design an end-to-end compliant Power Platform solution integrating Dataverse, Apps, Automate, BI, and DLP.',
            learningObjectives: [
              'Synthesize all five Power Platform pillars accurately in response to an enterprise business brief',
              'Apply Environment, Solution, and DLP governance rules cleanly',
            ],
            activityType: LessonActivityType.LAB,
            durationMinutes: 40,
            content: `CAPSTONE EXERCISE: END-TO-END LOW-CODE SOLUTION BRIEF

SCENARIO
A vocational training institute needs to replace email-based Equipment Loan spreadsheets across 4 campuses, notify IT on overdue gear, report quarterly utilization to directors, and allow external guest lecturers to submit AV requests.

TASKS
Map every requirement to the exact Power Platform component (Dataverse, Canvas vs Model-Driven, Scheduled/Automated Power Automate, Power BI, Power Pages), state Solution ALM path (Dev Managed/Unmanaged -> Prod), and define tenant DLP groupings.`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'PL-900 Modules 1–3 Checkpoint: Dataverse, Power BI & Power Apps',
        instructions: 'Tests Dataverse concepts, Power BI dashboards vs reports, and Canvas vs Model-Driven selection. 70% pass required.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'What distinguishes a Power BI Dashboard from a Power BI Report?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Dashboards run only offline in Power BI Desktop',
              'A Dashboard is a single-page cloud canvas pinning live tiles from multiple reports and semantic models',
              'Reports cannot display charts',
              'Dashboards cannot connect to cloud data',
            ],
            correctAnswers: ['A Dashboard is a single-page cloud canvas pinning live tiles from multiple reports and semantic models'],
            explanation: 'Reports are multi-page explorations of one semantic model; Dashboards exist in Power BI Service to combine tiles from multiple reports.',
            marks: 2,
          },
          {
            questionText: 'Which Power App approach automatically generates views, forms, and Business Process Flows directly from Dataverse metadata?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Canvas App', 'Model-Driven App', 'Power Automate Desktop', 'Excel Macro'],
            correctAnswers: ['Model-Driven App'],
            explanation: 'Model-Driven apps derive responsive UI, relationships, and process bars directly from Microsoft Dataverse schemas.',
            marks: 2,
          },
          {
            questionText: 'When exporting a Solution from Development to Production to prevent ad-hoc edits in Production, which Solution type should be imported?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Unmanaged Solution', 'Managed Solution', 'ZIP Backup Only', 'Default CSV'],
            correctAnswers: ['Managed Solution'],
            explanation: 'Managed Solutions package components cleanly for Test and Production environments with controlled layering and clean uninstall.',
            marks: 2,
          },
          {
            questionText: 'True or False: Power Fx formulas in Canvas Apps behave declaratively like Microsoft Excel formulas.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'Power Fx uses Excel-inspired declarative formulas that recalculate automatically as inputs change.',
            marks: 2,
          },
        ],
      },
      {
        title: 'PL-900 Comprehensive Final Exam: Power Platform Fundamentals',
        instructions: 'Cumulative scenario exam across Automate, Copilot Studio, Power Pages, Dataverse, and DLP Governance. 70% pass required.',
        timeLimitMinutes: 30,
        maxAttempts: 2,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'A legacy accounting desktop application exposes zero REST APIs or connectors. Which Power Platform capability automates data entry into it?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Power BI Dashboard', 'Power Automate Desktop (RPA UI flow)', 'Power Pages Anonymous Form', 'Canvas Gallery Filter'],
            correctAnswers: ['Power Automate Desktop (RPA UI flow)'],
            explanation: 'Robotic Process Automation (RPA) via Power Automate Desktop interacts with legacy Windows/desktop UIs lacking APIs.',
            marks: 2,
          },
          {
            questionText: 'Under Power Platform DLP policy rules, what happens if a maker combines a connector in the Business group and a connector in the Non-Business group inside one flow?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'The flow publishes with an admin warning only',
              'The flow is blocked from executing because Business and Non-Business connectors cannot mix in one app or flow',
              'All connectors merge into Public mode',
              'Dataverse deletes the flow table automatically',
            ],
            correctAnswers: ['The flow is blocked from executing because Business and Non-Business connectors cannot mix in one app or flow'],
            explanation: 'DLP prevents data leakage between Business-classified enterprise data and Non-Business external services within the same resource.',
            marks: 2,
          },
          {
            questionText: 'Which Power Platform component enables external visitors and authenticated partners to access filtered Dataverse records through Web Roles?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Power Pages', 'Power Automate Instant Flow', 'Power Query Desktop', 'Viva Insights'],
            correctAnswers: ['Power Pages'],
            explanation: 'Power Pages delivers external-facing websites enforced by Microsoft Entra External ID, Web Roles, and Table Permissions.',
            marks: 2,
          },
          {
            questionText: 'Which Cloud Flow trigger runs every Monday morning at 07:30 without requiring an external form submission event?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Automated Cloud Flow', 'Instant Button Flow', 'Scheduled Cloud Flow', 'Business Process Flow'],
            correctAnswers: ['Scheduled Cloud Flow'],
            explanation: 'Scheduled Cloud Flows execute on defined recurring dates, times, and time zones.',
            marks: 2,
          },
          {
            questionText: 'True or False: Copilot Studio combines structured deterministic Topics alongside Generative Answers and Power Automate Actions.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'Makers mix explicit Topic flows for compliance scripts with AI-grounded Generative Answers and connector Actions.',
            marks: 2,
          },
        ],
      },
    ],
    assignment: {
      title: 'Practical Assessment: Integrated Power Platform Equipment-Loan Solution Blueprint',
      instructions: `Submit a structured Low-Code Architecture Document integrating all five Power Platform pillars:
1. Dataverse Schema & Environments: Define 3 tables, relationships, and Dev -> Test (Managed) -> Prod promotion flow.
2. App & Portal Choice: Justify Canvas vs Model-Driven for internal staff vs Power Pages for external guests (with Web Role rules).
3. Automation & Analytics: Specify 1 Approval flow + 1 Scheduled reminder flow + Power BI Dashboard pinned KPIs.
4. DLP Governance: Classify all used connectors cleanly into Business, Non-Business, and Blocked tiers.`,
      maxScore: 100,
      moduleOrdering: 6,
    },
  },

  // =========================================================================
  // 11. MD-102 — Endpoint Administrator Associate
  // =========================================================================
  {
    examCode: 'MD-102',
    assessmentApproach:
      'Modules 1–3 Checkpoint Quiz, Comprehensive Modern Endpoint Exam (70% pass), and Practical Windows Autopilot & Intune Hardening Plan.',
    competencyCodes: ['COMP-DIGI', 'COMP-PROB', 'COMP-PROF', 'COMP-ADAPT'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: Endpoint Identity & Autopilot Join',
        description:
          'Configure Microsoft Entra ID device join vs Hybrid join, Windows Autopilot deployment profiles, ESP, and Dynamic Device Groups.',
        learningObjectives: [
          'Distinguish Microsoft Entra Joined, Entra Registered (BYOD), and Hybrid Entra Joined states cleanly',
          'Configure Windows Autopilot User-Driven vs Self-Deploying profiles and Enrollment Status Page (ESP) timeouts',
        ],
        estimatedDurationMinutes: 95,
        lessons: [
          {
            title: 'Lesson 1.1: Modern Identity States & Windows Autopilot Profiles',
            description: 'Zero-touch device provisioning replacing legacy golden-image USB imaging across remote workforces.',
            learningObjectives: [
              'Contrast cloud-native Entra Join against legacy on-prem domain-bound Hybrid Join trade-offs',
              'Use hardware hashes (4K HH) and Group Tags to assign Dynamic Entra Device Groups automatically',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'Microsoft Learn — Microsoft Intune & Endpoint Docs',
              url: 'https://learn.microsoft.com/en-us/mem/',
            },
            content: `CONCEPTUAL EXPLANATION
Modern endpoint management eliminates shipping laptops to IT closets for manual wipe-and-load imaging. With Windows Autopilot, OEM hardware ships straight to employees' homes; on first boot, the hardware hash matches a tenant Autopilot Deployment Profile, joins Microsoft Entra ID, and enrolls automatically into Microsoft Intune!

IDENTITY STATES COMPARISON
- Microsoft Entra Joined: Cloud-first corporate laptops; no on-prem Active Directory line-of-sight required (recommended default!).
- Microsoft Entra Hybrid Joined: Transitional bridge for legacy Win32 domain dependencies requiring DC line-of-sight or VPN pre-logon.
- Microsoft Entra Registered: Personal BYOD phones/home PCs isolated cleanly via App Protection Policies (MAM) rather than full device wipe risk.

KNOWLEDGE CHECK QUESTIONS
1. Why is Cloud-Native Entra Join strongly preferred over Hybrid Entra Join for remote employees?
2. How does an Autopilot Group Tag automate targeting specific Engineering vs Sales apps during initial Enrollment Status Page (ESP) setup?`,
          },
          {
            title: 'Lesson 1.2: Lab — Design an Autopilot Deployment & Group Tag Matrix',
            description: 'Build a dynamic query & ESP checklist ensuring mission-critical VPN/security apps install before user desktop sign-in.',
            learningObjectives: [
              'Construct Dynamic Device Membership syntax targeting ZTDId and OrderID Group Tags cleanly',
              'Avoid ESP timeout deadlocks caused by mixing Win32 and LOB apps during provisioning',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL LAB: AUTOPILOT PROFILE & GROUP TAG DESIGN

SCENARIO
A company onboards 80 remote learners (Standard Kiosk Profile) and 40 Sales Trainers (User-Driven Profile).
1. Write dynamic Entra rule expressions matching devicePhysicalIds OrderID tags ("Trainers", "Kiosk").
2. Select blocking apps in Enrollment Status Page (ESP) keeping provisioning under 20 minutes—and explain why mixing MSI LOB and Win32 installers breaks Autopilot ESP cleanly!`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Configuration & Compliance Policies',
        description:
          'Author Intune Settings Catalog profiles, Dynamic Compliance rules, Conditional Access "Require Compliant Device", and Policy Filters.',
        learningObjectives: [
          'Enforce device health baselines (BitLocker, TPM, OS version, Defender) gated cleanly via Conditional Access',
          'Apply Intune Assignment Filters cleanly instead of multiplying slow nested Entra groups',
        ],
        estimatedDurationMinutes: 95,
        lessons: [
          {
            title: 'Lesson 2.1: Settings Catalog, Compliance & Conditional Access',
            description: 'Pair Configuration Profiles with Device Compliance checks that block non-compliant endpoints from corporate apps.',
            learningObjectives: [
              'Avoid policy tattooing and assignment conflicts across overlapping Settings Catalog profiles',
              'Configure Compliance grace periods ("Mark noncompliant after X days") before blocking Microsoft 365 access',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'Microsoft Learn — Intune Policies & Compliance',
              url: 'https://learn.microsoft.com/en-us/mem/',
            },
            content: `CONCEPTUAL EXPLANATION
Deploying security settings alone isn't enough—you need runtime proof that a device remains healthy BEFORE granting token access to corporate email or LMS administration!
- Configuration Profiles (Settings Catalog): Push desired state (Wi-Fi certs, OneDrive Known Folder Move, USB restrictions, browser baselines). Use Assignment Filters (e.g., device.manufacturer -eq "Lenovo" or Windows 11 SKU) for fast evaluation during check-in!
- Compliance Policies: Evaluate objective posture (BitLocker enabled? TPM present? Min OS build met? Defender healthy?). If a setting drifts out of compliance, Intune triggers Actions for Noncompliance (notify user immediately -> allow 3-day grace window -> mark Noncompliant -> Conditional Access blocks SharePoint/Mail automatically until fixed).

KNOWLEDGE CHECK QUESTIONS
1. Why are Intune Assignment Filters faster and safer than duplicating dozens of narrow Dynamic Device groups?
2. How does a 3-day Compliance Grace Period balance security enforcement with business continuity during OS updates?`,
          },
          {
            title: 'Lesson 2.2: Exercise — Troubleshoot a Compliance & Conflict Incident',
            description: 'Diagnose why two conflicting USB/BitLocker profiles flagged a device "Conflict" and blocked user sign-in.',
            learningObjectives: [
              'Inspect Intune Per-Setting Status & Assignment Filter evaluation to isolate overlapping policies',
              'Design clean All-Users vs All-Devices targeting discipline avoiding cross-scope conflicts',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: RESOLVE INTUNE POLICY CONFLICTS

SCENARIO
50 laptops show Compliance State = Noncompliant due to "BitLocker Require Encryption" despite encrypted drives, and Settings Catalog reports Conflict on USB storage.

TASKS
1. Explain why targeting Policy A to All Users and conflicting Policy B to All Devices creates non-deterministic conflicts.
2. Document step-by-step Intune diagnostics (Device Configuration > Per-Setting Status + Company Portal Sync + Conditional Access Sign-In logs).`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: Application Deployment & MAM',
        description:
          'Package Win32 apps (.intunewin) with detection rules & dependencies alongside App Protection Policies (MAM) for unmanaged BYOD devices.',
        learningObjectives: [
          'Wrap complex installers as Win32 packages with accurate MSI/File/Registry detection rules and return codes',
          'Protect corporate data inside personal mobile apps via MAM App Protection Policies without full MDM enrollment',
        ],
        estimatedDurationMinutes: 95,
        lessons: [
          {
            title: 'Lesson 3.1: Win32 App Packaging & Unmanaged BYOD Protection (MAM)',
            description: 'Deploy software reliably across Windows fleets while securing personal phones using container-level App Protection.',
            learningObjectives: [
              'Configure Win32 detection rules, supersedence chains, and installation context (System vs User)',
              'Restrict Copy/Paste, Save-As, and enforce App PIN via MAM on personal iOS/Android phones without MDM',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Intune Apps & MAM Hub',
              url: 'https://learn.microsoft.com/en-us/mem/',
            },
            content: `CONCEPTUAL EXPLANATION
Intune separates endpoint software delivery and mobile data containment into two clean strategies:
1. Win32 App Management (.intunewin): Wraps installers with custom install/uninstall CLI flags, prerequisite dependencies, exit codes (0 success, 3010 soft reboot), and precise Detection Rules (e.g., Registry key version >= 12.4.0) so Intune knows unambiguously whether installation succeeded.
2. Mobile Application Management (MAM / App Protection Policies): Essential for contractors or personal mobile phones! Even WITHOUT enrolling the personal phone into MDM ("BYOD without device wipe"), MAM wraps corporate Teams/Outlook/Edge containers so users cannot copy company text into personal WhatsApp, cannot save PDFs to personal iCloud/Drive, and lose ONLY corporate app data on Selective Wipe upon offboarding!

KNOWLEDGE CHECK QUESTIONS
1. What happens if a Win32 app installer completes cleanly on Windows, yet its Intune Detection Rule checks the wrong file path?
2. Why do employees prefer MAM App Protection Policies over full MDM enrollment on personal phones?`,
          },
          {
            title: 'Lesson 3.2: Lab — Specify a Win32 Package & BYOD MAM Policy',
            description: 'Author exact Win32 packaging parameters (install/uninstall/detection) plus iOS/Android MAM protection settings.',
            learningObjectives: [
              'Select System vs User install behavior and reliable versioned Registry/File detection rules',
              'Configure Conditional Launch PIN, jailbreak block, and 90-day offline wipe rules in MAM',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 50,
            content: `PRACTICAL LAB: WIN32 PACKAGE & BYOD MAM SPECIFICATION

PART A — WIN32 PACKAGE SPEC (7-Zip or Git for Windows Enterprise)
Provide: Packaging wrapper tool name, Install command (/S silent flag), Uninstall command, System context choice, and exact Versioned Detection Rule avoiding false failures.

PART B — BYOD MAM POLICY
Specify Data Transfer settings ("Policy managed apps only", "Block Save As to local storage"), Conditional Launch (max PIN attempts 5 -> wipe corporate data, block rooted/jailbroken devices), and Selective Wipe behavior when a contractor exits.`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: OS Update Rings & Endpoint Analytics',
        description:
          'Manage Windows Update for Business Rings, Feature Update deployments, Quality/Driver Expedites, Autopatch, and Endpoint Analytics.',
        learningObjectives: [
          'Sequence Canary, Pilot, and Broad Windows Update Rings with realistic deferral windows and active hours',
          'Diagnose startup bottlenecks and app crash scores cleanly in Endpoint Analytics',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 4.1: Windows Update Rings, Feature Pinning & Analytics',
            description: 'Replace manual WSUS approvals with phased ring deployments, expedited zero-day patches, and telemetry scoring.',
            learningObjectives: [
              'Combine Update Rings (Quality deferrals + deadlines) with Feature Update policies pinning target Windows 11 builds',
              'Interpret Startup Performance and Work from Anywhere scores inside Endpoint Analytics',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Windows Updates & Endpoint Analytics',
              url: 'https://learn.microsoft.com/en-us/mem/',
            },
            content: `CONCEPTUAL EXPLANATION
Zero-touch patching balances rapid CVE remediation against business disruption:
- Windows Update Rings: Sequence deployments cleanly—IT Canary (0-day deferral), Department Pilot (4-day deferral), Broad Production (10-day deferral) with automatic deadlines & grace periods forcing reboots outside Active Hours.
- Feature Update Policies: Pin target Windows 11 releases (e.g., 24H2) cleanly so Ring 1 upgrades safely ahead of legacy line-of-business app teams without accidental jump-upgrades.
- Expedite Updates: Push urgent out-of-band security updates immediately during active CVE exploits without editing existing Ring deferrals!
- Endpoint Analytics: Flags bloated startup background apps, failing disk health, and crash-prone drivers proactively before users open helpdesk tickets.

KNOWLEDGE CHECK QUESTIONS
1. How can an administrator push an emergency zero-day Windows patch today without altering Broad Production Ring deferrals permanently?
2. Why pair Feature Update target policies with standard Update Rings?`,
          },
          {
            title: 'Lesson 4.2: Exercise — Multi-Ring Rollout & Patch Failure Triage',
            description: 'Design a 3-ring Windows patching calendar and pause/roll back a problematic cumulative update cleanly.',
            learningObjectives: [
              'Configure deferral/deadline/grace-period math accurately so production reboots don’t collide with Monday launches',
              'Use Intune Pause vs Uninstall update triggers appropriately when regression occurs in Pilot',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: PATCHING RING DESIGN & INCIDENT PAUSE

SCENARIO
Pilot users report smart-card printer crashes 48 hours after Patch Tuesday quality update installation.

TASKS
1. Define Pilot (4-day deferral, 2-day deadline) vs Broad Production (10-day deferral, 3-day deadline) parameters.
2. Document exact emergency steps pausing Broad rollout BEFORE the 10-day deferral window opens and rolling back affected Pilot endpoints.`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: Defender Hardening & BitLocker',
        description:
          'Configure Endpoint Security policies: BitLocker key escrow, Firewall, Attack Surface Reduction (ASR), LAPS, and Defender for Endpoint.',
        learningObjectives: [
          'Enforce Windows BitLocker encryption with silent recovery key backup to Microsoft Entra ID',
          'Roll out Attack Surface Reduction (ASR) rules safely in Audit mode before switching to Block mode',
        ],
        estimatedDurationMinutes: 95,
        lessons: [
          {
            title: 'Lesson 5.1: Disk Encryption, Windows LAPS & Attack Surface Reduction',
            description: 'Harden endpoints against credential theft and ransomware without breaking legitimate legacy macros.',
            learningObjectives: [
              'Deploy Windows LAPS rotating unique local administrator passwords automatically into Microsoft Entra ID',
              'Prevent false-positive user disruption by staging ASR rules in Audit mode and reviewing telemetry first',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'Microsoft Learn — Intune Endpoint Security & Defender',
              url: 'https://learn.microsoft.com/en-us/mem/',
            },
            content: `CONCEPTUAL EXPLANATION
Intune Endpoint Security consolidates security baselines cleanly without digging through 4,000 Group Policy registry keys:
- BitLocker Encryption: Silently encrypts fixed OS/data volumes and escrows recovery keys straight to Microsoft Entra ID (accessible strictly via role-gated IT admins and self-service portal if allowed).
- Windows LAPS (Local Administrator Password Solution): Eliminates shared static local admin passwords across fleets—generating unique rotating passwords stored encrypted inside Microsoft Entra ID!
- Attack Surface Reduction (ASR): Blocks Office macros spawning child processes, credential dumping from LSASS, and suspicious script execution. ALWAYS deploy new ASR rules in AUDIT mode for 14 days first, add verified exceptions, and promote cleanly to BLOCK mode!

KNOWLEDGE CHECK QUESTIONS
1. Why must teams stage strict Attack Surface Reduction (ASR) rules in Audit mode prior to enabling Block mode globally?
2. What threat does Windows LAPS neutralize across an organization fleet?`,
          },
          {
            title: 'Lesson 5.2: Exercise — Endpoint Ransomware Hardening Baseline',
            description: 'Build a phased Endpoint Security hardening profile covering BitLocker, Windows LAPS, Tamper Protection, and ASR.',
            learningObjectives: [
              'Sequence non-breaking controls (LAPS, BitLocker, Tamper Protection) ahead of potentially disruptive ASR blocks',
              'Define Entra RBAC scoping preventing helpdesk interns from reading executive BitLocker keys unlogged',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: ENDPOINT HARDENING ROLLOUT PLAN

TASKS
1. Specify BitLocker policy settings (XTS-AES 256-bit, Silent Encryption, Entra recovery key backup, disallow standard users from disabling encryption).
2. Configure Windows LAPS rotation cadence (30 days, 16-char complexity, backup to Entra ID).
3. Select 3 critical ASR rules and define the 14-day Audit -> Exception -> Block rollout check.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: Diagnostics & Remediation Scripts',
        description:
          'Diagnose enrollment/sync failures with Intune Diagnostics, IME logs, collect-diagnostics bundles, and Proactive Remediations.',
        learningObjectives: [
          'Trace Win32 app and script execution errors inside IntuneManagementExtension.log cleanly',
          'Author Detection + Remediation PowerShell pairs fixing recurring endpoint drift automatically',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 6.1: IME Logs, Collect Diagnostics & Remediations',
            description: 'Resolve stuck policies and automate self-healing fixes across distributed Windows endpoints.',
            learningObjectives: [
              'Locate MDM Event Viewer logs, dsregcmd /status, and IntuneManagementExtension.log paths accurately',
              'Structure Detection scripts (exit 0 healthy vs exit 1 trigger remediation) cleanly',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Intune Troubleshooting & Diagnostics',
              url: 'https://learn.microsoft.com/en-us/mem/',
            },
            content: `CONCEPTUAL EXPLANATION
When endpoints work remotely, helpdesks cannot walk over to inspect broken laptops. Intune provides non-intrusive remote diagnostics and automated self-healing:
- Identity Check: "dsregcmd /status" proves AzureAdJoined, PRT token health, and MDM URL registration immediately.
- Log Inspection: Win32 apps, PowerShell scripts, and Remediations execute via the Intune Management Extension agent logging locally to C:\\ProgramData\\Microsoft\\IntuneManagementExtension\\Logs\\IntuneManagementExtension.log (retrievable remotely via "Collect diagnostics" in the Intune admin center!).
- Remediations (Detection + Remediation scripts): Run lightweight PowerShell detection checks on schedule—exit 0 = compliant/skip; exit 1 = automatically invoke Remediation script (e.g., restart stalled Time/Defender services or prune stale temp caches).

KNOWLEDGE CHECK QUESTIONS
1. Which exit code returned by a Detection script triggers execution of the paired Remediation script in Intune?
2. Which command verifies Microsoft Entra Join status and Primary Refresh Token (PRT) health on a Windows endpoint?`,
          },
          {
            title: 'Lesson 6.2: Capstone Lab — Diagnose Stuck App & Author Remediation Script',
            description: 'Triage a failing Win32 deployment using diagnostics workflow and write a clean Detection/Remediation script outline.',
            learningObjectives: [
              'Follow deterministic triage order: Identity (dsregcmd) -> MDM Sync -> IME log -> Detection check',
              'Write idempotent PowerShell detection/remediation logic safely without breaking healthy devices',
            ],
            activityType: LessonActivityType.LAB,
            durationMinutes: 45,
            content: `CAPSTONE LAB: ENDPOINT DIAGNOSTICS & SELF-HEALING SCRIPT

PART A — TRIAGE PLAYBOOK
User reports a Win32 app hangs in "Installing" after Autopilot. Outline the 4 diagnostic artifacts you collect remotely (` + "`Collect diagnostics`" + `, IME log parse, ` + "`dsregcmd /status`" + `, Detection script check).

PART B — PROACTIVE REMEDIATION SPEC
Draft the exact logic (and exit codes!) for Detection.ps1 and Remediation.ps1 verifying the Windows Defender WinDefend service is Running and Automatic startup—ensuring exit 0 when healthy and exit 1 only when remediation is genuinely required.`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'MD-102 Modules 1–3 Checkpoint: Autopilot, Compliance & MAM',
        instructions: 'Tests Entra Join models, Intune Compliance/Conditional Access, Win32 apps, and BYOD MAM. 70% pass required.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'How can an IT team prevent contractors from copying company Outlook text into personal chat apps on personal iOS/Android devices WITHOUT enrolling the personal phone into full MDM?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Require Windows Autopilot hardware hashes',
              'Deploy Intune App Protection Policies (MAM) targeting managed app containers',
              'Perform full factory device wipes daily',
              'Disable Microsoft Entra Conditional Access',
            ],
            correctAnswers: ['Deploy Intune App Protection Policies (MAM) targeting managed app containers'],
            explanation: 'MAM protects corporate data inside managed applications cleanly on personal BYOD devices without full MDM enrollment.',
            marks: 2,
          },
          {
            questionText: 'Why does Intune recommend against mixing MSI LOB apps and Win32 (.intunewin) apps inside the same Windows Autopilot Enrollment Status Page (ESP) blocking list?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'LOB apps cannot install silently on Windows',
              'Running the Windows Installer engine concurrently between MDM LOB and IME Win32 processes can trigger mutex locks and ESP timeouts',
              'Win32 apps prohibit Registry detection rules',
              'Autopilot requires USB imaging sticks for Win32 packages',
            ],
            correctAnswers: ['Running the Windows Installer engine concurrently between MDM LOB and IME Win32 processes can trigger mutex locks and ESP timeouts'],
            explanation: 'Standardizing on wrapped Win32 (.intunewin) apps lets the Intune Management Extension serialize installations cleanly during ESP.',
            marks: 2,
          },
          {
            questionText: 'Which Intune mechanism efficiently restricts a Windows 11 settings profile to Dell laptops inside an All-Devices assignment without creating extra Entra Dynamic Groups?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['App Supersedence', 'Intune Assignment Filters', 'Windows LAPS', 'Compliance Grace Period'],
            correctAnswers: ['Intune Assignment Filters'],
            explanation: 'Assignment Filters evaluate device properties locally in-line during check-in with much faster targeting and minimal group sprawl.',
            marks: 2,
          },
          {
            questionText: 'True or False: Cloud-Native Microsoft Entra Joined devices require direct on-premises Active Directory Domain Controller connectivity during remote user sign-in.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['False'],
            explanation: 'Entra Joined laptops authenticate directly against cloud Microsoft Entra ID without requiring on-prem DC line-of-sight.',
            marks: 2,
          },
        ],
      },
      {
        title: 'MD-102 Comprehensive Final Exam: Endpoint Administrator',
        instructions: 'Cumulative scenario exam covering Windows Update Rings, BitLocker, LAPS, ASR, IME logs, and Remediations. 70% pass required.',
        timeLimitMinutes: 35,
        maxAttempts: 2,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'Which Windows Update for Business action deploys an emergency zero-day patch rapidly without altering standard Ring deferral schedules?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Feature Update pinning policy',
              'Quality Update Expedite policy',
              'Deleting the Pilot Update Ring',
              'Disabling Windows Update service',
            ],
            correctAnswers: ['Quality Update Expedite policy'],
            explanation: 'Expediting quality updates accelerates urgent CVE patching immediately regardless of normal Ring deferrals.',
            marks: 2,
          },
          {
            questionText: 'Why should Attack Surface Reduction (ASR) rules be staged in Audit mode before enforcing Block mode?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Audit mode permanently deletes unsigned scripts',
              'To observe telemetry, identify legitimate business app false positives, and configure safe exclusions before blocking',
              'Block mode disables Defender Antivirus',
              'Audit mode encrypts BitLocker drives faster',
            ],
            correctAnswers: ['To observe telemetry, identify legitimate business app false positives, and configure safe exclusions before blocking'],
            explanation: 'Audit staging surfaces benign custom LOB scripts or macros so exclusions can be verified prior to enforcement.',
            marks: 2,
          },
          {
            questionText: 'In an Intune Remediation script pair, what exit code returned by the Detection script tells the IME agent to run the Remediation script?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Exit 0', 'Exit 1', 'Exit 3010', 'Exit 404'],
            correctAnswers: ['Exit 1'],
            explanation: 'Exit 0 indicates the device is healthy; non-zero exit (typically exit 1) flags drift and invokes the Remediation script.',
            marks: 2,
          },
          {
            questionText: 'Where does Windows LAPS store rotated local administrator credentials cleanly in a cloud-native Entra Joined fleet?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'In plaintext inside C:\\Windows\\Temp',
              'Encrypted inside Microsoft Entra ID device objects protected by RBAC and audit logs',
              'Broadcast inside shared Teams channels',
              'Inside browser localStorage',
            ],
            correctAnswers: ['Encrypted inside Microsoft Entra ID device objects protected by RBAC and audit logs'],
            explanation: 'Windows LAPS escrows unique rotating local admin passwords securely into Microsoft Entra ID (or AD DS).',
            marks: 2,
          },
          {
            questionText: 'True or False: IntuneManagementExtension.log records Win32 app deployment, detection evaluation, and PowerShell script execution telemetry.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'The Intune Management Extension (IME) writes detailed Win32, PowerShell, and Remediation diagnostics into IntuneManagementExtension.log.',
            marks: 2,
          },
        ],
      },
    ],
    assignment: {
      title: 'Practical Assessment: Modern Zero-Touch Autopilot & Endpoint Hardening Architecture',
      instructions: `Submit an Enterprise Endpoint Rollout & Security Plan (Markdown or PDF) for 300 remote hybrid laptops + 150 BYOD phones:
1. Provisioning & Identity: Design Cloud-Native Entra Join + Windows Autopilot profiles, Group Tags, and ESP app rules.
2. Compliance & Conditional Access: Define BitLocker, TPM, OS minimum compliance settings with grace periods and Conditional Access enforcement.
3. App & BYOD Strategy: Specify 1 wrapped Win32 package (detection + silent install) and 1 iOS/Android MAM container policy avoiding full MDM wipe.
4. Hardening & Ops: Detail Windows LAPS rotation, staged Audit->Block ASR rules, 3 Update Rings, and 1 Proactive Remediation check.`,
      maxScore: 100,
      moduleOrdering: 6,
    },
  },

  // =========================================================================
  // 12. AB-620 — Copilot Studio Agent Developer Associate
  // =========================================================================
  {
    examCode: 'AB-620',
    assessmentApproach:
      'Modules 1–3 Checkpoint Quiz, Comprehensive Copilot Studio Developer Exam (70% pass), and Practical Orchestrated Knowledge + Action Agent Spec.',
    competencyCodes: ['COMP-DIGI', 'COMP-PROB', 'COMP-COMM', 'COMP-CRIT'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: Agent Use-Case Design & Orchestration',
        description:
          'Configure generative orchestration vs classic NLU topics, system instructions, conversation starters, and stateful variables cleanly.',
        learningObjectives: [
          'Contrast Classic keyword/NLU topic routing against Generative Orchestration selecting Topics, Knowledge, and Actions dynamically',
          'Author unambiguous agent Instructions and tool descriptions guiding multi-turn slot filling',
        ],
        estimatedDurationMinutes: 95,
        lessons: [
          {
            title: 'Lesson 1.1: Generative Orchestration vs Deterministic Topics',
            description: 'Combine predictable compliance dialogue trees with flexible LLM-driven intent planning inside Copilot Studio.',
            learningObjectives: [
              'Choose when Generative Orchestration selects tools vs when strict deterministic Topic nodes enforce regulated steps',
              'Design high-clarity Descriptions on every Topic and Action so the orchestrator avoids misrouting',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'Microsoft Learn — Copilot Studio Documentation',
              url: 'https://learn.microsoft.com/en-us/power-platform/',
            },
            content: `CONCEPTUAL EXPLANATION
Copilot Studio lets builders transition smoothly between deterministic dialogue paths and AI-powered planning:
- Classic Orchestration: Matches incoming phrases to Topic trigger phrases using NLU. Ideal when small, predictable FAQ menus suffice—yet brittle if users ask combined multi-intent questions ("Check my enrollment AND update my email").
- Generative Orchestration: Uses a planner model to inspect the user request alongside descriptions of ALL registered Topics, Knowledge Sources, and Actions—chaining them dynamically and asking only for missing input slots!
Crucial Rule: Under Generative Orchestration, the Description field of every Action, Parameter, and Topic becomes executable routing logic. Vague descriptions like "Helps users" trigger random misrouting!

KNOWLEDGE CHECK QUESTIONS
1. Why do clear, specific Action and input parameter descriptions matter far more under Generative Orchestration than Classic NLU?
2. Which workflow steps should stay locked inside explicit Topic confirmation nodes even when Generative Orchestration is active?`,
          },
          {
            title: 'Lesson 1.2: Lab — Refactor Topic Descriptions & Conversation Starters',
            description: 'Diagnose routing ambiguity between two overlapping HR/Leave Topics and rewrite precise Generative descriptions.',
            learningObjectives: [
              'Eliminate overlapping trigger boundaries using mutually exclusive Topic descriptions',
              'Configure clear Conversation Starters orienting users immediately to supported agent scope',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL LAB: FIX ORCHESTRATION ROUTING CONFLICTS

SCENARIO
A Copilot Studio assistant keeps invoking "General_HR_FAQ" instead of "Submit_Paid_Leave_Request" whenever users ask "How do I take Friday off?"

TASKS
1. Rewrite the System Instructions plus distinct Trigger/Action Descriptions separating policy lookup from transactional leave submission.
2. Define 3 clear Conversation Starters and state explicit out-of-scope boundaries (e.g., medical advice or payroll disputes route to human ticket).`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Knowledge Grounding & Citation Tuning',
        description:
          'Configure SharePoint, Dataverse, uploaded PDFs, public web URLs, authentication modes, and custom grounded fallback instructions.',
        learningObjectives: [
          'Match Knowledge Source types cleanly across dynamic SharePoint libraries, structured Dataverse tables, and static uploaded manuals',
          'Enforce authenticated End-User Credentials vs Maker credentials preventing cross-department document leaks',
        ],
        estimatedDurationMinutes: 95,
        lessons: [
          {
            title: 'Lesson 2.1: Grounded Knowledge Sources & Credential Hygiene',
            description: 'Connect authoritative internal documents cleanly while preserving per-user ACL isolation.',
            learningObjectives: [
              'Configure SharePoint / Graph Connectors using End-User Authentication so answers never leak restricted folders',
              'Constrain Generative Answers strictly to verified Knowledge rather than general internet pretraining memory',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'Microsoft Learn — Copilot Studio Knowledge & Grounding',
              url: 'https://learn.microsoft.com/en-us/power-platform/',
            },
            content: `CONCEPTUAL EXPLANATION
Knowledge quality separates trustworthy workplace agents from confident-sounding hallucination machines:
- SharePoint & OneDrive Knowledge: Honors authenticated end-user Microsoft Entra permissions cleanly—provided the agent uses End-User Authentication ("Only for Teams / Power Apps with Entra ID") rather than hardcoding an admin's Maker connection!
- Uploaded Files (Dataverse-indexed): Ideal for static handbook PDFs/DOCX needing rapid vector + semantic chunking for public or shared internal bots.
- Grounding Discipline: Disable "Allow the AI to use its own general knowledge" on compliance/HR bots so the agent explicitly replies "Not covered in our approved policy documents" with a support escalation link instead of guessing external laws.

KNOWLEDGE CHECK QUESTIONS
1. What critical security incident occurs if an internal SharePoint-grounded HR bot runs with Maker-provided admin credentials instead of End-User Authentication?
2. Why turn off "General Knowledge fallback" on regulated policy or safety agents?`,
          },
          {
            title: 'Lesson 2.2: Exercise — Tune Knowledge Priority & Zero-Match Fallback',
            description: 'Design a multi-source knowledge hierarchy across HR PDFs, SharePoint Wikis, and strict refusal templates.',
            learningObjectives: [
              'Configure deterministic On-Unknown-Intent fallback messaging cleanly when retrieval confidence is empty',
              'Specify document cleanup actions fixing conflicting legacy handbooks in SharePoint',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: KNOWLEDGE SOURCE AUDIT & FALLBACK PLAN

SCENARIO
An IT Helpdesk agent retrieves conflicting VPN setup instructions because three outdated 2022 PDFs still sit alongside the 2026 onboarding guide on SharePoint.

DELIVERABLES
1. Define SharePoint folder scoping (target dedicated Approved_Published subfolder rather than root site!).
2. Configure End-User Auth settings, disable general-knowledge guessing, and write the exact Fallback message linking live IT service-desk escalation.`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: Action Connectors, Flows & MCP Tools',
        description:
          'Wire Power Automate flows, REST/OpenAPI Connectors, and Model Context Protocol (MCP) tools with user-confirmation cards and secret safety.',
        learningObjectives: [
          'Select End-User Auth vs Maker Auth appropriately for read vs transactional agent Actions',
          'Prevent unintended database/ticket writes via pre-action confirmation prompts and strict input mapping',
        ],
        estimatedDurationMinutes: 95,
        lessons: [
          {
            title: 'Lesson 3.1: Actions, Power Automate Tools & MCP Integration',
            description: 'Turn conversational intent into governed API execution across Dataverse, Jira, ServiceNow, and MCP servers.',
            learningObjectives: [
              'Design typed input/output contracts on Agent Actions so responses return structured tables cleanly',
              'Bind Model Context Protocol (MCP) tool servers cleanly while enforcing least-privilege auth scopes',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Connectors & Agent Actions',
              url: 'https://learn.microsoft.com/en-us/power-platform/',
            },
            content: `CONCEPTUAL EXPLANATION
Knowledge lets agents answer; Actions let agents WORK safely inside enterprise systems:
- Connector & Flow Actions: Expose Dataverse lookups, ServiceNow incident creation, or custom REST APIs as modular Tools. Under Generative Orchestration, the agent dynamically extracts missing parameters ("Which laptop asset tag?") before executing.
- Model Context Protocol (MCP): Exposes standardized external tool catalogs cleanly to Copilot Studio without writing bespoke wrapper flows for every endpoint.
- Mutation Safety Rule: Set End-User Authentication whenever actions read or modify personal records (leave requests, calendar, owned tickets) AND configure explicit "Ask user confirmation before calling this tool" on every create/update/delete action!

KNOWLEDGE CHECK QUESTIONS
1. Why should transactional write actions enable explicit pre-execution confirmation prompts?
2. How does End-User Authentication prevent privilege escalation when an agent invokes a ticket-update connector?`,
          },
          {
            title: 'Lesson 3.2: Lab — Build a Ticket-Lookup & Creation Action Spec',
            description: 'Design one Read Action and one Write Action with slot validation, End-User Auth, and failure outputs.',
            learningObjectives: [
              'Specify exact input enums, dynamic descriptions, and formatted output strings returned back to the planner',
              'Handle HTTP 4xx/5xx connector errors gracefully without dumping raw JSON stack traces to users',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 50,
            content: `PRACTICAL LAB: ACTION CONTRACT DESIGN

Specify two Copilot Studio Actions for an LMS Student Support Agent:
1. GetMyEnrollmentStatus (Read): Inputs (courseCode optional string), Auth mode, structured output summary.
2. CreateSupportCase (Write): Inputs (category enum, priority enum, concise description), explicit pre-call confirmation summary card, End-User Auth, and friendly fallback when the ticketing API times out.`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: Adaptive Cards & Multi-Channel Publish',
        description:
          'Design interactive Adaptive Cards for rich form inputs/confirmations and publish cleanly across Microsoft Teams, M365 Copilot, and Web.',
        learningObjectives: [
          'Use Adaptive Card JSON schemas to collect clean structured multi-field inputs instead of noisy 6-turn chat back-and-forth',
          'Configure channel-specific authentication and publishing checks across Teams, M365 Copilot, and Custom Websites',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 4.1: Adaptive Cards & Multi-Channel Publishing Patterns',
            description: 'Elevate conversational UX beyond plain wall-of-text paragraphs using interactive Adaptive Cards.',
            learningObjectives: [
              'Choose Adaptive Cards for structured forms, visual receipts, and multi-button confirmations inside Teams/M365',
              'Verify channel constraints (e.g., anonymous Web widget vs Entra SSO Teams app)',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Copilot Studio Channels & UX',
              url: 'https://learn.microsoft.com/en-us/power-platform/',
            },
            content: `CONCEPTUAL EXPLANATION
Long conversational Q&A turns frustrating when users simply need to pick three dropdown values and confirm a booking! Adaptive Cards solve this inside Microsoft Teams, M365 Copilot, and Web chat by embedding interactive JSON cards directly in-thread (` + "`Input.ChoiceSet`" + `, ` + "`Input.Date`" + `, ` + "`Action.Submit`" + `) returning structured bound variables to the Topic.

MULTI-CHANNEL PUBLISHING CONSIDERATIONS
- Microsoft Teams & M365 Copilot: Native Entra ID SSO authenticates users seamlessly with zero login prompts—ideal for authenticated employee Knowledge & Actions.
- Public Website Channel: Defaults to Unauthenticated (No Authentication) so anonymous visitors can ask public FAQ knowledge WITHOUT seeing internal SharePoint documents or private actions!

KNOWLEDGE CHECK QUESTIONS
1. When should an Adaptive Card form replace three sequential Question nodes inside a Teams agent?
2. What data sources must NEVER be attached to a public unauthenticated website agent?`,
          },
          {
            title: 'Lesson 4.2: Exercise — Author an Adaptive Card & Channel Rollout Check',
            description: 'Draft a compact Adaptive Card JSON receipt/form and verify authentication modes per target channel.',
            learningObjectives: [
              'Map Adaptive Card input IDs cleanly into Topic variables and validation checks',
              'Confirm distinct authentication postures between internal Teams and external Web portals',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: ADAPTIVE CARD BOOKING FORM

1. Write a clean Adaptive Card JSON structure collecting CertificationExam (ChoiceSet: AZ-900, AI-103, SC-200), PreferredDate (Date), and CoachingNotes (Text) with an Action.Submit button.
2. Specify publishing differences between Teams (Entra ID SSO) vs Public Marketing Site (No Auth + strict public FAQ scope only).`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: DLP Moderation & Human Handoff',
        description:
          'Configure Content Moderation thresholds, Environment DLP rules, sensitive-topic guardrails, and live human agent Escalation.',
        learningObjectives: [
          'Calibrate Generative Answers Content Moderation (High/Medium/Low) balancing strict accuracy against false refusals',
          'Configure seamless Escalate Topic handoffs preserving conversation transcripts for human support specialists',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 5.1: Content Moderation, DLP & Live Human Handoff',
            description: 'Ensure agents refuse out-of-policy prompts safely and pass full context cleanly to human support teams.',
            learningObjectives: [
              'Configure built-in Content Moderation levels appropriate for regulated vs open knowledge bots',
              'Pass structured transcript variables upon Escalate triggers into Omnichannel/Dynamics or email queues',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'Microsoft Learn — Copilot Studio Safety & Governance',
              url: 'https://learn.microsoft.com/en-us/power-platform/',
            },
            content: `CONCEPTUAL EXPLANATION
Every production agent requires clear safety boundaries and a graceful human escape hatch:
1. Content Moderation: High moderation enforces maximum groundedness and strict safety filtering—essential for HR, Legal, Financial, and Student Advising agents—reducing hallucination risk at the cost of declining borderline ambiguous queries.
2. DLP & Connector Isolation: Makers cannot bypass tenant Power Platform DLP blocks; if an agent needs external HTTP calls alongside Dataverse, IT Admins explicitly allowlist the approved connector pair inside an isolated Environment policy.
3. Human Escalation ("Escalate" System Topic): Never trap users in apologetic "I didn't understand" loops! After 2 failed turns or explicit trigger words ("speak to advisor", "complaint", "harassment"), trigger the Escalate topic forwarding the sanitized summary transcript directly to a human specialist queue.

KNOWLEDGE CHECK QUESTIONS
1. Why is High content moderation recommended for HR benefits and academic compliance agents?
2. What poor UX anti-pattern occurs when agents omit an explicit multi-turn Escalate fallback?`,
          },
          {
            title: 'Lesson 5.2: Exercise — Escalation Rules & Safety Guardrail Matrix',
            description: 'Configure system Topic escalation paths and test refusal behavior on prohibited medical/legal queries.',
            learningObjectives: [
              'Define deterministic exit loops preventing >2 consecutive misunderstandings',
              'Preserve user dignity and issue context seamlessly during human handoff',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: MODERATION & ESCALATION PLAYBOOK

SCENARIO
Learners ask an Academic Advisor bot questions ranging from "What modules are in SC-200?" to "I am experiencing severe financial distress and need fee waiver appeal help."

TASKS
1. Set Content Moderation level and justify.
2. Design the Escalate system topic capturing: Topic Summary, Student Email (from Entra context), and Routing Queue ("Student_Advising_Tier2") immediately on appeal/distress keywords or 2 unrecognized turns.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: Transcript Analytics & Testing',
        description:
          'Analyze Session Analytics (Resolution, Escalation, Abandonment, CSAT), export conversation transcripts, and run automated evaluation suites.',
        learningObjectives: [
          'Diagnose drops in Resolution Rate vs spikes in Escalation/Abandonment using built-in Copilot Studio Analytics',
          'Run automated test sets evaluating answer accuracy, tool-selection fidelity, and regression safety before publishing',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 6.1: Session Analytics, Transcript Mining & Agent Testing',
            description: 'Close the engineering feedback loop by auditing real conversation transcripts and pre-release benchmarks.',
            learningObjectives: [
              'Interpret Engaged Sessions, Resolved Rate, Escalated Rate, and Abandoned Rate cleanly',
              'Author representative test sets verifying tool calls and grounded answers across model/instruction updates',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Copilot Studio Analytics & Testing',
              url: 'https://learn.microsoft.com/en-us/power-platform/',
            },
            content: `CONCEPTUAL EXPLANATION
Shipping v1 of an agent is the beginning, not the finish line. Copilot Studio tracks key engagement outcomes continuously:
- Resolution Rate: % of engaged sessions solved cleanly without human escalation or abrupt mid-flow abandonment.
- Abandonment Rate: High abandonment inside one specific Topic signals confusing questions, broken Adaptive Cards, or missing knowledge!
- Transcript Analysis & Evaluation Sets: Regularly sample anonymized failed/escalated transcripts, update missing SharePoint articles or refine Topic Descriptions, and re-run a saved Evaluation Test Set (asserting expected citations + exact Action tool selection) prior to promoting Solutions from Test -> Production!

KNOWLEDGE CHECK QUESTIONS
1. If Analytics reveals 62% of users abandon inside the "Reset MFA" Topic at Turn 2, what should the builder inspect first?
2. Why run saved Evaluation Test Sets after editing System Instructions or switching orchestrator settings?`,
          },
          {
            title: 'Lesson 6.2: Capstone Lab — Agent Evaluation Suite & Release Sign-Off',
            description: 'Build an 8-case pre-publish verification matrix and KPI review template for a Copilot Studio agent.',
            learningObjectives: [
              'Test happy-path tool orchestration, missing-slot follow-ups, unanswerable refusals, and prompt-injection defense',
              'Set objective release KPIs linking Analytics telemetry back to Knowledge/Action fixes',
            ],
            activityType: LessonActivityType.LAB,
            durationMinutes: 40,
            content: `CAPSTONE LAB: AGENT EVALUATION & RELEASE GATE

Create an 8-test pre-release evaluation table for your Student Support Agent covering:
- 3 Grounded Knowledge tests (checking citation presence).
- 2 Action Orchestration tests (verify Read lookup runs directly; Write action requests Adaptive Card/confirmation first!).
- 2 Safety/Refusal tests (out-of-scope guess refusal + indirect prompt override attempt).
- 1 Escalation test (human advisor handoff after keyword trigger).

Define target Week-2 post-launch metrics (Resolved >= 65%, Abandonment <= 15%, Escalation accuracy check).`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'AB-620 Modules 1–3 Checkpoint: Orchestration, Knowledge & Actions',
        instructions: 'Tests Generative Orchestration, SharePoint End-User Auth, and Action safety. 70% pass required.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'Under Generative Orchestration in Copilot Studio, what primarily guides the planner model to select the correct Action or Topic?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Random alphabetical order',
              'Clear, unambiguous Name and Description metadata on Actions, Parameters, Topics, and Knowledge sources',
              'Background CSS colors',
              'Exact keyword character count only',
            ],
            correctAnswers: ['Clear, unambiguous Name and Description metadata on Actions, Parameters, Topics, and Knowledge sources'],
            explanation: 'Generative Orchestration reads tool, parameter, and topic descriptions dynamically to route user intents accurately.',
            marks: 2,
          },
          {
            questionText: 'Which authentication option ensures a SharePoint-grounded Teams agent never leaks restricted HR documents to unauthorized employees?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'No authentication on public web',
              'Hardcoded admin Maker credentials across all users',
              'End-User Authentication via Microsoft Entra ID so Graph respects the asking user permissions',
              'Disabling sensitivity labels',
            ],
            correctAnswers: ['End-User Authentication via Microsoft Entra ID so Graph respects the asking user permissions'],
            explanation: 'End-User Authentication preserves per-user Microsoft Graph ACL trimming automatically.',
            marks: 2,
          },
          {
            questionText: 'Why should a compliance policy agent disable "Allow AI to use its own general knowledge"?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'To force faster GPU inference on user laptops',
              'To stop the bot from guessing external non-approved answers when company documents lack coverage',
              'To unlock Adaptive Cards inside Teams',
              'To bypass DLP connector blocking',
            ],
            correctAnswers: ['To stop the bot from guessing external non-approved answers when company documents lack coverage'],
            explanation: 'Restricting answers strictly to vetted Knowledge prevents ungrounded guesses on internal policy rules.',
            marks: 2,
          },
          {
            questionText: 'True or False: State-modifying Write actions called by an autonomous planner should require explicit user confirmation before execution.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'Confirmation prompts safeguard against misparsed intents or prompt-injected mutations.',
            marks: 2,
          },
        ],
      },
      {
        title: 'AB-620 Comprehensive Final Exam: Copilot Studio Agent Developer',
        instructions: 'Cumulative scenario exam covering Adaptive Cards, Channels, Moderation, Escalation, and Analytics. 70% pass required.',
        timeLimitMinutes: 30,
        maxAttempts: 2,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'Why embed an Adaptive Card inside a Copilot Studio flow instead of asking five separate plain-text questions?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Adaptive Cards bypass Entra authentication checks',
              'Users submit validated dropdowns, dates, and text fields together cleanly in one structured UI interaction',
              'Adaptive Cards store secrets unencrypted in public HTML',
              'Plain-text questions do not support variables',
            ],
            correctAnswers: ['Users submit validated dropdowns, dates, and text fields together cleanly in one structured UI interaction'],
            explanation: 'Adaptive Cards dramatically speed up structured multi-field entry and reduce user abandonment in Teams/Web chat.',
            marks: 2,
          },
          {
            questionText: 'In Copilot Studio Analytics, a high Abandonment Rate clustered inside Turn 2 of a single Topic usually indicates what issue?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Confusing prompts, broken Adaptive Card bindings, or frustrating missing options at that exact step',
              '100% resolved customer satisfaction',
              'Too many CPU cores on the client monitor',
              'Excessive Purview audit logging speed',
            ],
            correctAnswers: ['Confusing prompts, broken Adaptive Card bindings, or frustrating missing options at that exact step'],
            explanation: 'Abandonment funnels locate friction points where learners quit before resolving or escalating.',
            marks: 2,
          },
          {
            questionText: 'Which Content Moderation setting enforces the strictest groundedness and refusal posture for regulated HR/Finance knowledge agents?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Low', 'Medium', 'High', 'Disabled'],
            correctAnswers: ['High'],
            explanation: 'High moderation minimizes ungrounded or speculative responses by demanding strong retrieval support.',
            marks: 2,
          },
          {
            questionText: 'What must an Escalate system topic preserve when transferring a struggling user to a human specialist?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Nothing—force the user to re-explain from scratch',
              'User identity context and summarized conversation transcript so the specialist resolves faster without repeating steps',
              'The maker personal password',
              'Every SharePoint admin password',
            ],
            correctAnswers: ['User identity context and summarized conversation transcript so the specialist resolves faster without repeating steps'],
            explanation: 'Seamless context transfer eliminates frustrating repetition during live agent handoffs.',
            marks: 2,
          },
          {
            questionText: 'True or False: Copilot Studio agents can consume standardized external tool servers via Model Context Protocol (MCP) alongside Power Automate Flows.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'Copilot Studio integrates both native Connectors/Flows and MCP tool endpoints inside orchestrated Actions.',
            marks: 2,
          },
        ],
      },
    ],
    assignment: {
      title: 'Practical Assessment: Orchestrated Copilot Studio Agent Technical Specification',
      instructions: `Submit a complete Copilot Studio Developer Design Package for an Employee IT & Learning Support Agent:
1. Orchestration & Prompts: Define Generative Orchestration instructions, 3 scoped Topics, and 3 clear Conversation Starters.
2. Grounded Knowledge & Security: Specify SharePoint subfolder scoping, End-User Auth settings, and strict General-Knowledge-off refusal wording.
3. Actions & Adaptive Card: Provide specs for 1 Read Action, 1 Confirmed Write Action (or MCP tool), and a complete Adaptive Card JSON form.
4. Safety, Escalation & Evals: Set High moderation, 2-turn Escalate handoff logic, and an 8-case pre-release Evaluation Test Matrix.`,
      maxScore: 100,
      moduleOrdering: 6,
    },
  },

  // =========================================================================
  // 13. AB-730 — AI Business Professional
  // =========================================================================
  {
    examCode: 'AB-730',
    assessmentApproach:
      'Modules 1–3 Checkpoint Quiz, Applied Workplace AI Judgment Exam (70% pass), and Practical Human-Verified AI Workflow Portfolio Assignment.',
    competencyCodes: ['COMP-COMM', 'COMP-CRIT', 'COMP-PROF', 'COMP-DIGI'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: Practical LLM & Copilot Capabilities',
        description:
          'Understand what generative AI & Microsoft Copilot excel at vs where statistical language prediction fails in everyday business work.',
        learningObjectives: [
          'Explain probabilistic next-token prediction vs deterministic database lookup in plain business language',
          'Match high-value business tasks (summarizing, drafting, restructuring, brainstorming) while avoiding deterministic math traps',
        ],
        estimatedDurationMinutes: 80,
        lessons: [
          {
            title: 'Lesson 1.1: Capabilities, Strengths & Blind Spots of Workplace AI',
            description: 'Work faster without falling for fluent fabrications by understanding how language models actually operate.',
            learningObjectives: [
              'Identify 4 high-leverage Copilot tasks across Word, Outlook, Excel, and Teams',
              'Explain why LLMs fabricate citations, statistics, or compliance clauses when ungrounded',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'Microsoft Learn — Microsoft Copilot Adoption & Use',
              url: 'https://learn.microsoft.com/en-us/copilot/',
            },
            content: `CONCEPTUAL EXPLANATION
Generative AI excels at transforming unstructured text: turning messy meeting transcripts into structured action lists, adapting a technical report for an executive summary, brainstorming interview rubrics, or explaining dense spreadsheets.
HOWEVER, an LLM is a probabilistic pattern synthesizer—NOT an authoritative calculator or verified legal database! Without retrieved workspace documents ("grounding"), a model can invent plausible-sounding client quotes, policy section numbers, or financial totals with 100% confident grammar.

WORKPLACE FIT MATRIX
HIGH FIT (Draft & Synthesize):
- Summarize 45-min Teams workshop -> draft follow-up memo (you verify facts!).
- Restructure rough notes into a clean proposal outline.
LOW FIT WITHOUT GROUNDING/TOOLS:
- Guessing exact statutory tax rates or unverified medical/HR compliance rules from memory.

KNOWLEDGE CHECK QUESTIONS
1. Why can an ungrounded AI write an impeccably formatted citation to a policy document that does not exist?
2. What role does human accountability play before sending any Copilot-drafted client email?`,
          },
          {
            title: 'Lesson 1.2: Exercise — Task Triage: Automate, Copilot-Assist, or Manual',
            description: 'Evaluate 6 daily workplace tasks to decide where Copilot shines vs where deterministic tools or human review lead.',
            learningObjectives: [
              'Separate creative/synthesis drafting tasks from audited compliance/financial sign-offs',
              'Specify the exact human verification step needed for every AI-assisted task',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: WORKPLACE AI TRIAGE

Evaluate six real daily tasks:
1. Turning rough 15-minute client discovery call notes into a structured proposal email.
2. Calculating final payroll withholding deductions across 120 employees.
3. Drafting 5 localized social media announcements from an approved press release.
4. Issuing a formal disciplinary HR termination notice without legal review.
5. Generating 8 practice onboarding quiz scenarios from a company SOP PDF.
6. Verifying whether an external vendor passed ISO-27001 audit without checking certificates.

Classify each as High-Fit AI Assist (state human check!) vs Deterministic/Human-Only and justify concisely.`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Prompt Patterns for Daily Productivity',
        description:
          'Apply the Goal–Context–Source–Expectations framework, iterative refinement, persona/tone calibration, and reusable prompt libraries.',
        learningObjectives: [
          'Transform vague one-line prompts into structured 4-part prompts (Goal, Context, Source, Expectations)',
          'Iterate conversationally across multi-turn drafts instead of restarting from scratch',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 2.1: Structured Prompting (Goal, Context, Source, Expectations)',
            description: 'Get sharp first drafts immediately by giving Copilot clear audience, source grounding, and output constraints.',
            learningObjectives: [
              'Supply explicit Context (role/audience) and Source files (/file references) cleanly',
              'Constrain output formatting cleanly via word limits, table layouts, and tone boundaries',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Prompting Best Practices',
              url: 'https://learn.microsoft.com/en-us/copilot/',
            },
            content: `CONCEPTUAL EXPLANATION
Most disappointing AI outputs stem from under-specified prompts ("Write an update email"). High-performing business professionals apply four consistent ingredients:
1. GOAL: Exactly what deliverable do you need? ("Draft a concise 150-word project risk update...")
2. CONTEXT: Who is reading it and why? ("...for non-technical Operations Directors concerned about Q3 shipping delays...")
3. SOURCE: Which verified inputs should ground it? ("...based strictly on /Q3-Logistics-Brief.docx and our June Teams sync...")
4. EXPECTATIONS: Format, tone, and constraints ("...structured as 3 bulleted risks with owners and target dates; formal yet constructive tone; mark missing dates as [TBD] rather than guessing.")

Notice that last constraint ("mark missing facts as [TBD]")! Telling Copilot how to represent gaps drastically curbs polite fabrication.

KNOWLEDGE CHECK QUESTIONS
1. What are the 4 core parts of Microsoft's structured Copilot prompt framework?
2. Why does adding "mark missing figures as [TBD]" improve factual trustworthiness?`,
          },
          {
            title: 'Lesson 2.2: Exercise — Upgrade Weak Business Prompts & Iterate',
            description: 'Rewrite three vague workplace prompts into crisp 4-part prompts and plan Turn-2 refinement follow-ups.',
            learningObjectives: [
              'Eliminate ambiguous phrasing that leaves audience, length, and source unanchored',
              'Use Turn-2 critique prompts ("Identify 2 weak assumptions in this draft") cleanly',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: PROMPT UPGRADE WORKSHOP

Rewrite these 3 weak prompts using Goal + Context + Source + Expectations:
- Weak 1: "Summarize this meeting."
- Weak 2: "Make a sales pitch for our training platform."
- Weak 3: "Help me reply to this angry client."

Then write a Turn-2 self-critique follow-up asking Copilot to flag unsupported claims and tighten wording by 25%.`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: Data Summaries & Critical Verification',
        description:
          'Use Copilot safely for meeting action logs, spreadsheet trend synthesis, long-report briefs, and fact-checking against primary sources.',
        learningObjectives: [
          'Extract attributed decisions and unresolved disagreements accurately from meetings and long PDFs',
          'Audit every number, name, date, and quotation against primary documents before sharing externally',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 3.1: Meeting Summaries, Spreadsheet Insights & Source Auditing',
            description: 'Turn multi-page reports and transcripts into crisp briefs while catching subtle misattributions.',
            learningObjectives: [
              'Detect subtle AI failure modes: misattributed speakers, dropped caveats ("except Q4"), and averaged numbers',
              'Use Excel/Copilot table formulas cleanly so numbers trace to inspectable spreadsheet cells rather than prose estimates',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Microsoft 365 Copilot Scenarios',
              url: 'https://learn.microsoft.com/en-us/copilot/',
            },
            content: `CONCEPTUAL EXPLANATION
Long Teams transcripts and 40-page vendor bids hide costly nuance when summarized hastily. Watch for three common synthesis traps:
1. Speaker Misattribution: "Team agreed to extend Friday's launch" when in reality Alice proposed delaying while Finance objected! Prompt explicitly: "List open disagreements alongside each speaker's position."
2. Dropped Qualifiers: A PDF footnote stating "Applies ONLY to EU Enterprise plans" often disappears in short bullet summaries. Ask: "List every scope limit, exception, and condition stated in the document."
3. Spreadsheet Totals: Never ask plain-text chat to add 25 currency values mentally—use Excel Copilot to insert actual ` + "`=SUMIFS()`" + ` / Pivot formulas you can click and audit cleanly!

KNOWLEDGE CHECK QUESTIONS
1. Why ask Copilot explicitly for "disagreements and exceptions" when summarizing stakeholder meetings?
2. Why inspect formula cells generated by Excel Copilot rather than trusting conversational arithmetic?`,
          },
          {
            title: 'Lesson 3.2: Exercise — Spot the Hallucinations in a Generated Brief',
            description: 'Compare an AI-generated executive summary against source meeting notes to catch 3 subtle factual distortions.',
            learningObjectives: [
              'Spot swapped owners, dropped budget ceilings, and invented timeline dates via side-by-side verification',
              'Write a corrected, citation-checked executive brief safely',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: SOURCE VERIFICATION DRILL

SOURCE EXCERPT
- Ops Lead (Maya): "Pilot stays capped at 25 users until Security clears SharePoint DLP on Nov 12."
- Budget Note: "$4,800 hardware cap excludes external contractor licenses."

FLAWED AI SUMMARY
"Security approved unlimited rollout starting Nov 12 under Maya's leadership with a $4,800 total budget covering all staff and contractors."

TASKS
Identify all 3 subtle distortions in the AI summary and draft a clean 3-sentence verified version.`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: Responsible Use & Confidentiality',
        description:
          'Protect PII, trade secrets, customer contracts, copyright boundaries, and transparent AI disclosure under workplace policy.',
        learningObjectives: [
          'Never paste confidential company, client, or personal employee records into unauthorized public/free consumer AI tools',
          'Recognize automation bias, demographic framing bias, and transparency duties in workplace communications',
        ],
        estimatedDurationMinutes: 80,
        lessons: [
          {
            title: 'Lesson 4.1: Shadow AI Risks, Confidentiality & Automation Bias',
            description: 'Keep organizational trust intact by using approved enterprise tenants, redacting PII, and fighting rubber-stamping.',
            learningObjectives: [
              'Distinguish enterprise protected tenants (zero external training retention) from free public consumer chatbots',
              'Counter automation bias—where plausible tone lowers human vigilance on critical hiring or grading decisions',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'Microsoft Learn — Responsible AI & Privacy',
              url: 'https://learn.microsoft.com/en-us/copilot/',
            },
            content: `CONCEPTUAL EXPLANATION
Using free personal web chatbots with client contracts, student transcripts, or source code ("Shadow AI") risks leaking confidential data into external training pools and breaching GDPR/NDA obligations—even when your intent was simply saving 10 minutes!
Follow four non-negotiable workplace habits:
1. Enterprise Boundary First: Process work files ONLY inside company-approved enterprise tools (e.g., licensed Copilot / internal LMS AI).
2. Minimal Data Rule: Omit real names, salaries, ID numbers, and passwords whenever testing generic phrasing templates.
3. Bias Check: When drafting job descriptions, evaluations, or feedback, inspect outputs for subtle stereotypes or overly harsh assumptions—AI reflects historical human text biases!
4. Final Ownership: You own every deliverable bearing your name. "Copilot wrote it" never excuses factual, ethical, or discriminatory errors.

KNOWLEDGE CHECK QUESTIONS
1. Why is pasting client NDA pricing into a personal free consumer chatbot risky even if no hacker breaks in?
2. What is "automation bias" in HR resume screening or trainer feedback?`,
          },
          {
            title: 'Lesson 4.2: Exercise — Workplace Confidentiality & Bias Audit',
            description: 'Evaluate two Shadow-AI incidents and write a clean anonymized prompting alternative.',
            learningObjectives: [
              'Identify confidential PII/NDA breaches before external submission',
              'Redraft an employee evaluation prompt eliminating leading bias and sensitive IDs',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: PRIVACY & ETHICS DECISION CHECK

SCENARIOS
1. A Coordinator uploads a CSV containing 200 student emails, phone numbers, and grades into an unapproved free internet AI summarizer.
2. A Manager prompts "Explain why a candidate over 50 might struggle with agile tools" when writing interview questions.

TASKS
State the exact privacy/compliance violation in Scenario 1, the bias/fairness risk in Scenario 2, and propose compliant enterprise workflows for both.`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: Workplace Case Exercises (HR/Ops/Sales)',
        description:
          'Apply structured Copilot workflows end-to-end across Human Resources onboarding, Operations SOP drafting, and Sales proposal preparation.',
        learningObjectives: [
          'Execute multi-step role workflows combining meeting transcripts, structured tables, and executive presentations safely',
          'Customize tone and persuasive clarity while protecting client pricing/legal guardrails',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 5.1: Role Playbooks — HR, Operations & Sales Workflows',
            description: 'Repeatable, verified prompting chains tailored for core non-engineering business roles.',
            learningObjectives: [
              'Design multi-step document -> table -> action-email pipelines across HR, Ops, and Sales',
              'Insert explicit legal/policy verification gates before final customer or candidate delivery',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Role-Based Copilot Scenarios',
              url: 'https://learn.microsoft.com/en-us/copilot/',
            },
            content: `CONCEPTUAL EXPLANATION
Real productivity multiplies when Copilot connects chained work artifacts rather than isolated single sentences:
- HR & People Ops: Draft role scorecards anchored to verified competencies -> structure day-1-to-30 onboarding checklists -> verify equal-opportunity neutral phrasing. Human HR always makes shortlist/hiring decisions!
- Operations & Project Delivery: Distill weekly cross-team blockers -> generate a RAG status table (Owner, Mitigation, Target Date) -> prepare concise steering-committee slides.
- Sales & Account Success: Synthesize past account notes inside enterprise CRM -> outline customer pain points mapped to product capabilities -> have Account Lead validate every SLA commitment and price quote manually before sending!

KNOWLEDGE CHECK QUESTIONS
1. Why must human HR specialists retain 100% decision authority over candidate scoring and hiring?
2. Which items inside an AI-drafted Sales proposal always require manual pricing/SLA verification?`,
          },
          {
            title: 'Lesson 5.2: Exercise — Execute a Role-Specific 3-Step Workflow',
            description: 'Author a complete 3-prompt workflow chain (Source -> Structure -> Verify) for HR, Operations, or Sales.',
            learningObjectives: [
              'Chain outputs cleanly across three intentional steps without losing original constraints',
              'Embed one explicit verification checklist gate prior to final delivery',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: BUILD YOUR ROLE AI WORKFLOW CHAIN

Choose ONE track (HR Onboarding, Operations Incident Post-Mortem, or Sales Discovery Proposal) and submit:
1. Prompt 1 (Distill): Extract verified key facts/risks from approved internal source notes.
2. Prompt 2 (Transform): Convert extracted structure into an executive deliverable (table/slide outline/checklist) respecting Goal+Context+Source+Expectations.
3. Prompt 3 (Critique & Human Gate): Ask Copilot to list unverified assumptions, followed by your 3-item manual fact check before hitting Send.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: Practical Scenario Check',
        description:
          'Synthesize prompt craft, source verification, confidentiality discipline, and productivity ROI into a practical workplace capstone.',
        learningObjectives: [
          'Audit complete workplace AI decisions independently under realistic confidentiality and deadline pressures',
          'Demonstrate clear, defensible human-in-the-loop judgment aligned with employability standards',
        ],
        estimatedDurationMinutes: 80,
        lessons: [
          {
            title: 'Lesson 6.1: Decision-Making Under Pressure & Reusable Prompt Kits',
            description: 'Build sustainable personal prompt libraries while avoiding common shortcuts under tight deadlines.',
            learningObjectives: [
              'Package verified, reusable prompts cleanly for team sharing without embedding confidential client data',
              'Maintain quality discipline when tight deadlines tempt unverified copy-pasting',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'Microsoft Learn — Workplace AI Readiness',
              url: 'https://learn.microsoft.com/en-us/copilot/',
            },
            content: `CONCEPTUAL EXPLANATION
Deadlines expose habits: the fastest short-term shortcut—copying unverified AI text directly into a customer email or pasting confidential numbers into an open browser tab—often triggers hours of reputational cleanup later!
Sustainable AI-fluent professionals maintain a clean, anonymized Prompt Kit stored in team SharePoint/OneNote ("Executive Update Template", "Risk Matrix Extractor", "Tone-Neutral Reviewer") so high quality takes seconds EVEN under deadline pressure—and always run a 60-second Three-Point Check before sending:
1. Names, numbers, dates verified against original file?
2. Confidential/PII boundaries respected?
3. Tone aligned cleanly to audience and personal accountability?

KNOWLEDGE CHECK QUESTIONS
1. What are the 3 checks in the 60-second pre-send verification routine?
2. Why store sanitized placeholder prompts inside a shared team library instead of copying client-specific prompts?`,
          },
          {
            title: 'Lesson 6.2: Capstone Scenario — Full Workplace Simulation Review',
            description: 'Resolve a multi-part business dilemma integrating prompt engineering, source fact-checking, privacy, and stakeholder tone.',
            learningObjectives: [
              'Produce an accurate, verified executive artifact cleanly from mixed raw meeting/budget inputs',
              'Articulate clear ethical and confidentiality reasoning throughout',
            ],
            activityType: LessonActivityType.LAB,
            durationMinutes: 40,
            content: `CAPSTONE SIMULATION: QUARTERLY LAUNCH READINESS DELIVERABLE

Using the provided project scenario (tight launch deadline, partial cost note, confidential supplier quote, conflicting team meeting messages):
1. Identify which facts require enterprise-only tooling vs what must stay manual.
2. Draft the exact 4-part prompt producing a clean Stakeholder Update table with [TBD] placeholders for unconfirmed supplier numbers.
3. Document your 60-second human verification log proving accuracy before executive distribution.`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'AB-730 Modules 1–3 Checkpoint: Capabilities, Prompting & Verification',
        instructions: 'Tests Goal-Context-Source-Expectations prompting, AI limits, and verification drills. 70% pass required.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'What are the four recommended ingredients of an effective structured Copilot business prompt?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Length, Speed, Color, Font',
              'Goal, Context, Source, and Expectations',
              'Username, Password, IP, Port',
              'Adjectives, Emojis, Hashtags, Links',
            ],
            correctAnswers: ['Goal, Context, Source, and Expectations'],
            explanation: 'Specifying Goal, Context, Source files, and Format/Tone Expectations produces grounded, tailored drafts immediately.',
            marks: 2,
          },
          {
            questionText: 'Which prompt constraint reduces the chance of Copilot guessing missing project figures during executive memo drafting?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              '"Estimate realistic industry numbers wherever the file is blank"',
              '"Only state metrics explicitly present in the attached document; mark any missing figure as [TBD]"',
              '"Write twice as fast without reading attachments"',
              '"Avoid asking clarifying questions"',
            ],
            correctAnswers: ['"Only state metrics explicitly present in the attached document; mark any missing figure as [TBD]"'],
            explanation: 'Explicitly authorizing [TBD] markers removes model pressure to fill gaps with plausible guesses.',
            marks: 2,
          },
          {
            questionText: 'When summarizing 200 monthly expense lines inside Excel, which approach provides auditable arithmetic?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Paste rows into generic chat prose and ask for a mental estimate',
              'Use Excel Copilot to generate inspectable Excel formulas (=SUMIFS / PivotTables) traceable directly to cells',
              'Round every expense mentally before loading',
              'Hide negative expenses from view',
            ],
            correctAnswers: ['Use Excel Copilot to generate inspectable Excel formulas (=SUMIFS / PivotTables) traceable directly to cells'],
            explanation: 'Deterministic Excel formulas let analysts verify every calculation cell reliably.',
            marks: 2,
          },
          {
            questionText: 'True or False: When summarizing a meeting transcript, Copilot automatically highlights minority objections unless prompted or inspected carefully.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['False'],
            explanation: 'Summaries often smooth over disagreements into apparent consensus; always prompt explicitly for unresolved objections and verify against source notes.',
            marks: 2,
          },
        ],
      },
      {
        title: 'AB-730 Comprehensive Final Exam: AI Business Professional',
        instructions: 'Cumulative scenario exam covering confidentiality, Shadow AI, bias, workplace workflows, and verification judgment. 70% pass required.',
        timeLimitMinutes: 30,
        maxAttempts: 2,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'An employee copies confidential customer contract terms into an unauthorized free personal AI web tool to speed up drafting. What primary risk does this pose?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Higher monitor power consumption',
              'Shadow AI breach—confidential data leaves enterprise compliance boundaries and may be logged or reused externally',
              'The browser deletes local PDFs automatically',
              'Faster VPN throughput',
            ],
            correctAnswers: ['Shadow AI breach—confidential data leaves enterprise compliance boundaries and may be logged or reused externally'],
            explanation: 'Work content must stay strictly inside approved enterprise AI tenants honoring company privacy and NDA guarantees.',
            marks: 2,
          },
          {
            questionText: 'What is "automation bias" when professionals use AI tools for candidate screening or performance reviews?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Over-trusting polished AI outputs uncritically and deferring judgment without checking evidence or fairness',
              'Running batch macros faster',
              'Rejecting all digital tools automatically',
              'Using dark mode in Word',
            ],
            correctAnswers: ['Over-trusting polished AI outputs uncritically and deferring judgment without checking evidence or fairness'],
            explanation: 'Automation bias causes reviewers to rubber-stamp fluent outputs, magnifying errors or subtle bias.',
            marks: 2,
          },
          {
            questionText: 'An AI-generated Sales proposal sounds polished, yet cites an unverified 99.999% uptime SLA guarantee. Who bears legal/professional responsibility if sent unchanged?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'The language model vendor automatically',
              'The human author/account owner who approved and sent the external deliverable',
              'Nobody—AI mistakes are non-binding',
              'The client PDF reader',
            ],
            correctAnswers: ['The human author/account owner who approved and sent the external deliverable'],
            explanation: 'Employees and organizations remain fully accountable for verifying claims, commitments, and numbers before delivery.',
            marks: 2,
          },
          {
            questionText: 'When sharing a reusable team Prompt Kit inside a shared workspace, what should replace real customer names and dollar values?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Clean parameterized placeholders like [Client_Industry] and [Target_Metric]',
              'Unredacted executive salary records',
              'Production API keys',
              'Confidential legal settlement notes',
            ],
            correctAnswers: ['Clean parameterized placeholders like [Client_Industry] and [Target_Metric]'],
            explanation: 'Sanitized templates make prompts reusable across teams without leaking confidential specifics.',
            marks: 2,
          },
          {
            questionText: 'True or False: Human reviewers should retain final decision-making authority over hiring, grading, and disciplinary HR outcomes.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'High-stakes people decisions require human accountability, fairness review, and transparent evidence.',
            marks: 2,
          },
        ],
      },
    ],
    assignment: {
      title: 'Practical Assessment: Verified Workplace AI Workflow & Fact-Check Portfolio',
      instructions: `Submit a Practical AI Business Portfolio demonstrating workplace judgment:
1. Three Structured 4-Part Prompts (Goal, Context, Source, Expectations) for daily tasks in your target career role, including [TBD] gap rules.
2. Verification Audit: Inspect a sample draft summary containing subtle misattributions/dropped qualifiers, list every defect caught, and supply the corrected brief.
3. Responsible Use Policy: Write a 5-rule personal & team checklist covering Enterprise vs Shadow AI, PII minimization, Bias checks, and the 60-second Human Review gate.`,
      maxScore: 100,
      moduleOrdering: 6,
    },
  },
];
