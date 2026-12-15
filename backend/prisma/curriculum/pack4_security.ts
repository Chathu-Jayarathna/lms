import { AssessmentType, LessonActivityType, QuestionType } from '@prisma/client';
import { CompleteCourseCurriculumSpec } from './types.js';

export const PACK4_SECURITY: CompleteCourseCurriculumSpec[] = [
  // =========================================================================
  // 14. SC-900 — Security, Compliance, and Identity Fundamentals
  // =========================================================================
  {
    examCode: 'SC-900',
    assessmentApproach:
      'Modules 1–3 Checkpoint Quiz, Comprehensive Security, Compliance & Identity Exam (70% pass), and Practical Zero Trust Architecture Mapping Assignment.',
    competencyCodes: ['COMP-DIGI', 'COMP-CRIT', 'COMP-PROF', 'COMP-COMM'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: Core Security & Zero Trust Methodology',
        description:
          'Master the three Zero Trust principles, six Zero Trust pillars, Defense-in-Depth layers, and Shared Responsibility across cloud services.',
        learningObjectives: [
          'Apply Verify Explicitly, Use Least-Privilege Access, and Assume Breach to real architectural trade-offs',
          'Map Defense-in-Depth layers cleanly across identity, endpoints, applications, network, and data',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 1.1: Zero Trust Principles & Defense-in-Depth',
            description: 'Replace brittle castle-and-moat perimeter assumptions with continuous identity, device, and telemetry verification.',
            learningObjectives: [
              'Contrast traditional corporate VPN perimeter trust against modern Zero Trust session verification',
              'Explain how Assume Breach limits blast radius via micro-segmentation and encryption',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Security Documentation Hub',
              url: 'https://learn.microsoft.com/en-us/security/',
            },
            content: `CONCEPTUAL EXPLANATION
Legacy security treated everything inside the office firewall as safe while external connections required VPN tunnels. Remote cloud work and SaaS apps shattered that perimeter. Microsoft's Zero Trust model protects modern hybrid estates using three strict principles:
1. Verify Explicitly: Always authenticate and authorize based on EVERY signal—user identity, location, device health/compliance, workload classification, and anomaly risk.
2. Use Least-Privilege Access: Limit privileges with Just-In-Time (JIT) and Just-Enough-Administration (JEA), risk-based adaptive Conditional Access, and strict data protection.
3. Assume Breach: Minimize blast radius by segmenting networks, encrypting data in transit and at rest, and monitoring continuous telemetry rather than waiting for alerts after attackers move laterally.

DIAGRAM — SIX ZERO TRUST PILLARS
[Identities] + [Endpoints] ─► [Conditional Access Policy Engine] ─► [Apps / Data / Infra / Network]

KNOWLEDGE CHECK QUESTIONS
1. Why is corporate VPN presence alone no longer sufficient under Zero Trust?
2. Which Zero Trust principle motivates Just-In-Time privileged role elevation (PIM) rather than permanent Global Admin accounts?`,
          },
          {
            title: 'Lesson 1.2: Exercise — Apply Zero Trust to a Hybrid Workforce Incident',
            description: 'Trace how each Zero Trust pillar stops a stolen-laptop + phished-password attack chain.',
            learningObjectives: [
              'Identify defensive controls across Identity, Endpoints, Data, and Network layers cleanly',
              'Spot single-point-of-failure perimeter anti-patterns in legacy firewall setups',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: ZERO TRUST THREAT TRACE

SCENARIO
An attacker phishes a finance manager's password and attempts to download quarterly M&A spreadsheets from an unmanaged personal browser overseas.

TASKS
Trace which Zero Trust pillar blocks or detects the intrusion at each step: Verify Explicitly (MFA + device health check), Least Privilege (RBAC + no standing Admin), Assume Breach (Sensitivity encryption + Defender alert telemetry).`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Microsoft Entra Identity Capabilities',
        description:
          'Understand authentication vs authorization, MFA/Passkeys, Conditional Access, Entra ID Protection, and Privileged Identity Management (PIM).',
        learningObjectives: [
          'Distinguish Authentication (who you are) from Authorization (what RBAC/scopes permit)',
          'Explain how Conditional Access evaluates user/sign-in risk, phishing-resistant MFA, and device compliance',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 2.1: Entra ID, Conditional Access & Passwordless MFA',
            description: 'Turn identity into the primary security control plane using Conditional Access and PIM.',
            learningObjectives: [
              'Contrast FIDO2 passkeys / Microsoft Authenticator phishing-resistant MFA against weaker SMS OTP codes',
              'Explain how Privileged Identity Management (PIM) removes standing permanent administrator exposure',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Microsoft Entra Security',
              url: 'https://learn.microsoft.com/en-us/security/',
            },
            content: `CONCEPTUAL EXPLANATION
Identity has replaced the network firewall as the primary enterprise boundary. Microsoft Entra ID protects organizational identities through layered controls:
- Phishing-Resistant Authentication: FIDO2 security keys, Passkeys, and Windows Hello for Business bind cryptographic signatures to the real domain—stopping adversary-in-the-middle (AiTM) phishing proxies that intercept SMS or basic push notifications.
- Conditional Access (CA): Acts as an automated if/then security gate: IF accessing Finance CRM AND (location is untrusted OR device is non-compliant) -> Require Compliant Device + Phishing-Resistant MFA; IF sign-in risk is High -> Block or require secure password reset.
- Privileged Identity Management (PIM): Ensures administrators hold "Eligible" roles only, activating elevated permissions for a time-bounded window (e.g., 2 hours) with MFA and justification logging!

KNOWLEDGE CHECK QUESTIONS
1. Why are FIDO2 Passkeys / Windows Hello stronger than SMS 6-digit authentication codes?
2. What advantage does assigning "Eligible" vs "Active" Global Admin roles in PIM provide?`,
          },
          {
            title: 'Lesson 2.2: Exercise — Design a Conditional Access & PIM Policy Set',
            description: 'Specify four baseline Conditional Access rules balancing security hardening with emergency break-glass continuity.',
            learningObjectives: [
              'Draft baseline CA rules covering All Users MFA, Legacy Auth block, High-Risk Sign-In response, and Admin JIT',
              'Explain why two dedicated Break-Glass emergency accounts must exist cleanly outside external Federation',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: IDENTITY HARDENING POLICY PACK

TASKS
1. Author 3 baseline Conditional Access rules specifying Scope, Conditions, Grant Controls, and Report-Only testing steps.
2. Specify how Privileged Identity Management configures Global Admin and Security Admin activation rules (time limit, MFA, ticket justification).
3. Explain why organizations keep two cloud-only monitored break-glass emergency accounts excluded from blanket CA lockouts.`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: Defender XDR, Cloud & Sentinel Overview',
        description:
          'Understand unified threat detection and response across Microsoft Defender XDR, Defender for Cloud (CSPM/CWPP), and Microsoft Sentinel.',
        learningObjectives: [
          'Distinguish Defender XDR (unified endpoint/identity/email/SaaS correlation) from Defender for Cloud and Sentinel SIEM/SOAR',
          'Explain Secure Score posture prioritization vs active incident triage',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 3.1: Defender XDR, Defender for Cloud & Microsoft Sentinel',
            description: 'See how XDR correlates signals across laptops and cloud apps while Sentinel aggregates multi-cloud SIEM telemetry.',
            learningObjectives: [
              'Map each Microsoft threat tool accurately: Defender for Office 365 (email/Teams), Endpoint, Identity, Cloud Apps, Cloud, Sentinel',
              'Explain how Defender XDR groups scattered raw alerts into one correlated Attack Incident timeline',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Threat Protection Overview',
              url: 'https://learn.microsoft.com/en-us/security/',
            },
            content: `CONCEPTUAL EXPLANATION
Modern attackers don't stay inside one silo: a campaign often begins with a phishing link (Email), steals a session token (Identity), drops malware (Endpoint), and accesses SaaS files (Cloud Apps). Microsoft stitches those signals cleanly across two tiers:
- Microsoft Defender XDR: Automatically correlates alerts across Defender for Office 365 (phishing/links), Defender for Endpoint (workstations/servers), Defender for Identity (on-prem AD attacks), and Defender for Cloud Apps (shadow SaaS/OAuth) into unified Incidents capable of Automatic Attack Disruption!
- Microsoft Defender for Cloud: Cloud-Native Application Protection Platform (CNAPP) offering Cloud Security Posture Management (CSPM / Secure Score) plus workload runtime protection for Azure VMs, containers, SQL, and multi-cloud AWS/GCP resources.
- Microsoft Sentinel: Cloud-native SIEM (Security Information & Event Management) and SOAR (Automation/Playbooks) collecting logs across Microsoft AND third-party firewalls, Linux servers, and custom apps!

KNOWLEDGE CHECK QUESTIONS
1. How does Microsoft Sentinel extend visibility beyond Microsoft-native Defender alerts?
2. What is the difference between CSPM posture hardening (Defender for Cloud) and SIEM log correlation (Sentinel)?`,
          },
          {
            title: 'Lesson 3.2: Exercise — Match Security Signals to Microsoft Security Tools',
            description: 'Classify 6 security events/needs across Defender XDR pillars, Defender for Cloud, and Microsoft Sentinel.',
            learningObjectives: [
              'Assign email, endpoint, SaaS OAuth, cloud misconfiguration, and firewall-correlation scenarios accurately',
              'Explain why Secure Score targets highest risk-reduction actions first',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: SECURITY PORTFOLIO ROUTING

Map each operational scenario to the right Microsoft capability:
1. Block malicious Safe Links inside Microsoft Teams & Outlook.
2. Flag public unauthenticated Azure Storage blobs & track Secure Score improvement.
3. Correlate Palo Alto firewall logs, Linux syslog, and Defender alerts into unified KQL hunting dashboards.
4. Detect Pass-the-Hash lateral movement targeting an on-prem Active Directory Domain Controller.
5. Automatically isolate a compromised Windows 11 endpoint after ransomware behavior triggers.
6. Govern risky third-party OAuth Cloud App permissions granted by users.`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: Microsoft Purview Data Governance',
        description:
          'Understand Sensitivity Labels, Data Loss Prevention (DLP), Data Lifecycle Retention, eDiscovery, Insider Risk, and Compliance Manager.',
        learningObjectives: [
          'Differentiate Data Classification/Sensitivity Labels (protection travels with file) from DLP policies (action control) and Retention rules',
          'Use Microsoft Purview Compliance Manager to track regulatory assessment controls systematically',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 4.1: Purview Information Protection, DLP & Retention',
            description: 'Know your data, protect sensitive records wherever they travel, and govern legal retention cleanly.',
            learningObjectives: [
              'Explain how Purview Sensitivity Labels embed persistent encryption inside documents leaving the company network',
              'Contrast DLP exfiltration prevention against Insider Risk behavioral privacy indicators',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Microsoft Purview Documentation',
              url: 'https://learn.microsoft.com/en-us/security/',
            },
            content: `CONCEPTUAL EXPLANATION
Protecting devices is useless if a confidential PDF gets emailed externally or uploaded to personal cloud drives unencrypted. Microsoft Purview governs data lifecycle end-to-end:
- Information Protection (Sensitivity Labels): Classify files ("Confidential — Internal Only") with headers, watermarks, and persistent Azure RMS encryption that travels inside the file—staying unreadable to unauthorized recipients even off-network!
- Data Loss Prevention (DLP): Detects credit cards, national IDs, or labeled documents in Exchange, Teams, SharePoint, or Windows endpoints—showing policy tips ("Warn/Educate") or blocking unauthorized external sharing.
- Data Lifecycle Management (Retention & Records): Retains regulated records for required legal windows (never deleted early!) and purges expired clutter systematically to reduce breach liability.
- Compliance Manager: Translates complex frameworks (ISO 27001, GDPR, NIST) into scored, trackable technical Improvement Actions.

KNOWLEDGE CHECK QUESTIONS
1. Why do Purview Sensitivity Labels protect confidential documents even AFTER leaving the company SharePoint site?
2. What distinguishes DLP enforcement from Data Retention policies?`,
          },
          {
            title: 'Lesson 4.2: Exercise — Student & Financial Data Governance Blueprint',
            description: 'Select Purview controls addressing transcript privacy, exam leak prevention, and 7-year audit retention.',
            learningObjectives: [
              'Pair automated Sensitive Info Type detection with DLP policy tips and encryption labels',
              'Preserve pseudonymization privacy safeguards inside Insider Risk / Audit workflows',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: PURVIEW GOVERNANCE SCENARIO

An educational institution handles Student Academic Transcripts, Exam Answer Keys, and Corporate Finance Sheets.
Specify:
1. Sensitivity Label + Encryption requirements for Exam Answer Keys.
2. Endpoint/Teams DLP policy alerting & blocking external forwarding of bulk national ID/transcript files.
3. 7-year Retention Label policy preserving grade audit records cleanly.`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: AI Workload Data & Prompt Risks',
        description:
          'Apply SC-900 security & compliance fundamentals to modern AI adoption: DSPM for AI, Prompt Shields, Oversharing, and Shadow AI.',
        learningObjectives: [
          'Identify top enterprise AI adoption risks: oversharing discovery, Shadow AI data leaks, and prompt injection',
          'Use Purview Data Security Posture Management (DSPM) for AI to inspect sensitive AI prompt interactions cleanly',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 5.1: Securing AI Workloads, Prompt Hygiene & DSPM for AI',
            description: 'Govern enterprise generative AI safely across Microsoft Purview DSPM for AI and Defender for Cloud AI controls.',
            learningObjectives: [
              'Monitor unauthorized third-party consumer AI app usage ("Shadow AI") via Defender for Cloud Apps + Endpoint DLP',
              'Verify sensitivity label inheritance and grounded prompt protections across enterprise Copilot deployments',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — AI Security & Purview Governance',
              url: 'https://learn.microsoft.com/en-us/security/',
            },
            content: `CONCEPTUAL EXPLANATION
As organizations adopt Copilot and custom AI APIs rapidly, security teams face four core risks mapped directly to SC-900 principles:
1. Shadow AI Exfiltration: Employees pasting confidential files into unapproved external chatbots—monitored/blocked cleanly using Defender for Cloud Apps + Purview Endpoint DLP!
2. Internal Oversharing Discovery: Copilot surfaces stale "Everyone" SharePoint files instantly—requiring Data Access Governance reviews & Purview Sensitivity Labels BEFORE rollout.
3. Prompt Injection & Jailbreaks: Mitigated inside Azure AI Foundry / Defender using Azure AI Content Safety Prompt Shields and least-privilege tool scoping.
4. Visibility & Compliance: Microsoft Purview DSPM for AI surfaces sensitive info types flowing through AI prompts, recommends missing DLP/oversharing controls, and records auditable prompt interactions safely.

KNOWLEDGE CHECK QUESTIONS
1. Which two Microsoft security capabilities detect and block employees uploading sensitive corporate PDFs to unapproved external web AI sites?
2. How does Microsoft Purview DSPM for AI help compliance officers monitor enterprise Copilot adoption safely?`,
          },
          {
            title: 'Lesson 5.2: Exercise — AI Security Risk & Control Mapping',
            description: 'Design a 5-point AI Security Posture checklist spanning Identity, Data Labels, DLP, and Runtime Guardrails.',
            learningObjectives: [
              'Connect traditional Zero Trust & Purview controls seamlessly to generative AI systems',
              'Explain why least-privilege permissions remain the foundation of safe RAG and Copilot assistants',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: AI SECURITY RISK MATRIX

Complete a control matrix for four risks:
1. Employee pastes client SSN CSV into unvetted web chatbot.
2. Copilot cites misconfigured "All Staff" salary folder.
3. Malicious PDF attempts indirect prompt injection against an Azure AI agent.
4. Compliance officer needs monthly audit metrics on labeled data used in Copilot.

Map exact Microsoft controls (Endpoint DLP, SharePoint DAG/RCD, Prompt Shields, DSPM for AI) and Zero Trust principle for each.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: Security Scenario Mapping & Review',
        description:
          'Integrate Entra, Defender XDR, Defender for Cloud, Sentinel, and Purview into unified architectural exam scenarios.',
        learningObjectives: [
          'Distinguish overlapping Microsoft Security product names accurately under scenario pressure',
          'Recommend minimally complex, well-integrated Zero Trust architectures cleanly',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 6.1: Microsoft Security Architecture Integration Patterns',
            description: 'Review cross-pillar integration scenarios uniting Identity, Threat Protection, Cloud Posture, and Purview.',
            learningObjectives: [
              'Trace end-to-end telemetry flow from Entra/Endpoint/Purview into Defender XDR and Microsoft Sentinel',
              'Contrast Entra ID Protection, PIM, Defender CSPM, Purview DLP, and Compliance Manager cleanly',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'Microsoft Learn — Security Reference Architecture',
              url: 'https://learn.microsoft.com/en-us/security/',
            },
            content: `CONCEPTUAL EXPLANATION
On SC-900 and real security teams alike, clarity comes from knowing how tools complement—not replace—each other:
- Prevent Unauthorized Access -> Microsoft Entra ID (Conditional Access + Phishing-Resistant MFA + PIM).
- Stop Threats Across Devices/Email/Cloud Apps -> Microsoft Defender XDR + Defender for Cloud (Secure Score & Runtime).
- Aggregate Cross-Vendor SIEM Logs & Automate SOAR -> Microsoft Sentinel.
- Govern Sensitive Data, Retention & AI Prompt Hygiene -> Microsoft Purview (Labels, DLP, DSPM for AI, Compliance Manager).

KNOWLEDGE CHECK QUESTIONS
1. When a business asks "Which single platform lets us correlate Palo Alto logs, Linux auth logs, and Microsoft Defender incidents?", which service answers that need?
2. Which Purview tool provides prebuilt ISO-27001 / GDPR compliance scorecards and improvement tasks?`,
          },
          {
            title: 'Lesson 6.2: Capstone Scenario — Unified Zero Trust Security Plan',
            description: 'Architect a 4-pillar security modernization plan for a mid-size remote hybrid enterprise.',
            learningObjectives: [
              'Synthesize Zero Trust identity, endpoint/XDR defense, Sentinel SIEM, and Purview data governance into one cohesive roadmap',
              'Prioritize quick-win risk reductions ahead of complex long-term integrations',
            ],
            activityType: LessonActivityType.LAB,
            durationMinutes: 45,
            content: `CAPSTONE LAB: MID-SIZE HYBRID SECURITY ROADMAP

A 250-employee remote organization still uses shared local admin passwords, VPN perimeter trust without MFA on legacy portals, and unencrypted Excel PII exports.
Submit a prioritized 4-Pillar Modernization Blueprint naming exact Microsoft SC-900 controls across Identity (Entra/CA/PIM), Threat Protection (Defender XDR/Cloud), SIEM/SOAR (Sentinel), and Data Governance (Purview Labels/DLP/DSPM for AI).`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'SC-900 Modules 1–3 Checkpoint: Zero Trust, Entra & Defender',
        instructions: 'Tests Zero Trust pillars, Conditional Access, PIM, Defender XDR, and Sentinel basics. 70% pass required.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'What are the three foundational guiding principles of Microsoft Zero Trust security?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Trust corporate Wi-Fi, Keep static passwords, Skip encryption',
              'Verify Explicitly, Use Least-Privilege Access, and Assume Breach',
              'Disable MFA internally, Open all firewall ports, Log nothing',
              'Rely exclusively on perimeter VPN appliances',
            ],
            correctAnswers: ['Verify Explicitly, Use Least-Privilege Access, and Assume Breach'],
            explanation: 'Zero Trust replaces implicit perimeter trust with explicit verification, least-privilege JIT access, and assume-breach resilience.',
            marks: 2,
          },
          {
            questionText: 'Which Microsoft Entra feature grants Just-In-Time (JIT) administrative access with MFA and approval logging instead of leaving permanent Global Admin rights active?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Privileged Identity Management (PIM)',
              'Windows BitLocker local key',
              'Microsoft Purview Retention Tags',
              'Power BI Row-Level Security',
            ],
            correctAnswers: ['Privileged Identity Management (PIM)'],
            explanation: 'PIM reduces standing admin exposure by making sensitive roles Eligible for time-bound activation.',
            marks: 2,
          },
          {
            questionText: 'Which service acts as Microsoft cloud-native SIEM and SOAR ingesting both Microsoft alerts and third-party firewalls/Linux logs?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Microsoft Sentinel', 'Microsoft Entra Join', 'SharePoint Search', 'Azure Pricing Calculator'],
            correctAnswers: ['Microsoft Sentinel'],
            explanation: 'Microsoft Sentinel is the unified cloud SIEM/SOAR platform correlating telemetry across Microsoft and external vendors.',
            marks: 2,
          },
          {
            questionText: 'True or False: FIDO2 Passkeys and Windows Hello for Business resist Adversary-in-the-Middle (AiTM) phishing better than SMS verification codes.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'FIDO2 / WebAuthn binds cryptographic challenges to the legitimate origin domain, defeating proxy phishing.',
            marks: 2,
          },
        ],
      },
      {
        title: 'SC-900 Comprehensive Final Exam: Security, Compliance & Identity',
        instructions: 'Cumulative scenario exam across Identity, Defender XDR/Cloud, Sentinel, Purview, and AI Security. 70% pass required.',
        timeLimitMinutes: 30,
        maxAttempts: 2,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'Why does Microsoft Purview Sensitivity Label encryption persist even when a labeled document is emailed outside the corporate SharePoint site?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'The corporate firewall intercepts every laptop worldwide',
              'Protection and Rights Management encryption travel embedded inside the file itself',
              'Sensitivity Labels delete external email attachments automatically',
              'Only PDF readers enforce Zero Trust',
            ],
            correctAnswers: ['Protection and Rights Management encryption travel embedded inside the file itself'],
            explanation: 'Purview RMS encryption stays bound to the document regardless of storage location or transfer channel.',
            marks: 2,
          },
          {
            questionText: 'Which Microsoft Purview capability converts regulatory frameworks (ISO 27001, GDPR, NIST) into scored, trackable Improvement Actions?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Compliance Manager', 'Microsoft Sentinel Workbooks', 'Intune Autopilot', 'Defender Safe Links'],
            correctAnswers: ['Compliance Manager'],
            explanation: 'Compliance Manager tracks assessments, shared Microsoft responsibilities, and customer Improvement Actions.',
            marks: 2,
          },
          {
            questionText: 'How can organizations stop employees from pasting confidential records into unapproved external consumer AI websites ("Shadow AI")?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Remove antivirus software completely',
              'Combine Microsoft Purview Endpoint DLP browser restrictions with Defender for Cloud Apps Shadow IT governance',
              'Share admin credentials across staff',
              'Disable TLS encryption',
            ],
            correctAnswers: ['Combine Microsoft Purview Endpoint DLP browser restrictions with Defender for Cloud Apps Shadow IT governance'],
            explanation: 'Endpoint DLP and Defender for Cloud Apps detect and block unauthorized sensitive uploads to unvetted web AI tools.',
            marks: 2,
          },
          {
            questionText: 'Which Microsoft platform surfaces Cloud Security Posture Management (CSPM) Secure Score improvements across Azure, AWS, and GCP workloads?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Microsoft Defender for Cloud', 'Microsoft Teams', 'Power Pages', 'Azure DNS'],
            correctAnswers: ['Microsoft Defender for Cloud'],
            explanation: 'Defender for Cloud provides multi-cloud CSPM posture recommendations and workload threat protection.',
            marks: 2,
          },
          {
            questionText: 'True or False: Under Zero Trust "Assume Breach", organizations rely purely on perimeter firewalls and skip encrypting internal network traffic.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['False'],
            explanation: 'Assume Breach mandates end-to-end encryption, segmentation, and continuous monitoring assuming attackers may already sit inside the perimeter.',
            marks: 2,
          },
        ],
      },
    ],
    assignment: {
      title: 'Practical Assessment: Enterprise Zero Trust, Purview & AI Security Architecture',
      instructions: `Submit a cohesive SC-900 Security Architecture Brief:
1. Identity Pillar: Define baseline Conditional Access policies, Phishing-Resistant MFA, PIM JIT rules, and break-glass handling.
2. Threat & SIEM Pillar: Explain how Defender XDR, Defender for Cloud (CSPM), and Microsoft Sentinel collaborate during an incident.
3. Data & Compliance Pillar: Specify Purview Sensitivity Labels, DLP exfiltration rules, Retention policies, and Compliance Manager usage.
4. AI Governance: Address Shadow AI prevention, SharePoint oversharing hygiene, and Purview DSPM for AI monitoring.`,
      maxScore: 100,
      moduleOrdering: 6,
    },
  },

  // =========================================================================
  // 15. SC-200 — Security Operations Analyst Associate
  // =========================================================================
  {
    examCode: 'SC-200',
    assessmentApproach:
      'Modules 1–3 Checkpoint Quiz, Comprehensive SOC Analyst & KQL Exam (70% pass), and Practical Multi-Stage KQL Detection & SOAR Playbook Assignment.',
    competencyCodes: ['COMP-PROB', 'COMP-CRIT', 'COMP-DIGI', 'COMP-ADAPT'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: MITRE ATT&CK & SOC Workflows',
        description:
          'Structure Tier-1/Tier-2 SOC triage, map adversary techniques using MITRE ATT&CK Tactics, and distinguish true alerts from benign false positives.',
        learningObjectives: [
          'Map observed attack stages accurately across Initial Access, Execution, Persistence, Privilege Escalation, Lateral Movement, and Exfiltration',
          'Avoid alert fatigue by tuning noisy rules and prioritizing correlated multi-signal incidents',
        ],
        estimatedDurationMinutes: 95,
        lessons: [
          {
            title: 'Lesson 1.1: MITRE ATT&CK Kill Chains & SOC Incident Triage',
            description: 'Move beyond disconnected single-alert firefighting to correlated adversary campaign reconstruction.',
            learningObjectives: [
              'Distinguish false positives, benign true positives (e.g., authorized pentest), and malicious true positives accurately',
              'Use MITRE ATT&CK Tactic/Technique taxonomy to spot blind spots in SOC detection coverage',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'Microsoft Learn — Microsoft Defender XDR & SOC Docs',
              url: 'https://learn.microsoft.com/en-us/security/',
            },
            content: `CONCEPTUAL EXPLANATION
Effective Security Operations Centers (SOCs) triage incidents in minutes without getting buried by thousands of disconnected log rows:
- MITRE ATT&CK Framework: Provides standardized vocabulary for adversary behavior—for example: T1566 (Phishing) -> T1059 (PowerShell Script Execution) -> T1003 (OS Credential Dumping) -> T1078 (Valid Accounts Lateral Movement).
- Alert Classification Discipline:
  1. True Positive (Malicious Activity): Confirmed attack -> Contain & Eradicate!
  2. Benign Positive (Suspicious but Authorized): E.g., Authorized vulnerability scanner or IT scheduled automation -> Tune exclusion rule to stop future noise!
  3. False Positive: Misconfigured detection rule firing on harmless OS update -> Fix rule logic immediately!

KNOWLEDGE CHECK QUESTIONS
1. Why should authorized penetration test alerts be closed as "Benign Positive" rather than "False Positive"?
2. How does mapping SOC alerts to MITRE ATT&CK expose dangerous monitoring blind spots?`,
          },
          {
            title: 'Lesson 1.2: Exercise — Reconstruct an Intrusion via MITRE ATT&CK',
            description: 'Sequence 6 raw log clues into a chronological attack timeline mapped to ATT&CK Tactics and containment priority.',
            learningObjectives: [
              'Identify patient-zero entry vector separately from downstream persistence and credential theft',
              'Prioritize containment actions (revoke session tokens vs isolate host) cleanly in sequence',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: INCIDENT TIMELINE RECONSTRUCTION

Given unsorted clues:
- Clue A: Encoded PowerShell (-enc) spawned by winword.exe on WIN-FIN-14.
- Clue B: Suspicious Inbox Forwarding Rule created to external gmail.
- Clue C: User clicked macro-enabled attachment from spoofed vendor domain.
- Clue D: Impossible-travel Entra sign-in from anonymous proxy IP 12 mins later.
- Clue E: Scheduled task created pointing to C:\\ProgramData\\updater.exe.

TASKS
Order chronologically, assign MITRE ATT&CK Tactic per step, and state top 2 immediate containment actions.`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Threat Response in Defender XDR',
        description:
          'Investigate incidents across Defender for Endpoint, Office 365, Identity, and Cloud Apps using Device Isolation, Live Response, and Attack Disruption.',
        learningObjectives: [
          'Execute safe containment actions: Isolate Device, Restrict App Execution, Revoke Entra User Sessions, and Purge Malicious Email',
          'Explain how Automatic Attack Disruption stops active ransomware/AiTM campaigns in seconds',
        ],
        estimatedDurationMinutes: 100,
        lessons: [
          {
            title: 'Lesson 2.1: XDR Response Actions, Live Response & Attack Disruption',
            description: 'Contain endpoints, identities, and mail campaigns rapidly without destroying forensic evidence.',
            learningObjectives: [
              'Select surgical containment actions (Device Isolation keeps Defender cloud comms intact while blocking lateral traffic!)',
              'Use Live Response read-only triage safely before imaging or wiping compromised hosts',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'Microsoft Learn — Defender XDR Threat Response',
              url: 'https://learn.microsoft.com/en-us/security/',
            },
            content: `CONCEPTUAL EXPLANATION
Microsoft Defender XDR unifies investigation and active containment inside one portal:
- Endpoint Containment: "Isolate device" disconnects the machine from internal LAN/SMB shares (halting ransomware lateral spread!) while intentionally keeping the Defender cloud channel alive so analysts can inspect processes or run Live Response!
- Identity & SaaS Containment: Confirm Compromised User in Entra ID -> Revoke all active refresh tokens immediately (don't just reset the password, or existing stolen session cookies stay valid!).
- Email Remediation (AIR / Threat Explorer): Hard-delete/soft-delete phishing copies retroactively across ALL employee mailboxes simultaneously!
- Automatic Attack Disruption: When high-confidence human-operated ransomware signals align across signals, XDR automatically disables compromised Entra accounts and isolates infected devices BEFORE human analysts finish waking up!

KNOWLEDGE CHECK QUESTIONS
1. Why is simply changing a compromised user's password insufficient without revoking active refresh/session tokens?
2. During Defender Device Isolation, why can SOC analysts still communicate with the isolated laptop via Live Response?`,
          },
          {
            title: 'Lesson 2.2: Exercise — Contain an AiTM Phishing + Inbox Rule Incident',
            description: 'Execute a complete Defender XDR + Office 365 + Entra response checklist for a compromised executive mailbox.',
            learningObjectives: [
              'Sequence token revocation, inbox-rule cleanup, Threat Explorer mail purge, and OAuth app revocation',
              'Preserve sign-in and mailbox audit evidence cleanly for post-incident review',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 50,
            content: `PRACTICAL EXERCISE: AITM TOKEN-THEFT RESPONSE CHECKLIST

SCENARIO
An executive fell for an AiTM proxy phishing link bypassing legacy push MFA, and the attacker created a hidden Outlook rule deleting replies mentioning "wire transfer".

TASKS
Write the exact 6-step Defender XDR / Entra containment & eradication sequence ensuring zero persistent OAuth apps, forwarding rules, or active session cookies survive.`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: Defender for Cloud Workload Alerts',
        description:
          'Investigate cloud infrastructure alerts across Azure VMs, Storage, Key Vault, Containers/AKS, and multi-cloud Kubernetes via Defender for Cloud.',
        learningObjectives: [
          'Triage cloud-plane vs OS-plane alerts (e.g., anomalous Key Vault secret enumeration, suspicious AKS pod privilege escalation)',
          'Integrate Defender for Cloud alerts and regulatory compliance posture cleanly into SOC triage queues',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 3.1: Protecting Cloud VMs, Storage, Key Vault & Containers',
            description: 'Spot cloud control-plane attacks invisible to traditional laptop EDR agents.',
            learningObjectives: [
              'Interpret alerts unique to Azure Storage (Tor exit-node access), Key Vault (bulk secret read), and AKS Runtime',
              'Use Just-In-Time (JIT) VM Access to eliminate permanently exposed RDP/SSH ports 3389/22',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Defender for Cloud Operations',
              url: 'https://learn.microsoft.com/en-us/security/',
            },
            content: `CONCEPTUAL EXPLANATION
Attackers targeting cloud applications bypass traditional office laptops completely—exploiting exposed VM ports, leaked Service Principal tokens, or misconfigured Kubernetes containers:
- Defender for Servers: Monitors OS processes alongside Cloud VM metadata. Eliminates brute-force risk via Just-In-Time (JIT) VM Access (keeping NSGs locked until an authorized engineer requests temporary 2-hour IP-scoped RDP/SSH access).
- Defender for Storage & Key Vault: Triggers high-priority alerts on anomalous anonymous blob enumerations, malware uploads, Tor access, or unusual bulk secret reads against production Key Vaults!
- Defender for Containers: Detects vulnerable registry images BEFORE deployment and runtime crypto-mining or privileged container escapes inside AKS clusters.

KNOWLEDGE CHECK QUESTIONS
1. How does Just-In-Time VM Access shrink brute-force exposure on Azure Linux/Windows management VMs?
2. Which Defender plan alerts immediately when an unfamiliar IP dumps 40 secrets from a production Key Vault?`,
          },
          {
            title: 'Lesson 3.2: Exercise — Triage a Compromised App Service Identity & Key Vault Alert',
            description: 'Analyze a Defender for Key Vault + Defender for Storage alert pair and design containment steps.',
            learningObjectives: [
              'Isolate compromised Azure Managed Identity/Service Principal scopes cleanly and rotate exposed secrets',
              'Verify Azure Activity Logs cleanly for unauthorized RBAC role assignments created during persistence',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: CLOUD CONTROL-PLANE TRIAGE

SCENARIO
Defender for Key Vault flags "High volume of operations from uncommon principal" targeting production Vault-01, followed 10 minutes later by suspicious AzCopy blob downloads.

TASKS
1. Identify the exact Azure logs to inspect (AzureActivity, KeyVaultData / Diagnostic Logs, Entra ServicePrincipalSignInLogs).
2. Document containment steps: revoke suspect RBAC/Service Principal secret, check for newly added backdoor Owner grants, rotate compromised Key Vault keys/secrets.`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: Microsoft Sentinel Ingestion & DCRs',
        description:
          'Architect Log Analytics workspaces, Data Connectors, Data Collection Rules (DCRs), AMA agents, and Content Hub solutions cost-effectively.',
        learningObjectives: [
          'Distinguish Analytics Tables (full KQL/alerts) from Basic/Auxiliary ingestion tiers to optimize Sentinel ingestion spend',
          'Deploy Azure Monitor Agent (AMA) with scoped Data Collection Rules (DCRs) instead of legacy MMA agents',
        ],
        estimatedDurationMinutes: 95,
        lessons: [
          {
            title: 'Lesson 4.1: Workspace Architecture, AMA & Data Collection Rules',
            description: 'Ingest high-value security logs cleanly without blowing cloud SIEM budgets on noisy verbose events.',
            learningObjectives: [
              'Filter noisy Windows Event IDs directly inside Data Collection Rules (XPath) prior to cloud ingestion',
              'Use Sentinel Content Hub packs rather than manually rebuilding standard vendor parsers and rules',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'Microsoft Learn — Microsoft Sentinel Ingestion Docs',
              url: 'https://learn.microsoft.com/en-us/security/',
            },
            content: `CONCEPTUAL EXPLANATION
A common SOC mistake is piping verbose raw firewall/debug logs unfiltered into a single SIEM tier—exploding storage bills while slowing analyst searches!
Modern Microsoft Sentinel architecture solves ingestion control through three best practices:
1. Single Unified Workspace (unless regional sovereignty like EU vs US mandates split workspaces): Keeps KQL cross-table joins seamless without cross-workspace latency.
2. Azure Monitor Agent (AMA) + Data Collection Rules (DCRs): Replaces legacy MMA agents cleanly. DCRs let engineers apply XPath/transform filters AT THE SOURCE—dropping noisy benign events or routing verbose network flows to lower-cost Basic/Auxiliary tables while keeping high-signal SecurityEvent/SigninLogs in Analytics tier!
3. Sentinel Content Hub: Install turnkey Data Connectors, ASIM normalization parsers, Analytics Rules, and Workbooks in packaged updates.

KNOWLEDGE CHECK QUESTIONS
1. Why use a Data Collection Rule transformation or XPath filter instead of ingesting every raw debug event blindly into Analytics tier?
2. Which unified agent replaced the deprecated Log Analytics MMA agent for Windows and Linux servers?`,
          },
          {
            title: 'Lesson 4.2: Exercise — Optimize a Noisy Sentinel Ingestion Pipeline',
            description: 'Refactor an expensive SIEM workspace burning $4,000/month on unfiltered firewall debug events.',
            learningObjectives: [
              'Assign SecurityEvent/SigninLogs vs verbose NetFlow/Syslog accurately across Analytics vs Basic/Auxiliary tiers',
              'Specify Content Hub connector + DCR filter strategy reducing waste while keeping 100% detection visibility',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: SENTINEL INGESTION & COST OPTIMIZATION

SCENARIO
A SOC workspace ingests 180 GB/day, 65% of which is repetitive "Allow" healthcheck firewall pings alongside valuable SigninLogs and SecurityEvents.

TASKS
1. Propose DCR ingestion-time filtering dropping redundant load-balancer healthcheck pings cleanly.
2. Classify tables cleanly into Analytics tier (real-time Scheduled rules) vs Basic/Auxiliary tier (long-term compliance/investigation search).`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: KQL Hunting & Detection Engineering',
        description:
          'Write fluent Kusto Query Language (KQL) threat hunts across DeviceProcessEvents, SigninLogs, SecurityEvent, joins, summarize, and Analytics Rules.',
        learningObjectives: [
          'Author fast KQL queries applying time filters first, exact string operators (== / has), summarize aggregation, and left/inner joins',
          'Configure Scheduled Analytics Rules with Entity Mapping, Grouping, and Suppression cleanly',
        ],
        estimatedDurationMinutes: 110,
        lessons: [
          {
            title: 'Lesson 5.1: Fast KQL Patterns, Joins & Entity Mapping',
            description: 'Master production KQL operators used daily across Defender XDR Advanced Hunting and Microsoft Sentinel.',
            learningObjectives: [
              'Optimize KQL performance (filter TimeGenerated first, prefer "has" over "contains", avoid leading-wildcard regex)',
              'Map User, Host, IP, and FileHash entities accurately inside Scheduled Analytics Rules',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 55,
            resource: {
              title: 'Microsoft Learn — KQL & Sentinel Analytics Rules',
              url: 'https://learn.microsoft.com/en-us/security/',
            },
            content: `CONCEPTUAL EXPLANATION
Kusto Query Language (KQL) powers both Microsoft Sentinel and Defender XDR Advanced Hunting (` + "`DeviceProcessEvents`" + `, ` + "`DeviceNetworkEvents`" + `, ` + "`SigninLogs`" + `, ` + "`AuditLogs`" + `).
Always structure KQL top-down using pipe (` + "`|`" + `) stages filtering aggressively first:

SAMPLE PRODUCTION KQL HUNT — SUSPICIOUS OFFICE-SPAWNED SHELL
DeviceProcessEvents
| where Timestamp > ago(7d)
| where InitiatingProcessFileName in~ ("winword.exe", "excel.exe", "powerpnt.exe")
| where FileName in~ ("powershell.exe", "cmd.exe", "mshta.exe", "wscript.exe")
| summarize EventCount = count(), Commands = make_set(ProcessCommandLine, 5) by DeviceName, AccountName, bin(Timestamp, 1h)
| sort by EventCount desc

PERFORMANCE & ANALYTICS RULE TIPS
- Prefer ` + "`has`" + ` (indexed word-token search!) over ` + "`contains`" + ` (full substring scan) whenever matching tokens or commands.
- In Sentinel Scheduled Analytics Rules, ALWAYS configure Entity Mapping (Account, Host, IP) so Incidents render complete visual Attack Graphs and pass target fields to SOAR Playbooks!

KNOWLEDGE CHECK QUESTIONS
1. Why does "where CommandLine has 'powershell'" run much faster across billion-row tables than "contains"?
2. Why is Entity Mapping mandatory when promoting a KQL query into a Scheduled Analytics Rule?`,
          },
          {
            title: 'Lesson 5.2: Lab — Author 3 KQL Threat-Hunting & Detection Queries',
            description: 'Write complete, syntactically accurate KQL detections for password spraying, encoded PowerShell, and suspicious service creation.',
            learningObjectives: [
              'Correlate failed-then-succeeded Entra sign-ins cleanly using summarize & countif()',
              'Tune thresholds and suppression windows preventing repeat alert floods',
            ],
            activityType: LessonActivityType.LAB,
            durationMinutes: 55,
            content: `PRACTICAL KQL LAB: THREE PRODUCTION DETECTIONS

Write valid KQL queries for:
1. Password Spraying in SigninLogs (past 24h): Group by IPAddress showing ` + "`FailedUsers = dcountif(UserPrincipalName, ResultType != 0)`" + ` and flag IPs hitting >= 10 distinct accounts with at least 1 success (` + "`ResultType == 0`" + `).
2. Encoded PowerShell Hunting in DeviceProcessEvents: Match powershell.exe invocations containing "-enc" / "-EncodedCommand" with DeviceName, AccountName, and ProcessCommandLine.
3. Scheduled Task Persistence: Detect "schtasks.exe" executions containing "/create" spawned outside SYSTEM maintenance paths, specifying Entity Mappings for Sentinel Rule deployment.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: SOAR Playbooks & Triage Scenarios',
        description:
          'Build Microsoft Sentinel Automation Rules and Logic Apps SOAR playbooks (alert enrichment, Teams adaptive cards, automated containment).',
        learningObjectives: [
          'Separate lightweight Automation Rules (tag, assign, auto-close benign noise) from rich Logic Apps SOAR Playbooks',
          'Enforce least-privilege Logic App Managed Identities and safe human-approval gates before disruptive isolation',
        ],
        estimatedDurationMinutes: 95,
        lessons: [
          {
            title: 'Lesson 6.1: Automation Rules vs Logic Apps SOAR Playbooks',
            description: 'Automate repetitive enrichment and low-risk containment without accidentally isolating domain controllers blindly.',
            learningObjectives: [
              'Use Sentinel Automation Rules cleanly to order actions, suppress noise, and invoke Logic Apps Playbooks',
              'Embed Teams approval prompts inside SOAR playbooks before disruptive actions like disabling executive accounts',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Sentinel SOAR Automation',
              url: 'https://learn.microsoft.com/en-us/security/',
            },
            content: `CONCEPTUAL EXPLANATION
Security Automation balances speed with safety using two complementary Sentinel layers:
- Automation Rules: Fast, no-code triage triggers running when an Incident is created or updated ("If Title contains X -> Assign to Tier-2 SOC, Set Severity High, Trigger Logic App Playbook").
- SOAR Playbooks (Azure Logic Apps): Full workflow orchestration calling external Threat Intel APIs (GeoIP, VirusTotal), posting rich interactive summary cards into the SOC Teams channel, or triggering Defender device isolation / Entra user revocation.

CRITICAL SAFETY RULE FOR SOAR
Never wire fully unreviewed automated "Disable User / Isolate Host" playbooks onto noisy low-fidelity alerts or VIP/Domain Controller accounts! Combine safe auto-enrichment (attach GeoIP + recent sign-ins cleanly in Incident comments) with a 1-click "Approve Containment" Teams Adaptive Card for destructive actions!

KNOWLEDGE CHECK QUESTIONS
1. When is a Sentinel Automation Rule sufficient without authoring a Logic App Playbook?
2. Why include a human "Approve Containment" step before disabling accounts on medium-confidence alerts?`,
          },
          {
            title: 'Lesson 6.2: Capstone Lab — Complete Detection + Enrichment + Containment Blueprint',
            description: 'Deliver an end-to-end SC-200 detection package uniting KQL rule, Entity Mapping, Enrichment Playbook, and Containment.',
            learningObjectives: [
              'Connect KQL detection -> Entity Mapping -> Automation Rule -> Logic App enrichment + gated response seamlessly',
              'Test Playbook resilience when external Threat Intel feeds throttle or time out',
            ],
            activityType: LessonActivityType.LAB,
            durationMinutes: 50,
            content: `CAPSTONE LAB: END-TO-END SOC DETECTION & SOAR PACKAGE

Scenario: Impossible-Travel / Suspicious Inbox-Rule Exfiltration Detection.
Deliver:
1. KQL Analytics Rule + Query frequency/lookup window + Entity Mappings (Account, IP).
2. Automation Rule conditions triggering your SOAR Playbook.
3. Logic App Playbook workflow: Fetch recent 24h AuditLogs -> Check IP reputation -> Post Teams SOC Adaptive Card ("Approve Revoke Sessions & Disable Inbox Rule") -> Log action outcome back onto the Sentinel Incident comment stream.`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'SC-200 Modules 1–3 Checkpoint: ATT&CK, XDR & Defender for Cloud',
        instructions: 'Tests alert classification, Defender XDR containment, token revocation, and Defender for Cloud. 70% pass required.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'How should a SOC analyst classify a confirmed vulnerability alert triggered intentionally by the company authorized red-team schedule?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Malicious True Positive',
              'Benign Positive (Suspicious activity confirmed as authorized/expected)',
              'Hardware Driver Failure',
              'Delete the Sentinel Workspace',
            ],
            correctAnswers: ['Benign Positive (Suspicious activity confirmed as authorized/expected)'],
            explanation: 'Authorized security testing represents genuine suspicious behavior triggered legitimately, classified as Benign Positive.',
            marks: 2,
          },
          {
            questionText: 'An attacker stole an employee session cookie via AiTM phishing. Why is ONLY resetting the user password insufficient to stop immediate ongoing access?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Passwords never expire in cloud apps',
              'Active session/refresh tokens must also be explicitly revoked via Entra ID so stolen tokens cannot keep accessing mail/files',
              'Password resets disable Defender XDR automatically',
              'Inbox rules recreate passwords every hour',
            ],
            correctAnswers: ['Active session/refresh tokens must also be explicitly revoked via Entra ID so stolen tokens cannot keep accessing mail/files'],
            explanation: 'Revoking Entra refresh tokens immediately invalidates stolen browser session tokens during post-phishing containment.',
            marks: 2,
          },
          {
            questionText: 'When using Defender for Endpoint "Isolate device", what network channel intentionally remains active?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Full lateral SMB file sharing across the LAN',
              'Only communication with the Microsoft Defender cloud service so SOC analysts continue investigation and Live Response',
              'Public RDP port 3389',
              'Outbound torrent traffic',
            ],
            correctAnswers: ['Only communication with the Microsoft Defender cloud service so SOC analysts continue investigation and Live Response'],
            explanation: 'Selective isolation cuts lateral network exposure while keeping Defender telemetry and Live Response accessible.',
            marks: 2,
          },
          {
            questionText: 'True or False: Just-In-Time (JIT) VM Access in Defender for Cloud locks RDP/SSH ports via NSGs until explicitly requested for a time-limited window.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'JIT keeps management ports closed by default and opens temporary IP/time-scoped rules on authorized approval.',
            marks: 2,
          },
        ],
      },
      {
        title: 'SC-200 Comprehensive Final Exam: Security Operations Analyst',
        instructions: 'Cumulative scenario exam covering Sentinel ingestion, DCRs, KQL detection, Entity Mapping, and SOAR Playbooks. 70% pass required.',
        timeLimitMinutes: 35,
        maxAttempts: 2,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'Which KQL string operator uses indexed term tokens for dramatically faster log searches across whole words or commands compared to substring scanning?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['has', 'contains_raw', 'matches regex ".*"', 'substring_scan'],
            correctAnswers: ['has'],
            explanation: 'The "has" operator searches indexed term tokens and dramatically outperforms "contains" on large telemetry tables.',
            marks: 2,
          },
          {
            questionText: 'How can a Sentinel engineer reduce ingestion costs on noisy verbose firewall logs before they land in Analytics tables?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Delete all firewalls',
              'Use Azure Monitor Agent (AMA) with Data Collection Rule (DCR) ingestion-time filters and route low-priority logs to Basic/Auxiliary tables',
              'Run manual exports into local Excel daily',
              'Disable Entity Mapping on all rules',
            ],
            correctAnswers: ['Use Azure Monitor Agent (AMA) with Data Collection Rule (DCR) ingestion-time filters and route low-priority logs to Basic/Auxiliary tables'],
            explanation: 'DCR transformations prune noise at ingestion and lower-cost Basic/Auxiliary tiers store high-volume logs economically.',
            marks: 2,
          },
          {
            questionText: 'Why must Scheduled Analytics Rules configure Entity Mapping (Account, Host, IP) cleanly?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Without Entity Mapping, Sentinel deletes the KQL query',
              'Entity Mapping enriches Incident visual graphs, enables alert grouping, and supplies structured target parameters to SOAR Playbooks',
              'Entity Mapping encrypts the Linux kernel',
              'It disables AMA collection automatically',
            ],
            correctAnswers: ['Entity Mapping enriches Incident visual graphs, enables alert grouping, and supplies structured target parameters to SOAR Playbooks'],
            explanation: 'Mapped entities link related alerts into unified incidents and feed automated Logic App response parameters cleanly.',
            marks: 2,
          },
          {
            questionText: 'Which Sentinel component handles simple no-code incident assignment, severity escalation, and auto-closing known noise WITHOUT building a Logic App?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Automation Rules', 'XPath OS Kernel', 'Live Response Memory Dump', 'BitLocker Key Vault'],
            correctAnswers: ['Automation Rules'],
            explanation: 'Automation Rules provide fast native triage, suppression, tagging, and playbook invocation directly in Sentinel.',
            marks: 2,
          },
          {
            questionText: 'True or False: Filtering on TimeGenerated early in a KQL query shrinks the scanned partition window and improves execution speed.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'Putting time-range predicates (`where TimeGenerated > ago(...)`) first minimizes scanned partitions before expensive joins/aggregations.',
            marks: 2,
          },
        ],
      },
    ],
    assignment: {
      title: 'Practical Assessment: Multi-Stage KQL Detection & Sentinel SOAR Response Package',
      instructions: `Submit an SC-200 SOC Engineering Package covering:
1. MITRE ATT&CK Threat Model: Trace a 4-stage Phishing -> PowerShell -> Token Theft -> Lateral Movement scenario with containment steps.
2. Sentinel Ingestion & Cost Spec: Define AMA + DCR transformation filtering and table tiering (Analytics vs Basic).
3. Two Complete KQL Queries: Write one Password-Spray detection (` + "`SigninLogs`" + `) and one Office-Spawned-Shell hunt (` + "`DeviceProcessEvents`" + `) using ` + "`has`" + `, ` + "`ago()`" + `, and ` + "`summarize`" + ` + Entity Mappings.
4. SOAR Playbook Flow: Diagram an Automation Rule -> Logic App enrichment + Teams Human-Approval containment flow.`,
      maxScore: 100,
      moduleOrdering: 6,
    },
  },

  // =========================================================================
  // 16. GH-500 — GitHub Advanced Security
  // =========================================================================
  {
    examCode: 'GH-500',
    assessmentApproach:
      'Modules 1–3 Checkpoint Quiz, Comprehensive AppSec & GHAS Exam (70% pass), and Practical Secret-Scanning, Dependabot & CodeQL DevSecOps Plan.',
    competencyCodes: ['COMP-DIGI', 'COMP-PROB', 'COMP-CRIT', 'COMP-PROF'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: GHAS Architecture & Org Enablement',
        description:
          'Plan GitHub Advanced Security licensing, organization-wide security configurations, Security Overview risk dashboards, and Security Manager roles.',
        learningObjectives: [
          'Assign the Organization Security Manager role granting security alert oversight without granting arbitrary Admin code-delete powers',
          'Roll out GitHub Security Configurations systematically across public and private repositories',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 1.1: GHAS Licensing, Security Configurations & Roles',
            description: 'Operationalize enterprise AppSec governance across hundreds of repositories without slowing engineering velocity.',
            learningObjectives: [
              'Explain active committer billing principles vs public free open-source GHAS availability',
              'Use GitHub Security Configurations (Recommended vs Custom) to standardize Secret Scanning, Dependabot, and CodeQL across teams',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'GitHub Docs — GitHub Advanced Security',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
GitHub Advanced Security (GHAS) embeds Secret Scanning, Dependency/Supply-Chain Protection, and CodeQL static analysis directly inside developer Pull Requests rather than relying on detached quarterly PDF pentest spreadsheets.
Key Governance Controls:
- Security Manager Role (Organization level): Grants cross-repository visibility into Security Overview alerts and ability to apply security configurations WITHOUT conferring destructive Admin rights!
- Security Overview Dashboard: Surfaces Risk & Coverage heatmaps across organizations ("Which production repos still lack Push Protection or CodeQL?").
- Security Configurations: Apply consistent templates (Enable Push Protection + Dependabot Updates + Default CodeQL) across newly created private repositories automatically so security never slips through manual setup gaps!

KNOWLEDGE CHECK QUESTIONS
1. Why is the Organization Security Manager role safer than giving AppSec engineers Org Owner or Repo Admin permissions everywhere?
2. How do Organization Security Configurations prevent newly created repositories from launching unprotected?`,
          },
          {
            title: 'Lesson 1.2: Exercise — Design an Org-Wide GHAS Phased Rollout',
            description: 'Segment 45 repositories into Risk Tiers and design a non-disruptive GHAS rollout plan.',
            learningObjectives: [
              'Prioritize internet-facing APIs and auth services first, rolling out passive visibility before strict PR merge blocks',
              'Avoid alert overload by tuning baseline expectations with engineering leads cleanly',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: 45-REPO GHAS ROLLOUT STRATEGY

TASKS
1. Segment 45 enterprise repositories into Tier 1 (Public Web APIs / Auth Services), Tier 2 (Internal SaaS / Worker Apps), and Tier 3 (Archived / Sandbox Demos).
2. Sequence Security Manager RBAC assignment, Security Overview risk baselining, non-blocking Secret Scanning discovery -> Push Protection enforcement, grouped Dependabot updates, and phased CodeQL PR blocking gates so engineering velocity stays intact.`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Secret Scanning & Push Protection',
        description:
          'Configure Partner Secret Scanning, Push Protection bypass governance, Custom Regex Patterns, Validity Checks, and Incident Remediation.',
        learningObjectives: [
          'Distinguish historical commit Secret Scanning alerts from preventive Push Protection intercepts',
          'Design low-false-positive Custom Secret Patterns and mandatory secret-revocation runbooks',
        ],
        estimatedDurationMinutes: 95,
        lessons: [
          {
            title: 'Lesson 2.1: Secret Scanning, Push Protection & Incident Hygiene',
            description: 'Stop API keys, database strings, and private certs from entering Git history—and handle leaks properly when discovered.',
            learningObjectives: [
              'Explain why removing a leaked key in a NEW commit still leaves the compromised secret exposed inside earlier Git commits',
              'Use Validity Checks and Delegated Bypass approvals cleanly without breaking developer flow',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'GitHub Docs — Secret Scanning & Push Protection',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
One accidentally pushed cloud token can compromise an entire production database within minutes via automated scraper bots. GHAS defends secrets in two stages:
1. Push Protection (Preventive): Scans staged commits DURING ` + "`git push`" + ` and blocks the push locally if known partner patterns (Azure, AWS, GitHub, Stripe, OpenAI) or custom enterprise patterns match—before the secret ever touches remote Git refs! With Delegated Bypass enabled, edge-case false positives route cleanly for Security Manager approval/audit.
2. Secret Scanning + Validity Checks (Detective): Scans full commit history, Issues, and Discussions, highlighting whether a discovered token is still LIVE ("Active") or already rotated!
CRITICAL INCIDENT RULE: Simply adding a follow-up commit deleting the .env line does NOT secure a leaked secret—the token remains readable in prior Git commit history! Always: (1) REVOKE & ROTATE the credential first, (2) audit access logs, and (3) scrub/rebase only if required.

KNOWLEDGE CHECK QUESTIONS
1. Why is rotating a leaked credential more urgent than running "git rm" in a new commit?
2. How does Delegated Bypass keep Push Protection usable when legitimate test fixtures trigger rare false positives?`,
          },
          {
            title: 'Lesson 2.2: Exercise — Custom Secret Pattern & Leak Remediation Runbook',
            description: 'Author a non-greedy regex custom pattern for internal TGL tokens and write a 5-step breach remediation SOP.',
            learningObjectives: [
              'Test custom regex boundaries ("Additional match requirements") avoiding thousands of false-positive hex ID alerts',
              'Prioritize Active-validated leaks cleanly ahead of Inactive historical tokens',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: CUSTOM SECRET PATTERN & REMEDIATION SOP

PART A — CUSTOM PATTERN
Internal service tokens follow ` + "`tgl_live_[A-Za-z0-9]{32}`" + `. Define a clean custom Secret Scanning regex plus start/end anchors so unit test mocks containing ` + "`tgl_live_TEST_ONLY`" + ` do not cause false positives (hint: Push Protection excludes /test-fixtures/ or uses specific prefix separation).

PART B — INCIDENT SOP
Write the 5-step remediation checklist when a developer accidentally bypasses or leaks a production database URL in a public fork.`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: Dependabot & Software Supply Chain',
        description:
          'Configure Dependabot Alerts, Security Updates, Version Updates, Dependency Review Action in PRs, and License Policy Compliance.',
        learningObjectives: [
          'Distinguish Dependabot Alerts (CVE detection), Security Updates (minimal patch PRs), and Version Updates (.github/dependabot.yml)',
          'Block vulnerable or GPL-incompatible transitive dependencies directly at Pull Request time using Dependency Review Action',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 3.1: Dependency Graph, Dependabot & PR Dependency Review',
            description: 'Eliminate vulnerable third-party libraries and restrictive licenses before PRs merge into production.',
            learningObjectives: [
              'Configure grouped Dependabot updates in dependabot.yml avoiding 40 noisy weekly PRs',
              'Fail PRs cleanly with `actions/dependency-review-action` when new packages carry High/Critical CVEs or prohibited licenses',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'GitHub Docs — Supply Chain Security',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
Over 80% of modern application code sits inside open-source dependencies rather than custom application files! GHAS secures the software supply chain end-to-end:
- Dependency Graph: Parses lockfiles (` + "`package-lock.json`" + `, ` + "`requirements.txt`" + `, ` + "`pom.xml`" + `) to build a Software Bill of Materials (SBOM / CycloneDX / SPDX exportable!).
- Dependabot Alerts & Security Updates: Opens minimal version-bump PRs automatically whenever a used dependency receives a CVE advisory.
- Dependabot Version Updates (` + "`.github/dependabot.yml`" + `): Keeps ecosystems current on schedule—use ` + "`groups:`" + ` ("patch-and-minor-npm") so teams review ONE clean grouped PR per week instead of 35 individual bumps!
- Dependency Review Action (PR Gate): Runs ONLY on pull_request diffs—blocking PRs that newly introduce Critical/High CVEs or banned OSS licenses before bad packages ever reach main!

KNOWLEDGE CHECK QUESTIONS
1. What is the difference between Dependabot Security Updates and scheduled Dependabot Version Updates?
2. How does Dependency Review Action prevent introducing new vulnerable packages during Pull Requests?`,
          },
          {
            title: 'Lesson 3.2: Exercise — Author dependabot.yml & PR Dependency Gate',
            description: 'Write a clean grouped dependabot.yml covering npm + github-actions alongside a Dependency Review PR workflow.',
            learningObjectives: [
              'Configure update schedule, grouped minor/patch updates, and ignore rules responsibly',
              'Configure fail-on-severity: high and deny-licenses rules inside Dependency Review',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: SUPPLY CHAIN CONFIG LAB

Deliver two clean YAML snippets:
1. ` + "`.github/dependabot.yml`" + ` scanning ` + "`npm`" + ` (` + "`/backend`" + `) and ` + "`github-actions`" + ` weekly, grouping minor/patch dependencies into single batched PRs.
2. PR check step calling ` + "`actions/dependency-review-action@v4`" + ` failing builds on ` + "`high`" + `+ severity vulnerabilities or ` + "`GPL-3.0`" + ` license incompatibilities.`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: CodeQL Workflows & SARIF Integration',
        description:
          'Configure Default vs Advanced CodeQL setup, trace taint-tracking Source->Sink analysis, interpret alerts, and upload external SARIF scanners.',
        learningObjectives: [
          'Contrast zero-config Default CodeQL Setup against customizable Advanced YAML CodeQL workflows',
          'Trace CodeQL Dataflow Taint Graphs (Untrusted Source -> Sanitizer gap -> Vulnerable Sink) accurately',
        ],
        estimatedDurationMinutes: 100,
        lessons: [
          {
            title: 'Lesson 4.1: CodeQL Architecture, Taint Tracking & External SARIF',
            description: 'Understand how CodeQL treats source code as a queryable relational database to catch complex multi-file bugs.',
            learningObjectives: [
              'Compare Default Setup (interpreted + supported compiled autodetection) vs Advanced Workflow Setup (custom build flags, query suites)',
              'Upload third-party container/IaC scanners (Trivy, Checkov, ESLint) cleanly into GitHub Security tab via SARIF v2.1.0',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'GitHub Docs — Code Scanning & CodeQL',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
Traditional regex linters check one line at a time ("did someone write ` + "`eval(`" + `?"), flooding developers with noise while missing vulnerabilities flowing across five functions!
CodeQL turns your codebase into a semantic relational database and executes dataflow Taint Tracking queries tracing untrusted input from a SOURCE (` + "`req.body`" + `, URL param) through intermediate helper functions down to a dangerous SINK (` + "`db.query()`" + `, ` + "`res.send()`" + `, ` + "`child_process.exec()`" + `) when NO sanitizer stands along the path!

SETUP CHOICES
- Default Setup: Click "Enable" in Repo Settings—ideal for JS/TS, Python, Go, Ruby, Java/C# standard builds.
- Advanced Setup (` + "`.github/workflows/codeql.yml`" + `): Required when running custom monorepo build commands, custom .ql query packs, or ` + "`security-extended`" + ` / ` + "`security-and-quality`" + ` suites!
- External SARIF Uploads: Third-party tools (container/IaC/lint scanners) upload standardized SARIF JSON via ` + "`github/codeql-action/upload-sarif`" + ` so every finding lives cleanly in one PR annotation & Security overview!

KNOWLEDGE CHECK QUESTIONS
1. Why does CodeQL taint tracking catch multi-file SQL injection flaws that single-line regex linters miss?
2. When must an engineering team switch from CodeQL Default Setup to an Advanced YAML workflow?`,
          },
          {
            title: 'Lesson 4.2: Exercise — Trace a Taint Path & Configure security-extended CodeQL',
            description: 'Inspect a multi-file Express SQL/path-traversal path and select the right CodeQL query suite & merge gate.',
            learningObjectives: [
              'Identify Source, Sanitizer/Barrier fix, and Sink clearly on a reported vulnerability path',
              'Configure PR branch protection checking Code Scanning severity thresholds (`High`/`Critical` block)',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 50,
            content: `PRACTICAL EXERCISE: CODEQL WORKFLOW & TRIAGE

TASKS
1. Review a CodeQL workflow scanning JavaScript/TypeScript on ` + "`push`" + ` (main), ` + "`pull_request`" + ` (main), and weekly Monday ` + "`schedule`" + ` cron (to catch newly added CodeQL rules against quiet repos!).
2. Switch query suite to ` + "`security-extended`" + ` and explain why weekly scheduled scans matter even when zero PRs were opened all week!
3. Given Source ` + "`req.query.file`" + ` -> ` + "`path.join(BASE_DIR, file)`" + ` -> ` + "`res.sendFile()`" + `, specify the exact path-prefix verification sanitizer stopping CWE-22 path traversal.`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: Custom Queries & Alert Campaigns',
        description:
          'Understand CodeQL `.ql` query anatomy (`from`/`where`/`select`), dismissal governance (Won’t fix / False positive), and Organization Security Campaigns.',
        learningObjectives: [
          'Read basic CodeQL `.ql` queries filtering AST nodes, function calls, or taint edges cleanly',
          'Drive coordinated vulnerability burn-down using GitHub Security Campaigns across multiple dev teams',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 5.1: Custom CodeQL Structure, Dismissal Hygiene & Campaigns',
            description: 'Codify organization-specific insecure framework patterns and clear historical alert backlogs cleanly.',
            learningObjectives: [
              'Recognize CodeQL declarative structure (`import javascript`, `from`, `where`, `select`) without memorizing obscure syntax',
              'Prevent developers from silently dismissing genuine High/Critical alerts by requiring PR/Security reviews on dismissals',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'GitHub Docs — CodeQL Queries & Alerts',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
Every organization develops internal helper wrappers (e.g., ` + "`legacyUnsafeSql()`" + ` or deprecated auth cookies) unknown to default public query packs. Custom CodeQL queries codify these internal rules declaratively (` + "`from MethodCall c where ... select c, \"Use parameterized wrapper\"" + `), testing fixes locally with CodeQL CLI before rolling them across enterprise pipelines.

ALERT GOVERNANCE & CAMPAIGNS
- Dismissal Hygiene: Always record concrete dismissal reasons (` + "`Used in tests`" + `, ` + "`False positive`" + `, ` + "`Won't fix`" + `) and audit alert dismissal events via GitHub Audit Logs—or enable Dismissal Request Controls requiring Security Manager sign-off!
- Security Campaigns: Security teams bundle 20–100 high-priority historical alerts across repos into a scoped Campaign with clear due dates and Copilot Autofix remediation guidance, turning overwhelming backlogs into sprintable engineering goals.

KNOWLEDGE CHECK QUESTIONS
1. Why run Security Campaigns instead of dumping 2,000 raw historical CodeQL alerts onto engineering teams on Day 1?
2. Which three dismissal categories exist cleanly in GitHub Code Scanning, and why audit "False positive" dismissals?`,
          },
          {
            title: 'Lesson 5.2: Exercise — Alert Triage & Custom Guardrail Design',
            description: 'Design a focused 30-day Security Campaign + Dismissal Review policy balancing speed and integrity.',
            learningObjectives: [
              'Triage real vs test-only code scanning findings cleanly and scope `paths-ignore` thoughtfully without hiding prod code',
              'Draft a custom rule specification banning an insecure legacy crypto call',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: SECURITY CAMPAIGN & TRIAGE GOVERNANCE

SCENARIO
Initial CodeQL rollout flagged 140 alerts: 18 High SQL/Path-Traversal flaws in /src/api, 42 Medium warnings in /src/scripts, and 80 alerts inside /tests/fixtures.

TASKS
1. Design a phased Campaign targeting the 18 High /src/api flaws first with 14-day SLA + Copilot Autofix verification.
2. Explain safe ` + "`paths-ignore`" + ` vs ` + "`Used in tests`" + ` handling (never blanket-ignore /src/!) and describe Dismissal Request audit controls.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: Security Governance & Exam Review',
        description:
          'Synthesize Push Protection, Dependabot, CodeQL, Rulesets, and GHAS Audit APIs into production DevSecOps release gates.',
        learningObjectives: [
          'Enforce non-bypassable PR protection gates requiring passing Code Scanning, Dependency Review, and human approvals',
          'Measure genuine AppSec progress (MTTR, zero new Critical leaks) via Security Overview metrics',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 6.1: Production DevSecOps Gates & Copilot Autofix Verification',
            description: 'Combine GHAS Rulesets, OIDC secretless deployments, and AI-assisted remediation safely.',
            learningObjectives: [
              'Configure Repository Rulesets enforcing Code Scanning result gates (`Block on High/Critical New Alerts`) cleanly',
              'Audit Copilot Autofix security patches thoroughly with automated tests before merging',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'GitHub Docs — Enforcing Code Security Gates',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
Tools alone don't harden production until backed by non-bypassable Pull Request gates:
- Pull Request Alerts Ruleset: Configure Repository Rulesets > Require Code Scanning results -> block merges whenever a PR introduces a NEW High/Critical security alert (` + "`Errors`" + ` / ` + "`Security: High+`" + `), while avoiding retroactive deadlocks on legacy untouched files!
- Secretless CI/CD (OIDC): Replace static long-lived cloud deployment keys in GitHub Actions Secrets with OpenID Connect (OIDC) short-lived federated tokens to Azure/AWS—eliminating static deploy secret rotation!
- Copilot Autofix: Suggests contextual CodeQL remediation patches right inside the PR conversation—engineers must still review diffs and run full regression suites to confirm fixes don't alter business logic.

KNOWLEDGE CHECK QUESTIONS
1. Why configure PR Ruleset gates to block NEW High/Critical alerts cleanly without halting unrelated PRs over pre-existing legacy warnings?
2. How does GitHub Actions OIDC eliminate long-lived Azure/AWS deployment secrets?`,
          },
          {
            title: 'Lesson 6.2: Capstone Lab — Complete GHAS Enterprise DevSecOps Blueprint',
            description: 'Deliver a complete AppSec pipeline specification integrating Push Protection, Dependabot, CodeQL, OIDC, and Rulesets.',
            learningObjectives: [
              'Unify every GHAS capability cleanly into one coherent engineering governance blueprint',
              'Specify exact Roles, Configurations, Workflows, Ruleset Gates, and MTTR metrics',
            ],
            activityType: LessonActivityType.LAB,
            durationMinutes: 45,
            content: `CAPSTONE LAB: GHAS ENTERPRISE DEVSECOPS ARCHITECTURE

Submit a concise 1-page GHAS Architecture Blueprint for a high-compliance SaaS platform:
1. Org Enablement & Roles (Security Manager, Security Configurations).
2. Secret Defense (Push Protection + Delegated Bypass + Custom Regex + OIDC deploy).
3. Supply Chain (Grouped ` + "`dependabot.yml`" + ` + ` + "`dependency-review-action`" + ` PR license/CVE gate).
4. SAST & Release Gate (CodeQL ` + "`security-extended`" + ` weekly + PR Ruleset blocking new High/Critical findings + 14-day Campaign SLA).`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'GH-500 Modules 1–3 Checkpoint: Roles, Secrets & Supply Chain',
        instructions: 'Tests Security Manager role, Secret Scanning vs Push Protection, and Dependabot/Dependency Review. 70% pass required.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'Which Organization role lets AppSec leads manage Security Overview alerts and apply security settings across repos WITHOUT granting full Org Admin rights?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Billing Manager', 'Security Manager', 'Outside Collaborator', 'Triage Only'],
            correctAnswers: ['Security Manager'],
            explanation: 'Security Manager grants security alert management and read access across repositories under least privilege.',
            marks: 2,
          },
          {
            questionText: 'A developer accidentally commits and pushes a live Azure storage connection string to main, then immediately deletes it in a second commit. Is the credential now safe?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Yes—Git deletes old commits automatically after one push',
              'No—the key remains readable inside Git commit history and must be rotated/revoked immediately first',
              'Yes—as long as .gitignore is updated later',
              'Only if Dependabot opens an alert',
            ],
            correctAnswers: ['No—the key remains readable inside Git commit history and must be rotated/revoked immediately first'],
            explanation: 'New commits never erase historical snapshots; always revoke and rotate exposed credentials first.',
            marks: 2,
          },
          {
            questionText: 'Which GitHub workflow action blocks a Pull Request before merge if it adds a new npm dependency with a Critical CVE or banned OSS license?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'actions/dependency-review-action',
              'actions/upload-pages-artifact',
              'dependabot/ignore-all',
              'git-push-protection-skip',
            ],
            correctAnswers: ['actions/dependency-review-action'],
            explanation: 'Dependency Review Action compares lockfile diffs on Pull Requests and fails checks on disallowed CVEs or licenses.',
            marks: 2,
          },
          {
            questionText: 'True or False: Grouping Dependabot minor/patch updates inside .github/dependabot.yml reduces developer PR review fatigue while keeping packages patched.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'Grouped Dependabot updates combine related package bumps into manageable single PRs.',
            marks: 2,
          },
        ],
      },
      {
        title: 'GH-500 Comprehensive Final Exam: GitHub Advanced Security',
        instructions: 'Cumulative scenario exam covering CodeQL taint tracking, SARIF, Campaigns, Rulesets, and OIDC. 70% pass required.',
        timeLimitMinutes: 35,
        maxAttempts: 2,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'How does CodeQL detect multi-function SQL Injection or Path Traversal flaws more accurately than simple regex linters?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'It runs brute-force HTTP exploits against production servers',
              'It builds a relational AST/semantic database and performs inter-procedural Source-to-Sink taint-flow analysis checking for missing sanitizers',
              'It checks only comment spelling',
              'It disables compiled language builds',
            ],
            correctAnswers: ['It builds a relational AST/semantic database and performs inter-procedural Source-to-Sink taint-flow analysis checking for missing sanitizers'],
            explanation: 'CodeQL traces untrusted dataflow paths across files and functions down to sensitive sinks.',
            marks: 2,
          },
          {
            questionText: 'Why keep a weekly scheduled cron trigger inside .github/workflows/codeql.yml even for stable repositories with infrequent commits?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'To bill extra GitHub Actions minutes',
              'To catch newly released CodeQL vulnerability queries against existing unchanged source code',
              'Because main branch push events expire after 7 days',
              'To delete Dependabot alerts',
            ],
            correctAnswers: ['To catch newly released CodeQL vulnerability queries against existing unchanged source code'],
            explanation: 'GitHub updates CodeQL query packs continuously; scheduled scans uncover newly classified flaws in stable codebases.',
            marks: 2,
          },
          {
            questionText: 'How can teams surface findings from external third-party container/IaC scanners (like Trivy or Checkov) natively inside the GitHub Security Code Scanning tab?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Email raw text logs to Org Owners',
              'Export SARIF v2.1.0 output and upload via github/codeql-action/upload-sarif',
              'Commit plaintext reports into README.md',
              'Disable Push Protection',
            ],
            correctAnswers: ['Export SARIF v2.1.0 output and upload via github/codeql-action/upload-sarif'],
            explanation: 'GitHub Code Scanning natively ingests standardized SARIF outputs from third-party SAST/container/IaC tools.',
            marks: 2,
          },
          {
            questionText: 'How does OpenID Connect (OIDC) in GitHub Actions eliminate long-lived Azure/AWS deployment secrets stored in repository settings?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'GitHub Actions exchanges short-lived signed OIDC JWT claims with cloud IAM trust policies for scoped ephemeral tokens per run',
              'Secrets are committed into .env files instead',
              'Deployments run anonymously with zero cloud auth',
              'Passwords are stored in Dependabot YAML',
            ],
            correctAnswers: ['GitHub Actions exchanges short-lived signed OIDC JWT claims with cloud IAM trust policies for scoped ephemeral tokens per run'],
            explanation: 'OIDC federation issues temporary workflow-scoped cloud tokens without storing static long-lived credentials.',
            marks: 2,
          },
          {
            questionText: 'True or False: Enabling Copilot Autofix removes the need for engineers to review generated security patches or run unit tests before merging.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['False'],
            explanation: 'Copilot Autofix accelerates remediation drafting, but developers remain responsible for verifying correctness and test passes.',
            marks: 2,
          },
        ],
      },
    ],
    assignment: {
      title: 'Practical Assessment: Complete GHAS DevSecOps & AppSec Architecture Blueprint',
      instructions: `Submit a production-ready GitHub Advanced Security Governance & Pipeline Specification:
1. Org Enablement: Define Security Manager scoping, Security Configurations, and phased rollout order.
2. Secret & Supply Chain Defense: Specify Push Protection + Delegated Bypass, Custom Regex rules, Leak Rotation SOP, Grouped ` + "`dependabot.yml`" + `, and ` + "`dependency-review-action`" + ` PR gates.
3. CodeQL & SARIF Pipeline: Author an Advanced CodeQL + SARIF upload workflow (` + "`security-extended`" + `, cron schedule, OIDC cloud deploy without static secrets).
4. Alert & Ruleset Governance: Define PR Ruleset blocking rules (new High/Critical), Dismissal review controls, and a 30-day Security Campaign plan.`,
      maxScore: 100,
      moduleOrdering: 6,
    },
  },
];
