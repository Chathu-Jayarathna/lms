import { AssessmentType, LessonActivityType, QuestionType } from '@prisma/client';
import { CompleteCourseCurriculumSpec } from './types.js';

export const PACK1_CLOUD_AI_FUND: CompleteCourseCurriculumSpec[] = [
  // =========================================================================
  // 1. AZ-900 — Azure Fundamentals Preparation
  // =========================================================================
  {
    examCode: 'AZ-900',
    assessmentApproach:
      'Modules 1–3 Checkpoint Quiz, Comprehensive Final Certification Exam (70% pass), and Practical Cloud Architecture Proposal Assignment.',
    competencyCodes: ['COMP-DIGI', 'COMP-PROB', 'COMP-COMM'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: Cloud Concepts & Shared Responsibility',
        description:
          'Analyze shared responsibility boundaries across IaaS, PaaS, and SaaS alongside CapEx vs OpEx consumption economics and cloud elasticity benefits.',
        learningObjectives: [
          'Assign security responsibilities accurately across IaaS, PaaS, SaaS, and on-premises workloads',
          'Evaluate capital expenditure (CapEx) versus operational expenditure (OpEx) trade-offs',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 1.1: Shared Responsibility & Cloud Service Models',
            description: 'Understand where Microsoft security ownership stops and customer ownership begins across IaaS, PaaS, and SaaS.',
            learningObjectives: [
              'Contrast infrastructure, platform, and software cloud tiers using concrete operational examples',
              'Identify invariable customer ownership of data, accounts, and endpoints',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Azure Architecture Center',
              url: 'https://learn.microsoft.com/en-us/azure/',
            },
            content: `CONCEPTUAL EXPLANATION
Cloud adoption replaces hardware procurement with on-demand compute, storage, and networking billed by consumption. Every cloud deployment follows the Shared Responsibility Model: physical datacenter security belongs solely to Microsoft, whereas data governance, endpoint security, and Microsoft Entra account management always remain the customer's responsibility regardless of tier.

- Infrastructure as a Service (IaaS, e.g., Azure Virtual Machines): Microsoft manages physical hosts, hypervisors, power, and cooling. Your operations team patches the guest OS, configures firewalls, and hardens runtime frameworks.
- Platform as a Service (PaaS, e.g., Azure App Service, Azure SQL Database): Microsoft also patches the OS and middleware runtime. You focus on application code, connection secrets, and query/access rules.
- Software as a Service (SaaS, e.g., Microsoft 365): Microsoft manages the full stack; you configure tenant policies, DLP rules, and user permissions.

ARCHITECTURE DIAGRAM — SHARED RESPONSIBILITY MATRIX
+-----------------------------+----------+-------+-------+-------+
| Layer                       | On-Prem  | IaaS  | PaaS  | SaaS  |
+-----------------------------+----------+-------+-------+-------+
| Data, Accounts, Endpoints   | Customer | Cust. | Cust. | Cust. |
| App & Network Controls      | Customer | Cust. | Both  | MSFT  |
| Operating System Patching   | Customer | Cust. | MSFT  | MSFT  |
| Physical Hosts & Datacenter | Customer | MSFT  | MSFT  | MSFT  |
+-----------------------------+----------+-------+-------+-------+

WORKPLACE EXAMPLE
A regional logistics company wants to replace two aging on-premises Windows IIS web servers running an invoicing API. Choosing Azure App Service (PaaS) eliminates Windows Update patching cycles and hypervisor hardware maintenance (shifting from Upfront CapEx servers to predictable OpEx App Service plan billing), while their developers remain responsible for TLS certificate bindings, Managed Identity database credentials, and API input validation.

KNOWLEDGE CHECK PROMPTS
1. In an Azure SQL Database (PaaS) deployment, who patches the underlying SQL Server OS vulnerabilities vs. who grants SELECT permissions to analysts?
2. Why does serverless consumption billing benefit bursty ticket-booking traffic more than provisioning fixed peak CapEx hardware?

ATTRIBUTION NOTE
Original TGL LMS instructional unit aligned with Poster track AZ-900 (Microsoft technical). Official reference hub: https://learn.microsoft.com/en-us/azure/`,
          },
          {
            title: 'Lesson 1.2: Lab — Service Model Selection & TCO Comparison',
            description: 'Map three realistic enterprise workloads onto IaaS, PaaS, and SaaS tiers with clear OpEx justification.',
            learningObjectives: ['Justify cloud tier selection under latency, compliance, and ops constraints'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: WORKLOAD CLASSIFICATION & OPEX RATIONALE

OBJECTIVE
Classify three workplace workloads onto the lowest-maintenance Azure service model that satisfies technical constraints.

SCENARIO INPUTS
- Workload A: A legacy ERP Windows binary requiring direct kernel registry tweaks and custom COM drivers that cannot be containerized yet.
- Workload B: A new REST microservice written in Node.js 22 needing automatic TLS, blue-green deployment slots, and zero OS patching.
- Workload C: Company-wide email, shared document collaboration, and real-time video meetings for 400 employees.

STEP-BY-STEP TASKS
1. Select IaaS, PaaS, or SaaS for each workload and name the matching Microsoft service (Azure VM, Azure App Service, Microsoft 365).
2. List two operational tasks Microsoft takes over vs. two security duties your team retains for each choice.
3. Explain one high-availability design risk if Workload A sits on a single VM without Availability Zones.

EXPECTED DELIVERABLE
A 3-row architectural decision table showing Service Model, Azure Service, Customer Security Duties, and CapEx-to-OpEx impact.`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Core Azure Architecture & Regions',
        description:
          'Structure subscriptions, management groups, resource groups, Azure Regions, Region Pairs, and Availability Zones for blast-radius isolation.',
        learningObjectives: [
          'Distinguish Availability Sets, Availability Zones, and Paired Regions cleanly',
          'Organize enterprise environments using Management Groups, Subscriptions, and Resource Groups',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 2.1: Regions, Availability Zones & Resource Hierarchy',
            description: 'Design resilient Azure topologies across physical datacenters and billing/policy boundaries.',
            learningObjectives: [
              'Trace policy inheritance from Root Management Group down to individual resources',
              'Calculate uptime improvements from Availability Zones versus single VMs',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            content: `CONCEPTUAL EXPLANATION
Azure organizes compute physically into Geographies, Regions (sets of low-latency connected datacenters), and Availability Zones (physically separate buildings with independent power, cooling, and fiber within a region). Logically, every Azure resource lives inside exactly one Resource Group inside a Subscription, governed by hierarchical Management Groups.

HIERARCHY DIAGRAM
[Tenant Root Group]
   └── [Production Management Group]  <-- Azure Policy & RBAC inherit downward
         └── [Finance Subscription]   <-- Billing & quota boundary
               └── [rg-payroll-prod]  <-- Lifecycle container (Region: Central India)
                     ├── App Service Plan (Zone-redundant across AZ 1, 2, 3)
                     └── Azure SQL Database

WORKPLACE EXAMPLE
An HR portal uses zone-redundant deployment across three Availability Zones inside one region to survive single-datacenter power loss with near-zero latency impact. For regional natural-disaster continuity, geo-redundant storage replicates asynchronously to the region pair hundreds of kilometers away. Remember: deleting a Resource Group permanently deletes every resource inside it—never mix shared production virtual networks into a temporary QA sandbox resource group.

KNOWLEDGE CHECK PROMPTS
1. Can a single Azure Resource belong to two different Resource Groups simultaneously?
2. Which boundary defines monthly invoicing and subscription-level vCPU quotas?`,
          },
          {
            title: 'Lesson 2.2: Exercise — Multi-Team Resource Governance Blueprint',
            description: 'Construct a Management Group, Subscription, and Resource Group layout for Production, Dev/Test, and Sandbox teams.',
            learningObjectives: ['Separate billing, lifecycle, and RBAC scopes cleanly'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: DESIGNING THE ENTERPRISE AZURE HIERARCHY

OBJECTIVE
Design an Azure logical hierarchy separating Finance Production from Engineering Sandboxes.

STEP-BY-STEP TASKS
1. Draw a 4-level hierarchy: Root Management Group -> 2 Environment Management Groups -> 3 Subscriptions -> 6 Resource Groups.
2. Specify where to apply a Policy blocking public IP addresses (Management Group vs individual VM).
3. Identify why placing Production SQL Databases and Sandbox VMs in the same Resource Group violates least-privilege lifecycle management.

EXPECTED VERIFICATION
Confirm policies attached at the Production Management Group cascade to every child Subscription automatically without duplicating assignments.`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: Compute & Virtual Networking Services',
        description:
          'Compare Azure Virtual Machines, Scale Sets, Containers, Serverless Functions, Virtual Networks, VPN Gateways, and ExpressRoute.',
        learningObjectives: [
          'Choose between VMs, App Service, Container Apps/AKS, and Azure Functions by workload',
          'Differentiate public VPN tunnels from private ExpressRoute circuits',
        ],
        estimatedDurationMinutes: 100,
        lessons: [
          {
            title: 'Lesson 3.1: Azure Compute Options & Virtual Networks',
            description: 'Match stateless containers, event functions, VMs, and hybrid networking services to technical workloads.',
            learningObjectives: [
              'Compare VNet peering, Point-to-Site VPN, Site-to-Site VPN, and ExpressRoute',
              'Select serverless event execution when sub-minute HTTP jobs run sporadically',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            content: `CONCEPTUAL EXPLANATION
Azure provides a compute spectrum ranging from full OS control to pure code execution:
- Virtual Machines & VM Scale Sets: Full guest OS control with horizontal autoscaling across identical instances.
- Azure Container Instances (ACI) & Azure Kubernetes Service (AKS): Lightweight isolated containers; AKS adds automated orchestration, self-healing pods, and rolling upgrades.
- Azure Functions: Event-driven serverless compute billed strictly per execution millisecond when an HTTP request, queue message, or timer fires.

For networking, Azure Virtual Networks (VNets) isolate private IP RFC 1918 subnets. On-premises networks connect either over encrypted public internet IPsec tunnels (Site-to-Site VPN) or private dedicated telecom fiber bypassing the public internet (Azure ExpressRoute).

NETWORK TOPOLOGY DIAGRAM
[On-Premises Branch] ===(Site-to-Site VPN / ExpressRoute)===> [VPN/ER Gateway]
                                                                    |
[Azure VNet: 10.20.0.0/16] -----------------------------------------+
   ├── [Subnet-Web: 10.20.1.0/24]  <-- NSG allows 443
   └── [Subnet-Data: 10.20.2.0/24] <-- Private Endpoint (No Public IP)

WORKPLACE EXAMPLE
An image thumbnail generator only processes ~400 uploads per day, mostly around 9 AM. Hosting a 24/7 D4s_v3 VM wastes ~95% idle capacity. Moving thumbnail processing to an Azure Function triggered by Blob Storage upload drops compute cost to pennies per month.`,
          },
          {
            title: 'Lesson 3.2: Exercise — Compute & Connectivity Decision Matrix',
            description: 'Evaluate four architecture requirements to choose exact compute and hybrid connectivity options.',
            learningObjectives: ['Apply cost, SLA, and latency trade-offs across Azure compute & network services'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 50,
            content: `PRACTICAL EXERCISE: SELECTING COMPUTE & CONNECTIVITY

SCENARIO INPUTS
1. Banking compliance requires private dedicated fiber between Mumbai HQ and Azure Central India without traversing the public internet.
2. A nightly invoice PDF webhook executes for 8 seconds each time a payment clears.
3. Three remote engineers need temporary encrypted access from home laptops into a private dev VNet.

TASKS
- Match Requirement 1 to ExpressRoute, Requirement 2 to Azure Functions, and Requirement 3 to Point-to-Site VPN.
- Specify how Network Security Groups (NSGs) restrict inbound port 22/3389 from 0.0.0.0/0.`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: Storage & Database Foundations',
        description:
          'Configure Azure Storage redundancy (LRS, ZRS, GRS, GZRS), Blob access tiers (Hot, Cool, Cold, Archive), Azure Files, and relational/NoSQL databases.',
        learningObjectives: [
          'Calculate durability and cost implications of LRS, ZRS, GRS, and Archive tiers',
          'Distinguish Azure Blob Storage, Azure Files SMB shares, Azure SQL, and Cosmos DB',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 4.1: Redundancy, Blob Tiers & Azure Files',
            description: 'Optimize storage resilience and cost using replication tiers and lifecycle transitions.',
            learningObjectives: [
              'Identify rehydration delays associated with the Blob Archive tier',
              'Explain when SMB/NFS Azure Files is required over REST-based Blob objects',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            content: `CONCEPTUAL EXPLANATION
Azure Storage offers four primary services under one Storage Account: Blobs (unstructured object files), Files (managed SMB/NFS network file shares), Queues (async messaging), and Tables.

- Redundancy Options: LRS (3 copies in one datacenter), ZRS (3 copies spread across 3 Availability Zones), GRS (LRS in primary + 3 async copies in paired secondary region — 6 total copies), and GZRS (ZRS primary + secondary region).
- Blob Access Tiers:
  - Hot: Frequent access, lowest read cost, highest storage GB cost.
  - Cool / Cold: Minimum 30-day / 90-day retention; lower storage cost for backups.
  - Archive: Offline storage with minimum 180-day retention; lowest storage cost, requires hours to rehydrate before reading!

WORKPLACE EXAMPLE
A healthcare imaging lab retains compliant X-ray scans for 7 years. Lifecycle Management rules automatically keep active patient scans in Hot for 30 days, move them to Cool through day 180, and transition them to Archive afterward—cutting long-term storage spend by over 75%.`,
          },
          {
            title: 'Lesson 4.2: Exercise — Lifecycle Policy & Redundancy Sizing',
            description: 'Author a JSON/conceptual Blob lifecycle policy and pick replication for critical financial ledgers.',
            learningObjectives: ['Prevent unexpected early-deletion and rehydration penalties'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: LIFECYCLE & REPLICATION PLAN

TASKS
1. A regulatory archive requires surviving a whole-region outage AND immediate read-access during audit season. Decide between GRS vs RA-GRS (Read-Access Geo-Redundant Storage).
2. Explain why placing a file needed within 60 seconds into the Archive tier causes an outage unless first rehydrated.`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: Identity, Access & Cloud Security',
        description:
          'Apply Microsoft Entra ID authentication, Multi-Factor Authentication, Conditional Access, RBAC least privilege, and Zero Trust defense-in-depth.',
        learningObjectives: [
          'Distinguish Microsoft Entra authentication/authorization from Azure RBAC resource permissions',
          'Apply Zero Trust principles: verify explicitly, use least privilege, assume breach',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 5.1: Microsoft Entra ID, RBAC & Zero Trust',
            description: 'Enforce least privilege across users, groups, and managed identities alongside Defense in Depth.',
            learningObjectives: [
              'Contrast Reader, Contributor, and Owner built-in RBAC roles',
              'Explain why Conditional Access inspects device compliance, location, and risk signals',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            content: `CONCEPTUAL EXPLANATION
Microsoft Entra ID (formerly Azure AD) provides cloud identity authentication, SSO, Multi-Factor Authentication (MFA), and Conditional Access. While Entra governs *who* a user is and *how* they sign in, Azure Role-Based Access Control (RBAC) governs *what actions* they can execute on Azure resources at Management Group, Subscription, Resource Group, or Resource scopes.

KEY BUILT-IN RBAC ROLES
- Owner: Full resource access plus ability to delegate permissions to others.
- Contributor: Create and manage resources, CANNOT grant RBAC access to others.
- Reader: View resources only, no modifications.

ZERO TRUST PILLARS
1. Verify explicitly: Always authenticate and authorize using identity, device posture, and location.
2. Least privilege: Assign scoped RBAC roles and Just-In-Time elevation rather than permanent subscription Owner.
3. Assume breach: Segment networks (NSGs, Private Link), encrypt in transit & at rest, and inspect logs continuously.`,
          },
          {
            title: 'Lesson 5.2: Exercise — RBAC Least-Privilege Scope Assignment',
            description: 'Resolve over-privileged subscriptions by scoping Contributor and Reader roles accurately.',
            learningObjectives: ['Prevent accidental cross-environment modifications via RBAC scoping'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: AUDITING RBAC OVER-PRIVILEGE

SCENARIO
Currently, 12 junior developers hold "Owner" at the Production Subscription level because they needed to restart QA App Services.

TASKS
1. Move QA App Services into a dedicated "rg-app-qa" Resource Group.
2. Replace Subscription Owner with "Contributor" scoped strictly to "rg-app-qa" and "Reader" on Production diagnostics.
3. Require Phishing-Resistant MFA for the 2 administrators retaining Owner access.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: Cost Management, Governance & Monitoring',
        description:
          'Apply Cost Calculators, Budgets, Azure Policy, Resource Locks (CanNotDelete / ReadOnly), Tags, Microsoft Purview basics, and Azure Monitor.',
        learningObjectives: [
          'Prevent accidental resource deletion using CanNotDelete and ReadOnly locks',
          'Enforce organizational naming, region, and cost-center tagging rules via Azure Policy',
        ],
        estimatedDurationMinutes: 100,
        lessons: [
          {
            title: 'Lesson 6.1: Azure Policy, Locks, Cost Tools & Azure Monitor',
            description: 'Enforce governance guardrails and diagnose performance telemetry in Azure.',
            learningObjectives: [
              'Contrast Azure Pricing Calculator (new builds) versus TCO Calculator (on-prem migration savings)',
              'Understand how Resource Locks override even Owner delete requests until removed',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            content: `CONCEPTUAL EXPLANATION
Governance prevents shadow IT, unexpected bills, and accidental outages:
- Azure Policy evaluates resource properties (e.g., "Allow only Central India region" or "Require CostCenter tag") and denies non-compliant deployments before creation.
- Resource Locks protect live resources from accidental changes: ReadOnly prevents updates/deletes; CanNotDelete allows configuration edits while blocking deletion—even by a Subscription Owner until the lock is explicitly removed.
- Azure Monitor collects platform metrics, Log Analytics KQL logs, Application Insights APM traces, and triggers Action Group alerts. Azure Service Health tracks Microsoft datacenter outages affecting your subscribed regions, whereas Azure Advisor surfaces personalized cost, security, and reliability recommendations.

WORKPLACE EXAMPLE
A developer attempts to delete a Resource Group containing a test VM alongside the shared production VPN Gateway. Because the VPN Gateway holds a CanNotDelete lock, Azure blocks the entire Resource Group deletion safely with zero downtime.`,
          },
          {
            title: 'Lesson 6.2: Exercise — Cost Guardrails & Lock Protection Lab',
            description: 'Design a governance checklist combining Budgets, Tags, Azure Policy, and Resource Locks.',
            learningObjectives: ['Configure proactive cost thresholds and outage alerts'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 50,
            content: `PRACTICAL EXERCISE: COST & RELIABILITY GUARDRAILS

TASKS
1. Define a mandatory Tag policy ("Department", "Environment") at Subscription scope. Notice tags do NOT inherit automatically unless enforced or remediated via Azure Policy!
2. Configure a Budget alerting Finance at 80% forecast and 100% actual monthly spend.
3. Apply a CanNotDelete lock to the production SQL Server and explain the exact two-step procedure required during a planned decommissioning window.`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'AZ-900 Modules 1–3 Checkpoint Quiz',
        instructions: 'Check foundational mastery of Cloud Concepts, Shared Responsibility, Azure Hierarchy, and Networking.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'Under the Shared Responsibility Model, which element ALWAYS remains the customer’s responsibility across On-Premises, IaaS, PaaS, and SaaS?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Physical datacenter security', 'Operating system patching', 'Information, data, accounts, and identities', 'Hypervisor host maintenance'],
            correctAnswers: ['Information, data, accounts, and identities'],
            explanation: 'Regardless of cloud service model, the customer always owns data classification, user accounts, identities, and client endpoints.',
            marks: 10,
          },
          {
            questionText: 'Which Azure hierarchy layer provides physical separation of datacenters with independent power, cooling, and networking within a single Region?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Resource Group', 'Availability Zone', 'Management Group', 'ExpressRoute Circuit'],
            correctAnswers: ['Availability Zone'],
            explanation: 'Availability Zones are physically separate locations within an Azure region engineered with independent power, cooling, and networking.',
            marks: 10,
          },
          {
            questionText: 'Your organization requires private, dedicated fiber connectivity from its headquarters to Azure without routing traffic over the public internet. Which service should you select?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Point-to-Site VPN', 'Site-to-Site VPN', 'Azure ExpressRoute', 'Network Security Group'],
            correctAnswers: ['Azure ExpressRoute'],
            explanation: 'ExpressRoute establishes dedicated private connections through a connectivity provider rather than encrypted tunnels across the public internet.',
            marks: 10,
          },
          {
            questionText: 'Deleting an Azure Resource Group leaves running Virtual Machines intact if they are tagged as Production.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['False'],
            explanation: 'Deleting a Resource Group deletes all resources contained within it unless protected by a CanNotDelete lock; tags do not prevent deletion.',
            marks: 10,
          },
        ],
      },
      {
        title: 'AZ-900 Final Certification Readiness Assessment',
        instructions: 'Comprehensive scenario assessment spanning all six AZ-900 preparation modules (passing score: 70%).',
        timeLimitMinutes: 35,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'Which Azure Storage redundancy option replicates data synchronously across three Availability Zones in the primary region AND asynchronously to a paired secondary region?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['LRS', 'ZRS', 'GRS', 'GZRS'],
            correctAnswers: ['GZRS'],
            explanation: 'Geo-Zone-Redundant Storage (GZRS) combines Availability Zone redundancy in the primary region with geo-replication to a secondary region.',
            marks: 10,
          },
          {
            questionText: 'Compliance records must remain stored at minimum cost for 7 years and are almost never read. A delay of several hours during rare audit retrieval is acceptable. Which Blob tier minimizes cost?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Hot', 'Cool', 'Cold', 'Archive'],
            correctAnswers: ['Archive'],
            explanation: 'Archive provides the lowest storage cost for rarely accessed offline data where multi-hour rehydration latency is acceptable.',
            marks: 10,
          },
          {
            questionText: 'Which Azure RBAC role permits creating and managing Virtual Machines but prohibits assigning RBAC permissions to other users?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Reader', 'Contributor', 'Owner', 'User Access Administrator'],
            correctAnswers: ['Contributor'],
            explanation: 'Contributor allows full resource management except granting or modifying role assignments (reserved for Owner and User Access Administrator).',
            marks: 10,
          },
          {
            questionText: 'A Subscription Owner attempts to delete a Resource Group containing a Virtual Network with a CanNotDelete lock. What happens?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['The deletion succeeds because Owner overrides locks', 'Azure blocks the deletion until the CanNotDelete lock is explicitly removed', 'The Virtual Network moves automatically to another Resource Group', 'Only tags on the Virtual Network are removed'],
            correctAnswers: ['Azure blocks the deletion until the CanNotDelete lock is explicitly removed'],
            explanation: 'Resource Locks restrict actions even for Owners until the lock is explicitly deleted.',
            marks: 10,
          },
          {
            questionText: 'Which Azure tool evaluates incoming resource creation requests to block deployments outside approved regions or lacking CostCenter tags?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Azure Policy', 'Azure Pricing Calculator', 'Azure Service Health', 'Azure Bastion'],
            correctAnswers: ['Azure Policy'],
            explanation: 'Azure Policy enforces organizational compliance rules and can deny non-compliant deployments at creation time.',
            marks: 10,
          },
          {
            questionText: 'Azure TCO Calculator estimates cost savings from migrating existing on-premises workloads to Azure.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'The Total Cost of Ownership (TCO) Calculator compares existing on-premises infrastructure expenses against estimated Azure costs.',
            marks: 10,
          },
        ],
      },
    ],
    assignment: {
      title: 'AZ-900 Capstone: Cloud Migration & Governance Architecture Proposal',
      instructions:
        'Prepare a structured migration plan for a 3-tier enterprise application: (1) assign IaaS/PaaS tiers with Shared Responsibility duties, (2) design Management Group/Subscription/Resource Group boundaries, (3) recommend storage tiering & GRS/ZRS redundancy, and (4) define 3 Azure Policies + Resource Locks protecting production resources.',
      maxScore: 100,
      moduleOrdering: 6,
    },
  },

  // =========================================================================
  // 2. AI-901 — Azure AI Fundamentals Preparation
  // =========================================================================
  {
    examCode: 'AI-901',
    assessmentApproach:
      'Mid-Course AI Foundations Checkpoint, Comprehensive Final Readiness Exam (70% pass), and Responsible AI Scenario Evaluation Assignment.',
    competencyCodes: ['COMP-DIGI', 'COMP-CRIT', 'COMP-PROF'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: AI Workloads & Responsible AI',
        description:
          'Categorize computer vision, NLP, knowledge mining, and generative AI workloads and apply Microsoft’s six Responsible AI principles.',
        learningObjectives: [
          'Classify real business requirements across predictive ML, vision, NLP, and generative AI',
          'Mitigate fairness, transparency, privacy, and accountability risks in AI systems',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 1.1: The Six Microsoft Responsible AI Principles',
            description: 'Operationalize Fairness, Reliability & Safety, Privacy & Security, Inclusiveness, Transparency, and Accountability.',
            learningObjectives: [
              'Diagnose dataset bias and opaque decision-making in real deployments',
              'Distinguish Transparency (explaining limitations/grounding) from Accountability (human ownership)',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Responsible AI & Azure AI',
              url: 'https://learn.microsoft.com/en-us/azure/',
            },
            content: `CONCEPTUAL EXPLANATION
Artificial Intelligence transforms software from deterministic rules ("if x > 10 then flag") into probabilistic pattern inference. Because models learn patterns from historical human data, they can amplify bias, fabricate plausible-sounding false facts (hallucinations), or mishandle private inputs unless governed intentionally under Microsoft’s six Responsible AI principles:

1. Fairness: Systems must treat groups equitably (e.g., loan scoring tested across demographic slices).
2. Reliability & Safety: Models must degrade safely under unexpected inputs and enforce human review in medical/financial decisions.
3. Privacy & Security: PII must not leak through training logs or cross-user prompt memory.
4. Inclusiveness: Interfaces must support assistive accessibility (speech-to-text captions, screen readers).
5. Transparency: Users should know when they interact with AI, what data grounded the response, and confidence limits.
6. Accountability: Organizations—never the software—own legal and ethical outcomes.

WORKPLACE EXAMPLE
An HR recruiting screener trained solely on 10 years of past engineering hires down-ranks qualified candidates from non-traditional universities. Auditing feature weights and removing proxy zip-code/school features directly addresses Fairness and Transparency.`,
          },
          {
            title: 'Lesson 1.2: Lab — Responsible AI Risk Assessment Matrix',
            description: 'Evaluate a customer-service AI assistant for privacy, safety, and hallucination guardrails.',
            learningObjectives: ['Document mitigations mapped to Microsoft Responsible AI pillars'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: AUDITING AN AI TRIAGE ASSISTANT

SCENARIO
A municipal clinic deploys a generative AI triage assistant answering citizen questions about prescription refills and clinic hours.

TASKS
1. Identify one Reliability & Safety risk if the LLM invents medication dosage advice.
2. Specify one Transparency UX control (e.g., clickable citations + "Not medical advice" banner).
3. Define a human escalation trigger ensuring Accountability when confidence or risk flags trigger.`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Machine Learning Studio Foundations',
        description:
          'Differentiate supervised regression, classification, and unsupervised clustering workflows alongside train/validation/test data splitting.',
        learningObjectives: [
          'Match numerical regression, categorical classification, and clustering algorithms to datasets',
          'Prevent data leakage by splitting training and test sets before normalization',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 2.1: Regression, Classification & Clustering',
            description: 'Select supervised vs unsupervised machine learning pipelines and interpret evaluation metrics.',
            learningObjectives: [
              'Choose RMSE/R² for regression versus Precision/Recall/AUC for classification',
              'Explain why K-Means clustering does not require pre-labeled target columns',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            content: `CONCEPTUAL EXPLANATION
Machine Learning builds mathematical models from historical datasets rather than hand-coding formulas:
- Regression (Supervised): Predicts a continuous number (e.g., taxi fare, warehouse demand, delivery duration in hours). Measured by RMSE, MAE, or R².
- Classification (Supervised): Predicts discrete labels/categories—binary (spam vs legitimate) or multiclass (gold/silver/bronze risk tier). Measured by Accuracy, Precision, Recall, and F1-score.
- Clustering (Unsupervised): Groups similar records without pre-existing labels (e.g., segmenting retail shoppers by basket behavior).

ML PIPELINE FLOW
[Raw CSV Data] -> [Split 80% Train / 20% Test] -> [Feature Scaling] -> [Train Model] -> [Evaluate on Unseen 20% Test]

WORKPLACE EXAMPLE
A predictive maintenance model monitors factory vibration sensors ('0.05%' fault rate). Checking plain Accuracy would read '99.95%' even for a broken model that always guesses "No Fault"—so engineers prioritize Recall and F1-Score to catch rare failures early.`,
          },
          {
            title: 'Lesson 2.2: Exercise — Dataset Splitting & Metric Selection',
            description: 'Diagnose imbalanced classification metrics and design a clean Azure ML AutoML experiment.',
            learningObjectives: ['Select proper evaluation metrics for skewed classification datasets'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: AUTOML EXPERIMENT SPECIFICATION

TASKS
1. Classify three problems: (a) predicting house energy consumption in kWh, (b) grouping uncategorized support tickets by phrasing similarity, (c) flagging fraudulent credit-card swipes.
2. Explain why scaling features on the combined 100% dataset before splitting causes subtle test leakage.`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: Computer Vision & Document Intelligence',
        description:
          'Compare Image Classification, Object Detection, OCR, Facial Detection, and Azure AI Document Intelligence form extraction.',
        learningObjectives: [
          'Distinguish classification labels from bounding-box object detection',
          'Extract structured invoice tables using Azure AI Document Intelligence',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 3.1: Vision Capabilities & Structured OCR',
            description: 'Understand Azure AI Vision bounding boxes, Custom Vision training, and Document Intelligence.',
            learningObjectives: [
              'Select Custom Vision object detection when counting overlapping items in warehouse frames',
              'Choose Document Intelligence prebuilt invoice models instead of raw line-by-line OCR',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            content: `CONCEPTUAL EXPLANATION
Computer Vision interprets visual pixels mathematically:
- Image Classification assigns category tags to an entire image ("defective weld" vs "clean weld").
- Object Detection locates multiple distinct items within a single frame and returns [left, top, width, height] bounding-box coordinates plus per-box confidence scores.
- Optical Character Recognition (OCR) extracts printed or handwritten text from photos and scans.
- Azure AI Document Intelligence combines OCR with layout understanding to extract key-value pairs (InvoiceTotal: $1,240.00) and nested line-item tables cleanly as JSON.

WORKPLACE EXAMPLE
A retail distribution hub replaces manual receiving clipboards with overhead cameras using Object Detection to count pallet boxes (count = 14), paired with Document Intelligence extracting vendor PO numbers and quantities from paper packing slips into ERP JSON.`,
          },
          {
            title: 'Lesson 3.2: Exercise — Invoice Parsing vs Generic OCR',
            description: 'Compare JSON output requirements when automating vendor invoice ingestion.',
            learningObjectives: ['Choose appropriate Document Intelligence vs Vision APIs cleanly'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: VISION PIPELINE DESIGN

TASKS
1. A warehouse wants to detect whether forklift operators are wearing safety vests AND count pallets per aisle. Identify why Object Detection beats Image Classification here.
2. Outline how Document Intelligence extracts VendorName, DueDate, and TaxAmount consistently even across three different vendor PDF templates.`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: Natural Language Processing & Speech',
        description:
          'Analyze key phrase extraction, sentiment analysis, entity recognition (NER), Conversational Language Understanding (CLU), Translation, and Azure Speech.',
        learningObjectives: [
          'Map intents, utterances, and entities cleanly in Conversational Language Understanding',
          'Combine Speech-to-Text, Azure AI Translator, and Text-to-Speech in multilingual workflows',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 4.1: Text Analytics, CLU Intents & Azure Speech',
            description: 'Process unstructured customer messages and voice audio using Azure AI Language & Speech services.',
            learningObjectives: [
              'Differentiate Utterances, Intents, and Entities in conversational NLU',
              'Use PII Detection & Sentiment Analysis for call-center quality routing',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            content: `CONCEPTUAL EXPLANATION
Natural Language Processing enables software to inspect text structure, meaning, and spoken voice:
- Sentiment Analysis & Opinion Mining score reviews as positive, neutral, negative, or mixed down to specific aspects ("Battery life was great, shipping was late").
- Named Entity Recognition (NER) & PII Detection identify people, organizations, phone numbers, and government IDs for automated redaction.
- Conversational Language Understanding (CLU) parses user Utterances ("Book a flight to Bengaluru tomorrow") into an Intent (BookFlight) and Entities (Destination: Bengaluru, Date: tomorrow).
- Azure AI Speech converts real-time audio streams into text transcripts and synthesizes natural voice output.

WORKPLACE EXAMPLE
A global support desk runs PII redaction before archiving chat transcripts, runs Sentiment Analysis to flag negative escalation risk in real time, and translates replies across English, Hindi, and Spanish via Azure AI Translator.`,
          },
          {
            title: 'Lesson 4.2: Exercise — Designing Intents & Entities for a Helpdesk Bot',
            description: 'Author sample utterances, intents, and entities for IT password resets and hardware requests.',
            learningObjectives: ['Eliminate overlapping intents and extract structured entities accurately'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: CLU SCHEMA DESIGN

TASKS
Define 2 distinct Intents (ResetPassword, RequestEquipment), write 4 varied Utterances per intent ("I forgot my VPN password", "Reset SSO login", "Need a USB-C headset", "Order an ergonomic chair"), and label key Entities (ApplicationName, EquipmentType, UrgencyLevel). Explain how adding low-overlap boundary utterances reduces misrouting.`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: Generative AI & Prompt Fundamentals',
        description:
          'Understand Large Language Models, tokens, temperature, system prompts, Retrieval-Augmented Generation (RAG), and Azure AI Content Safety.',
        learningObjectives: [
          'Explain how tokens, context windows, and temperature affect LLM generation',
          'Reduce factual hallucinations using system prompts and RAG grounding',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 5.1: Tokens, Temperature & Grounded RAG Architecture',
            description: 'Control generative model determinism and ground responses in private enterprise documents.',
            learningObjectives: [
              'Contrast Temperature (creativity/randomness) vs Retrieval Grounding (factual accuracy)',
              'Recognize prompt injection and jailbreak risks protected by Content Safety',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            content: `CONCEPTUAL EXPLANATION
Large Language Models (LLMs) generate text by predicting the next sub-word token probabilistically based on prior context tokens. Key controls include:
- System Message: Authoritative developer instructions setting role, refusal rules, and formatting.
- Temperature (0.0 to 1.0+): Near-zero temperatures produce deterministic, repeatable answers ideal for Q&A and extraction; higher temperatures encourage creative brainstorming.
- Retrieval-Augmented Generation (RAG): Rather than relying on stale training weights or expensive fine-tuning for volatile company facts, RAG searches indexed PDFs/databases first, injects top matching snippets into the prompt context, and instructs the LLM to answer strictly from those cited chunks.

RAG FLOW DIAGRAM
[User Question] -> [Query Azure AI Search Index] -> [Top 3 Grounding Snippets]
                                                         |
[System Prompt + User Question + Snippets] ---> [Azure OpenAI / Foundry LLM] ---> [Cited Answer]`,
          },
          {
            title: 'Lesson 5.2: Exercise — Prompt Hardening & Grounded System Instructions',
            description: 'Write a robust system prompt preventing off-topic answers and unsupported speculation.',
            learningObjectives: ['Construct structured prompts with explicit refusal criteria'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: HARDENING AN ENTERPRISE POLICY PROMPT

TASKS
1. Rewrite a vague prompt ("Answer HR questions nicely") into a strict RAG system prompt specifying Role, Citation requirement, Fallback refusal when policy text lacks the answer, and Temperature setting (0.1 vs 0.9).
2. Explain why RAG outperforms model fine-tuning when HR updates leave policies weekly.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: Scenario Mapping & Readiness Checks',
        description:
          'Synthesize workload requirements across Machine Learning, Vision, Speech, Language, and Generative AI to select optimal Azure services.',
        learningObjectives: [
          'Select optimal Azure AI services cleanly under multi-constraint enterprise scenarios',
          'Audit solutions against Responsible AI and Content Safety requirements',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 6.1: Multi-Service Azure AI Decision Framework',
            description: 'Combine Azure AI Vision, Language, Document Intelligence, Search, and OpenAI into cohesive systems.',
            learningObjectives: ['Map complex multimodal problems to minimal composable services'],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            content: `CONCEPTUAL EXPLANATION
Real enterprise systems frequently chain specialized deterministic AI services before invoking generative LLMs:
- Need structured invoice line items? Start with Azure AI Document Intelligence rather than feeding raw JPEG images into a general chat model.
- Need personal phone/credit-card redaction before analytics? Use Azure AI Language PII Detection.
- Need grounded answers over 50,000 internal manuals? Combine Azure AI Search vector/hybrid indexing with an LLM in Azure AI Foundry and Azure AI Content Safety Prompt Shields.

ATTRIBUTION NOTE
Original TGL LMS synthesis aligned with Poster certification AI-901.`,
          },
          {
            title: 'Lesson 6.2: Exercise — End-to-End Multimodal Architecture Challenge',
            description: 'Architect a compliant insurance claims intake pipeline combining Document Intelligence, Vision, and RAG.',
            learningObjectives: ['Trace data flow and safety controls across 3+ AI services'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: CLAIMS INTAKE PIPELINE

SCENARIO
Policyholders upload damage photos, scanned repair estimates, and audio voice notes describing incidents, followed by questions about covered benefits.

TASKS
1. Map each input (Photo, Repair PDF, Voice MP3, Policy Lookup Q&A) to its exact Azure AI service (Custom Vision/Image Analysis, Document Intelligence Layout, Azure Speech, Azure AI Search + Foundry RAG).
2. Identify one Responsible AI safety & accountability safeguard (e.g., low-confidence human adjuster escalation + source policy citations).`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'AI-901 Modules 1–3 Checkpoint Quiz',
        instructions: 'Assess understanding of Responsible AI, Machine Learning pipelines, and Computer Vision / Document Intelligence.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'A bank’s loan-approval AI rejects applicants unfairly from specific neighborhoods due to biased historical data. Which Responsible AI principle is violated primarily?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Inclusiveness', 'Fairness', 'Latency', 'Elasticity'],
            correctAnswers: ['Fairness'],
            explanation: 'Fairness requires AI systems to treat all people and demographic groups equitably without discriminatory bias.',
            marks: 10,
          },
          {
            questionText: 'You need to predict the exact numerical resale price of used delivery vans based on mileage, age, and maintenance logs. Which ML task fits?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Regression', 'Clustering', 'Object Detection', 'Key Phrase Extraction'],
            correctAnswers: ['Regression'],
            explanation: 'Regression predicts continuous numerical quantities from labeled historical features.',
            marks: 10,
          },
          {
            questionText: 'Which vision capability returns bounding-box coordinates identifying multiple helmets and vests inside a single construction site photograph?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Image Classification', 'Object Detection', 'Sentiment Analysis', 'Optical Character Recognition'],
            correctAnswers: ['Object Detection'],
            explanation: 'Object Detection both identifies object classes and locates each instance with bounding-box coordinates.',
            marks: 10,
          },
          {
            questionText: 'Unsupervised K-Means clustering requires labeled target answers in the training CSV.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['False'],
            explanation: 'Clustering is an unsupervised learning technique that discovers natural groupings without pre-labeled target classes.',
            marks: 10,
          },
        ],
      },
      {
        title: 'AI-901 Final Certification Readiness Assessment',
        instructions: 'Comprehensive assessment covering Responsible AI, ML, Vision, NLP, Speech, and Generative AI RAG.',
        timeLimitMinutes: 35,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'Which Conversational Language Understanding (CLU) concept represents the user’s underlying goal, such as "CancelOrder"?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Entity', 'Intent', 'Utterance', 'Token'],
            correctAnswers: ['Intent'],
            explanation: 'Utterances are what the user says, Intents represent the goal/action (`CancelOrder`), and Entities extract parameters (`OrderId`).',
            marks: 10,
          },
          {
            questionText: 'An FAQ assistant must answer questions strictly using daily updated HR handbooks without hallucinating external facts. Which pattern should you implement?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Set Temperature to 1.8', 'Retrieval-Augmented Generation (RAG) with Azure AI Search', 'Unsupervised K-Means Clustering', 'Disable Content Safety filters'],
            correctAnswers: ['Retrieval-Augmented Generation (RAG) with Azure AI Search'],
            explanation: 'RAG retrieves current indexed company excerpts dynamically into the prompt context so answers remain grounded and verifiable.',
            marks: 10,
          },
          {
            questionText: 'Setting LLM Temperature closer to 0.0 generally produces more deterministic, consistent outputs than Temperature 1.0.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'Lower temperature sharpens next-token probability distributions toward the highest-probability tokens.',
            marks: 10,
          },
          {
            questionText: 'Which service extracts structured key-value fields and line-item tables directly from vendor PDF invoices?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Azure AI Document Intelligence', 'Azure AI Translator', 'Azure Speech Synthesis', 'K-Means Clustering'],
            correctAnswers: ['Azure AI Document Intelligence'],
            explanation: 'Azure AI Document Intelligence parses structured fields, tables, and form layouts cleanly from documents.',
            marks: 10,
          },
          {
            questionText: 'Which Azure AI Language capability removes personal credit card numbers and phone numbers before storing support logs?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['PII Detection', 'Image Tagging', 'Linear Regression', 'Speech Recognition'],
            correctAnswers: ['PII Detection'],
            explanation: 'Personally Identifiable Information (PII) detection identifies and redacts sensitive personal identifiers in text.',
            marks: 10,
          },
        ],
      },
    ],
    assignment: {
      title: 'AI-901 Capstone: Responsible AI & Multimodal Service Blueprint',
      instructions:
        'Design an AI solution specification for an educational career-advising assistant: map 3 workloads (Document resume extraction, multilingual chat translation, and RAG career Q&A) to Azure AI services, and write a 6-point Responsible AI mitigation checklist.',
      maxScore: 100,
      moduleOrdering: 6,
    },
  },

  // =========================================================================
  // 3. DP-900 — Azure Data Fundamentals Preparation
  // =========================================================================
  {
    examCode: 'DP-900',
    assessmentApproach:
      'Data Concepts & SQL Checkpoint, Final Azure Data Services Exam (70% pass), and Data Architecture Selection Assignment.',
    competencyCodes: ['COMP-DIGI', 'COMP-PROB'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: Core Data Concepts (OLTP vs OLAP)',
        description:
          'Compare structured, semi-structured, and unstructured formats alongside transactional OLTP databases and analytical OLAP data warehouses.',
        learningObjectives: [
          'Distinguish OLTP transactional workloads from OLAP analytical queries',
          'Classify JSON, Parquet, CSV, and media blobs across data format categories',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 1.1: Structured vs Unstructured Data & Processing Models',
            description: 'Contrast schema-on-write, schema-on-read, batch ETL/ELT, and streaming ingestion.',
            learningObjectives: [
              'Identify when ELT outperforms traditional ETL in cloud lakehouses',
              'Contrast high-concurrency row-level OLTP writes vs wide columnar OLAP aggregations',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Azure Data Architecture',
              url: 'https://learn.microsoft.com/en-us/azure/',
            },
            content: `CONCEPTUAL EXPLANATION
Every data platform balances write concurrency against analytical scan speed:
- Structured Data: Rigid tabular columns and data types (SQL tables).
- Semi-Structured Data: Flexible self-describing tags/keys such as JSON, XML, and Avro without uniform columns across every record.
- Unstructured Data: Raw images, MP4 videos, PDFs, and audio files.

OLTP VS OLAP COMPARISON
- OLTP (Online Transaction Processing): Supports thousands of fast single-row INSERT/UPDATE operations per second (e.g., checkout orders) normalized to avoid update anomalies.
- OLAP (Online Analytical Processing): Aggregates millions of historical rows using denormalized star schemas and columnar Parquet storage for executive dashboards.

INGESTION FLOW
[POS App (OLTP SQL)] --Batch / CDC--> [OneLake / Data Lake] --Spark / T-SQL (ELT)--> [Star Schema Warehouse (OLAP)]`,
          },
          {
            title: 'Lesson 1.2: Exercise — Classifying Batch, Streaming & OLAP Scenarios',
            description: 'Map retail checkout, IoT temperature alerts, and quarterly CFO revenue reports to data patterns.',
            learningObjectives: ['Distinguish transactional, analytical, and streaming latency needs'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: WORKLOAD MATCHING

TASKS
1. Classify a pharmacy barcode checkout ledger, a refrigerated truck 5-second temperature alert stream, and a 5-year regional margin trend report into OLTP, Streaming, or OLAP.
2. Explain why running heavy 10-million-row GROUP BY analytics directly on the live checkout OLTP table degrades POS responsiveness.`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Relational Data Services on Azure',
        description:
          'Understand SQL normalization, DDL vs DML statements, primary/foreign keys, indexes, and Azure SQL deployment options.',
        learningObjectives: [
          'Distinguish SELECT/INSERT/UPDATE/DELETE (DML) from CREATE/ALTER/DROP (DDL)',
          'Choose among Azure SQL Database (PaaS), SQL Managed Instance, and SQL Server on Azure VM',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 2.1: Normalization, SQL Clauses & Azure SQL Tiers',
            description: 'Compare Azure SQL Database PaaS capabilities with Managed Instance and IaaS VM migrations.',
            learningObjectives: [
              'Choose SQL Managed Instance when cross-database queries or SQL Agent lift-and-shift is required',
              'Explain how B-tree indexes speed SELECT lookups while adding slight INSERT overhead',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            content: `CONCEPTUAL EXPLANATION
Relational databases store normalized tables connected via Primary Keys and Foreign Keys:
- DDL (Data Definition Language): CREATE, ALTER, DROP define table structures.
- DML (Data Manipulation Language): SELECT, INSERT, UPDATE, DELETE query and mutate row data.

AZURE RELATIONAL DEPLOYMENT OPTIONS
1. Azure SQL Database (Single DB / Elastic Pool): Fully managed cloud-native PaaS for modern apps; isolates one database per server logically without OS patching.
2. Azure SQL Managed Instance: Near-100% SQL Server engine compatibility (SQL Agent, Service Broker, cross-DB joins) with managed PaaS patching—ideal for enterprise lift-and-shift.
3. SQL Server on Azure VMs (IaaS): Full OS & SQL version control when legacy third-party kernel dependencies exist.
4. Managed Open-Source: Azure Database for PostgreSQL Flexible Server and Azure Database for MySQL.`,
          },
          {
            title: 'Lesson 2.2: Exercise — Normalized Schema & SQL Query Reading',
            description: 'Inspect Customer/Orders JOIN queries and select between Single DB and Managed Instance.',
            learningObjectives: ['Write accurate INNER JOIN and GROUP BY aggregations cleanly'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: RELATIONAL DESIGN & T-SQL CHECK

TASKS
1. Write an INNER JOIN SQL query combining Orders(OrderId, CustomerId, TotalAmount) with Customers(CustomerId, Region) to aggregate total sales per Region using SUM() and GROUP BY Customers.Region.
2. Justify selecting Azure SQL Managed Instance instead of Single DB when migrating a legacy application relying on SQL Server Agent nightly jobs and cross-database stored procedures.`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: Non-Relational & Cosmos DB Workloads',
        description:
          'Compare Document, Key-Value, Column-Family, and Graph NoSQL databases, Azure Table Storage, and Azure Cosmos DB partitioning.',
        learningObjectives: [
          'Select Key-Value, Document, Column-Family, or Graph NoSQL APIs by access pattern',
          'Explain how Cosmos DB Partition Keys distribute throughput horizontally across physical partitions',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 3.1: NoSQL Models & Azure Cosmos DB Multi-API',
            description: 'Understand global multi-region replication, horizontal partitioning, and Cosmos DB API choices.',
            learningObjectives: [
              'Choose Cosmos DB for NoSQL vs MongoDB/Cassandra/Gremlin APIs',
              'Contrast high-cardinality Partition Keys versus hot-partition bottlenecks',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            content: `CONCEPTUAL EXPLANATION
When schemas vary per record or apps demand single-digit millisecond latency globally, non-relational databases outperform rigid normalized joins:
- Document DB (Azure Cosmos DB for NoSQL / MongoDB): Stores flexible JSON objects indexed automatically on all properties.
- Key-Value Store (Azure Table Storage): Ultra-fast lookup by PartitionKey + RowKey at lowest cost without complex secondary indexing.
- Graph DB (Cosmos DB for Apache Gremlin): Models social networks, fraud rings, and supply chains as Vertices connected by directed Edges.

WORKPLACE EXAMPLE
An e-commerce product catalog contains laptops (RAM, CPU) alongside jackets (Size, Fabric). Storing JSON items in Cosmos DB for NoSQL partitioned by "/categoryId" lets developers evolve attributes without ALTER TABLE locks across millions of SKUs.`,
          },
          {
            title: 'Lesson 3.2: Exercise — Partition Key & NoSQL API Selection',
            description: 'Evaluate candidate partition keys to avoid hot spots during peak traffic.',
            learningObjectives: ['Identify high-cardinality partition keys matching read filters'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: AVOIDING HOT PARTITIONS

TASKS
Compare using "/countryCode" (only 3 distinct values where 90% of users live in one country) vs "/tenantId" or "/deviceId" across 50,000 telemetry sensors in Azure Cosmos DB.
1. Explain why uniform logical/physical write distribution prevents throttling (HTTP 429) and maximizes provisioned Request Units (RUs).
2. Recommend the right NoSQL API for time-series JSON vs multi-hop fraud graphs.`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: Modern Data Warehousing & Fabric Intro',
        description:
          'Understand data lakes, medallion architecture (Bronze/Silver/Gold), star schemas, and unified OneLake analytics in Microsoft Fabric.',
        learningObjectives: [
          'Explain Bronze (raw), Silver (cleaned), and Gold (aggregated star-schema) medallion layers',
          'Identify Fact versus Dimension tables in a dimensional star schema',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 4.1: Medallion Lakehouses & Dimensional Star Schemas',
            description: 'Unify raw data lake files and relational warehouse analytics using Delta Parquet tables.',
            learningObjectives: [
              'Distinguish transactional Fact measures from descriptive Dimension attributes',
              'Explain how OneLake eliminates duplicate copies across BI, Spark, and SQL engines',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            content: `CONCEPTUAL EXPLANATION
Modern analytical platforms combine inexpensive Data Lake storage with warehouse performance through Delta Parquet open tables:
- Bronze Layer: Exact raw ingested JSON/CSV/logs preserved immutably for replayability.
- Silver Layer: Deduplicated, type-cast, null-cleaned standardized tables.
- Gold Layer: Business-ready Star Schemas containing numeric Fact tables (FactSales: Quantity, Revenue) surrounded by descriptive Dimension tables (DimDate, DimProduct, DimCustomer).

STAR SCHEMA DIAGRAM
          [DimCustomer]
                |
[DimDate] -- [FactSales] -- [DimProduct]
                |
           [DimStore]`,
          },
          {
            title: 'Lesson 4.2: Exercise — Fact & Dimension Table Design',
            description: 'Model a university placement analytics star schema across Bronze, Silver, and Gold tiers.',
            learningObjectives: ['Separate additive facts cleanly from slowly changing dimensions'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: DESIGNING A TRAINING PLACEMENT STAR SCHEMA

TASKS
Given raw enrollment CSV exports, student profiles, and quiz attempt logs:
1. Define 1 Fact table (FactCourseOutcomes: EnrollmentKey, StudentKey, CourseKey, DateKey, CompletionRate, QuizScore) and 3 Dimension tables (DimLearner, DimCourse, DimCalendarDate).
2. Explain what data-cleaning transformations occur between Bronze (raw immutable files), Silver (deduplicated typed tables), and Gold layers.`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: Real-Time Streaming & Power BI Visuals',
        description:
          'Compare Event Hubs, IoT Hub, Azure Stream Analytics windowed queries, and Power BI visualizations (Bar, Line, Scatter, Key Influencers).',
        learningObjectives: [
          'Distinguish Tumbling, Hopping, and Sliding time windows in stream processing',
          'Select appropriate Power BI chart types for trend, distribution, and relationship comparison',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 5.1: Streaming Windows & Power BI Chart Selection',
            description: 'Process high-velocity telemetry events in real time and communicate trends visually.',
            learningObjectives: [
              'Select Event Hubs for app telemetry versus Spark/Stream Analytics for SQL window aggregation',
              'Avoid pie-chart readability distortion across 12+ categories by choosing Horizontal Bar Charts',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            content: `CONCEPTUAL EXPLANATION
Streaming architectures handle unbounded real-time event flows (Event Hubs -> Stream Analytics / Fabric Eventstream -> Dashboard / Alert):
- Tumbling Window: Contiguous, non-overlapping fixed intervals (e.g., total errors every 60 seconds).
- Hopping Window: Fixed-size overlapping intervals advancing by a hop step (e.g., 5-minute average computed every 1 minute).
- Sliding Window: Fires only when window content changes (events enter/exit).

Power BI Visuals translate Gold datasets cleanly:
- Line Charts: Continuous trends over time.
- Bar/Column Charts: Categorical comparisons across distinct groups.
- Scatter Charts: Correlation between two numeric variables (e.g., Study Hours vs Exam Percentage).`,
          },
          {
            title: 'Lesson 5.2: Exercise — Selecting Streaming Windows & Visuals',
            description: 'Choose window logic for fraud burst detection and map KPIs to Power BI visuals.',
            learningObjectives: ['Match time-window semantics accurately to alerting rules'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: STREAMING WINDOW CHALLENGE

TASKS
1. Security requires firing an alert whenever 5 failed logins occur inside any rolling 2-minute interval. Decide between a Tumbling window vs Sliding/Hopping window and explain why fixed 2-minute Tumbling boundaries could miss logins at 01:55 and 02:05.
2. Pick the right Power BI visual to compare regional completion counts across 18 districts.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: Data Security, Roles & Assessment Prep',
        description:
          'Differentiate Data Engineers, Database Administrators, and Data Analysts alongside network isolation, encryption, and DP-900 exam checks.',
        learningObjectives: [
          'Assign core duties cleanly across DBA, Data Engineer, and Data Analyst roles',
          'Apply TDE encryption at rest, TLS in transit, and Dynamic Data Masking',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 6.1: Data Team Roles & Platform Protection',
            description: 'Clarify responsibilities across data ingestion, relational administration, and BI analytics.',
            learningObjectives: [
              'Contrast Transparent Data Encryption (at rest) with Dynamic Data Masking (query-time UI obfuscation)',
              'Recognize DBA backup/indexing duties versus Data Engineer pipeline/lakehouse duties',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            content: `CONCEPTUAL EXPLANATION
Three distinct data roles collaborate across Azure data platforms:
- Database Administrator (DBA): Provisions relational DBs, enforces RBAC/auditing, manages backups/HA/DR, and tunes indexes.
- Data Engineer: Builds batch/streaming ETL/ELT pipelines, manages Data Lakes/Medallion tables, and orchestrates Spark/Data Factory workflows.
- Data Analyst: Cleans datasets in Power Query, designs star-schema semantic models, authors DAX KPIs, and delivers executive Power BI dashboards.

Security Layers:
- Transparent Data Encryption (TDE): Encrypts physical MDF/LDF storage files automatically at rest.
- TLS 1.2+: Encrypts client-to-server packets in transit.
- Dynamic Data Masking: Hides sensitive columns (e.g., XXXX-XXXX-4192) in query results for non-privileged support agents without modifying stored values.`,
          },
          {
            title: 'Lesson 6.2: Exercise — End-to-End Data Role & Service Review',
            description: 'Solve integrated scenario questions spanning OLTP, Cosmos DB, Medallion, and Power BI.',
            learningObjectives: ['Verify mastery across every DP-900 functional domain'],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: DP-900 SCENARIO TRIAGE

TASKS
Review a production architecture scenario requiring: (1) storing unstructured MP4 training videos reliably, (2) ingesting JSON sensor telemetry at scale, (3) cleaning records into Silver Delta tables, and (4) publishing an executive KPI dashboard.
1. Identify the exact Azure / Fabric service per stage (Blob Storage, Event Hubs, Lakehouse Spark/Fabric, Power BI Direct Lake/Import).
2. Assign primary ownership across Data Engineer, Database Admin, and Data Analyst.`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'DP-900 Modules 1–3 Checkpoint Quiz',
        instructions: 'Evaluate foundational knowledge of OLTP/OLAP, SQL DDL/DML, and Azure Cosmos DB NoSQL.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'Which SQL command category modifies table schemas (CREATE TABLE, ALTER TABLE) rather than reading or editing row values?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['DML (Data Manipulation Language)', 'DDL (Data Definition Language)', 'DCL (Data Control Language)', 'DAX'],
            correctAnswers: ['DDL (Data Definition Language)'],
            explanation: 'DDL commands (CREATE, ALTER, DROP) define or change database object structures.',
            marks: 10,
          },
          {
            questionText: 'You need to migrate an existing on-premises SQL Server application that depends on SQL Server Agent jobs and cross-database queries with minimal code rewrite. Which Azure SQL tier fits best?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Azure SQL Managed Instance', 'Azure Cosmos DB', 'Azure Table Storage', 'Azure Blob Archive'],
            correctAnswers: ['Azure SQL Managed Instance'],
            explanation: 'Azure SQL Managed Instance offers near-100% SQL Server engine compatibility including SQL Server Agent and cross-database queries in a PaaS deployment.',
            marks: 10,
          },
          {
            questionText: 'Which database model is specifically optimized for storing vertices and directed relationship edges such as social networks or fraud rings?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Key-Value Store', 'Relational B-Tree', 'Graph Database (Gremlin API)', 'Blob Storage'],
            correctAnswers: ['Graph Database (Gremlin API)'],
            explanation: 'Graph databases model interconnected entities (vertices) and multi-hop relationships (edges) directly.',
            marks: 10,
          },
          {
            questionText: 'An OLTP database optimizes high-concurrency single-row inserts and updates using normalized tables.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'OLTP systems normalize tables to minimize redundancy and lock contention during frequent transactional writes.',
            marks: 10,
          },
        ],
      },
      {
        title: 'DP-900 Final Certification Readiness Assessment',
        instructions: 'Comprehensive scenario check covering relational, NoSQL, Medallion warehousing, streaming windows, Power BI, and data roles.',
        timeLimitMinutes: 35,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'In a Medallion Lakehouse architecture, which layer stores cleaned, deduplicated, and standardized tables before business-level star-schema aggregation?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Bronze', 'Silver', 'Archive', 'Cold'],
            correctAnswers: ['Silver'],
            explanation: 'Bronze stores raw source files, Silver holds cleansed/conformed data, and Gold stores analytics-ready star schemas.',
            marks: 10,
          },
          {
            questionText: 'Which Stream Analytics window divides time into contiguous, non-overlapping 60-second buckets?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Tumbling Window', 'Hopping Window', 'Sliding Window', 'Session Window'],
            correctAnswers: ['Tumbling Window'],
            explanation: 'Tumbling windows segment event streams into fixed-size, non-overlapping, contiguous time intervals.',
            marks: 10,
          },
          {
            questionText: 'In a Dimensional Star Schema, what does a Fact table primarily contain?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Descriptive text attributes only', 'Numeric measurements/metrics plus foreign keys to Dimension tables', 'HTML dashboard layouts', 'User password hashes'],
            correctAnswers: ['Numeric measurements/metrics plus foreign keys to Dimension tables'],
            explanation: 'Fact tables record measurable events (quantities, amounts) joined to descriptive Dimension tables.',
            marks: 10,
          },
          {
            questionText: 'Which role is primarily accountable for building data ingestion pipelines, Lakehouse transformations, and orchestrating Spark jobs?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Data Engineer', 'UX Designer', 'Scrum Master', 'Hardware Technician'],
            correctAnswers: ['Data Engineer'],
            explanation: 'Data Engineers build and maintain ingestion pipelines, transformations, and analytical data stores.',
            marks: 10,
          },
          {
            questionText: 'Dynamic Data Masking encrypts physical MDF database files at rest on disk.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['False'],
            explanation: 'Transparent Data Encryption (TDE) encrypts physical storage files at rest; Dynamic Data Masking obfuscates sensitive column values in query output for non-privileged users.',
            marks: 10,
          },
        ],
      },
    ],
    assignment: {
      title: 'DP-900 Capstone: Cloud Data Platform & Star Schema Design',
      instructions:
        'Design an end-to-end Azure data flow combining transactional order capture (OLTP), IoT warehouse alerts (Streaming), Bronze/Silver/Gold Medallion tables, a 4-table Star Schema diagram, and role assignments across DBA, Data Engineer, and Data Analyst.',
      maxScore: 100,
      moduleOrdering: 6,
    },
  },

  // =========================================================================
  // 4. AZ-104 — Azure Administrator Associate Preparation
  // =========================================================================
  {
    examCode: 'AZ-104',
    assessmentApproach:
      'Identity/Networking Checkpoint Quiz, Full Azure Operations Final Exam (70% pass), and Practical VNet + RBAC Architecture Lab.',
    competencyCodes: ['COMP-DIGI', 'COMP-PROB', 'COMP-ADAPT'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: Identity, RBAC & Policy Governance',
        description:
          'Administer Microsoft Entra users, dynamic groups, custom JSON RBAC role definitions, and Azure Policy remediation tasks.',
        learningObjectives: [
          'Author custom JSON RBAC role definitions with explicit Actions and NotActions',
          'Configure Management Group scopes and Azure Policy Deny/Modify/DeployIfNotExists effects',
        ],
        estimatedDurationMinutes: 180,
        lessons: [
          {
            title: 'Lesson 1.1: Custom RBAC JSON & Administrative Units',
            description: 'Implement granular delegated administration across Microsoft Entra ID and Azure Resource Manager.',
            learningObjectives: [
              'Scope delegated helpdesk permissions using Entra Administrative Units',
              'Evaluate effective permissions when multiple RBAC Deny/Allow assignments overlap',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 90,
            resource: {
              title: 'Microsoft Learn — Azure Administration Docs',
              url: 'https://learn.microsoft.com/en-us/azure/',
            },
            content: `CONCEPTUAL EXPLANATION
Enterprise administrators avoid broad Subscription Owner roles by delegating precise permissions:
1. Microsoft Entra Administrative Units restrict helpdesk admins so they can reset passwords ONLY for users inside their assigned regional unit (e.g., "India-Campus"), never global executives.
2. Custom Azure RBAC Roles define exact JSON permissions:
   {
     "Name": "Virtual Machine Operator",
     "Actions": [
       "Microsoft.Compute/virtualMachines/read",
       "Microsoft.Compute/virtualMachines/start/action",
       "Microsoft.Compute/virtualMachines/restart/action"
     ],
     "NotActions": [],
     "AssignableScopes": ["/subscriptions/<sub-id>"]
   }

Remember: Azure Resource Manager evaluates Role Assignments purely additively (no explicit RBAC "Deny" field inside custom roles), whereas Azure Policy "Deny" blocks resource properties regardless of RBAC Contributor status!

WORKPLACE EXAMPLE
An ops team grants contractors the custom "Virtual Machine Operator" role on Resource Group "rg-batch-compute". Contractors can inspect VM state and reboot frozen nodes without deleting disks, resizing expensive SKUs, or opening NSG firewall rules.`,
          },
          {
            title: 'Lesson 1.2: Lab — Authoring a Custom Storage Operator Role',
            description: 'Draft and validate a least-privilege JSON RBAC definition scoped strictly to a Resource Group.',
            learningObjectives: ['Construct valid AssignableScopes and resource-provider Actions cleanly'],
            activityType: LessonActivityType.LAB,
            durationMinutes: 90,
            content: `PRACTICAL LAB: CUSTOM RBAC ROLE SPECIFICATION

OBJECTIVE
Create a custom role allowing backup engineers to list keys and trigger snapshots on Storage Accounts without deleting the Storage Account itself.

TASKS
1. Identify the provider permissions (Microsoft.Storage/storageAccounts/read, .../listKeys/action) vs delete permission (Microsoft.Storage/storageAccounts/delete).
2. Add AssignableScopes targeting /subscriptions/<sub-id>/resourceGroups/rg-backups.
3. Verify why NotActions alone does not grant permissions unless included in Actions.`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Azure Storage & Lifecycle Management',
        description:
          'Configure SAS tokens, Stored Access Policies, Azure Files SMB with Entra auth, Soft Delete, Object Replication, and AzCopy.',
        learningObjectives: [
          'Revoke compromised SAS tokens immediately using Stored Access Policies',
          'Configure Azure Storage Soft Delete, immutable WORM policies, and Private Endpoints',
        ],
        estimatedDurationMinutes: 180,
        lessons: [
          {
            title: 'Lesson 2.1: Shared Access Signatures & Stored Access Policies',
            description: 'Issue time-bounded, IP-restricted delegated access and enforce storage immutability.',
            learningObjectives: [
              'Contrast User Delegation SAS (Entra ID backed) against Account Key SAS tokens',
              'Configure Blob Soft Delete and container immutability against ransomware',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 90,
            content: `CONCEPTUAL EXPLANATION
Never share Storage Account Master Keys (key1/key2) with external vendors or client apps. Instead:
- Managed Identity + Entra RBAC (Storage Blob Data Reader): Preferred zero-secret authentication for Azure VMs and App Service.
- User Delegation SAS: Signed with Microsoft Entra credentials rather than account keys, scoped tightly to container/blob, permissions (r read only), expiry (<= 1 hour), HTTPS-only (spr=https), and allowed client IP (sip).
- Stored Access Policy (Service SAS): Grouping signed URLs under a named container policy lets administrators revoke every issued SAS token in seconds by deleting or altering the Stored Access Policy.

SECURITY TIP
Enabling Container/Blob Soft Delete (e.g. 14-day retention) plus Versioning protects operational blobs from accidental script overwrites.`,
          },
          {
            title: 'Lesson 2.2: Lab — Secure SAS Token & Azure Files Mount Check',
            description: 'Design Stored Access Policy parameters and firewall rules for a partner dropbox.',
            learningObjectives: ['Configure least-privilege SAS parameters and IP firewall rules'],
            activityType: LessonActivityType.LAB,
            durationMinutes: 90,
            content: `PRACTICAL LAB: PARTNER INGESTION STORAGE HARDENING

TASKS
1. Specify a Stored Access Policy (partner-upload) granting Write + Create ONLY (cw) for 24 hours with HTTPS enforced (spr=https).
2. Explain how to invalidate an accidentally leaked SAS token in seconds by revoking or regenerating the Stored Access Policy rather than rotating master Storage Account keys (key1/key2) that other legacy integrations rely on.`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: Virtual Networking, NSGs & DNS',
        description:
          'Plan non-overlapping CIDR subnets, Azure DNS Private/Public zones, Network Security Groups (NSGs), ASGs, and Azure Bastion.',
        learningObjectives: [
          'Calculate non-overlapping CIDR address spaces across hub-spoke VNets',
          'Simplify NSG rule management using Application Security Groups (ASGs)',
        ],
        estimatedDurationMinutes: 200,
        lessons: [
          {
            title: 'Lesson 3.1: Subnetting, NSG Evaluation Order & ASGs',
            description: 'Trace Azure NSG priority rules (100–4096), NIC vs Subnet evaluation order, and Azure DNS resolution.',
            learningObjectives: [
              'Trace inbound traffic through Subnet NSG FIRST, then NIC NSG SECOND',
              'Use Azure Bastion to manage VMs over browser TLS without assigning public IP addresses',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 100,
            content: `CONCEPTUAL EXPLANATION
Every Azure subnet reserves 5 IP addresses (.0 network, .1 default gateway, .2/.3 Azure DNS, .255 broadcast). A /24 subnet yields (256 - 5 = 251) usable host IPs.

NSG RULE EVALUATION ARCHITECTURE
Inbound Traffic -> [Subnet NSG (Lowest priority wins)] -> [NIC NSG (Lowest priority wins)] -> [VM]
Important: Traffic must be explicitly allowed by BOTH the Subnet NSG AND the NIC NSG (if both exist). Attaching an NSG only at Subnet level paired with Application Security Groups (ASGs like asg-web and asg-sql) avoids rewriting IP rules when autoscale adds new VMs!

WORKPLACE EXAMPLE
Instead of attaching public IP addresses with SSH port 22 open, deploy Azure Bastion into AzureBastionSubnet (/26 minimum). Admins authenticate via Entra ID over TLS 443 in the Azure Portal and reach private 10.10.2.x VMs seamlessly.`,
          },
          {
            title: 'Lesson 3.2: Lab — Non-Overlapping CIDR & NSG Priority Audit',
            description: 'Debug why inbound HTTPS traffic fails despite a NIC NSG Allow rule.',
            learningObjectives: ['Diagnose multi-layer NSG blocking and calculate usable subnet IPs'],
            activityType: LessonActivityType.LAB,
            durationMinutes: 100,
            content: `PRACTICAL LAB: TROUBLESHOOTING NSG BLOCKS

SCENARIO
VM1 has a NIC NSG allowing TCP 443 at Priority 150, yet external requests time out. Inspection reveals SubnetA carries an NSG with rule Priority 100 allowing TCP 80 and default DenyAllInBound at Priority 65500.

TASKS
1. Trace why traffic drops at the Subnet NSG BEFORE reaching the NIC NSG.
2. Calculate usable host IPs inside 10.50.4.0/26 (64 total - 5 Azure reserved = 59 usable hosts).`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: Peering, VPN & Load Balancing',
        description:
          'Configure global/regional VNet Peering, User-Defined Routes (UDRs), Standard Azure Load Balancer, and Application Gateway Layer-7 WAF.',
        learningObjectives: [
          'Distinguish Layer-4 Load Balancer from Layer-7 Application Gateway URL/path routing',
          'Explain non-transitive behavior of VNet Peering and gateway transit settings',
        ],
        estimatedDurationMinutes: 200,
        lessons: [
          {
            title: 'Lesson 4.1: VNet Peering Transitivity & L4 vs L7 Load Balancing',
            description: 'Avoid non-transitive hub-spoke routing pitfalls and select appropriate load balancers.',
            learningObjectives: [
              'Route spoke-to-spoke traffic via hub NVA/Azure Firewall User-Defined Routes (0.0.0.0/0)',
              'Compare Standard Load Balancer health probes against Application Gateway TLS termination',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 100,
            content: `CONCEPTUAL EXPLANATION
VNet Peering links VNets across Microsoft’s low-latency backbone using non-overlapping CIDRs. Crucially, VNet Peering is NOT transitive: if Spoke-A peers with Hub, and Spoke-B peers with Hub, Spoke-A CANNOT reach Spoke-B automatically unless you configure a central Network Virtual Appliance (Azure Firewall) inside the Hub plus User-Defined Routes (NextHopType: VirtualAppliance).

LOAD BALANCING COMPARISON
- Azure Load Balancer (Layer 4 TCP/UDP): Ultra-low latency packet distribution via 5-tuple hash; requires Standard SKU for cross-zone SLA and outbound SNAT rules.
- Azure Application Gateway (Layer 7 HTTP/HTTPS): Inspects hostnames, URL paths (/api/* vs /images/*), terminates SSL/TLS certificates, and integrates Web Application Firewall (WAF) against OWASP SQLi/XSS.`,
          },
          {
            title: 'Lesson 4.2: Lab — Hub-Spoke Routing & URL-Path Gateway Spec',
            description: 'Configure spoke peering flags and Application Gateway path routing.',
            learningObjectives: ['Correctly enable AllowGatewayTransit and UseRemoteGateways'],
            activityType: LessonActivityType.LAB,
            durationMinutes: 100,
            content: `PRACTICAL LAB: HUB-SPOKE GATEWAY TRANSIT

TASKS
1. Hub-VNet hosts a VPN Gateway. Specify exact peering flags needed on Hub->Spoke (AllowGatewayTransit) vs Spoke->Hub (UseRemoteGateways) so Spoke VMs reach on-premises servers.
2. Specify whether Load Balancer or Application Gateway handles routing shop.example.com/video/* to Pool-Media and /checkout/* to Pool-Orders.`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: Virtual Machines & Scale Sets',
        description:
          'Deploy Bicep/ARM templates, Availability Sets (Fault/Update Domains), Availability Zones, Disk encryption, and VM Scale Sets.',
        learningObjectives: [
          'Distinguish Fault Domains (rack power/switch) vs Update Domains (planned reboot groups)',
          'Automate idempotent VM deployments using Bicep parameters and Custom Script Extensions',
        ],
        estimatedDurationMinutes: 220,
        lessons: [
          {
            title: 'Lesson 5.1: VM High Availability, Disks & Autoscale',
            description: 'Optimize compute resilience, managed OS/data disk sizing, and horizontal Scale Sets.',
            learningObjectives: [
              'Understand why Availability Zones (99.99% SLA) surpass Availability Sets (99.95% SLA)',
              'Resize unmanaged/managed OS disks without losing persistent data disks',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 110,
            content: `CONCEPTUAL EXPLANATION
Resilient VM deployments avoid single points of failure:
- Availability Sets spread VMs inside one datacenter across Fault Domains (separate physical racks/power) and Update Domains (staggered planned host reboots), delivering 99.95% SLA.
- Availability Zones spread VMs across separate buildings (Zones 1, 2, 3), delivering 99.99% SLA.
- Virtual Machine Scale Sets (VMSS) autoscale identical VMs dynamically based on CPU (> 75% for 5 mins -> +2 instances) or schedule rules.

DISK BEST PRACTICES
Keep OS files on OS Disk (C: / /) and application databases on separate Data Disks (Premium SSD or Ultra Disk) with ReadOnly host caching for read-heavy databases and None caching for write-heavy logs.`,
          },
          {
            title: 'Lesson 5.2: Lab — VMSS Autoscale Rule & Zone-Redundant Spec',
            description: 'Prevent scale-flapping thrashing with proper cooldown intervals.',
            learningObjectives: ['Configure asymmetric scale-out and scale-in thresholds safely'],
            activityType: LessonActivityType.LAB,
            durationMinutes: 110,
            content: `PRACTICAL LAB: PREVENTING AUTOSCALE FLAPPING

SCENARIO
An admin sets scale-out at CPU > 70% (+2 VMs) and scale-in at CPU < 68% (-2 VMs) with a 1-minute cooldown, causing constant VM creation/deletion loops.

TASKS
1. Fix thresholds (Scale Out > 75% for 5 mins, Scale In < 35% for 10 mins) and adjust cooldown (5–10 mins).
2. Recommend Minimum = 2 instances across Zones 1 & 2 for uninterrupted maintenance.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: App Service, Containers & Azure Monitor',
        description:
          'Manage App Service plans, deployment slots, Azure Container Instances/AKS basics, Azure Backup Recovery Services Vaults, and Log Analytics KQL alerts.',
        learningObjectives: [
          'Perform zero-downtime swaps across App Service staging and production slots',
          'Configure Azure Backup retention policies and KQL Metric/Log Alerts',
        ],
        estimatedDurationMinutes: 220,
        lessons: [
          {
            title: 'Lesson 6.1: App Service Slots, Azure Backup & KQL Alerts',
            description: 'Deploy apps safely, protect VM snapshots against deletion, and query Log Analytics.',
            learningObjectives: [
              'Identify which settings swap vs stick cleanly to Production slots in App Service',
              'Author basic KQL queries (`Heartbeat`, `Perf`, `AzureActivity`) for alert rules',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 110,
            content: `CONCEPTUAL EXPLANATION
1. Azure App Service Deployment Slots (Standard/Premium tiers): Deploy code to a staging slot, warm up caches/migrations, then run Swap. Virtual IP addresses flip instantaneously with zero dropped user sessions, and rollback takes one click! Mark DB connection strings as Slot Settings so staging stays connected to staging DBs rather than swapping into prod secrets.
2. Azure Backup (Recovery Services Vault): Uses Soft Delete + Multi-User Authorization (MUA) via Resource Guard to stop attackers from deleting backup vaults alongside VMs. Remember: A Recovery Services Vault MUST reside in the **exact same Azure Region** as the VMs it protects!
3. Azure Monitor Log Analytics (KQL): Query central logs cleanly:
   AzureActivity
   | where TimeGenerated > ago(24h) and ActivityStatusValue == "Failed"
   | summarize Failures = count() by Caller, OperationNameValue`,
          },
          {
            title: 'Lesson 6.2: Lab — Zero-Downtime Slot Swap & Backup Vault Region Check',
            description: 'Troubleshoot cross-region Recovery Services Vault failure and configure sticky slot settings.',
            learningObjectives: ['Resolve vault region constraints and protect production connection strings during swaps'],
            activityType: LessonActivityType.LAB,
            durationMinutes: 110,
            content: `PRACTICAL LAB: BACKUP VAULT & DEPLOYMENT SLOTS

TASKS
1. Explain why a Recovery Services Vault created in East US does NOT list VMs running in Central India during backup protection setup (regional colocation rule!).
2. Mark DATABASE_URL as a sticky Deployment Slot Setting on Azure App Service, outline the pre-swap staging warm-up test, and confirm one-click rollback behavior.`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'AZ-104 Identity, Storage & Networking Checkpoint',
        instructions: 'Evaluate operational administration across custom RBAC roles, SAS policies, NSGs, and CIDR subnetting.',
        timeLimitMinutes: 25,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'Inbound internet traffic reaches VM1 across SubnetA (Subnet NSG allows TCP 80; default denies 443) and NIC1 (NIC NSG allows TCP 443). What happens to an HTTPS TCP 443 request?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Traffic succeeds because NIC NSG overrides Subnet NSG', 'Traffic is blocked at the Subnet NSG before reaching NIC1', 'Azure randomly picks one NSG', 'Traffic redirects automatically to TCP 80'],
            correctAnswers: ['Traffic is blocked at the Subnet NSG before reaching NIC1'],
            explanation: 'For inbound traffic, Azure evaluates the Subnet NSG first and the NIC NSG second; BOTH must explicitly permit the traffic.',
            marks: 10,
          },
          {
            questionText: 'How many usable host IP addresses remain for VMs inside a freshly created Azure subnet using CIDR 10.20.1.0/26 (64 total addresses)?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['64', '62', '59', '56'],
            correctAnswers: ['59'],
            explanation: 'Azure reserves 5 IP addresses in every subnet (.0, .1, .2, .3, and broadcast), leaving 64 - 5 = 59 usable host IPs.',
            marks: 10,
          },
          {
            questionText: 'Which mechanism allows an administrator to revoke previously distributed Blob container SAS URLs immediately without regenerating the Storage Account access keys?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Stored Access Policy', 'Azure Bastion', 'Blob Soft Delete', 'VNet Peering'],
            correctAnswers: ['Stored Access Policy'],
            explanation: 'Deleting or modifying a Stored Access Policy revokes every Service SAS token tied to that policy identifier.',
            marks: 10,
          },
          {
            questionText: 'In a custom Azure RBAC JSON role definition, which property defines the subscriptions or resource groups where the role can be granted?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['NotActions', 'AssignableScopes', 'DataActions', 'AdministrativeUnit'],
            correctAnswers: ['AssignableScopes'],
            explanation: 'AssignableScopes restricts the hierarchy levels (Management Group, Subscription, or Resource Group) where a custom role may be assigned.',
            marks: 10,
          },
        ],
      },
      {
        title: 'AZ-104 Final Associate Readiness Assessment',
        instructions: 'Comprehensive scenario assessment covering Azure peering, Layer-7 gateways, VMSS, App Service slots, and Recovery Services Vaults.',
        timeLimitMinutes: 40,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'Spoke-1 and Spoke-2 each have VNet Peering to Hub-VNet. Can a VM in Spoke-1 ping a VM in Spoke-2 by default without extra routing configuration?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Yes, peering is automatically transitive', 'No, VNet Peering is non-transitive and requires Hub NVA/Firewall + UDRs or direct Spoke-to-Spoke peering', 'Yes, once Application Security Groups are created', 'Only if both VNets use the Free App Service tier'],
            correctAnswers: ['No, VNet Peering is non-transitive and requires Hub NVA/Firewall + UDRs or direct Spoke-to-Spoke peering'],
            explanation: 'VNet peering relationships are strictly non-transitive unless routed via a central Hub firewall/NVA with User-Defined Routes or explicit mesh peering.',
            marks: 10,
          },
          {
            questionText: 'Which Azure load-balancing service inspects HTTP URL paths (/api vs /images) and terminates TLS/WAF at Layer 7?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Azure Load Balancer Basic', 'Azure Application Gateway', 'Network Security Group', 'Azure Private Link'],
            correctAnswers: ['Azure Application Gateway'],
            explanation: 'Application Gateway operates at OSI Layer 7 (HTTP/HTTPS) enabling URL path routing, SSL offloading, and WAF.',
            marks: 10,
          },
          {
            questionText: 'Why does a Recovery Services Vault fail to discover an Azure VM during backup configuration?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['The VM lacks an external Public IP address', 'The Recovery Services Vault is located in a different Azure Region from the VM', 'The VM has less than 4 data disks', 'TLS 1.3 is enabled'],
            correctAnswers: ['The Recovery Services Vault is located in a different Azure Region from the VM'],
            explanation: 'An Azure Backup Recovery Services Vault must be deployed in the exact same Azure Region as the VMs it protects.',
            marks: 10,
          },
          {
            questionText: 'Marking a connection string as a "Deployment Slot Setting" in Azure App Service keeps it sticky to its slot during a Staging-to-Production swap.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'Slot-sticky settings remain bound to their specific slot instead of swapping with the application code.',
            marks: 10,
          },
          {
            questionText: 'Which KQL operator aggregates rows to count failed AzureActivity operations grouped by Caller?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['summarize count() by Caller', 'project-away Caller', 'render piechart', 'extend Caller = 0'],
            correctAnswers: ['summarize count() by Caller'],
            explanation: 'In Kusto Query Language (KQL), `summarize` computes aggregations grouped by specified dimensions.',
            marks: 10,
          },
        ],
      },
    ],
    assignment: {
      title: 'AZ-104 Capstone: Hub-Spoke Network, RBAC & Backup Runbook',
      instructions:
        'Author an administrator operations runbook: (1) design non-overlapping Hub + 2 Spoke CIDRs and UDR next-hop routing through a Hub Firewall, (2) write a custom JSON RBAC role for App Support, (3) specify App Service Slot sticky config, and (4) outline same-region Recovery Services Vault backup retention.',
      maxScore: 100,
      moduleOrdering: 6,
    },
  },
];
