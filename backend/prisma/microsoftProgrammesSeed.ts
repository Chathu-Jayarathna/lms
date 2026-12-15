import { PrismaClient, ProgrammeStatus, ProgrammeType } from '@prisma/client';

export interface PosterCertificationSeed {
  examCode: string;
  title: string;
  certificationType: 'Microsoft technical' | 'Microsoft business' | 'GitHub';
  level: 'Fundamentals' | 'Role-based' | 'Specialty' | 'Business';
  isExpert?: boolean;
  hasPrerequisites?: boolean;
  isNew?: boolean;
  displayOrder: number;
}

export interface PosterProgrammeSeed {
  id: string;
  code: string;
  title: string;
  shortDescription: string;
  description: string;
  programmeType: ProgrammeType;
  certificationCategory: 'Cloud & AI Platforms' | 'AI Business Solutions' | 'Security';
  certificationLevel: 'Fundamentals' | 'Role-based' | 'Specialty' | 'Business';
  targetRole: string;
  learningObjectives: string[];
  skillsCovered: string[];
  prerequisitesSummary: string;
  estimatedDurationHours: number;
  iconName: string;
  displayOrder: number;
  prerequisiteCodes?: string[];
  certifications: PosterCertificationSeed[];
}

export const MICROSOFT_POSTER_PROGRAMMES: PosterProgrammeSeed[] = [
  {
    id: '90000000-0000-4000-8000-000000000101',
    code: 'MS-CLOUD-AI-FUND',
    title: 'Cloud & AI Platforms — Fundamentals',
    shortDescription:
      'Master the basics of Microsoft Azure cloud architecture, core AI workloads, and foundational cloud data services.',
    description:
      'Independent certification-aligned foundation pathway covering the Cloud & AI Platforms Fundamentals tier from the December 2026 Microsoft Certifications Poster ("Master the basics"). Designed to build core literacy across cloud infrastructure, machine learning and generative AI workloads, and relational/analytical data services before advancing into role-based credentials.',
    programmeType: ProgrammeType.PROFESSIONAL,
    certificationCategory: 'Cloud & AI Platforms',
    certificationLevel: 'Fundamentals',
    targetRole: 'IT Beginners, Students, Aspiring Cloud/AI/Data Practitioners & Business-Tech Stakeholders',
    learningObjectives: [
      'Explain cloud computing models (IaaS, PaaS, SaaS), Azure regions, governance, and shared responsibility',
      'Distinguish machine learning, computer vision, NLP, and generative AI workloads using Responsible AI principles',
      'Compare relational, non-relational, and analytical data workloads across core Azure data services',
    ],
    skillsCovered: [
      'Cloud Computing Concepts',
      'Azure Core Architecture',
      'Azure AI & Generative AI Literacy',
      'Responsible AI Principles',
      'Relational & NoSQL Data Basics',
      'Analytics & BI Foundations',
    ],
    prerequisitesSummary: 'No prerequisites on poster. Recommended starting pathway for Cloud & AI Platforms.',
    estimatedDurationHours: 45,
    iconName: 'Cloud',
    displayOrder: 1,
    certifications: [
      {
        examCode: 'AZ-900',
        title: 'Azure Fundamentals',
        certificationType: 'Microsoft technical',
        level: 'Fundamentals',
        displayOrder: 1,
      },
      {
        examCode: 'AI-901',
        title: 'Azure AI Fundamentals',
        certificationType: 'Microsoft technical',
        level: 'Fundamentals',
        displayOrder: 2,
      },
      {
        examCode: 'DP-900',
        title: 'Azure Data Fundamentals',
        certificationType: 'Microsoft technical',
        level: 'Fundamentals',
        displayOrder: 3,
      },
    ],
  },
  {
    id: '90000000-0000-4000-8000-000000000102',
    code: 'MS-CLOUD-AI-ROLE',
    title: 'Cloud & AI Platforms — Role-based',
    shortDescription:
      'Expand your technical skill set across Azure administration, architecture, DevOps, AI apps & agents, Fabric, SQL, and Power BI.',
    description:
      'Independent certification-aligned role-based technical pathway matching the Cloud & AI Platforms Role-based tier on the December 2026 Microsoft Certifications Poster ("Expand your technical skill set"). Covers 16 Associate and Expert credentials across Azure infrastructure, hybrid servers, cloud AI and multi-agent systems, MLOps, Microsoft Fabric, Databricks, Cosmos DB, SQL AI, and Power BI analytics.',
    programmeType: ProgrammeType.PROFESSIONAL,
    certificationCategory: 'Cloud & AI Platforms',
    certificationLevel: 'Role-based',
    targetRole: 'Cloud Administrators, Solutions Architects, DevOps Engineers, AI/MLOps Developers & Data Engineers',
    learningObjectives: [
      'Administer and architect resilient Azure compute, networking, hybrid Windows Server, and DevOps delivery pipelines',
      'Build, deploy, and govern enterprise AI applications, RAG pipelines, MLOps lifecycles, and multi-agent AI solutions',
      'Design and optimize enterprise analytics, Fabric lakehouses, Databricks, Azure SQL, Cosmos DB, and Power BI semantic models',
    ],
    skillsCovered: [
      'Azure Administration & Networking',
      'Solutions Architecture & DevOps CI/CD',
      'Azure AI Apps & Multi-Agent Orchestration',
      'MLOps & Model Governance',
      'Microsoft Fabric & Databricks Lakehouse',
      'Power BI, Cosmos DB & SQL AI',
    ],
    prerequisitesSummary:
      'Poster recommends Fundamentals mastery first. Expert certifications AZ-305, AZ-400, and AI-500 carry prerequisite requirements (confirm exact pairings at aka.ms/ExploreCredentials).',
    estimatedDurationHours: 320,
    iconName: 'Cpu',
    displayOrder: 2,
    prerequisiteCodes: ['MS-CLOUD-AI-FUND'],
    certifications: [
      { examCode: 'AZ-104', title: 'Azure Administrator Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 1 },
      { examCode: 'AZ-305', title: 'Azure Solutions Architect Expert', certificationType: 'Microsoft technical', level: 'Role-based', isExpert: true, hasPrerequisites: true, displayOrder: 2 },
      { examCode: 'AZ-400', title: 'DevOps Engineer Expert', certificationType: 'Microsoft technical', level: 'Role-based', isExpert: true, hasPrerequisites: true, displayOrder: 3 },
      { examCode: 'AZ-700', title: 'Azure Network Engineer Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 4 },
      { examCode: 'AZ-802', title: 'Windows Server Administrator Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 5 },
      { examCode: 'AI-103', title: 'Azure AI Apps and Agents Developer Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 6 },
      { examCode: 'AI-200', title: 'Azure AI Cloud Developer Associate', certificationType: 'Microsoft technical', level: 'Role-based', isNew: true, displayOrder: 7 },
      { examCode: 'AI-500', title: 'Multi-Agent AI Solutions Expert', certificationType: 'Microsoft technical', level: 'Role-based', isExpert: true, hasPrerequisites: true, isNew: true, displayOrder: 8 },
      { examCode: 'AI-300', title: 'Machine Learning Operations Engineer Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 9 },
      { examCode: 'DP-300', title: 'Azure Database Administrator Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 10 },
      { examCode: 'DP-600', title: 'Fabric Analytics Engineer Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 11 },
      { examCode: 'DP-700', title: 'Fabric Data Engineer Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 12 },
      { examCode: 'DP-750', title: 'Azure Databricks Data Engineer Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 13 },
      { examCode: 'DP-800', title: 'SQL AI Developer Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 14 },
      { examCode: 'PL-300', title: 'Power BI Data Analyst Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 15 },
      { examCode: 'DP-420', title: 'Azure Cosmos DB AI Developer Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 16 },
    ],
  },
  {
    id: '90000000-0000-4000-8000-000000000103',
    code: 'MS-CLOUD-AI-SPEC',
    title: 'Cloud & AI Platforms — Specialty',
    shortDescription:
      'Deepen your technical skills in specialized Azure enterprise workloads and GitHub engineering, automation, Copilot, and agentic AI.',
    description:
      'Independent certification-aligned specialty pathway capturing the 7 Cloud & AI Platforms Specialty credentials from the December 2026 Microsoft Certifications Poster ("Deepen your technical skills and manage industry solutions"). Combines specialized Azure enterprise workloads (SAP on Azure, Azure Virtual Desktop) with GitHub engineering credentials spanning Foundations, Administration, Actions, Copilot, and Agentic AI Development.',
    programmeType: ProgrammeType.PROFESSIONAL,
    certificationCategory: 'Cloud & AI Platforms',
    certificationLevel: 'Specialty',
    targetRole: 'SAP Basis Cloud Architects, VDI Specialists, Software Developers, Release Engineers & GitHub Administrators',
    learningObjectives: [
      'Design and operate SAP landscapes and Azure Virtual Desktop environments on certified Azure infrastructure',
      'Automate software delivery, governance, and inner-source collaboration workflows using GitHub Administration and GitHub Actions',
      'Adopt GitHub Copilot and autonomous GitHub Agentic AI developer workflows with enterprise safety and review guardrails',
    ],
    skillsCovered: [
      'SAP Workloads on Azure',
      'Azure Virtual Desktop (AVD)',
      'GitHub Enterprise Administration',
      'GitHub Actions CI/CD',
      'GitHub Copilot Engineering',
      'Agentic AI SDLC Workflows',
    ],
    prerequisitesSummary: 'Recommended prior familiarity with Azure infrastructure (`AZ-104`) or Git workflows (`GH-900`) depending on specialty track.',
    estimatedDurationHours: 140,
    iconName: 'GitBranch',
    displayOrder: 3,
    prerequisiteCodes: ['MS-CLOUD-AI-ROLE'],
    certifications: [
      { examCode: 'AZ-120', title: 'Azure for SAP Workloads Specialty', certificationType: 'Microsoft technical', level: 'Specialty', displayOrder: 1 },
      { examCode: 'AZ-140', title: 'Azure Virtual Desktop Specialty', certificationType: 'Microsoft technical', level: 'Specialty', displayOrder: 2 },
      { examCode: 'GH-100', title: 'GitHub Administration', certificationType: 'GitHub', level: 'Specialty', displayOrder: 3 },
      { examCode: 'GH-900', title: 'GitHub Foundations', certificationType: 'GitHub', level: 'Specialty', displayOrder: 4 },
      { examCode: 'GH-300', title: 'GitHub Copilot', certificationType: 'GitHub', level: 'Specialty', displayOrder: 5 },
      { examCode: 'GH-200', title: 'GitHub Actions', certificationType: 'GitHub', level: 'Specialty', displayOrder: 6 },
      { examCode: 'GH-600', title: 'GitHub Agentic AI Developer', certificationType: 'GitHub', level: 'Specialty', isNew: true, displayOrder: 7 },
    ],
  },
  {
    id: '90000000-0000-4000-8000-000000000104',
    code: 'MS-AI-BIZ-FUND',
    title: 'AI Business Solutions — Fundamentals',
    shortDescription:
      'Master foundational Copilot governance, AI agent administration basics, and Microsoft Power Platform low-code capabilities.',
    description:
      'Independent certification-aligned foundation pathway covering the AI Business Solutions Fundamentals tier on the December 2026 Microsoft Certifications Poster ("Master the basics"). Prepares learners for Microsoft 365 Copilot & agent administration literacy alongside low-code app, automation, Dataverse, and analytics fundamentals with Power Platform.',
    programmeType: ProgrammeType.PROFESSIONAL,
    certificationCategory: 'AI Business Solutions',
    certificationLevel: 'Fundamentals',
    targetRole: 'Business Analysts, Citizen Developers, M365 Support Specialists & Digital Workplace Trainees',
    learningObjectives: [
      'Explain Microsoft 365 Copilot grounding, SharePoint permission hygiene, and foundational agent governance',
      'Build entry-level low-code apps, automated cloud flows, and visual reports across Power Platform and Dataverse',
      'Identify safe data-boundary, licensing, and adoption readiness practices for workplace AI tools',
    ],
    skillsCovered: [
      'Microsoft 365 Copilot Basics',
      'Agent Administration Governance',
      'Power Platform & Dataverse',
      'Low-Code Automation (Power Automate)',
      'Workplace Data Hygiene',
    ],
    prerequisitesSummary: 'No prerequisites on poster. Recommended entry pathway for AI Business Solutions.',
    estimatedDurationHours: 30,
    iconName: 'Briefcase',
    displayOrder: 4,
    certifications: [
      { examCode: 'AB-900', title: 'Copilot and Agent Administration Fundamentals', certificationType: 'Microsoft technical', level: 'Fundamentals', displayOrder: 1 },
      { examCode: 'PL-900', title: 'Power Platform Fundamentals', certificationType: 'Microsoft technical', level: 'Fundamentals', displayOrder: 2 },
    ],
  },
  {
    id: '90000000-0000-4000-8000-000000000105',
    code: 'MS-AI-BIZ-ROLE',
    title: 'AI Business Solutions — Role-based',
    shortDescription:
      'Expand your technical skill set across Microsoft 365, Teams, Intune endpoints, Dynamics 365 ERP/CRM, Power Platform dev, and Agentic AI builders.',
    description:
      'Independent certification-aligned role-based technical pathway encompassing all 16 AI Business Solutions Role-based credentials on the December 2026 Microsoft Certifications Poster ("Expand your technical skill set"). Spans endpoint & Teams administration, Dynamics 365 Customer Service, Sales AI, Contact Center AI, Finance, Supply Chain, Business Central, Power Platform pro-code development, Intelligent Applications, and Agentic AI Business Solutions Architecture.',
    programmeType: ProgrammeType.PROFESSIONAL,
    certificationCategory: 'AI Business Solutions',
    certificationLevel: 'Role-based',
    targetRole: 'M365/Teams/Endpoint Admins, Dynamics 365 Consultants & Developers, Power Platform Devs & AI Agent Architects',
    learningObjectives: [
      'Administer modern endpoints (Intune), Microsoft Teams collaboration, voice systems, and Microsoft 365 AI services',
      'Configure and extend Dynamics 365 Customer Service, Finance, Supply Chain, Business Central, Sales AI, and Contact Center AI',
      'Engineer intelligent business applications, custom Copilot Studio AI agents, and enterprise agentic business architectures',
    ],
    skillsCovered: [
      'Intune Endpoint & Teams Administration',
      'M365 AI Services Governance',
      'Dynamics 365 Finance, SCM & Business Central',
      'Dynamics 365 Sales AI & Contact Center AI',
      'Power Platform Pro-Code & Dataverse',
      'AI Agent Builder & Agentic Architecture',
    ],
    prerequisitesSummary:
      'Poster recommends Fundamentals familiarity first. Expert certification AB-100 carries prerequisite requirements (confirm exact pairings at aka.ms/ExploreCredentials).',
    estimatedDurationHours: 300,
    iconName: 'Workflow',
    displayOrder: 5,
    prerequisiteCodes: ['MS-AI-BIZ-FUND'],
    certifications: [
      { examCode: 'MD-102', title: 'Endpoint Administrator Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 1 },
      { examCode: 'MS-721', title: 'Collaboration Communications Systems Engineer Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 2 },
      { examCode: 'MS-700', title: 'Teams Administrator Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 3 },
      { examCode: 'MB-230', title: 'Dynamics 365 Customer Service Functional Consultant Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 4 },
      { examCode: 'MB-310', title: 'Dynamics 365 Finance Functional Consultant Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 5 },
      { examCode: 'MB-330', title: 'Dynamics 365 Supply Chain Management Functional Consultant Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 6 },
      { examCode: 'MB-500', title: 'Dynamics 365: Finance and Operations Apps Developer Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 7 },
      { examCode: 'MB-800', title: 'Dynamics 365 Business Central Functional Consultant Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 8 },
      { examCode: 'MB-820', title: 'Dynamics 365 Business Central Developer Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 9 },
      { examCode: 'AB-400', title: 'Power Platform Developer Associate', certificationType: 'Microsoft technical', level: 'Role-based', isNew: true, displayOrder: 10 },
      { examCode: 'AB-100', title: 'Agentic AI Business Solutions Architect Expert', certificationType: 'Microsoft technical', level: 'Role-based', isExpert: true, hasPrerequisites: true, displayOrder: 11 },
      { examCode: 'AB-620', title: 'AI Agent Builder Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 12 },
      { examCode: 'AB-210', title: 'Dynamics 365 Sales AI Consultant Associate', certificationType: 'Microsoft technical', level: 'Role-based', isNew: true, displayOrder: 13 },
      { examCode: 'AB-410', title: 'Intelligent Applications Builder Associate', certificationType: 'Microsoft technical', level: 'Role-based', isNew: true, displayOrder: 14 },
      { examCode: 'AB-250', title: 'Dynamics 365 Contact Center AI Engineer Associate', certificationType: 'Microsoft technical', level: 'Role-based', isNew: true, displayOrder: 15 },
      { examCode: 'AB-650', title: 'Microsoft 365 and AI Services Administrator Associate', certificationType: 'Microsoft technical', level: 'Role-based', isNew: true, displayOrder: 16 },
    ],
  },
  {
    id: '90000000-0000-4000-8000-000000000106',
    code: 'MS-AI-BIZ-BUS',
    title: 'AI Business Solutions — Business',
    shortDescription:
      'Expand your AI skills for non-technical business roles, daily Copilot productivity, and organizational AI transformation leadership.',
    description:
      'Independent certification-aligned business leadership pathway capturing the two Microsoft Business ("Expand your AI skills for business roles") credentials from the December 2026 Microsoft Certifications Poster. Equips non-technical professionals and organizational leaders to craft high-value prompts safely, measure AI ROI, establish governance councils, and lead workforce AI enablement.',
    programmeType: ProgrammeType.PROFESSIONAL,
    certificationCategory: 'AI Business Solutions',
    certificationLevel: 'Business',
    targetRole: 'Business Professionals, Operations Managers, Department Heads, Product Owners & Transformation Leaders',
    learningObjectives: [
      'Apply generative AI and workplace Copilots responsibly to everyday analysis, writing, decision support, and communication',
      'Formulate enterprise AI adoption roadmaps prioritizing feasible, measurable, and compliant business use cases',
      'Lead organizational change management, upskilling champions, and Responsible AI risk governance',
    ],
    skillsCovered: [
      'Business Prompt Engineering',
      'Workplace AI Decision Support',
      'AI Strategy & Value Mapping',
      'AI Governance & Risk Management',
      'Organizational Change Leadership',
    ],
    prerequisitesSummary: 'No technical prerequisites on poster. Optional grounding from AB-900 / Fundamentals recommended for IT-adjacent leaders.',
    estimatedDurationHours: 24,
    iconName: 'Sparkles',
    displayOrder: 6,
    prerequisiteCodes: ['MS-AI-BIZ-FUND'],
    certifications: [
      { examCode: 'AB-730', title: 'AI Business Professional', certificationType: 'Microsoft business', level: 'Business', displayOrder: 1 },
      { examCode: 'AB-731', title: 'AI Transformation Leader', certificationType: 'Microsoft business', level: 'Business', displayOrder: 2 },
    ],
  },
  {
    id: '90000000-0000-4000-8000-000000000107',
    code: 'MS-SEC-FUND',
    title: 'Security — Fundamentals',
    shortDescription:
      'Master the basics of Zero Trust cybersecurity, Microsoft Entra identity, Defender threat protection, and Purview compliance.',
    description:
      'Independent certification-aligned foundation pathway representing the Security Fundamentals tier from the December 2026 Microsoft Certifications Poster ("Master the basics"). Establishes foundational literacy in Zero Trust principles, shared cloud responsibility, Microsoft Entra identity protection, Defender XDR/Sentinel security operations, and Microsoft Purview data governance.',
    programmeType: ProgrammeType.PROFESSIONAL,
    certificationCategory: 'Security',
    certificationLevel: 'Fundamentals',
    targetRole: 'Aspiring Cybersecurity Analysts, IT Administrators, Compliance Learners & Technical Stakeholders',
    learningObjectives: [
      'Describe Zero Trust methodology, shared responsibility, encryption, and defense-in-depth concepts',
      'Explain Microsoft Entra authentication, Conditional Access, and Privileged Identity Management capabilities',
      'Identify Microsoft Defender XDR, Microsoft Sentinel, and Microsoft Purview compliance and AI governance tools',
    ],
    skillsCovered: [
      'Zero Trust Security Architecture',
      'Microsoft Entra Identity Basics',
      'Defender & Sentinel Overview',
      'Microsoft Purview Compliance',
      'AI Security Posture Fundamentals',
    ],
    prerequisitesSummary: 'No prerequisites on poster. Recommended starting pathway for Security.',
    estimatedDurationHours: 18,
    iconName: 'Shield',
    displayOrder: 7,
    certifications: [
      { examCode: 'SC-900', title: 'Security, Compliance, and Identity Fundamentals', certificationType: 'Microsoft technical', level: 'Fundamentals', displayOrder: 1 },
    ],
  },
  {
    id: '90000000-0000-4000-8000-000000000108',
    code: 'MS-SEC-ROLE',
    title: 'Security — Role-based',
    shortDescription:
      'Expand your technical security skill set across SOC operations, Entra IAM, Purview data protection, Cloud & AI security, and Zero Trust architecture.',
    description:
      'Independent certification-aligned role-based security pathway covering all 5 Security Role-based credentials on the December 2026 Microsoft Certifications Poster ("Expand your technical skill set"). Covers SOC threat hunting with KQL/Sentinel/Defender XDR (`SC-200`), Entra identity & access administration (`SC-300`), Purview information security (`SC-401`), Cloud & AI workload protection (`SC-500`), and Cybersecurity Architecture Expert (`SC-100`).',
    programmeType: ProgrammeType.PROFESSIONAL,
    certificationCategory: 'Security',
    certificationLevel: 'Role-based',
    targetRole: 'SOC Analysts, IAM Engineers, Information Security Admins, Cloud/AI Security Engineers & Security Architects',
    learningObjectives: [
      'Detect, hunt with KQL, and automate incident response across Microsoft Defender XDR and Microsoft Sentinel',
      'Enforce Zero Trust identity governance, Conditional Access, PIM, and Purview DLP/sensitivity labeling across cloud and AI workloads',
      'Harden multi-cloud infrastructure, RAG data stores, and AI agents while designing enterprise Zero Trust architectures',
    ],
    skillsCovered: [
      'SOC Operations & KQL Threat Hunting',
      'Microsoft Entra IAM & Conditional Access',
      'Purview DLP & Information Protection',
      'Cloud & AI Security Engineering',
      'Zero Trust Cybersecurity Architecture',
    ],
    prerequisitesSummary:
      'Poster recommends SC-900 Fundamentals first. Expert certification SC-100 carries prerequisite requirements (confirm exact pairings at aka.ms/ExploreCredentials).',
    estimatedDurationHours: 120,
    iconName: 'ShieldCheck',
    displayOrder: 8,
    prerequisiteCodes: ['MS-SEC-FUND'],
    certifications: [
      { examCode: 'SC-100', title: 'Cybersecurity Architect Expert', certificationType: 'Microsoft technical', level: 'Role-based', isExpert: true, hasPrerequisites: true, displayOrder: 1 },
      { examCode: 'SC-200', title: 'Security Operations Analyst Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 2 },
      { examCode: 'SC-300', title: 'Identity and Access Administrator Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 3 },
      { examCode: 'SC-401', title: 'Information Security Administrator Associate', certificationType: 'Microsoft technical', level: 'Role-based', displayOrder: 4 },
      { examCode: 'SC-500', title: 'Cloud and AI Security Engineer Associate', certificationType: 'Microsoft technical', level: 'Role-based', isNew: true, displayOrder: 5 },
    ],
  },
  {
    id: '90000000-0000-4000-8000-000000000109',
    code: 'MS-SEC-SPEC',
    title: 'Security — Specialty',
    shortDescription:
      'Deepen your application security and DevSecOps skills with GitHub Advanced Security scanning, secret protection, and supply-chain defense.',
    description:
      'Independent certification-aligned specialty pathway representing the Security Specialty credential on the December 2026 Microsoft Certifications Poster ("Deepen your technical skills and manage industry solutions"). Focuses on rolling out GitHub Advanced Security (GHAS), CodeQL code scanning, secret scanning with push protection, Dependabot supply-chain security, and organization-wide DevSecOps remediation.',
    programmeType: ProgrammeType.PROFESSIONAL,
    certificationCategory: 'Security',
    certificationLevel: 'Specialty',
    targetRole: 'Application Security (AppSec) Engineers, DevSecOps Leads & GitHub Security Administrators',
    learningObjectives: [
      'Configure GitHub Advanced Security, CodeQL workflows, and custom SAST queries across engineering organizations',
      'Prevent credential leaks using secret scanning, push protection, and custom regex/validity patterns',
      'Manage software supply-chain risks with Dependabot alerts, dependency review policies, and SBOM governance',
    ],
    skillsCovered: [
      'GitHub Advanced Security (GHAS)',
      'CodeQL Static Analysis',
      'Secret Scanning & Push Protection',
      'Dependabot Supply-Chain Security',
      'DevSecOps Alert Triage',
    ],
    prerequisitesSummary: 'Recommended prior familiarity with GitHub workflows (`GH-900`) and core security concepts (`MS-SEC-FUND` / `MS-SEC-ROLE`).',
    estimatedDurationHours: 24,
    iconName: 'Lock',
    displayOrder: 9,
    prerequisiteCodes: ['MS-SEC-ROLE'],
    certifications: [
      { examCode: 'GH-500', title: 'GitHub Advanced Security', certificationType: 'GitHub', level: 'Specialty', displayOrder: 1 },
    ],
  },
];

const LEGACY_PROGRAMME_IDS = [
  '66666666-6666-4666-8666-666666666661',
  '66666666-6666-4666-8666-666666666662',
];

export async function seedMicrosoftCertificationProgrammes(
  client: PrismaClient,
  adminUserId?: string
): Promise<void> {
  // 1. Safely archive legacy non-Microsoft programmes only if no Microsoft poster programmes exist yet
  const existingMsCount = await client.programme.count({
    where: { code: { startsWith: 'MS-' } },
  });
  if (existingMsCount === 0) {
    await client.programme.updateMany({
      where: {
        id: { in: LEGACY_PROGRAMME_IDS },
        status: ProgrammeStatus.ACTIVE,
        code: null,
      },
      data: {
        status: ProgrammeStatus.ARCHIVED,
        archivedAt: new Date(),
      },
    });
  }

  // 2. Upsert the 9 structured Microsoft Certification Programmes from the December 2026 Poster
  // Use `update: {}` so subsequent Admin edits (title, status, archival, certifications) persist across server restarts.
  const now = new Date();
  const codeToId = new Map<string, string>();

  for (const prog of MICROSOFT_POSTER_PROGRAMMES) {
    const existing = await client.programme.findUnique({
      where: { code: prog.code },
      select: { id: true },
    });

    const saved = await client.programme.upsert({
      where: { code: prog.code },
      update: {},
      create: {
        id: prog.id,
        code: prog.code,
        title: prog.title,
        shortDescription: prog.shortDescription,
        description: prog.description,
        programmeType: prog.programmeType,
        certificationCategory: prog.certificationCategory,
        certificationLevel: prog.certificationLevel,
        targetRole: prog.targetRole,
        learningObjectives: prog.learningObjectives,
        skillsCovered: prog.skillsCovered,
        prerequisitesSummary: prog.prerequisitesSummary,
        estimatedDurationHours: prog.estimatedDurationHours,
        iconName: prog.iconName,
        displayOrder: prog.displayOrder,
        status: ProgrammeStatus.ACTIVE,
        publishedAt: now,
        createdById: adminUserId || null,
        updatedById: adminUserId || null,
      },
    });

    codeToId.set(prog.code, saved.id);

    // Seed initial poster certifications only when the programme is newly created
    if (!existing) {
      for (const cert of prog.certifications) {
        await client.programmeCertification.upsert({
          where: {
            programmeId_examCode: {
              programmeId: saved.id,
              examCode: cert.examCode,
            },
          },
          update: {},
          create: {
            programmeId: saved.id,
            examCode: cert.examCode,
            title: cert.title,
            certificationType: cert.certificationType,
            level: cert.level,
            isExpert: Boolean(cert.isExpert),
            hasPrerequisites: Boolean(cert.hasPrerequisites),
            isNew: Boolean(cert.isNew),
            displayOrder: cert.displayOrder,
          },
        });
      }
    }
  }

  // 3. Seed Programme-to-Programme learning progression links idempotently if none exist yet
  if (existingMsCount === 0) {
    for (const prog of MICROSOFT_POSTER_PROGRAMMES) {
      const programmeId = codeToId.get(prog.code);
      if (!programmeId || !prog.prerequisiteCodes?.length) continue;

      for (const prereqCode of prog.prerequisiteCodes) {
        const prereqId = codeToId.get(prereqCode);
        if (!prereqId) continue;

        await client.programmePrerequisite.upsert({
          where: {
            programmeId_prerequisiteProgrammeId: {
              programmeId,
              prerequisiteProgrammeId: prereqId,
            },
          },
          update: {},
          create: {
            programmeId,
            prerequisiteProgrammeId: prereqId,
            relationType: 'RECOMMENDED',
            notes: `Poster progression pathway from ${prereqCode} to ${prog.code}`,
          },
        });
      }
    }
  }
}
