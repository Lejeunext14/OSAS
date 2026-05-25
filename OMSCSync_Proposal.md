# Research Proposal: Development of OMSCSync

**A Web-Based Data Integration and Rule-Based Validation Support System with Analytics Dashboard for the Student Affairs and Services Office**

---

## 1. Project Metadata

### Proponents
* **Juan Dela Cruz** (Lead Developer / Systems Architect)
* **Juan Dela Cruz** (Frontend Engineer & UI/UX Designer)
* **Juan Dela Cruz** (Database Administrator & Backend Developer)
* **Juan Dela Cruz** (Quality Assurance & Testing Lead)

### Advisory & Evaluation Committee
* **Adviser:** Yoana Dela Crux
* **Data Analyst:** Yoana Dela Crux
* **Critic Reader:** Jack Fruit
* **Panel Member / Evaluator:** Erika Jane D. Tadeja

---

## 2. Institutional Framework & Core Domain Classification

### Priority Areas

#### 1. Natural & Applied Sciences
* [ ] Agriculture (Crops, Livestock, Fisheries, Forestry, Natural Resources)
* [ ] Food and Nutrition
* [ ] Health and Medicine
* [ ] Environment and Climate Change
* [ ] Energy and Infrastructure

#### 2. Social & Community Development
* [ ] Countryside Development
* [ ] Social Services (Welfare, housing, community programs)
* [x] **Education (Curriculum, pedagogy, e-learning, inclusive education)** *(Selected)*
* [ ] Disaster and Risk Reduction (Preparedness, resilience, recovery strategies)
* [ ] Sports, Recreation & Wellness (Sports science, physical education, community wellness)
* [x] **Digital Transformation (E-governance, fintech, smart cities, digital inclusion)** *(Selected)*

#### 3. Governance, Economics & Policy
* [ ] Economics and Business (Entrepreneurship, trade, finance, sustainable practices)
* [ ] Governance and Policy (Public administration, law, peace and security, human rights)
* [ ] Globalization & International Relations (Migration, trade, diplomacy, global cooperation)
* [ ] Peace & Security Studies (Conflict resolution, cybersecurity, disaster diplomacy)
* [ ] Transportation (Smart mobility, logistics, sustainable transport)

#### 4. Culture, Arts & Humanities
* [ ] Culture, Arts, and Humanities (History, literature, linguistics, creative industries, indigenous knowledge)
* [ ] Tourism and Hospitality (Eco-tourism, cultural tourism, sustainable tourism management)

---

### Software & Emerging Technology Domains

* [x] **Data Analytics & Visualization** *(Predictive dashboards, big data tools, business intelligence, real-time monitoring)*
* [ ] Cybersecurity Solutions *(Authentication systems, intrusion detection, secure communication apps, digital forensics)*
* [ ] Cloud Computing Applications *(SaaS platforms, cloud storage management, distributed systems, serverless computing)*
* [ ] Internet of Things (IoT) Systems *(Smart homes, sensor networks, agriculture IoT, industrial IoT)*
* [ ] Blockchain Applications *(Cryptocurrency wallets, supply chain tracking, smart contracts, decentralized apps)*
* [ ] Artificial Intelligence & Machine Learning *(Chatbots, recommendation engines, predictive models, natural language processing)*
* [ ] Augmented Reality (AR) / Virtual Reality (VR) *(Immersive training, tourism, simulation systems, interactive learning)*
* [ ] Software Customization *(Especially Free & Open-Source Software – FOSS; localization, accessibility, usability enhancements)*
* [ ] Extensions *(Feature add-ons for browsers, IDEs, or platforms; workflow automation, productivity tools)*
* [ ] Plug-ins *(Modular enhancements for existing applications; multimedia plug-ins, analytics plug-ins)*
* [x] **Expert Systems and Decision Support Systems / Intelligent Systems** *(Knowledge-based systems, AI-driven decision support, diagnostics)*
* [ ] Systems Software *(Utilities, interpreters, simulators, compilers, security-related software, performance monitoring)*
* [x] **Web Applications Development** *(E-commerce, portals, dashboards, online services, collaborative platforms)*
* [ ] Mobile Computing Systems *(Android/iOS apps, cross-platform solutions, mobile health, mobile banking)*
* [ ] Computer Vision *(Image recognition, surveillance, medical imaging, gesture tracking, AR integration)*
* [ ] Game Development *(Educational games, serious games, entertainment platforms, gamified training)*
* [ ] E-learning Systems *(LMS, gamified learning, adaptive learning platforms, AI tutors)*
* [ ] Interactive Systems *(Touch interfaces, gesture-based systems, VR/AR experiences, smart classrooms)*
* [ ] Information Kiosks *(Public service kiosks, tourism info systems, campus kiosks, healthcare kiosks)*

---

## 3. Project Background

The Student Affairs and Services (SAS) Office plays a vital role in handling student-related information and validation tasks within the institution. Its functions involve checking student documents, organization membership and receipt records, violation records, and other SAS-related data needed for office transactions and institutional processes. These tasks require accurate, updated, and accessible information to support proper monitoring and verification.

Based on the data gathered from the SAS office, student-related information is currently stored in Google Sheets, Excel files, and other computer-based files. Although this shows that the office already uses digital tools, the data remains distributed across multiple files with inconsistent formats and no unified structure. Student information, organization membership and receipt records, violation records, and document-related data are stored separately, making it difficult for staff to consolidate and verify information efficiently.

This fragmented setup creates challenges in searching, retrieving, updating, monitoring, and verifying SAS-related data. Staff members need to manually navigate different files and formats to locate the information needed for validation and reporting. This process may result in delays, data inconsistencies, duplicated entries, and possible oversight of missing or incomplete records.

One institutional process where SAS-related data is frequently needed is student clearance validation. The clearance process involves multiple signatories, including the cashier, program head, SAS, and the registrar for graduating students. The cashier issues the clearance, while SAS serves as one of the important validators. Since SAS must check student-related information before signing, fragmented data sources make verification less efficient.

Previous capstone projects related to SAS focused on automated recording, student profiling, searching of records, database storage, and basic graph presentation. However, the current problem of the SAS office is no longer limited to converting paper-based records into digital form. The office now faces the challenge of integrating already digital but fragmented data sources, standardizing inconsistent formats, identifying incomplete or flagged records, and generating meaningful analytics for monitoring.

To address this gap, the proposed **"Data Integration and Rule-Based Validation Support System with Analytics Dashboard for the Student Affairs and Services Office" (OMSCSync)** aims to consolidate fragmented SAS-related data from multiple spreadsheet-based sources into a unified platform. The system will apply predefined validation rules to identify missing, incomplete, pending, or flagged records and present analytics dashboards and reports to support SAS monitoring, verification, and decision-support tasks.

---

## 4. Problem Statement

The current student profiling and records management process of the SAS office faces the following challenges and procedural bottlenecks:
1. **Fragmented Data Ecosystem:** Student information, organization membership, financial receipt records, violation histories, and core document-related data are isolated across multiple disconnected Google Sheets, Excel workbooks, and local computer-based files.
2. **Format Inconsistency:** Records across different administrative spreadsheets are maintained in mismatched configurations, making it difficult to achieve standardized data schema harmonization, consolidation, and cross-reference checks.
3. **High Latency Search & Retrieval:** Administrative staff are forced to manually open, locate, and cross-examine student info files scattered across disparate directories—a high-latency process that directly bottlenecks operational throughput.
4. **Manual Document Verification Vulnerabilities:** Validation workflows for incoming certifications, club logs, and behavioral files remain entirely human-driven, scaling up the risk of data entry errors, human oversight, and missed dependencies.
5. **Data Decay and Structural Ambiguity:** The absence of an enforces-at-rest unified relational schema increases structural vulnerability, introducing risks of record duplication, out-of-sync status tracking, or silent file loss.
6. **Absence of Intelligent Validation Mechanics:** The office operates without automated, programmatically driven support pipelines to execute deterministic rule evaluation on missing, pending, or flagged files based on institutional criteria.
7. **Lack of Analytical Visualization:** SAS personnel lack an integrated business intelligence system capable of computing metrics, extracting trends, and applying descriptive statistics to transactional data pools for executive decision support.

---

## 5. System Objectives

### General Objective
To design, develop, and deploy **OMSCSync**, a Web-based Data Integration and Rule-Based Validation Support System with an Analytics Dashboard for the Student Affairs and Services Office. The system will ingest fragmented SAS-related student records, enforce programmatic schema normalization, execute deterministic rule-based validation checking, and surface operational analytics pipelines to support core administrative auditing and workflow verification.

### Specific Objectives
1. **Data Ingestion Engine:** To architect an integration module capable of parsing and ingesting structured data from arbitrary administrative sources (Google Sheets CSV exports, localized `.xlsx` workbooks, and relational streams) into an isolated target schema.
2. **Schema Standardization Engine:** To construct a semantic normalization pipeline that maps incoming student profiles, organization rosters, receipt logs, and disciplinary tracking into uniform data models.
3. **High-Performance Query Interface:** To implement an index-optimized search-and-retrieval platform enabling administrative operators to surface complete, cross-domain student identities from a single interactive view.
4. **Lifecycle Document Tracker:** To build an asynchronous tracking interface that maintains deterministic states (Submitted, Processing, Pending, Deficient) for student-level compliance documents managed by the SAS office.
5. **Organizational Ledger & Affiliation Subsystem:** To implement a secure ledger to record, maintain, and monitor student organizational involvement, clearance requirements, and dues payment statuses for validation checks.
6. **Disciplinary Audit & Compliance Module:** To write a persistent compliance management layer to track student infractions, disciplinary actions, remediation statuses, and clearance eligibility tags.
7. **Rule-Based Validation Inference Core:** To implement an automated verification framework that executes user-defined structural business logic rules against student files to programmatically pinpoint deficiencies or flag system violations.
8. **Operational Analytics Dashboard:** To design an analytics visualization platform that renders descriptive graphics, statistical trends, structural error aggregations, and key performance indicators (KPIs) of student compliance vectors.
9. **Automated Document Generation Core:** To engine an arbitrary reporting service capable of generating structured validation audits, system logs, summary statistics, and cryptographically sound compliance clearances.

---

## 6. Topic Evaluator Committee Feedback & Engineering Requirements

Below is the compilation of critical technical critiques provided by **Erika Jane D. Tadeja (Panel Member)** along with the systematic architectural requirements engineered into OMSCSync to address them:

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│                               PANEL REMARKS & ARCHITECTURAL SOLUTIONS                        │
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│ 1. Platform & Architectural Specification                                                    │
│    • Output: Web-Based Responsive Application Architecture                                   │
│    • Tech Stack: Tailwind CSS + Flowbite CSS component layout design patterns                │
│    • Engine: JavaScript Mock Auth and Verification Core transitioning to Node.js/PostgreSQL  │
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│ 2. Advance Past "CRUD Only" Implementations                                                  │
│    • Integration of a Rule-Based Expert System Logic Core (Deterministic Decision Support).  │
│    • Moving from standard database entry adjustments to rule evaluation transformations.     │
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│ 3. Quantifiable Verification & Analytical Depth                                              │
│    • Visualization layer must calculate trend distributions, outliers, and system validation  │
│      error rates, rather than just simple row counts.                                        │
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│ 4. Comprehensive Security Framework                                                          │
│    • Multi-Tenant Role-Based Access Control Matrix (Student, Organization, Admin Roles).    │
│    • Append immutable system activity logging pipelines for full system auditing.           │
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│ 5. Resiliency & Operational Safety Components                                                │
│    • Automated Data Duplication Detection Engines.                                           │
│    • Strict Input Cleansing & Schema Isolation Layer.                                        │
│    • Fail-safe point-in-time database backup/recovery automation frameworks.                 │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Architectural Response Strategy

* **Specific Platform Target:** OMSCSync is defined as a cloud-ready, responsive enterprise web application built using standard utility design languages (Tailwind CSS and Flowbite framework patterns) targeting high-density desktop dashboards and mobile devices.
* **Beyond CRUD Execution:** The system eliminates basic Create-Read-Update-Delete patterns by implementing a rule engine pipeline. Operators don't simply record entries; they feed data streams through automated criteria checks to assess student clearance compliance.
* **Analytical Dashboards vs. Row Counting:** Rather than outputting simple scalar summation scores (e.g., "Total Clearances: 100"), the analytics engine uses data visualization methods to break down processing speeds, identify recurring compliance bottlenecks, detect missing data anomalies, and map historical clearance timelines.

---

## 7. Extended Technical Specifications

### Role-Based Access Control (RBAC) Architecture
To guarantee absolute security boundaries across student records, authentication scopes are strictly partitioned using an access matrix:

* **Student Role:** Read-Only permissions scoped tightly to their specific user profile, personal clearance tracking states, and active organization membership directory listings.
* **Organization Role:** Scoped write and update privileges restricted to their designated group's workspace, roster onboarding systems, event scheduling tools, and financial ledger items.
* **Admin Role:** Master supervisor clearance allowing full cross-domain visibility across all organizational pipelines, automated auditing controls, operational overrides, and system moderation panels. Reserved core platform modifications are withheld for the future Super-Admin partition.

### Advanced Quality, Security & Resiliency Modules
1. **Immutable Activity Logs:** An append-only structural logging engine tracking actor identification, target entities, timestamps, IP vectors, and accurate payload deltas for every mutation request.
2. **Schema Ingestion & Duplicate Profiling Engines:** Automated check sequences that scan incoming CSV/Excel files using fuzzy name matching and key validation logic (e.g., Student ID checks) to flag duplicate items before they hit the database.
3. **Data Loss Mitigation Architecture:** Automated backup cron tasks executing scheduled schema snapshots to object storage buckets, providing easy recovery steps in the event of high-severity system exceptions or data corruption.
