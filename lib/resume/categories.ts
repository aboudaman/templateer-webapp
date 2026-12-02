/**
 * Job categories for the resume flow.
 *
 * Each group carries a keyword list for that field (used for skill chips and
 * as the ATS keyword baseline when no job description is supplied); a role can
 * add a few extra keywords on top. Keywords are plain strings so they can be
 * shown as chips and matched against resume text.
 */

export interface RoleDef {
  id: string;
  title: string;
  keywords: string[];
}

export interface RoleGroup {
  id: string;
  name: string;
  keywords: string[];
  roles: RoleDef[];
}

/** What the user picked: a listed role, or free text under "Other". */
export interface RoleSelection {
  groupId: string;
  roleId: string;
  title: string;
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const list = (s: string): string[] =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

type RoleTuple = [title: string, extraKeywords?: string];

function group(name: string, keywords: string, roles: RoleTuple[]): RoleGroup {
  const gid = slug(name);
  return {
    id: gid,
    name,
    keywords: list(keywords),
    roles: roles.map(([title, extra]) => ({
      id: `${gid}--${slug(title)}`,
      title,
      keywords: extra ? list(extra) : [],
    })),
  };
}

export const ROLE_GROUPS: RoleGroup[] = [
  group(
    "Software & IT",
    "Software Development, Agile, Git, Code Review, APIs, Cloud Computing, SQL, Testing, CI/CD, Debugging, System Design, Documentation, Linux, Troubleshooting, Scripting, Version Control, Technical Support, Security Best Practices",
    [
      ["Software Engineer", "Data Structures, Algorithms, Object-Oriented Programming, Microservices"],
      ["Front-End Developer", "JavaScript, TypeScript, React, HTML, CSS, Responsive Design, Accessibility"],
      ["Back-End Developer", "Node.js, Python, Java, REST APIs, Databases, Authentication"],
      ["Full-Stack Developer", "JavaScript, TypeScript, React, Node.js, REST APIs, PostgreSQL"],
      ["Mobile App Developer", "iOS, Android, Swift, Kotlin, React Native, App Store"],
      ["DevOps Engineer", "Docker, Kubernetes, Terraform, AWS, Infrastructure as Code, Monitoring"],
      ["Cloud Engineer", "AWS, Azure, Google Cloud, Cloud Architecture, Networking, Cost Optimization"],
      ["QA / Test Engineer", "Test Automation, Selenium, Test Plans, Regression Testing, Bug Tracking"],
      ["IT Support Specialist", "Help Desk, Windows, Active Directory, Ticketing Systems, Hardware Troubleshooting"],
      ["Systems Administrator", "Windows Server, Linux, Backup & Recovery, Patch Management, Virtualization"],
      ["Network Engineer", "TCP/IP, Routing, Firewalls, VPN, Cisco, Network Monitoring"],
      ["Cybersecurity Analyst", "SIEM, Incident Response, Vulnerability Assessment, Penetration Testing, Risk Assessment"],
      ["Database Administrator", "SQL Server, PostgreSQL, Performance Tuning, Backup & Recovery, Data Modeling"],
      ["Solutions Architect", "Solution Design, Stakeholder Management, Cloud Architecture, Integration"],
      ["Technical Support Engineer", "Customer Troubleshooting, Root Cause Analysis, Knowledge Base, SLA Management"],
    ]
  ),
  group(
    "Data & Analytics",
    "Data Analysis, SQL, Excel, Data Visualization, Statistics, Reporting, Dashboards, Data Cleaning, Python, Forecasting, A/B Testing, KPI Tracking, Data Modeling, Insights, Stakeholder Communication",
    [
      ["Data Analyst", "Tableau, Power BI, Pivot Tables, Data Mining"],
      ["Business Intelligence Analyst", "Power BI, Tableau, ETL, Data Warehousing, Dashboards"],
      ["Data Scientist", "Machine Learning, Python, R, Predictive Modeling, Feature Engineering"],
      ["Data Engineer", "ETL, Data Pipelines, Spark, Airflow, Data Warehousing, Cloud Data Platforms"],
      ["Machine Learning Engineer", "Machine Learning, Deep Learning, TensorFlow, PyTorch, Model Deployment, MLOps"],
      ["Statistician", "Statistical Modeling, Regression, Hypothesis Testing, R, SAS"],
      ["Research Analyst", "Market Research, Survey Design, Qualitative Analysis, Report Writing"],
      ["Analytics Manager", "Team Leadership, Analytics Strategy, Stakeholder Management, Data Governance"],
      ["Financial Data Analyst", "Financial Modeling, Variance Analysis, SQL, Excel, Reporting"],
    ]
  ),
  group(
    "Project & Product Management",
    "Project Management, Agile, Scrum, Stakeholder Management, Risk Management, Budgeting, Scheduling, Roadmapping, Requirements Gathering, Status Reporting, Resource Planning, Cross-Functional Leadership, Change Management, Process Improvement, Jira",
    [
      ["Project Manager", "PMP, Gantt Charts, Project Charter, RACI, Work Breakdown Structure, Waterfall"],
      ["Program Manager", "Program Governance, Portfolio Management, Benefits Realization, Strategic Alignment"],
      ["Product Manager", "Product Strategy, User Research, Prioritization, Product Roadmap, Go-to-Market"],
      ["Product Owner", "Backlog Management, User Stories, Sprint Planning, Acceptance Criteria"],
      ["Scrum Master", "Scrum, Sprint Retrospectives, Facilitation, Kanban, Impediment Removal"],
      ["Business Analyst", "Requirements Analysis, Process Mapping, Use Cases, Gap Analysis, UAT"],
      ["Project Coordinator", "Scheduling, Meeting Minutes, Documentation, Status Reports, Coordination"],
      ["PMO Analyst", "Portfolio Reporting, Project Governance, Templates, Metrics, Resource Allocation"],
      ["Construction Project Manager", "Contracts, Subcontractor Management, Safety Compliance, Cost Control"],
    ]
  ),
  group(
    "Design & Creative",
    "Creative Direction, Adobe Creative Suite, Typography, Visual Design, Branding, Layout, Color Theory, Prototyping, Storyboarding, Portfolio, Client Presentations, Design Systems, Concept Development, Attention to Detail",
    [
      ["UX Designer", "User Research, Wireframing, Usability Testing, Figma, Information Architecture"],
      ["UI Designer", "Figma, Design Systems, Interaction Design, Responsive Design"],
      ["Product Designer", "Figma, Prototyping, User Flows, Design Thinking, Cross-Functional Collaboration"],
      ["Graphic Designer", "Photoshop, Illustrator, InDesign, Print Design, Brand Identity"],
      ["Art Director", "Creative Direction, Campaign Concepts, Team Leadership, Brand Guidelines"],
      ["Video Editor", "Premiere Pro, After Effects, Color Grading, Motion Graphics, Storytelling"],
      ["Photographer", "Lighting, Photo Editing, Lightroom, Composition, Studio Photography"],
      ["Animator", "2D Animation, 3D Animation, Maya, Blender, Character Rigging"],
      ["Interior Designer", "Space Planning, AutoCAD, Material Selection, Client Consultation, Sketching"],
      ["Fashion Designer", "Garment Construction, Pattern Making, Trend Forecasting, Textiles"],
    ]
  ),
  group(
    "Marketing & Communications",
    "Marketing Strategy, Campaign Management, Content Creation, SEO, Social Media, Email Marketing, Analytics, Brand Messaging, Copywriting, Market Research, Lead Generation, CRM, Google Analytics, A/B Testing, Audience Engagement",
    [
      ["Marketing Manager", "Budget Management, Go-to-Market, Team Leadership, Marketing Automation"],
      ["Digital Marketing Specialist", "Google Ads, Paid Social, SEM, Conversion Optimization"],
      ["SEO Specialist", "Keyword Research, On-Page SEO, Link Building, Technical SEO, Search Console"],
      ["Content Writer", "Blog Writing, Editing, Content Calendar, Storytelling, WordPress"],
      ["Social Media Manager", "Community Management, Content Scheduling, Instagram, LinkedIn, Influencer Outreach"],
      ["Brand Manager", "Brand Strategy, Positioning, Brand Guidelines, Consumer Insights"],
      ["PR Specialist", "Media Relations, Press Releases, Crisis Communication, Pitching"],
      ["Communications Manager", "Internal Communications, Messaging, Executive Communications, Stakeholder Engagement"],
      ["Copywriter", "Headlines, Ad Copy, Brand Voice, Proofreading"],
      ["Email Marketing Specialist", "Mailchimp, Segmentation, Automation, Deliverability, Open Rate Optimization"],
      ["Marketing Analyst", "Attribution, Campaign Reporting, Google Analytics, Dashboarding"],
    ]
  ),
  group(
    "Sales & Business Development",
    "Sales, Prospecting, Lead Generation, Negotiation, Closing, CRM, Pipeline Management, Quota Attainment, Cold Calling, Relationship Building, Account Management, Forecasting, Presentations, Upselling, Client Retention",
    [
      ["Sales Representative", "Cold Calling, Product Demos, Territory Management"],
      ["Account Executive", "Full Sales Cycle, Salesforce, Contract Negotiation, Enterprise Sales"],
      ["Business Development Manager", "Partnerships, Market Expansion, Strategic Accounts, Proposal Writing"],
      ["Account Manager", "Client Retention, Renewals, Cross-Selling, QBRs"],
      ["Sales Manager", "Team Coaching, Sales Strategy, Hiring, Performance Management"],
      ["Inside Sales Representative", "Outbound Calls, Email Outreach, CRM Hygiene, Lead Qualification"],
      ["Real Estate Agent", "Listings, Buyer Representation, Market Analysis, Negotiation, Open Houses"],
      ["Insurance Agent", "Policy Sales, Risk Assessment, Client Advisory, Licensing"],
      ["Sales Engineer", "Technical Demos, Solution Selling, Proof of Concept, RFPs"],
    ]
  ),
  group(
    "Customer Service & Support",
    "Customer Service, Communication, Active Listening, Problem Solving, Conflict Resolution, CRM, Ticketing Systems, Empathy, Multitasking, Product Knowledge, Complaint Handling, Customer Satisfaction, First-Call Resolution, De-escalation",
    [
      ["Customer Service Representative", "Phone Support, Email Support, Order Processing, Returns"],
      ["Customer Success Manager", "Onboarding, Churn Reduction, Renewals, Health Scores, Upselling"],
      ["Call Center Agent", "Inbound Calls, Call Quality, Handle Time, Scripts"],
      ["Help Desk Agent", "Ticket Resolution, Knowledge Base, Remote Support, SLA"],
      ["Client Relations Specialist", "Relationship Management, Account Servicing, Escalations"],
      ["Support Team Lead", "Coaching, Quality Assurance, Scheduling, Performance Metrics"],
      ["Technical Account Manager", "Technical Advisory, Escalation Management, Roadmap Alignment"],
    ]
  ),
  group(
    "Finance & Accounting",
    "Financial Reporting, Budgeting, Forecasting, Reconciliation, Accounts Payable, Accounts Receivable, GAAP, Excel, Variance Analysis, Month-End Close, Internal Controls, Auditing, Compliance, QuickBooks, ERP Systems",
    [
      ["Accountant", "General Ledger, Journal Entries, Financial Statements, Tax Filing"],
      ["Financial Analyst", "Financial Modeling, Valuation, Variance Analysis, Forecasting, Scenario Analysis"],
      ["Bookkeeper", "QuickBooks, Invoicing, Bank Reconciliation, Payroll Entry"],
      ["Auditor", "Audit Planning, Risk Assessment, SOX, Testing Controls, Workpapers"],
      ["Tax Specialist", "Tax Preparation, Tax Research, Returns, Compliance, Deductions"],
      ["Controller", "Close Process, Financial Controls, Team Leadership, Reporting"],
      ["Investment Analyst", "Portfolio Analysis, Equity Research, Due Diligence, Bloomberg"],
      ["Loan Officer", "Underwriting, Credit Analysis, Loan Origination, Regulatory Compliance"],
      ["Payroll Specialist", "Payroll Processing, Timekeeping, Tax Withholding, ADP"],
      ["Accounts Payable Clerk", "Invoice Processing, Vendor Payments, Three-Way Match"],
      ["Bank Teller", "Cash Handling, Transactions, Customer Service, Fraud Detection"],
    ]
  ),
  group(
    "Human Resources & Recruiting",
    "Recruiting, Onboarding, Employee Relations, HRIS, Performance Management, Compensation & Benefits, Labor Law Compliance, Interviewing, Talent Acquisition, Policy Development, Employee Engagement, Training Coordination, Confidentiality, Applicant Tracking Systems",
    [
      ["HR Generalist", "Employee Relations, HR Policies, Benefits Administration, Compliance"],
      ["Recruiter", "Sourcing, Screening, Candidate Experience, Job Postings, LinkedIn Recruiter"],
      ["Talent Acquisition Specialist", "Employer Branding, Pipeline Building, Offer Negotiation"],
      ["HR Manager", "Workforce Planning, Team Leadership, Organizational Development"],
      ["Learning & Development Specialist", "Training Design, Needs Assessment, LMS, Facilitation"],
      ["Compensation & Benefits Analyst", "Market Pricing, Salary Benchmarking, Open Enrollment"],
      ["HR Coordinator", "Scheduling, Records Management, Onboarding Paperwork, HRIS Data Entry"],
    ]
  ),
  group(
    "Healthcare & Clinical",
    "Patient Care, Electronic Health Records, HIPAA Compliance, Vital Signs, Infection Control, Medical Terminology, Patient Assessment, Clinical Documentation, CPR/BLS, Care Plans, Patient Education, Teamwork, Triage, Medication Administration",
    [
      ["Registered Nurse", "RN License, Patient Assessment, IV Therapy, Care Coordination, Charting"],
      ["Licensed Practical Nurse", "LPN, Wound Care, Medication Administration, Patient Monitoring"],
      ["Certified Nursing Assistant", "Activities of Daily Living, Patient Mobility, Vital Signs, Bedside Care"],
      ["Nurse Practitioner", "Diagnosis, Prescribing, Primary Care, Treatment Plans"],
      ["Physician Assistant", "Patient Exams, Diagnostics, Treatment Planning, Procedures"],
      ["Medical Assistant", "Phlebotomy, Scheduling, Intake, Insurance Verification"],
      ["Pharmacist", "Dispensing, Drug Interactions, Patient Counseling, Pharmacy Regulations"],
      ["Pharmacy Technician", "Prescription Filling, Inventory, Insurance Claims, Compounding"],
      ["Physical Therapist", "Rehabilitation, Treatment Plans, Therapeutic Exercise, Mobility Assessment"],
      ["Occupational Therapist", "Functional Assessment, Adaptive Equipment, Treatment Planning"],
      ["Dental Hygienist", "Cleanings, Radiographs, Periodontal Care, Patient Education"],
      ["Medical Coder / Biller", "ICD-10, CPT, Claims Submission, Denials Management"],
      ["Radiologic Technologist", "X-Ray, CT, MRI, Radiation Safety, Patient Positioning"],
      ["Medical Laboratory Technician", "Specimen Processing, Lab Testing, Quality Control, Phlebotomy"],
      ["Paramedic / EMT", "Emergency Response, Advanced Life Support, Trauma Care, Patient Transport"],
      ["Mental Health Counselor", "Counseling, Treatment Planning, Crisis Intervention, Case Notes"],
      ["Healthcare Administrator", "Operations, Budgeting, Regulatory Compliance, Staff Management"],
    ]
  ),
  group(
    "Education & Training",
    "Lesson Planning, Classroom Management, Curriculum Development, Student Assessment, Differentiated Instruction, Parent Communication, Learning Objectives, Mentoring, Educational Technology, Student Engagement, Special Education, Data-Driven Instruction, Collaboration",
    [
      ["Elementary School Teacher", "Literacy, Early Math, Classroom Routines, Positive Behavior Support"],
      ["High School Teacher", "Subject Expertise, Exam Preparation, Student Mentoring, Google Classroom"],
      ["Teaching Assistant", "Small Group Instruction, Student Support, Classroom Preparation"],
      ["Special Education Teacher", "IEPs, Behavior Intervention, Accommodations, Assistive Technology"],
      ["College Professor / Lecturer", "Research, Syllabus Design, Grading, Academic Advising, Publications"],
      ["School Counselor", "Academic Advising, Crisis Intervention, College Readiness, Student Wellbeing"],
      ["Instructional Designer", "ADDIE, E-Learning, Articulate Storyline, Learning Objectives, LMS"],
      ["Tutor", "One-on-One Instruction, Test Preparation, Progress Tracking"],
      ["Corporate Trainer", "Training Delivery, Needs Analysis, Facilitation, Onboarding Programs"],
      ["Early Childhood Educator", "Child Development, Play-Based Learning, Safety, Parent Engagement"],
      ["School Administrator", "School Leadership, Budgeting, Staff Evaluation, Policy Implementation"],
      ["Librarian", "Cataloging, Research Assistance, Collection Development, Digital Resources"],
    ]
  ),
  group(
    "Legal & Compliance",
    "Legal Research, Contract Review, Regulatory Compliance, Case Management, Drafting, Confidentiality, Due Diligence, Policy Development, Risk Assessment, Documentation, Westlaw, LexisNexis, Attention to Detail, Client Communication",
    [
      ["Attorney / Lawyer", "Litigation, Legal Writing, Negotiation, Client Advocacy, Case Strategy"],
      ["Paralegal", "Case Preparation, Discovery, Filing, Legal Research, Trial Support"],
      ["Legal Assistant", "Document Preparation, Scheduling, Client Intake, Filing"],
      ["Compliance Officer", "Compliance Programs, Audits, Policy Review, Regulatory Reporting, AML"],
      ["Contract Manager", "Contract Lifecycle, Negotiation, Redlining, Vendor Agreements"],
      ["Corporate Counsel", "Corporate Governance, Commercial Contracts, IP, Employment Law"],
      ["Risk Analyst", "Risk Frameworks, Control Testing, Reporting, Mitigation Plans"],
    ]
  ),
  group(
    "Administrative & Office Support",
    "Calendar Management, Scheduling, Data Entry, Microsoft Office, Filing, Correspondence, Travel Arrangements, Office Management, Meeting Coordination, Phone Etiquette, Record Keeping, Confidentiality, Organization, Expense Reports, Typing Speed",
    [
      ["Administrative Assistant", "Document Preparation, Calendar Management, Supply Ordering, Reception"],
      ["Executive Assistant", "Executive Support, Board Materials, Complex Scheduling, Travel Coordination"],
      ["Office Manager", "Office Operations, Vendor Relations, Budgeting, Facilities, Staff Coordination"],
      ["Receptionist", "Front Desk, Visitor Management, Switchboard, Greeting"],
      ["Data Entry Clerk", "Typing Accuracy, Database Entry, Verification, Spreadsheet Updates"],
      ["Office Clerk", "Filing, Mail Handling, Copying, Records Management"],
      ["Operations Coordinator", "Process Coordination, Scheduling, Reporting, Vendor Communication"],
      ["Medical Receptionist", "Patient Scheduling, Insurance Verification, EHR, HIPAA"],
    ]
  ),
  group(
    "Operations, Logistics & Supply Chain",
    "Supply Chain Management, Inventory Control, Logistics Coordination, Procurement, Vendor Management, Warehouse Operations, Process Improvement, Lean, Six Sigma, Forecasting, Shipping & Receiving, ERP Systems, Cost Reduction, KPI Tracking, Safety Compliance",
    [
      ["Operations Manager", "Operational Strategy, Budget Ownership, Team Leadership, Performance Metrics"],
      ["Supply Chain Analyst", "Demand Planning, Network Analysis, SAP, Reporting"],
      ["Logistics Coordinator", "Freight, Carrier Management, Tracking, Customs Documentation"],
      ["Warehouse Associate", "Picking & Packing, Forklift, RF Scanner, Loading & Unloading"],
      ["Procurement Specialist", "Sourcing, Purchase Orders, Supplier Negotiation, Spend Analysis"],
      ["Inventory Specialist", "Cycle Counts, Stock Control, Replenishment, WMS"],
      ["Dispatcher", "Route Planning, Driver Coordination, Real-Time Tracking, Communication"],
      ["Production Planner", "Production Scheduling, Capacity Planning, MRP, Materials Planning"],
      ["Fleet Manager", "Fleet Maintenance, Compliance, Fuel Management, Driver Safety"],
    ]
  ),
  group(
    "Manufacturing & Skilled Trades",
    "Safety Compliance, Blueprint Reading, Hand & Power Tools, Quality Control, Preventive Maintenance, Troubleshooting, Equipment Operation, OSHA, Measuring Instruments, Teamwork, Physical Stamina, Attention to Detail, Lean Manufacturing, Technical Manuals",
    [
      ["Electrician", "Wiring, Circuit Testing, National Electrical Code, Conduit, Panel Installation"],
      ["Plumber", "Pipe Fitting, Fixture Installation, Leak Detection, Plumbing Code"],
      ["HVAC Technician", "HVAC Installation, Refrigeration, Diagnostics, EPA Certification"],
      ["Welder", "MIG, TIG, Blueprint Reading, Fabrication, Weld Inspection"],
      ["Machinist / CNC Operator", "CNC Programming, Precision Measurement, G-Code, Tooling"],
      ["Carpenter", "Framing, Finish Carpentry, Blueprint Reading, Measuring, Power Tools"],
      ["Automotive Mechanic", "Diagnostics, Brake Systems, Engine Repair, Preventive Maintenance, ASE"],
      ["Maintenance Technician", "Preventive Maintenance, PLCs, Mechanical Repair, Work Orders"],
      ["Assembly Line Worker", "Assembly, Quality Checks, Line Efficiency, Hand Tools"],
      ["Quality Inspector", "Inspection, Calipers, Quality Standards, Nonconformance Reports"],
      ["Production Supervisor", "Shift Leadership, Output Targets, Safety Culture, Scheduling"],
      ["Construction Worker", "Site Preparation, Heavy Equipment, Concrete, Safety Procedures"],
    ]
  ),
  group(
    "Engineering",
    "Technical Design, CAD, Problem Solving, Project Management, Technical Documentation, Testing & Validation, Root Cause Analysis, Specifications, Cross-Functional Collaboration, Standards Compliance, Data Analysis, Prototyping, Continuous Improvement, Safety Standards",
    [
      ["Mechanical Engineer", "SolidWorks, GD&T, FEA, Thermodynamics, Product Design"],
      ["Electrical Engineer", "Circuit Design, PLC, Power Systems, Schematics, Embedded Systems"],
      ["Civil Engineer", "AutoCAD, Civil 3D, Structural Analysis, Site Design, Permitting"],
      ["Chemical Engineer", "Process Design, Mass Balance, Safety Analysis, Scale-Up"],
      ["Industrial Engineer", "Process Optimization, Lean, Time Studies, Layout Design, Six Sigma"],
      ["Manufacturing Engineer", "Process Engineering, Tooling, DFM, Automation"],
      ["Environmental Engineer", "Environmental Compliance, Remediation, Impact Assessment, Permitting"],
      ["Structural Engineer", "Structural Analysis, Building Codes, Load Calculations, Revit"],
      ["Biomedical Engineer", "Medical Devices, Regulatory (FDA), Verification & Validation, Design Controls"],
      ["Aerospace Engineer", "Aerodynamics, Systems Engineering, MATLAB, Flight Testing"],
      ["Quality Engineer", "Quality Systems, Audits, CAPA, ISO 9001, Statistical Process Control"],
    ]
  ),
  group(
    "Construction, Architecture & Real Estate",
    "Blueprint Reading, Building Codes, Cost Estimating, Site Supervision, Contract Administration, Safety Compliance, Scheduling, Subcontractor Coordination, AutoCAD, Permits, Client Relations, Inspection, Property Management, Budget Control",
    [
      ["Site Supervisor", "Crew Management, Daily Reports, Site Safety, Quality Control"],
      ["Cost Estimator", "Takeoffs, Bid Preparation, Procore, Material Pricing"],
      ["Architect", "Architectural Design, Revit, Zoning, Construction Documents, Sustainability"],
      ["Building Inspector", "Code Enforcement, Inspections, Reports, Permit Review"],
      ["Land Surveyor", "Boundary Surveys, GPS, Topographic Mapping, Legal Descriptions"],
      ["Property Manager", "Tenant Relations, Leasing, Maintenance Coordination, Rent Collection"],
      ["Real Estate Appraiser", "Valuation, Comparable Analysis, Market Reports, USPAP"],
      ["Facilities Manager", "Facility Maintenance, Vendor Contracts, Space Planning, Budget"],
      ["Urban Planner", "Land Use, Zoning, GIS, Community Engagement, Policy Analysis"],
    ]
  ),
  group(
    "Hospitality, Food & Travel",
    "Customer Service, Food Safety, Teamwork, Cash Handling, POS Systems, Time Management, Guest Relations, Multitasking, Cleanliness Standards, Upselling, Inventory, Scheduling, Fast-Paced Environments, Communication",
    [
      ["Restaurant Manager", "Staff Scheduling, Cost Control, Health Codes, Guest Satisfaction, Inventory"],
      ["Chef / Cook", "Menu Planning, Food Preparation, Kitchen Management, Food Costing, HACCP"],
      ["Server / Waiter", "Order Taking, Table Service, Menu Knowledge, Upselling"],
      ["Bartender", "Mixology, Cash Handling, Responsible Alcohol Service, Inventory"],
      ["Barista", "Espresso Preparation, Customer Service, Cash Handling, Cleaning"],
      ["Hotel Front Desk Agent", "Check-In/Check-Out, Reservations, Property Management Systems, Guest Services"],
      ["Event Planner", "Event Coordination, Vendor Negotiation, Budgeting, Logistics, Timelines"],
      ["Housekeeper", "Room Cleaning, Linen Management, Quality Inspection, Efficiency"],
      ["Travel Agent", "Itinerary Planning, Booking Systems, Supplier Relations, Travel Documentation"],
      ["Flight Attendant", "Passenger Safety, In-Flight Service, Emergency Procedures, Conflict Resolution"],
      ["Hotel Manager", "Hotel Operations, Revenue Management, Staff Leadership, Guest Experience"],
    ]
  ),
  group(
    "Retail & E-commerce",
    "Customer Service, Sales, Merchandising, Cash Handling, POS Systems, Inventory Management, Product Knowledge, Loss Prevention, Visual Display, Upselling, Teamwork, Stocking, Store Operations, Returns Processing",
    [
      ["Retail Sales Associate", "Customer Engagement, Product Recommendations, Upselling, Fitting Rooms"],
      ["Cashier", "Cash Handling, POS, Bagging, Accuracy, Returns"],
      ["Retail Store Manager", "Store Operations, P&L, Staff Scheduling, Sales Targets, Loss Prevention"],
      ["Visual Merchandiser", "Planograms, Window Displays, Seasonal Setups, Brand Standards"],
      ["Buyer / Merchandise Planner", "Vendor Negotiation, Assortment Planning, Sales Forecasting, Markdown"],
      ["Stock Associate", "Replenishment, Receiving, Inventory Counts, Backroom Organization"],
      ["E-commerce Specialist", "Shopify, Product Listings, Conversion Rate, Order Fulfillment, Marketplace Management"],
      ["Grocery Clerk", "Stocking, Customer Assistance, Freshness Standards, Pricing"],
    ]
  ),
  group(
    "Public Sector, Nonprofit & Social Services",
    "Program Management, Grant Writing, Community Outreach, Case Management, Policy Analysis, Stakeholder Engagement, Monitoring & Evaluation, Fundraising, Reporting, Volunteer Coordination, Advocacy, Cultural Competence, Budget Management, Partnership Building, Needs Assessment",
    [
      ["Social Worker", "Case Management, Client Assessment, Crisis Intervention, Resource Referral, Advocacy"],
      ["Case Manager", "Care Plans, Client Advocacy, Documentation, Service Coordination"],
      ["Program Coordinator", "Program Delivery, Workplans, Reporting, Partner Coordination"],
      ["Program Manager (Nonprofit)", "Donor Reporting, Logframes, Budget Oversight, Team Leadership"],
      ["Grant Writer", "Proposal Writing, Funder Research, Budgets, Compliance Reporting"],
      ["Fundraising / Development Manager", "Donor Relations, Major Gifts, Campaigns, CRM, Events"],
      ["Policy Analyst", "Policy Research, Briefing Papers, Legislative Analysis, Stakeholder Consultation"],
      ["Monitoring & Evaluation Officer", "Indicators, Data Collection, Evaluation Design, Learning Reports, Logframe"],
      ["Humanitarian / Development Officer", "Project Cycle Management, Donor Compliance, Field Operations, Capacity Building"],
      ["Community Outreach Coordinator", "Community Engagement, Events, Partnerships, Public Speaking"],
      ["Government Administrator", "Public Administration, Regulatory Procedures, Records, Constituent Services"],
      ["Public Health Officer", "Health Programs, Surveillance, Health Education, Data Reporting"],
    ]
  ),
  group(
    "Science & Research",
    "Research Design, Data Collection, Data Analysis, Laboratory Techniques, Scientific Writing, Literature Review, Statistical Software, Experiment Planning, Grant Writing, Peer Review, Lab Safety, Documentation, Critical Thinking, Presentations",
    [
      ["Research Scientist", "Experimental Design, Publications, Hypothesis Testing, Method Development"],
      ["Biologist", "Cell Culture, PCR, Microscopy, Field Sampling"],
      ["Chemist", "Chromatography, Spectroscopy, Analytical Methods, Synthesis"],
      ["Environmental Scientist", "Field Sampling, GIS, Environmental Assessment, Regulatory Reporting"],
      ["Clinical Research Coordinator", "Clinical Trials, GCP, Protocol Compliance, Informed Consent, Regulatory Submissions"],
      ["Epidemiologist", "Disease Surveillance, Outbreak Investigation, Biostatistics, Study Design"],
      ["Lab Technician", "Sample Preparation, Instrument Calibration, Lab Records, Quality Control"],
      ["Research Assistant", "Data Collection, Literature Search, Transcription, Lab Support"],
    ]
  ),
  group(
    "Writing, Media & Publishing",
    "Writing, Editing, Proofreading, Research, Storytelling, Content Strategy, Style Guides, Interviewing, Deadline Management, SEO Writing, CMS, Fact-Checking, Collaboration, Audience Engagement, Publishing Workflow",
    [
      ["Journalist / Reporter", "Reporting, Interviewing, AP Style, Investigative Research, Breaking News"],
      ["Editor", "Copyediting, Developmental Editing, Style Guides, Editorial Calendar"],
      ["Technical Writer", "Documentation, API Docs, DITA, User Guides, Information Architecture"],
      ["Translator / Interpreter", "Translation, Localization, Bilingual Communication, CAT Tools, Terminology"],
      ["Video / Audio Producer", "Production Planning, Scripting, Post-Production, Budget, Talent Coordination"],
      ["Social Content Creator", "Short-Form Video, Audience Growth, Scripting, Content Calendar"],
      ["Public Relations Writer", "Press Releases, Media Kits, Brand Messaging, Speechwriting"],
    ]
  ),
  group(
    "Transportation & Protective Services",
    "Safety Procedures, Regulatory Compliance, Situational Awareness, Emergency Response, Reliability, Report Writing, Communication, Defensive Driving, Equipment Inspection, Teamwork, Attention to Detail, De-escalation, Physical Fitness, Documentation",
    [
      ["Truck Driver (CDL)", "CDL Class A, DOT Regulations, Route Planning, Logbooks, Pre-Trip Inspection"],
      ["Delivery Driver", "Route Efficiency, Package Handling, Customer Service, GPS Navigation"],
      ["Pilot", "Flight Planning, Instrument Rating, Crew Resource Management, FAA Regulations"],
      ["Security Officer", "Patrol, Access Control, Incident Reports, Surveillance Systems, CCTV"],
      ["Police / Law Enforcement Officer", "Community Policing, Investigations, Report Writing, Emergency Response"],
      ["Firefighter", "Fire Suppression, Rescue, EMT, Fire Prevention, Equipment Maintenance"],
      ["Military Veteran (Transitioning)", "Leadership, Mission Planning, Logistics, Security Clearance, Training"],
      ["Bus / Transit Operator", "Passenger Safety, Schedule Adherence, Fare Systems, Customer Service"],
    ]
  ),
  group(
    "Personal Care, Fitness & Services",
    "Customer Service, Client Relationships, Time Management, Cleanliness, Safety, Scheduling, Communication, Empathy, Reliability, First Aid/CPR, Cash Handling, Appointment Booking, Upselling, Professionalism",
    [
      ["Personal Trainer", "Exercise Programming, Nutrition Guidance, Client Assessment, Motivation, CPR"],
      ["Hair Stylist / Barber", "Cutting, Coloring, Consultation, Sanitation, Client Retention"],
      ["Massage Therapist", "Therapeutic Massage, Treatment Planning, Anatomy, Client Intake"],
      ["Nanny / Childcare Provider", "Child Safety, Meal Preparation, Educational Activities, First Aid"],
      ["Home Health Aide / Caregiver", "Personal Care, Medication Reminders, Companionship, Mobility Assistance"],
      ["Esthetician", "Skincare, Facials, Waxing, Product Knowledge, Sanitation"],
      ["Pet Groomer / Animal Care", "Grooming, Animal Handling, Kennel Care, Safety"],
      ["Janitor / Custodian", "Cleaning Procedures, Equipment Use, Safety Data Sheets, Scheduling"],
    ]
  ),
  group(
    "Agriculture & Environment",
    "Crop Management, Equipment Operation, Sustainability, Safety Compliance, Soil Science, Record Keeping, Resource Management, Environmental Regulations, Field Work, Irrigation, Data Collection, Teamwork, Physical Stamina, Pest Management",
    [
      ["Farm Manager", "Crop Planning, Budgeting, Livestock Management, Equipment, Labor Supervision"],
      ["Agronomist", "Soil Analysis, Crop Nutrition, Precision Agriculture, Yield Optimization"],
      ["Greenhouse / Irrigation Technician", "Irrigation Systems, Climate Control, Plant Health, Maintenance"],
      ["Forestry Technician", "Forest Inventory, Timber Cruising, Fire Prevention, GPS"],
      ["Landscaper / Groundskeeper", "Landscape Design, Lawn Care, Irrigation, Equipment Maintenance"],
      ["Wildlife / Conservation Officer", "Habitat Management, Field Surveys, Enforcement, Reporting"],
    ]
  ),
  group(
    "Executive & Leadership",
    "Strategic Planning, P&L Management, Team Leadership, Stakeholder Management, Change Management, Budgeting, Organizational Development, Executive Communication, Decision Making, Mergers & Acquisitions, Board Reporting, Performance Management, Vision Setting, Negotiation, Business Growth",
    [
      ["Chief Executive Officer (CEO)", "Corporate Strategy, Board Relations, Fundraising, Culture Building"],
      ["Chief Operating Officer (COO)", "Operational Excellence, Scaling, Cross-Functional Leadership"],
      ["Chief Financial Officer (CFO)", "Financial Strategy, Capital Markets, Investor Relations, Treasury"],
      ["Chief Technology Officer (CTO)", "Technology Strategy, Engineering Leadership, Architecture, Security"],
      ["General Manager", "Business Unit Leadership, P&L, Operations, Customer Relationships"],
      ["Director of Operations", "Process Optimization, Budgeting, Multi-Site Management"],
      ["Vice President", "Department Leadership, Strategy Execution, Executive Reporting"],
      ["Management Consultant", "Problem Structuring, Client Advisory, Market Analysis, Presentations"],
      ["Entrepreneur / Founder", "Business Planning, Fundraising, Product Launch, Hiring, Bootstrapping"],
    ]
  ),
];

export const OTHER_GROUP_ID = "other";

const ROLE_BY_ID = new Map<string, { group: RoleGroup; role: RoleDef }>();
for (const g of ROLE_GROUPS) for (const r of g.roles) ROLE_BY_ID.set(r.id, { group: g, role: r });

export function findRole(roleId: string): { group: RoleGroup; role: RoleDef } | undefined {
  return ROLE_BY_ID.get(roleId);
}

export function totalRoleCount(): number {
  return ROLE_GROUPS.reduce((n, g) => n + g.roles.length, 0);
}

/** Role keywords first (most specific), then the group's, de-duplicated case-insensitively. */
export function keywordsForSelection(sel: RoleSelection | null | undefined): string[] {
  if (!sel) return [];
  const hit = findRole(sel.roleId);
  const group = hit?.group ?? ROLE_GROUPS.find((g) => g.id === sel.groupId);
  const merged = [...(hit?.role.keywords ?? []), ...(group?.keywords ?? [])];
  const seen = new Set<string>();
  return merged.filter((k) => {
    const key = k.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Every keyword in the dataset — used to recognise hard skills in a job description. */
export function allKeywords(): string[] {
  const seen = new Set<string>();
  for (const g of ROLE_GROUPS) {
    for (const k of g.keywords) seen.add(k);
    for (const r of g.roles) for (const k of r.keywords) seen.add(k);
  }
  return Array.from(seen);
}
