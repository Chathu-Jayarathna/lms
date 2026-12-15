# Microsoft Certification Catalogue Implementation Plan

**Phase:** Phase 1 Blueprint (No database records created in this phase)  
**Source Blueprint:** `docs/microsoft-certifications/MICROSOFT_POSTER_ANALYSIS.md` (`Certification-Poster-en-us.pdf`, `LAST UPDATED DECEMBER 2026`)  
**Schema Reference:** `docs/microsoft-certifications/EXISTING_LMS_CATALOGUE_AUDIT.md`

> **Independence & Attribution Notice:** Every proposed LMS course in this plan is an **independent certification-aligned preparation course** designed around the skill domain of the corresponding Microsoft or GitHub credential on the December 2026 poster. TGL LMS must **not** label any course as an "Official Microsoft Course" or claim Microsoft endorsement unless official partner curriculum licensing and authorization are verified.

---

## 1. Architecture & Schema Mapping Strategy

### 1.1 Programme Mapping (3 Poster Solution Areas → 3 LMS `Programme` Records)

| Poster Solution Area | Proposed `Programme.code` | Proposed `Programme.title` | `ProgrammeType` | `ProgrammeStatus` | Poster Count |
|---|---|---|---|---|---:|
| **Cloud & AI Platforms** | `MS-CLOUD-AI` | Microsoft Cloud & AI Platforms Certification Track | `PROFESSIONAL` | `ACTIVE` | 26 |
| **AI Business Solutions** | `MS-AI-BIZ` | Microsoft AI Business Solutions Certification Track | `PROFESSIONAL` | `ACTIVE` | 20 |
| **Security** | `MS-SEC` | Microsoft Security & Identity Certification Track | `PROFESSIONAL` | `ACTIVE` | 7 |

### 1.2 Course Field Mapping Conventions

- **`Course.code`**: Exam code verbatim from poster (e.g., `AZ-900`, `AI-500`, `AB-730`, `GH-300`, `SC-200`).
- **`Course.title`**: Exact certification name + preparation framing, e.g., `AZ-900: Azure Fundamentals Preparation`.
- **`Course.category`**: Exact poster pathway/level (`Fundamentals`, `Role-based`, `Specialty`, `Business`).
- **`Course.tags`**: Array capturing certification type & poster badges:
  - Type tag: `"Microsoft technical"`, `"Microsoft business"`, or `"GitHub"`
  - Solution area tag: `"Cloud & AI Platforms"`, `"AI Business Solutions"`, or `"Security"`
  - Status badges where present on poster: `"Expert"`, `"Prerequisites Required"`, `"New"`
- **`Course.difficultyLevel` (Prisma Enum):**
  - `BEGINNER`: `Fundamentals` (6 courses) and `Business` (`AB-730`, `AB-731`)
  - `INTERMEDIATE`: `Role-based` Associate (32 courses) and `Specialty` (8 courses)
  - `ADVANCED`: `Role-based` `★` Expert (5 courses: `AZ-305`, `AZ-400`, `AI-500`, `AB-100`, `SC-100`)
- **Prerequisites Rule (`CoursePrerequisite` vs `LearningPath`):**
  - **Poster-Supported Prerequisite Flag:** Only the 5 `★` Expert cards (`AZ-305`, `AZ-400`, `AI-500`, `AB-100`, `SC-100`) carry the poster's `"This certification has prerequisites"` icon. Because the poster directs learners to `aka.ms/ExploreCredentials` for specific prerequisite exam pairings, `CoursePrerequisite` hard links should be verified against `aka.ms/ExploreCredentials` in Phase 2 before enforcing enrollment blocks.
  - **Progression Pathways (`LearningPath`):** Vertical progression from `Fundamentals` → `Role-based` → `Specialty` / `Business` within each Solution Area should be modeled as non-blocking `LearningPath` sequences so learners receive guided recommendations without artificial lockouts.
- **Legacy Preservation Rule:** Existing `2` programmes (`ESDP`, `Corporate Leadership...`), `18` legacy courses, `13` enrollments, quiz attempts, and certificates must **not** be deleted. Legacy active courses may be transitioned to `ARCHIVED` (`ENROLLED_ONLY` or historical retention) during Phase 2 only after explicit user confirmation.

---

## 2. Programme 1: Cloud & AI Platforms (`MS-CLOUD-AI` — 26 Courses)

### 2.1 Fundamentals Level (`BEGINNER`, Microsoft technical)

#### 1. `AZ-900` — Azure Fundamentals Preparation
- **Outcomes:** Explain cloud computing models (IaaS, PaaS, SaaS); describe core Azure architectural components and compute/networking/storage services; summarize Azure governance, cost management, and security baselines.
- **Suggested Modules (6) & Subtopics:**
  1. Cloud Concepts & Shared Responsibility (CapEx vs OpEx, cloud models, consumption pricing)
  2. Core Azure Architecture (Regions, availability zones, resource groups, subscriptions, management groups)
  3. Core Compute & Networking Services (VMs, Containers, App Service, VNets, VPN, ExpressRoute)
  4. Storage & Database Foundations (Blob, Files, Disks, redundancy tiers, Azure SQL & Cosmos DB overview)
  5. Identity, Access & Cloud Security (Microsoft Entra ID basics, RBAC, Defender for Cloud, Zero Trust)
  6. Cost Management, Governance & Monitoring (Pricing calculator, Azure Policy, Locks, Azure Monitor, SLA/lifecycle)
- **Prerequisites:** None shown on poster (entry point).
- **Intended Audience:** IT beginners, students, non-specialists, and career starters entering Azure cloud roles.

#### 2. `AI-901` — Azure AI Fundamentals Preparation
- **Outcomes:** Distinguish machine learning, generative AI, computer vision, and NLP workloads; identify appropriate Azure AI Foundry / Azure AI services per business scenario; apply Microsoft Responsible AI principles.
- **Suggested Modules (6) & Subtopics:**
  1. AI Workloads & Responsible AI (Fairness, reliability, privacy, inclusiveness, transparency, accountability)
  2. Machine Learning Foundations (Regression, classification, clustering, Azure Machine Learning studio workflows)
  3. Computer Vision Concepts (Image classification, object detection, OCR, Azure AI Vision & Document Intelligence)
  4. Natural Language Processing (Key phrase extraction, sentiment, translation, speech recognition/synthesis)
  5. Generative AI & Prompt Concepts (Large language models, multimodal models, Azure OpenAI Service, RAG overview)
  6. Exam Readiness & Scenario Mapping (Service selection decision trees, practice labs, assessment review)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** Aspiring AI practitioners, product analysts, developers new to AI, and business-tech learners.

#### 3. `DP-900` — Azure Data Fundamentals Preparation
- **Outcomes:** Differentiate relational, non-relational, and analytical data workloads; describe how transactional systems and analytics pipelines operate in Azure; select core Azure data services.
- **Suggested Modules (6) & Subtopics:**
  1. Core Data Concepts (Structured vs semi/unstructured data, OLTP vs OLAP, batch vs streaming)
  2. Relational Data on Azure (Normalization, SQL basics, Azure SQL Database, Managed Instance, PostgreSQL/MySQL)
  3. Non-Relational Data Workloads (Document, key-value, graph, blob storage, Azure Cosmos DB & Table Storage)
  4. Modern Data Warehousing & Fabric Intro (Ingestion, ELT/ETL, star schema, Synapse / Microsoft Fabric concepts)
  5. Real-Time Analytics & Data Visualization (Event Hubs, Stream Analytics, Power BI dashboards & semantic models)
  6. Data Security, Roles & Assessment Prep (Data Engineer vs DBA vs Analyst duties, encryption, RBAC, mock checks)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** Aspiring data analysts, junior data engineers, DBAs, and students entering data tracks.

### 2.2 Role-based Associate Level (`INTERMEDIATE`, Microsoft technical)

#### 4. `AZ-104` — Azure Administrator Associate Preparation
- **Outcomes:** Manage Microsoft Entra identities and RBAC governance; configure Azure storage accounts and resilient networking; deploy and monitor Azure VMs, containers, and PaaS compute.
- **Suggested Modules (7) & Subtopics:**
  1. Identity & Governance (Entra users/groups, custom RBAC roles, Azure Policy, subscription cost controls)
  2. Storage Implementation (SAS tokens, access tiers, lifecycle management, Azure Files, AzCopy & Storage Explorer)
  3. Virtual Networking Core (VNets, subnets, NSGs, Azure DNS, private endpoints)
  4. Network Routing & Connectivity (VNet peering, VPN Gateway, ExpressRoute concepts, Azure Load Balancer & App Gateway)
  5. Virtual Machines & Scale Sets (VM sizing, availability sets/zones, ARM/Bicep deployment, VM extensions)
  6. Serverless & Containers (Azure App Service plans, Azure Container Instances, AKS fundamentals)
  7. Backup, Disaster Recovery & Monitoring (Azure Backup, Site Recovery, Azure Monitor, Log Analytics, KQL alerts)
- **Prerequisites:** None shown on poster (recommended `AZ-900` foundation via Learning Path).
- **Intended Audience:** Cloud administrators, systems engineers, and infrastructure operators.

#### 5. `AZ-700` — Azure Network Engineer Associate Preparation
- **Outcomes:** Design hybrid and cloud-native Azure network topologies; configure Load Balancer, Application Gateway, Front Door, and Traffic Manager; secure traffic with Azure Firewall, WAF, and Private Link.
- **Suggested Modules (6) & Subtopics:**
  1. Core VNet Design & IP Addressing (Hub-and-spoke, Virtual WAN, UDRs, NAT Gateway)
  2. Hybrid Connectivity Architecture (Site-to-Site VPN, Point-to-Site, ExpressRoute circuits & peering)
  3. Traffic Routing & Load Balancing (Internal/Public Load Balancer, Application Gateway, Front Door, Traffic Manager)
  4. Private Access to PaaS Services (Service endpoints, Private Endpoints, Private Link Services, Azure DNS Private Resolver)
  5. Network Security Controls (Azure Firewall rules, DDoS Protection, WAF policies, NSG/ASG design)
  6. Network Monitoring & Troubleshooting (Network Watcher, NSG flow logs, Packet Capture, connection troubleshooting)
- **Prerequisites:** None shown on poster (recommended `AZ-104` networking familiarity).
- **Intended Audience:** Network engineers and cloud infrastructure specialists.

#### 6. `AZ-802` — Windows Server Administrator Associate Preparation
- **Outcomes:** Administer hybrid Windows Server environments via Azure Arc and Windows Admin Center; harden AD DS, DNS, and server storage; perform patching, backup, and failover clustering.
- **Suggested Modules (6) & Subtopics:**
  1. Identity & AD DS Administration (Domain controllers, Group Policy, Entra Connect sync, gMSA)
  2. Hybrid Server Management (Azure Arc onboarding, Azure Automanage / Update Manager, Windows Admin Center)
  3. Storage & File Services (Storage Spaces Direct, ReFS, DFS Replication, Azure File Sync)
  4. High Availability & Virtualization (Hyper-V host management, Failover Clustering, Azure Stack HCI concepts)
  5. Server Security & Hardening (BitLocker, Defender for Servers, Secured-core servers, SMB encryption)
  6. Migration, Backup & Recovery (Storage Migration Service, Azure Backup Server, diagnostic event logging)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** Windows Server systems administrators and hybrid datacenter engineers.

#### 7. `AI-103` — Azure AI Apps and Agents Developer Associate Preparation
- **Outcomes:** Build production AI applications and tool-using agents using Azure AI Foundry; implement RAG pipelines over enterprise data; evaluate safety, grounding, and telemetry in deployed AI apps.
- **Suggested Modules (6) & Subtopics:**
  1. Azure AI Foundry & Model Selection (Project setup, model catalog, prompt templates, API authentication)
  2. Generative AI App Engineering (Chat completions, structured JSON outputs, function/tool calling)
  3. Retrieval-Augmented Generation (RAG) (Chunking, embeddings, Azure AI Search vector/hybrid indexing)
  4. Single & Multi-Step Agent Patterns (Agent orchestration, tool bindings, state/memory management)
  5. Speech, Vision & Document AI Integration (Multimodal inputs, Document Intelligence extraction pipelines)
  6. Evaluation, Content Safety & Monitoring (Groundedness checks, prompt shields, token latency & cost telemetry)
- **Prerequisites:** None shown on poster (recommended `AI-901`).
- **Intended Audience:** Application developers building AI copilots, RAG workflows, and agentic apps.

#### 8. `AI-200` (`New`) — Azure AI Cloud Developer Associate Preparation
- **Outcomes:** Architect cloud-native backends integrating Azure AI services; automate model deployment, inference scaling, and CI/CD; implement secure observability and resilient API gateways for AI apps.
- **Suggested Modules (6) & Subtopics:**
  1. Cloud-Native AI Application Design (SDK architecture, managed identities, environment configuration)
  2. Scalable AI APIs & Gateway Patterns (Azure API Management for AI, token rate limiting, semantic caching)
  3. Asynchronous & Event-Driven AI Pipelines (Service Bus, Event Grid, Functions/Container Apps for AI processing)
  4. Knowledge Retrieval & Vector Persistence (Azure AI Search, PostgreSQL pgvector / Cosmos DB vector storage)
  5. DevOps & LLMOps for Cloud Developers (Bicep/Terraform IaC, automated prompt/model evaluation gates)
  6. Security, Compliance & Production Observability (Application Insights, OpenTelemetry traces, secret management)
- **Prerequisites:** None shown on poster (recommended `AI-901` / cloud dev experience).
- **Intended Audience:** Cloud software engineers deploying scalable AI-backed services on Azure.

#### 9. `AI-300` — Machine Learning Operations Engineer Associate Preparation
- **Outcomes:** Operationalize ML lifecycles with Azure Machine Learning; build reproducible training pipelines, feature tracking, and model registries; monitor model drift, fairness, and automated retraining.
- **Suggested Modules (6) & Subtopics:**
  1. Azure ML Workspace & Compute Governance (Workspaces, compute clusters, datastores, private networking)
  2. Data Preparation & Feature Engineering (MLTable, versioned datasets, distributed preprocessing)
  3. Reproducible Training Pipelines (YAML/Python SDK v2 components, hyperparameter tuning, MLflow tracking)
  4. Model Registry & Packaging (Custom environments, signature validation, container image builds)
  5. Managed Inference Deployment (Online endpoints, batch endpoints, blue-green traffic splitting)
  6. Production Monitoring & CI/CD (Data drift alerts, responsible AI dashboards, GitHub Actions / Azure DevOps MLOps)
- **Prerequisites:** None shown on poster (recommended `AI-901`).
- **Intended Audience:** MLOps engineers, ML platform engineers, and production data scientists.

#### 10. `DP-300` — Azure Database Administrator Associate Preparation
- **Outcomes:** Plan and provision Azure SQL and PostgreSQL databases; secure authentication, encryption, and auditing; tune queries/indexes and configure high-availability geo-replication.
- **Suggested Modules (6) & Subtopics:**
  1. Database Planning & Provisioning (Azure SQL DB, SQL Managed Instance, Azure SQL VM, elastic pools)
  2. Authentication, Encryption & Auditing (Entra ID auth, Always Encrypted, TDE, Dynamic Data Masking, Ledger)
  3. Automation & Task Scheduling (Azure Automation, Logic Apps, Elastic Jobs, PowerShell/CLI runbooks)
  4. Performance Monitoring & Query Tuning (Query Store, Intelligent Insights, index optimization, wait stats)
  5. High Availability & Disaster Recovery (Zone redundancy, auto-failover groups, active geo-replication, backups)
  6. Cloud Migration Strategies (Azure Database Migration Service, offline vs online cutover, compatibility checks)
- **Prerequisites:** None shown on poster (recommended `DP-900`).
- **Intended Audience:** Database administrators and data platform operations engineers.

#### 11. `DP-600` — Fabric Analytics Engineer Associate Preparation
- **Outcomes:** Design lakehouse and warehouse analytical layers in Microsoft Fabric; transform data using Dataflows Gen2, notebooks, and T-SQL; build governed Direct Lake Power BI semantic models.
- **Suggested Modules (6) & Subtopics:**
  1. Fabric Workspace & Governance Setup (OneLake architecture, domains, sensitivity labels, Git integration)
  2. Lakehouse & Warehouse Modeling (Medallion architecture, Delta Parquet tables, dimensional star schemas)
  3. Data Ingestion & Transformation (Fabric pipelines, Dataflows Gen2, Spark notebooks, T-SQL views/procedures)
  4. Semantic Model Engineering (Direct Lake vs Import/DirectQuery, DAX calculations, calculation groups)
  5. Security & Performance Tuning (RLS/OLS/CLS, V-Order, Z-Order, capacity metrics monitoring)
  6. Deployment Pipelines & ALM (Dev/Test/Prod promotion, automated testing, XMLA endpoint checks)
- **Prerequisites:** None shown on poster (recommended `DP-900`).
- **Intended Audience:** Analytics engineers and enterprise BI developers.

#### 12. `DP-700` — Fabric Data Engineer Associate Preparation
- **Outcomes:** Build scalable ingestion and streaming pipelines in Microsoft Fabric; process large datasets with PySpark, KQL, and T-SQL; monitor, optimize, and govern end-to-end Fabric data workflows.
- **Suggested Modules (6) & Subtopics:**
  1. Fabric Data Engineering Foundations (OneLake shortcuts, capacity planning, workspace lifecycle)
  2. Batch Ingestion & Orchestration (Copy Assistant, Fabric Data Pipelines, parameterized metadata-driven loads)
  3. Apache Spark Transformation Engineering (PySpark DataFrames, Spark SQL, Delta Lake ACID merges & partitioning)
  4. Real-Time Intelligence & Eventstreams (Eventhouse, KQL databases, windowed streaming aggregations)
  5. Data Quality, Security & Compliance (Purview integration, item/row permissions, secret handling)
  6. Pipeline Monitoring & Optimization (Monitoring Hub, Spark advisor tuning, CI/CD automation)
- **Prerequisites:** None shown on poster (recommended `DP-900`).
- **Intended Audience:** Data engineers building unified lakehouse and real-time pipelines on Microsoft Fabric.

#### 13. `DP-750` — Azure Databricks Data Engineer Associate Preparation
- **Outcomes:** Configure secure Azure Databricks lakehouse workspaces; author resilient Delta Lake & Spark batch/streaming pipelines; govern data assets with Unity Catalog and Databricks Workflows.
- **Suggested Modules (6) & Subtopics:**
  1. Azure Databricks Architecture & Clusters (Control/data plane, VNet injection, Photon, cluster policies)
  2. Delta Lake Engineering (Liquid clustering, time travel, OPTIMIZE/VACUUM, schema evolution)
  3. Ingestion & Declarative Pipelines (Auto Loader, COPY INTO, Delta Live Tables, Structured Streaming)
  4. Performance & Cost Optimization (Adaptive Query Execution, skew handling, shuffle tuning, Spot compute)
  5. Unity Catalog Governance (Catalogs/schemas, row/column masking, lineage, Entra ID SCIM sync)
  6. Workflows & Asset Bundles (Databricks Jobs orchestration, Databricks Asset Bundles CI/CD)
- **Prerequisites:** None shown on poster (recommended `DP-900`).
- **Intended Audience:** Big-data and lakehouse engineers working on Azure Databricks.

#### 14. `DP-800` — SQL AI Developer Associate Preparation
- **Outcomes:** Design Azure SQL databases supporting vector embeddings and hybrid search; integrate SQL stored procedures and semantic retrieval with AI models; optimize performance and data privacy for SQL-backed AI apps.
- **Suggested Modules (6) & Subtopics:**
  1. SQL Data Modeling for AI Apps (Relational + JSON + vector column schemas in Azure SQL / SQL Server)
  2. Embeddings & Vector Indexing in SQL (Vector distance functions, DiskANN/vector indexes, chunking tables)
  3. Hybrid Full-Text & Semantic Search (Combining T-SQL predicates, BM25 full-text, and vector similarity)
  4. In-Database & External AI Calls (Calling Azure AI endpoints safely from SQL workflows, managed identities)
  5. RAG Orchestration & App Integration (Parameterizing prompts, caching embeddings, grounding SQL outputs)
  6. Security, Auditing & Query Tuning (Execution plans, data masking for PII before LLM calls, RBAC)
- **Prerequisites:** None shown on poster (recommended `DP-900`).
- **Intended Audience:** SQL developers and backend engineers building AI search and RAG over relational data.

#### 15. `PL-300` — Power BI Data Analyst Associate Preparation
- **Outcomes:** Connect, profile, and transform messy datasets in Power Query; build star-schema semantic models and DAX measures; design accessible reports and manage Power BI workspace governance.
- **Suggested Modules (6) & Subtopics:**
  1. Data Ingestion & Power Query (Connectors, storage modes, query folding, M transformations, profiling)
  2. Star Schema Data Modeling (Fact/dimension tables, cardinality, cross-filter direction, date tables)
  3. DAX Calculations & Time Intelligence (Calculated columns vs measures, CALCULATE, iterators, YTD/YoY)
  4. Report Visuals & Interactive UX (Visual hierarchy, bookmarks, drill-through, tooltips, accessibility)
  5. Analytics & AI Visuals (Anomaly detection, key influencers, Q&A, smart narrative)
  6. Power BI Service Governance (Workspaces, scheduled refresh, row-level security, apps & distribution)
- **Prerequisites:** None shown on poster (recommended `DP-900` or `PL-900`).
- **Intended Audience:** Business intelligence analysts, reporting specialists, and data analysts.

#### 16. `DP-420` — Azure Cosmos DB AI Developer Associate Preparation
- **Outcomes:** Model partitioned NoSQL & vector documents for Azure Cosmos DB; select consistency levels, indexing policies, and RU budgets; build low-latency globally distributed and AI RAG applications.
- **Suggested Modules (6) & Subtopics:**
  1. Data Modeling & Partitioning (Partition keys, embedding vs referencing, high-cardinality scale patterns)
  2. Vector Search & Full-Text in Cosmos DB (Vector indexing policies, DiskANN/quantizedFlat, hybrid queries)
  3. Consistency, Throughput & Replication (Five consistency models, autoscale/serverless RUs, multi-region writes)
  4. SDK Optimization & Change Feed (Bulk execution, diagnostics logging, Change Feed processor pipelines)
  5. AI Agent Memory & RAG Patterns (Chat session state, semantic cache, LangChain/Semantic Kernel integration)
  6. Security, Backup & Cost Control (RBAC data plane, private endpoints, continuous backup, RU optimization)
- **Prerequisites:** None shown on poster (recommended `DP-900`).
- **Intended Audience:** NoSQL and cloud application developers building globally distributed or AI memory backends.

### 2.3 Role-based `★` Expert Level (`ADVANCED`, Microsoft technical, Prerequisites Flagged)

#### 17. `AZ-305` (`★` Expert, Prerequisites Flagged) — Azure Solutions Architect Expert Preparation
- **Outcomes:** Design enterprise governance, identity, and hybrid network architectures; specify resilient storage, compute, container, and database topologies; balance cost optimization, BCDR, and migration strategy.
- **Suggested Modules (6) & Subtopics:**
  1. Governance, Identity & Zero Trust Design (Landing zones, management groups, Entra hybrid auth, Azure Policy)
  2. Data Storage & Database Architecture (Relational vs non-relational selection, tiering, encryption, data integration)
  3. Business Continuity & Disaster Recovery (RPO/RTO planning, cross-region replication, immutable backups)
  4. Compute, Containers & App Architecture (AKS vs Container Apps vs App Service, microservices, API Gateway)
  5. Networking & Migration Architecture (Hub-spoke/vWAN, Cloud Adoption Framework migrations, Azure Migrate)
  6. Architecture Trade-Off Reviews (Well-Architected Framework cost vs reliability case studies)
- **Prerequisites:** Poster marks `"This certification has prerequisites"` (confirm exact Associate exam mapping via `aka.ms/ExploreCredentials`, typically Azure Administrator Associate).
- **Intended Audience:** Senior cloud architects and technical leads designing enterprise Azure solutions.

#### 18. `AZ-400` (`★` Expert, Prerequisites Flagged) — DevOps Engineer Expert Preparation
- **Outcomes:** Design end-to-end Git branching, inner-source, and package workflows; implement multi-stage CI/CD pipelines with Infrastructure as Code; embed DevSecOps scanning and SRE telemetry.
- **Suggested Modules (6) & Subtopics:**
  1. DevOps Process & Source Strategy (Git workflows, GitHub/Azure Repos branching, monorepo vs polyrepo)
  2. Continuous Integration & Artifacts (Automated builds, test gates, Azure Artifacts / GitHub Packages versioning)
  3. Infrastructure as Code & Environments (Bicep, Terraform, Ansible, immutable environment provisioning)
  4. Continuous Delivery & Release Strategies (Blue-green, canary, feature flags, approval gates)
  5. DevSecOps & Supply Chain Security (SAST/DAST, secret scanning, SBOM, Key Vault pipeline integration)
  6. Observability & Feedback Loops (SLO/SLI tracking, incident telemetry, post-mortem automation)
- **Prerequisites:** Poster marks `"This certification has prerequisites"` (confirm exact Associate exam mapping via `aka.ms/ExploreCredentials`).
- **Intended Audience:** Senior DevOps engineers, release managers, and platform reliability leads.

#### 19. `AI-500` (`New`, `★` Expert, Prerequisites Flagged) — Multi-Agent AI Solutions Expert Preparation
- **Outcomes:** Architect distributed multi-agent systems for complex enterprise workflows; design agent protocols, tool governance, memory layers, and human-in-the-loop safety gates; optimize latency, cost, and automated evaluation at scale.
- **Suggested Modules (6) & Subtopics:**
  1. Enterprise Multi-Agent Architectures (Supervisor, hierarchical, sequential, and collaborative agent topologies)
  2. Agent Communication, Protocols & State (Shared context, handoffs, MCP/tool interfaces, long-term memory stores)
  3. Grounding & Heterogeneous Knowledge Routing (Multi-index RAG, SQL + unstructured retrieval orchestration)
  4. Security, Guardrails & Governance (Least-privilege tool permissions, prompt-injection defense, human approval gates)
  5. Multi-Agent Evaluation & Observability (Trace spans across agent hops, regression harnesses, failure recovery)
  6. FinOps, Scaling & Production Architecture (Model routing small vs frontier models, quota resilience, SLA design)
- **Prerequisites:** Poster marks `"This certification has prerequisites"` (confirm exact Associate exam mapping via `aka.ms/ExploreCredentials`, e.g., AI developer associate tracks).
- **Intended Audience:** Principal AI architects and senior engineers building multi-agent enterprise platforms.

### 2.4 Specialty Level — Cloud & AI Platforms (`INTERMEDIATE`, Microsoft technical & GitHub)

#### 20. `AZ-120` — Azure for SAP Workloads Specialty Preparation
- **Outcomes:** Plan certified Azure compute, storage, and networking architectures for SAP landscapes; deploy SAP HANA high availability and disaster recovery; monitor and optimize SAP workloads on Azure.
- **Suggested Modules (6) & Subtopics:**
  1. SAP-Certified Azure Infrastructure (M-series VMs, certified storage tiers, network proximity placement)
  2. Landing Zone & Connectivity Design (Subnets, ASGs, ExpressRoute routing for SAP GUI/RFC traffic)
  3. Operating Systems & SAP HANA Clustering (SLES/RHEL Pacemaker clusters, STONITH, ANF / Premium SSD v2)
  4. Migration & Deployment Automation (DMO, Azure Center for SAP solutions, Terraform/Ansible SAP playbooks)
  5. BCDR & Backups for SAP (HSR geo-replication, Azure Backup for SAP HANA, failover drills)
  6. Operations & Telemetry Monitoring (Azure Monitor for SAP solutions, cost & sizing optimization)
- **Prerequisites:** None shown on poster (recommended Azure infrastructure + SAP Basis background).
- **Intended Audience:** SAP Basis architects and cloud infrastructure specialists migrating SAP to Azure.

#### 21. `AZ-140` — Azure Virtual Desktop Specialty Preparation
- **Outcomes:** Architect host pools, FSLogix profile storage, and session networking for Azure Virtual Desktop; enforce conditional access and endpoint security; automate image management and session host scaling.
- **Suggested Modules (6) & Subtopics:**
  1. AVD Architecture & Capacity Planning (Pooled vs personal host pools, sizing, Azure regions, RDP Shortpath)
  2. Networking & Identity Integration (AD DS / Entra joined hosts, Kerberos for Azure Files, Private Link)
  3. Storage & FSLogix Profiles (Profile containers, Cloud Cache, Azure Files / ANF throughput sizing)
  4. Host Pools, Images & App Delivery (Golden image pipelines, Azure Compute Gallery, MSIX App Attach)
  5. Access Security & Session Policies (Conditional Access, screen capture protection, watermarking, Defender)
  6. Scaling Plans & Monitoring (Autoscale schedules, AVD Insights, logon latency diagnostics)
- **Prerequisites:** None shown on poster (recommended `AZ-104` familiarity).
- **Intended Audience:** End-user computing engineers and VDI/AVD administrators.

#### 22. `GH-100` — GitHub Administration Preparation (`GitHub`)
- **Outcomes:** Administer GitHub Enterprise accounts, organizations, teams, and SAML/SCIM identity; configure repository governance rulesets and audit logging; manage enterprise billing, runners, and policy enforcement.
- **Suggested Modules (6) & Subtopics:**
  1. GitHub Enterprise Hierarchy & Billing (Enterprise accounts, Enterprise Managed Users, metered usage controls)
  2. Identity, Authentication & Access (SAML SSO, SCIM provisioning, OAuth/GitHub Apps permissions, roles)
  3. Organization & Repository Governance (Rulesets, branch protections, CODEOWNERS, custom properties)
  4. GitHub Actions Enterprise Administration (Runner groups, self-hosted runner security, artifact retention policies)
  5. Compliance, Audit Logs & Auditing (Audit log streaming, secret/security policy delegation, archiving)
  6. Migration & Troubleshooting Scenarios (GitHub Enterprise Importer basics, permission debugging, mock review)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** GitHub Enterprise administrators, DevOps platform owners, and engineering IT leads.

#### 23. `GH-900` — GitHub Foundations Preparation (`GitHub`)
- **Outcomes:** Explain Git version control and GitHub repository workflows; collaborate effectively via issues, pull requests, and Projects; recognize GitHub security, Actions automation, and inner-source practices.
- **Suggested Modules (6) & Subtopics:**
  1. Git & GitHub Basics (Repositories, commits, branches, forks, Markdown communication)
  2. Collaborative Workflows (Issues, labels, milestones, Pull Requests, code reviews, merge strategies)
  3. GitHub Projects & Planning (Boards, tables, custom fields, workflow automation)
  4. Automation & Security Overview (GitHub Actions concepts, Dependabot, branch protection fundamentals)
  5. Open Source & InnerSource Practices (READMEs, CONTRIBUTING guides, templates, discussions, licensing)
  6. Privacy, Permissions & Exam Review (Public/internal/private repos, team permissions, practice scenarios)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** Students, junior developers, technical writers, and product/project team members.

#### 24. `GH-300` — GitHub Copilot Preparation (`GitHub`)
- **Outcomes:** Configure and govern GitHub Copilot across IDEs and enterprise organizations; engineer effective context, custom instructions, and prompt patterns; evaluate AI-generated code for quality, privacy, and security.
- **Suggested Modules (6) & Subtopics:**
  1. Responsible AI & Copilot Architecture (Telemetry, context window, data privacy/exclusion policies)
  2. Enterprise Governance & Seat Management (Organization policies, public code matching filter, audit events)
  3. Prompt Engineering & Context Craft (Comments, open tabs, Copilot Chat slash commands, repository instructions)
  4. Developer SDLC Workflows (Code generation, refactoring, unit test creation, debugging, PR summaries)
  5. Security, Verification & Limitations (Hallucinations, insecure code patterns, human review obligations)
  6. Custom Extensions & Exam Prep (Knowledge bases, Copilot CLI/workspaces, scenario assessment)
- **Prerequisites:** None shown on poster (recommended `GH-900`).
- **Intended Audience:** Software developers, tech leads, and engineering managers adopting AI coding assistants.

#### 25. `GH-200` — GitHub Actions Preparation (`GitHub`)
- **Outcomes:** Author modular GitHub Actions CI/CD workflows using events, contexts, and expressions; build reusable workflows and custom actions; secure runners, OIDC cloud authentication, and enterprise artifacts.
- **Suggested Modules (6) & Subtopics:**
  1. Workflow Triggers, Syntax & Runners (Events, matrix builds, concurrency, caching dependencies)
  2. Variables, Secrets & OIDC Authentication (Environments, encrypted secrets, passwordless Azure OIDC tokens)
  3. Artifacts, Packages & Releases (Uploading/downloading artifacts, GHCR containers, release automation)
  4. Reusable Workflows & Composite Actions (Workflow dispatch, calling reusable pipelines, JavaScript/Docker actions)
  5. Enterprise Governance & Runner Security (Self-hosted runner hardening, allowed actions lists, PINNING SHAs)
  6. Debugging, Logs & Pipeline Optimization (Step summaries, debug flags, parallelization, exam checks)
- **Prerequisites:** None shown on poster (recommended `GH-900`).
- **Intended Audience:** Build/release engineers, CI/CD developers, and DevOps engineers on GitHub.

#### 26. `GH-600` (`New`) — GitHub Agentic AI Developer Preparation (`GitHub`)
- **Outcomes:** Build and orchestrate autonomous coding/SDLC agent workflows in the GitHub ecosystem; integrate MCP servers, custom tools, and coding agents with guardrails; verify, test, and review agent-generated pull requests safely.
- **Suggested Modules (6) & Subtopics:**
  1. Agentic SDLC Foundations on GitHub (Interactive assistants vs autonomous issue-to-PR agents)
  2. Repository Context & Custom Agent Instructions (Instruction files, specs, codebase indexing for reliable edits)
  3. Tooling & Model Context Protocol (MCP) Integration (Connecting external docs, issues, tests, and safe sandboxed tools)
  4. Autonomous Task Execution & CI Feedback Loops (Issue triage, test-driven agent loops, build failure self-correction)
  5. Security Guardrails & Human Oversight (Least-privilege tokens, branch rulesets, mandatory human PR review)
  6. Evaluation & Practical Scenarios (Benchmarking agent PR quality, managing edge cases, mock scenarios)
- **Prerequisites:** None shown on poster (recommended `GH-300` / `GH-200` background).
- **Intended Audience:** Developers and AI-first engineering teams automating SDLC tasks with GitHub agentic tools.

---

## 3. Programme 2: AI Business Solutions (`MS-AI-BIZ` — 20 Courses)

### 3.1 Fundamentals Level (`BEGINNER`, Microsoft technical)

#### 27. `AB-900` — Copilot and Agent Administration Fundamentals Preparation
- **Outcomes:** Explain Microsoft 365 Copilot and agent ecosystem concepts; identify core licensing, data security, and oversharing governance controls; perform foundational administration and adoption readiness tasks.
- **Suggested Modules (6) & Subtopics:**
  1. Copilot & Agent Ecosystem Overview (M365 Copilot, Copilot Studio agents, work vs web grounding)
  2. Data Access, Semantic Index & Oversharing (SharePoint permissions hygiene, Microsoft Graph grounding basics)
  3. Core Security & Compliance Foundations (Purview sensitivity labels, DLP basics, audit logs for AI prompts)
  4. Licensing, Rollout & Usage Administration (License assignment, M365 admin center Copilot controls)
  5. Managing Connectors & Agents Safely (Admin approval flows, data boundary awareness, disabling unvetted plugins)
  6. Adoption Metrics & Exam Readiness (Copilot Dashboard indicators, scenario drills)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** Junior M365 administrators, IT support leads, and business-tech trainees.

#### 28. `PL-900` — Power Platform Fundamentals Preparation
- **Outcomes:** Describe the business value of Power Platform components and Dataverse; build simple canvas/model-driven apps, Power Automate flows, and Power BI visuals; explain Copilot integration in low-code tools.
- **Suggested Modules (6) & Subtopics:**
  1. Power Platform & Dataverse Basics (Environments, connectors, tables, columns, security overview)
  2. Power BI Essentials (Datasets, dashboards, reports, sharing vs security)
  3. Power Apps Fundamentals (Canvas vs model-driven apps, Power Fx expressions, Copilot app creation)
  4. Power Automate & Workflow Automation (Cloud flows, triggers, actions, approvals, desktop RPA overview)
  5. Copilot Studio & Power Pages Overview (Low-code conversational agents, external portals)
  6. Governance Concepts & Practice Scenarios (DLP policies, solutions overview, scenario review)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** Business analysts, citizen developers, students, and aspiring functional consultants.

### 3.2 Role-based Associate Level (`INTERMEDIATE`, Microsoft technical)

#### 29. `MD-102` — Endpoint Administrator Associate Preparation
- **Outcomes:** Enroll and govern Windows, macOS, iOS, and Android endpoints via Microsoft Intune; deploy OS updates, applications, and compliance policies; implement Endpoint Security and Autopilot provisioning.
- **Suggested Modules (6) & Subtopics:**
  1. Endpoint Identity & Enrollment (Entra ID join, MDM auto-enrollment, Windows Autopilot profiles)
  2. Configuration & Compliance Profiles (Settings catalog, custom OMA-URI, Conditional Access device compliance)
  3. Application Lifecycle Management (Win32 apps, Microsoft Store, app protection policies for MAM)
  4. OS Updates & Remote Management (Windows Update for Business, feature/quality rings, Endpoint analytics)
  5. Endpoint Security Hardening (Microsoft Defender for Endpoint integration, BitLocker, Attack Surface Reduction)
  6. Monitoring & Troubleshooting (Intune diagnostic logs, remediation scripts, role scopes)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** Modern desktop administrators and Intune device engineers.

#### 30. `MS-721` — Collaboration Communications Systems Engineer Associate Preparation
- **Outcomes:** Plan and deploy Microsoft Teams Phone, Direct Routing, and Operator Connect; configure Teams Rooms and certified AV devices; troubleshoot call quality, emergency calling, and SBC networking.
- **Suggested Modules (6) & Subtopics:**
  1. Teams Voice Architecture & Licensing (Calling Plans, Operator Connect, Direct Routing topology)
  2. SBC & Direct Routing Configuration (TLS trunks, voice routing policies, number translation rules)
  3. Call Flows & Auto Attendants (Call queues, resource accounts, holiday schedules, emergency locations)
  4. Teams Rooms & Shared Devices (MTR Windows/Android provisioning, Teams Admin Center device policies)
  5. Network Planning & QoS (Media ports, DSCP marking, split-tunnel VPN requirements)
  6. Call Quality Diagnostics (Call Quality Dashboard, Call Analytics, media troubleshooting)
- **Prerequisites:** None shown on poster (recommended `MS-700` familiarity).
- **Intended Audience:** UC voice engineers and Microsoft Teams Rooms specialists.

#### 31. `MS-700` — Teams Administrator Associate Preparation
- **Outcomes:** Configure Teams governance, naming/expiration policies, and guest/external access; manage channels, meetings, webinars, and apps; monitor Teams health, network readiness, and lifecycle controls.
- **Suggested Modules (6) & Subtopics:**
  1. Planning & Network Readiness (Licensing, M365 Groups governance, Network Planner, QoS policies)
  2. External Collaboration & Federation (Guest access, B2B direct connect, shared channels, org-wide controls)
  3. Teams & Channels Governance (Sensitivity labels, retention policies, templates, archival)
  4. Meetings, Webinars & Live Events (Meeting policies, Copilot transcription governance, lobby controls)
  5. App Governance & Security (App permission/setup policies, third-party app review, Defender integration)
  6. Monitoring & Lifecycle Administration (Teams Admin Center reports, usage analytics, call quality basics)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** Microsoft 365 & Teams collaboration administrators.

#### 32. `MB-230` — Dynamics 365 Customer Service Functional Consultant Associate Preparation
- **Outcomes:** Configure case management, SLAs, entitlements, and knowledge bases; set up unified routing and Omnichannel communication channels; implement Copilot features for agent productivity and analytics.
- **Suggested Modules (6) & Subtopics:**
  1. Case Management & Entitlements (Case lifecycles, SLAs, business process flows, customer assets)
  2. Knowledge Management & Portals (Article versioning, search integration, self-service portal concepts)
  3. Queues & Unified Routing (Skill-based routing, capacity profiles, diagnostic rule evaluation)
  4. Omnichannel Engagement Setup (Live chat, voice/SMS channels, agent workspace macros & scripts)
  5. Customer Service Copilot & Insights (Case summarization, email drafting, CSAT/omnichannel analytics)
  6. Scheduling & Custom Extensions (Embedded Power Automate, connected apps, exam drills)
- **Prerequisites:** None shown on poster (recommended `PL-900` / CRM basics).
- **Intended Audience:** Dynamics 365 Customer Service functional consultants and service operations leads.

#### 33. `MB-310` — Dynamics 365 Finance Functional Consultant Associate Preparation
- **Outcomes:** Configure general ledger, chart of accounts, currencies, and tax engines; manage accounts payable, accounts receivable, credit, and cash flow; configure fixed assets, budgeting, and period close.
- **Suggested Modules (6) & Subtopics:**
  1. Core Financial Setup (Legal entities, fiscal calendars, COA, financial dimensions, main accounts)
  2. General Ledger & Tax Configuration (Journals, intercompany accounting, tax calculation service, allocations)
  3. Accounts Payable & Expense Flows (Vendor profiles, 3-way matching, payment proposals, settlement)
  4. Accounts Receivable & Credit (Customer invoicing, free text invoices, collections, credit management)
  5. Budgeting & Fixed Assets (Budget plans/register entries, asset acquisition, depreciation, disposal)
  6. Cash, Bank & Financial Close (Bank reconciliation, cash flow forecasting, period-end consolidation)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** ERP finance functional consultants and enterprise accounting systems specialists.

#### 34. `MB-330` — Dynamics 365 Supply Chain Management Functional Consultant Associate Preparation
- **Outcomes:** Configure product information, inventory dimensions, and costing methods; manage procurement, sales agreements, and master planning; operate warehouse management (WMS) and manufacturing processes.
- **Suggested Modules (6) & Subtopics:**
  1. Product Information & Inventory Setup (Product masters, variants, tracking/storage dimensions, costing)
  2. Procurement & Sourcing Flows (Vendor onboarding, RFQs, purchase agreements, consignment)
  3. Sales & Order Fulfillment (Trade agreements, intercompany orders, rebate & returns management)
  4. Warehouse & Transportation Basics (Location directives, wave templates, mobile app flows, loads)
  5. Production & Discrete/Process Ops (BOMs, formulas, routes, shop floor execution, quality orders)
  6. Master Planning Optimization (Planning Optimization service, coverage groups, safety stock, demand forecasting)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** ERP supply chain functional consultants and logistics/manufacturing systems leads.

#### 35. `MB-500` — Dynamics 365: Finance and Operations Apps Developer Associate Preparation
- **Outcomes:** Build and extend Finance & Operations apps using X++ and Visual Studio; create tables, forms, data entities, and SSRS reports; manage Lifecycle Services / Power Platform ALM and performance tuning.
- **Suggested Modules (6) & Subtopics:**
  1. Architecture & Dev Environment (Models, packages, extensions vs overlayering, One Version governance)
  2. X++ Language & Metadata Modeling (Tables, enums, EDTs, classes, Chain of Command)
  3. UI Extensions & Business Logic (Form extensions, workspaces, SysOperation async batch framework)
  4. Integrations & Data Management (OData/REST APIs, Data Entities, Dual-Write, virtual tables)
  5. Security, Workflows & Reporting (Duties/privileges, workflow approvals, SSRS/Electronic Reporting)
  6. Testing, ALM & Performance Diagnostics (SysTest, Trace Parser, CI/CD build/deploy pipelines)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** X++ and ERP technical developers working on Dynamics 365 Finance and Operations.

#### 36. `MB-800` — Dynamics 365 Business Central Functional Consultant Associate Preparation
- **Outcomes:** Set up Business Central companies, dimensions, and posting groups; configure core finance, sales, purchasing, and inventory workflows; manage approvals, data migration, and role-center personalization.
- **Suggested Modules (6) & Subtopics:**
  1. Company Setup & Core Configuration (Assisted setup, RapidStart packages, user permissions, role centers)
  2. Chart of Accounts & Posting Groups (Dimensions, general/specific posting groups, VAT/tax setup)
  3. Financial Operations (General journals, bank reconciliation, deferrals, fixed assets)
  4. Purchasing & Sales Cycles (Purchase orders, vendor invoices, sales quotes, shipments, drop shipments)
  5. Inventory, Assembly & Basic Production (Items, SKUs, locations, BOMs, cycle counting)
  6. Approvals, Copilot & Operations Prep (Workflow approvals, Power Automate / Copilot features, mock review)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** SMB ERP consultants and Business Central implementation specialists.

#### 37. `MB-820` — Dynamics 365 Business Central Developer Associate Preparation
- **Outcomes:** Develop, debug, and extend Business Central apps using AL in Visual Studio Code; build pages, tables, reports, and APIs; write automated AL tests and optimize SQL/event performance.
- **Suggested Modules (6) & Subtopics:**
  1. AL Development & App Lifecycle (AppSource vs PTE, `app.json`, symbol downloads, extension deployment)
  2. Tables, Pages & Extensions (Table/page extensions, enums, interfaces, namespaces)
  3. AL Business Logic & Events (Event publishers/subscribers, permissions sets, upgrade codeunits)
  4. Integration & Custom APIs (API pages/queries, `HttpClient`, webhooks, OAuth connectivity)
  5. Reporting & Telemetry (RDLC/Word/Excel layouts, Application Insights AL telemetry)
  6. Testing & Performance Tuning (`TestRunner` codeunits, `SetLoadFields`, query optimization)
- **Prerequisites:** None shown on poster (recommended `MB-800` domain awareness).
- **Intended Audience:** AL developers customizing Dynamics 365 Business Central.

#### 38. `AB-400` (`New`) — Power Platform Developer Associate Preparation
- **Outcomes:** Design technical architecture for complex Power Platform solutions; build Dataverse plug-ins, custom APIs, and PCF code components; implement custom connectors, Azure integrations, and automated ALM pipelines.
- **Suggested Modules (6) & Subtopics:**
  1. Technical Solution Architecture (Dataverse scaling, security modeling, telemetry with Application Insights)
  2. Extending Dataverse Server-Side (C# plug-ins, custom APIs, Azure Service Bus / Event Hub webhooks)
  3. Client Scripting & PCF Components (Form/ribbon TypeScript, React Power Apps Component Framework controls)
  4. API & Custom Connector Engineering (OpenAPI specs, OAuth flows, Azure Functions / APIM connectors)
  5. Low-Code + Pro-Code Integration (Power Fx named formulas, virtual tables, Copilot Studio custom actions)
  6. Automated ALM & Testing (PAC CLI, Power Platform Pipelines, GitHub Actions, Playwright/Test Engine)
- **Prerequisites:** None shown on poster (recommended `PL-900` + coding background).
- **Intended Audience:** Pro-code developers building enterprise extensions on Power Platform and Dataverse.

#### 39. `AB-620` — AI Agent Builder Associate Preparation
- **Outcomes:** Design, configure, and publish custom enterprise AI agents using Copilot Studio and Microsoft AI tooling; connect structured knowledge bases and action connectors safely; test, evaluate, and govern agent behavior.
- **Suggested Modules (6) & Subtopics:**
  1. Agent Design & Use-Case Framing (Declarative vs custom engine agents, generative orchestration vs classic topics)
  2. Knowledge Grounding & Retrieval (SharePoint, public web, Dataverse, uploaded docs, citation tuning)
  3. Tools, Connectors & Action Flows (Power Automate actions, REST/MCP connectors, user-delegated auth)
  4. Conversational UX & Multi-Channel Publishing (Adaptive cards, Teams/Web/M365 Copilot deployment)
  5. Safety Guardrails & Governance (DLP for agents, moderation thresholds, human handoff escalation)
  6. Agent Evaluation & Analytics (Transcript analytics, containment/deflection KPIs, regression testing)
- **Prerequisites:** None shown on poster (recommended `AB-900` / `PL-900`).
- **Intended Audience:** AI builders, automation specialists, and functional technologists creating business agents.

#### 40. `AB-210` (`New`) — Dynamics 365 Sales AI Consultant Associate Preparation
- **Outcomes:** Configure Dynamics 365 Sales pipelines, lead/opportunity scoring, and forecasting; deploy Sales Copilot and AI-assisted research, summaries, and sequences; tailor sales analytics and CRM extensibility.
- **Suggested Modules (6) & Subtopics:**
  1. Core Sales Pipeline & Territory Setup (Accounts, contacts, leads, opportunities, product catalogs)
  2. Forecasting & Quota Management (Forecast models, rollup categories, hierarchy security)
  3. Sales Accelerator & Sequences (Automated cadence design, work assignment rules, predictive scoring)
  4. Copilot for Sales & AI Assistance (Meeting prep, email drafting, opportunity summaries, CRM sync)
  5. Relationship Analytics & Conversation Intelligence (Call transcripts, sentiment insights, deal risk signals)
  6. Customization, Security & Testing (Business rules, Power Automate triggers, role-based access validation)
- **Prerequisites:** None shown on poster (recommended `PL-900`).
- **Intended Audience:** Dynamics 365 Sales functional consultants and RevOps/CRM specialists.

#### 41. `AB-410` (`New`) — Intelligent Applications Builder Associate Preparation
- **Outcomes:** Build business applications that seamlessly fuse Power Platform, Dataverse, and generative AI/agentic services; orchestrate intelligent document, workflow, and UI experiences; enforce tenant governance and quality testing.
- **Suggested Modules (6) & Subtopics:**
  1. Intelligent App Architecture (Choosing canvas/model-driven/code apps + AI components on Dataverse)
  2. Prompt Engineering & AI Builder Workflows (Custom prompts, document processing, structured entity extraction)
  3. Embedded Copilots & Autonomous Triggers (Event-driven agent invocations inside business apps)
  4. Data Integration & Enterprise Connectors (Virtual tables, API connectors, secure credential patterns)
  5. Human-in-the-Loop Approval UX (Confidence thresholds, review queues, audit-ready overrides)
  6. Governance, Telemetry & ALM (Managed environments, DLP compliance, automated test suites)
- **Prerequisites:** None shown on poster (recommended `PL-900` or `AB-900`).
- **Intended Audience:** Solution builders and low-code/pro-code hybrid app creators designing AI-enabled apps.

#### 42. `AB-250` (`New`) — Dynamics 365 Contact Center AI Engineer Associate Preparation
- **Outcomes:** Engineer cloud contact centers with Dynamics 365 Contact Center; configure voice/digital channels, Copilot Studio self-service bots, and intelligent routing; tune agent AI assistance, analytics, and telephony integrations.
- **Suggested Modules (6) & Subtopics:**
  1. Contact Center Architecture & Channels (Azure Communication Services, voice, chat, social, email)
  2. Intelligent Routing & Workforce Assignment (Unified routing, intent classification, capacity & sentiment rules)
  3. Conversational IVR & Self-Service Agents (Copilot Studio voice/chat bots, seamless context handoff)
  4. Real-Time Agent Copilot Tools (Live transcription, suggested replies, automated post-call summaries)
  5. Telephony, SBCs & CRM Connectors (Bring-your-own-carrier/CRM integrations, security & compliance)
  6. Historical & Real-Time Operations Analytics (KPI dashboards, SLA adherence, bot containment diagnostics)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** Contact center engineers and omnichannel AI communications specialists.

#### 43. `AB-650` (`New`) — Microsoft 365 and AI Services Administrator Associate Preparation
- **Outcomes:** Administer Microsoft 365 tenant workloads, identity, and collaboration alongside Copilot and AI services; govern semantic data access, Purview DLP/sensitivity labels, and agent catalogs; monitor AI adoption and security posture.
- **Suggested Modules (6) & Subtopics:**
  1. Tenant Identity, Licensing & AI Readiness (Entra ID, M365 Admin Center, Copilot billing & pay-as-you-go controls)
  2. SharePoint, OneDrive & Teams Data Hygiene (Restricted SharePoint Search, permission audits, lifecycle policies)
  3. Copilot & Agent Catalog Governance (Integrated apps approval, plugin/connector policies, environment routing)
  4. Security & Purview Data Governance (Sensitivity labels, DLP for Copilot prompts, eDiscovery & audit retention)
  5. Extensibility & Usage Monitoring (Copilot Analytics, Graph connectors, quota and error monitoring)
  6. Incident Response & Operational Checks (Prompt audit investigations, revoking risky agents, mock checks)
- **Prerequisites:** None shown on poster (recommended `AB-900`).
- **Intended Audience:** Microsoft 365 tenant administrators responsible for enterprise AI and Copilot governance.

### 3.3 Role-based `★` Expert Level (`ADVANCED`, Microsoft technical, Prerequisites Flagged)

#### 44. `AB-100` (`★` Expert, Prerequisites Flagged) — Agentic AI Business Solutions Architect Expert Preparation
- **Outcomes:** Architect end-to-end agentic AI business transformations across Dynamics 365, Power Platform, Microsoft 365 Copilot, and Azure AI; balance build-vs-buy choices, data governance, and ROI metrics; design multi-agent enterprise guardrails and adoption roadmaps.
- **Suggested Modules (6) & Subtopics:**
  1. Enterprise Agentic Strategy & Discovery (Process mining, high-ROI agent candidates, build vs extend decisions)
  2. Cross-Platform Solution Architecture (Integrating Copilot Studio, M365 Copilot, Dynamics 365, Azure AI Foundry)
  3. Enterprise Data & Grounding Topology (Dataverse, Fabric/OneLake, Graph connectors, RAG data boundaries)
  4. Security, Compliance & Responsible AI Governance (Zero Trust for agents, Purview, human-in-the-loop controls)
  5. Lifecycle, CoE & Multi-Environment ALM (Center of Excellence governance, telemetry, cost/capacity modeling)
  6. Architecture Case Studies & Design Reviews (End-to-end blueprint defense across sales, finance, and service)
- **Prerequisites:** Poster marks `"This certification has prerequisites"` (confirm exact Associate exam mapping via `aka.ms/ExploreCredentials`).
- **Intended Audience:** Senior business solutions architects and enterprise AI transformation architects.

### 3.4 Business Level (`BEGINNER`, Microsoft business — Magenta Track)

#### 45. `AB-730` — AI Business Professional Preparation (`Microsoft business`)
- **Outcomes:** Apply generative AI and Copilot tools responsibly in daily business workflows (writing, analysis, meetings, presentations); craft structured prompts using business context; evaluate outputs critically for accuracy, bias, and data confidentiality.
- **Suggested Modules (5) & Subtopics:**
  1. Practical AI Concepts for Business Users (How LLMs & Copilots work, capabilities vs limitations)
  2. Prompt Craft for Everyday Productivity (Role, context, task, format patterns across Word, Excel, Teams, Outlook)
  3. Data Analysis & Decision Support (Summarizing reports, drafting insights, checking numbers before sharing)
  4. Responsible Use & Workplace Confidentiality (Company data boundaries, verifying citations, avoiding IP/PII leaks)
  5. Role Scenarios & Practical Labs (Marketing, HR, operations, and customer communications case exercises)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** Non-technical professionals, coordinators, analysts, managers, and employability learners across business functions.

#### 46. `AB-731` — AI Transformation Leader Preparation (`Microsoft business`)
- **Outcomes:** Formulate an organizational AI adoption vision aligned to measurable business outcomes; prioritize high-value AI and agentic use cases with realistic ROI and risk controls; lead workforce change management and Responsible AI governance.
- **Suggested Modules (5) & Subtopics:**
  1. AI Business Strategy & Value Mapping (Aligning generative/agentic AI to revenue, margin, and service KPIs)
  2. Use-Case Prioritization & Build/Buy Economics (Feasibility, licensing/capacity trade-offs, pilot-to-scale criteria)
  3. Data Readiness & Organizational Governance (Establishing AI councils, Responsible AI standards, risk mitigation)
  4. Workforce Enablement & Culture Change (Upskilling pathways, champion networks, overcoming adoption friction)
  5. Executive Case Studies & Roadmap Delivery (90-day pilot governance, executive KPIs, board-ready strategy review)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** Business leaders, department heads, transformation managers, and product owners.

---

## 4. Programme 3: Security (`MS-SEC` — 7 Courses)

### 4.1 Fundamentals Level (`BEGINNER`, Microsoft technical)

#### 47. `SC-900` — Security, Compliance, and Identity Fundamentals Preparation
- **Outcomes:** Explain Zero Trust, shared responsibility, and defense-in-depth concepts; describe Microsoft Entra identity and access capabilities; identify Microsoft Defender security operations and Microsoft Purview compliance tools.
- **Suggested Modules (6) & Subtopics:**
  1. Core Security & Zero Trust Concepts (Zero Trust principles, shared responsibility, encryption/hashing basics)
  2. Microsoft Entra Identity Capabilities (Auth methods, MFA, Conditional Access concepts, PIM overview)
  3. Microsoft Security Solutions (Defender XDR, Defender for Cloud, Microsoft Sentinel overview)
  4. Microsoft Purview Compliance & Governance (Sensitivity labels, DLP, insider risk, eDiscovery basics)
  5. Securing AI Workloads Overview (AI data protection, prompt risks, Purview AI posture concepts)
  6. Exam Readiness & Role Mapping (Mapping scenarios to Entra, Defender, Sentinel, and Purview)
- **Prerequisites:** None shown on poster.
- **Intended Audience:** Security beginners, IT students, compliance learners, and technical stakeholders.

### 4.2 Role-based Associate Level (`INTERMEDIATE`, Microsoft technical)

#### 48. `SC-200` — Security Operations Analyst Associate Preparation
- **Outcomes:** Threat-hunt and respond to incidents across endpoints, identities, and cloud apps using Microsoft Defender XDR; configure Microsoft Sentinel data connectors, analytics rules, and SOAR playbooks; write KQL queries to investigate attacks.
- **Suggested Modules (6) & Subtopics:**
  1. Security Operations & Threat Landscape (MITRE ATT&CK mapping, kill chain triage, Defender portal workflows)
  2. Threat Mitigation with Microsoft Defender XDR (Defender for Endpoint, Identity, Office 365, Cloud Apps)
  3. Cloud Workload Defense (Defender for Cloud alerts, container/VM/storage threat response)
  4. Microsoft Sentinel Deployment & Ingestion (Workspaces, data connectors, DCRs, retention tiers)
  5. Detection Engineering & KQL Hunting (KQL operators, analytics rules, hunting queries, ASIM normalization)
  6. Incident Response & Automation (SOAR Logic App playbooks, entity behavior analytics, triage labs)
- **Prerequisites:** None shown on poster (recommended `SC-900`).
- **Intended Audience:** SOC Tier 1–3 analysts, threat hunters, and incident responders.

#### 49. `SC-300` — Identity and Access Administrator Associate Preparation
- **Outcomes:** Implement Microsoft Entra ID tenants, hybrid identity sync, and B2B/B2C collaboration; enforce passwordless MFA, Conditional Access, and Identity Protection; govern enterprise apps and Privileged Identity Management (PIM).
- **Suggested Modules (6) & Subtopics:**
  1. Initial Identity Infrastructure (Custom domains, Entra Connect / Cloud Sync, authentication methods)
  2. Passwordless & Access Protection (FIDO2, Authenticator, Identity Protection risk policies, Global Secure Access basics)
  3. Conditional Access Design (Signals, grant/session controls, report-only testing, break-glass accounts)
  4. External Identities & App Management (B2B guest policies, enterprise app SSO, consent workflows)
  5. Identity Governance & PIM (Entitlement management, access reviews, just-in-time PIM activation)
  6. Monitoring & Audit Diagnostics (Sign-in/audit logs, Log Analytics integration, troubleshooting)
- **Prerequisites:** None shown on poster (recommended `SC-900`).
- **Intended Audience:** Identity and Access Management (IAM) administrators and enterprise security engineers.

#### 50. `SC-401` — Information Security Administrator Associate Preparation
- **Outcomes:** Classify, label, and protect sensitive enterprise data with Microsoft Purview; enforce Data Loss Prevention (DLP) across endpoints, collaboration, and AI tools; govern insider risk, communication compliance, and retention policies.
- **Suggested Modules (6) & Subtopics:**
  1. Information Protection & Sensitive Info Types (Trainable classifiers, exact data match, sensitivity labeling)
  2. Encryption & Labeling Governance (Auto-labeling policies, Purview Message Encryption, SharePoint/Teams labels)
  3. Data Loss Prevention (DLP) Enforcement (Exchange, Teams, SharePoint, Endpoint DLP, browser/AI prompt DLP)
  4. Insider Risk & Adaptive Protection (Risk triggers, communication compliance, dynamic Conditional Access ties)
  5. Data Security Posture & AI Governance (DSPM for AI, shadow AI risk discovery, audit logging)
  6. Records, Retention & Compliance Audits (Retention labels, disposition reviews, eDiscovery foundations)
- **Prerequisites:** None shown on poster (recommended `SC-900`).
- **Intended Audience:** Information security administrators, data protection officers, and Purview specialists.

#### 51. `SC-500` (`New`) — Cloud and AI Security Engineer Associate Preparation
- **Outcomes:** Harden multi-cloud Azure infrastructure, APIs, and serverless/container workloads; protect AI models, RAG vector stores, and agentic tools against prompt injection and data exfiltration; configure CSPM attack-path remediation and cloud security posture controls.
- **Suggested Modules (6) & Subtopics:**
  1. Cloud Security Architecture & Posture (CSPM, Defender for Cloud plans, attack-path analysis, Azure Policy)
  2. Infrastructure, Network & Compute Hardening (NSGs, Private Link, AKS/container security, Key Vault HSMs)
  3. AI & Agentic Workload Security (AI Security Posture Management, prompt shields, PII redaction, model endpoint isolation)
  4. Securing RAG Data & Vector Stores (Identity-trimmed retrieval, Azure AI Search/Cosmos DB access controls)
  5. Threat Detection for Cloud & AI (Defender for AI alerts, anomaly detection, runtime containment playbooks)
  6. DevSecOps Integration & Exam Review (IaC security scanning, container vulnerability gates, scenario labs)
- **Prerequisites:** None shown on poster (recommended `SC-900` / cloud admin basics).
- **Intended Audience:** Cloud security engineers and DevSecOps practitioners securing Azure and AI workloads.

### 4.3 Role-based `★` Expert Level (`ADVANCED`, Microsoft technical, Prerequisites Flagged)

#### 52. `SC-100` (`★` Expert, Prerequisites Flagged) — Cybersecurity Architect Expert Preparation
- **Outcomes:** Design end-to-end Zero Trust security architectures aligned to Zero Trust, CAF, and MCSB; evaluate security operations, identity, and cloud posture strategies; architect resilient compliance, ransomware recovery, and AI security controls.
- **Suggested Modules (6) & Subtopics:**
  1. Security Frameworks & Zero Trust Strategy (MCRA, MCSB, CAF Secure methodology, governance alignment)
  2. Identity & Hybrid Access Architecture (Enterprise Entra topologies, Privileged Access workstations, B2B isolation)
  3. Security Operations & Threat Defense Architecture (Sentinel + XDR multi-workspace SIEM/SOAR design)
  4. Cloud Infrastructure, Apps & AI Defense (Landing zone security, DevSecOps posture, securing AI platforms)
  5. Data Protection & Ransomware Resilience (Immutable backups, Purview governance, breach containment blueprints)
  6. Executive Architecture Case Studies (Trade-off evaluation, risk prioritization, board reporting)
- **Prerequisites:** Poster marks `"This certification has prerequisites"` (confirm exact Associate exam mapping via `aka.ms/ExploreCredentials`).
- **Intended Audience:** Lead cybersecurity architects and principal security engineers.

### 4.4 Specialty Level — Security (`INTERMEDIATE`, GitHub)

#### 53. `GH-500` — GitHub Advanced Security Preparation (`GitHub`)
- **Outcomes:** Roll out GitHub Advanced Security (GHAS) across organizations and repositories; configure CodeQL code scanning, secret scanning with push protection, and Dependabot supply-chain security; triage alerts via Security Overview KPIs and custom CodeQL rules.
- **Suggested Modules (6) & Subtopics:**
  1. GHAS Architecture & Enablement (Licensing, security overview dashboards, repository enablement at scale)
  2. Secret Scanning & Push Protection (Default/custom regex patterns, bypass governance, validity checks)
  3. Dependency & Supply Chain Security (Dependabot alerts, automated PR updates, dependency review action, SBOMs)
  4. Code Scanning & CodeQL Setup (Default vs advanced workflows, SARIF uploads, third-party SAST tools)
  5. Triaging, Rules & Remediation Workflows (Security campaigns, alert dismissal governance, custom queries)
  6. Enterprise Governance & Exam Scenarios (Organization security managers, audit reporting, mock scenarios)
- **Prerequisites:** None shown on poster (recommended `GH-900` / developer security experience).
- **Intended Audience:** Application security (AppSec) engineers, DevSecOps leads, and GitHub administrators.

---

## 5. Phased Execution Blueprint for Phase 2 (Subject to User Approval)

1. **Step 2.1 — Legacy Decision & Safe Snapshot:**
   - Snapshot embedded PGlite (`backend/dev-db`) before modifying records.
   - Keep all `17` user accounts, `13` enrollments, quiz submissions, and certificates untouched.
   - Transition legacy published courses (`10`) to `ARCHIVED` (if approved) so students retain historical access via enrollments without cluttering the new Microsoft catalogue.
2. **Step 2.2 — Seed 3 Microsoft Programmes + Approved Course Scope:**
   - Create `MS-CLOUD-AI`, `MS-AI-BIZ`, and `MS-SEC` under `ProgrammeType.PROFESSIONAL`.
   - Seed all `53` courses (or prioritized wave starting with the `6` Fundamentals + key Role-based/GitHub tracks, per user decision) with complete descriptions, `learningObjectives`, `6` structured modules, starter lessons, and employability competency mappings.
3. **Step 2.3 — Seed Pathways & Verified Prerequisites:**
   - Verify exact prerequisite pairs for the `5` `★` Expert certifications (`AZ-305`, `AZ-400`, `AI-500`, `AB-100`, `SC-100`) on `aka.ms/ExploreCredentials` before populating `CoursePrerequisite`.
   - Create `LearningPath` progressions for `Cloud & AI Platforms`, `AI Business Solutions`, and `Security`.
4. **Step 2.4 — UI & AI Tutor Verification:**
   - Verify Student Catalogue filtering by Programme (`Cloud & AI Platforms`, `AI Business Solutions`, `Security`) and Level (`Fundamentals`, `Role-based`, `Specialty`, `Business`), plus local Ollama (`qwen2.5:7b`) course-aware responses on the newly seeded certification courses.
