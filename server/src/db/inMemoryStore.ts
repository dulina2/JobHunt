import type {
  ApplicationEvent,
  ApplicationItem,
  ApplicationResumeDownload,
  ApplicationStatus,
  SavedJobItem,
} from '../types/applications.js';
import type { RefreshTokenRecord, UserRecord } from '../repositories/auth.repository.js';
import type {
  Company,
  ExperienceLevel,
  Job,
  JobMapPin,
  JobSearchResult,
  JobStatus,
  JobSuggestion,
  JobType,
  PaginatedResult,
  Skill,
  WorkMode,
} from '../types/jobs.js';
import type { JobMapPinsQuery, JobSearchQuery } from '../validators/job.validator.js';
import { computeDistanceKm } from '../search/jobIndex.js';

// Pre-hashed Argon2id for 'Password123!'
const DEV_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$vjY68CZb72qUH8maEIpj2w$l/NS2LJqRQXrP+8up8XXxqGJrjC0S9zWD0qGWtkKkhg';

export interface InMemAuditLog {
  id: number;
  userId: number | null;
  userEmail: string;
  action: string;
  entityType: string;
  entityId: number | null;
  details: string | null;
  ipAddress: string | null;
  createdAt: string;
}

const SEED_USERS_DATA = [
  { id: 1, email: 'admin@jobhunt.lk', fullName: 'Kasun Perera', role: 'admin' as const },
  { id: 2, email: 'hr@lankafintech.lk', fullName: 'Nadeesha Silva', role: 'employer' as const },
  { id: 3, email: 'talent@serendibcloud.lk', fullName: 'Tharindu Jayawardena', role: 'employer' as const },
  { id: 4, email: 'careers@kandyai.lk', fullName: 'Dilani Wickramasinghe', role: 'employer' as const },
  { id: 5, email: 'jobs@galledigital.lk', fullName: 'Roshan Fernando', role: 'employer' as const },
  { id: 6, email: 'people@ceylonhealthtech.lk', fullName: 'Amaya Senanayake', role: 'employer' as const },
  { id: 7, email: 'hiring@horizonremote.io', fullName: 'Liam De Alwis', role: 'employer' as const },
  { id: 8, email: 'seeker1@jobhunt.lk', fullName: 'Dulina Hansaja', role: 'seeker' as const },
  { id: 9, email: 'seeker2@jobhunt.lk', fullName: 'Kavindi Rajapaksa', role: 'seeker' as const },
  { id: 10, email: 'seeker3@jobhunt.lk', fullName: 'Shehan Bandara', role: 'seeker' as const },
  { id: 11, email: 'seeker4@jobhunt.lk', fullName: 'Malithi Gunasekara', role: 'seeker' as const },
];

const SEED_COMPANIES_DATA = [
  {
    id: 1,
    ownerUserId: 2,
    name: 'LankaFinTech Labs',
    slug: 'lankafintech-labs',
    description: 'Building real-time payment rails, digital wallets, and merchant compliance systems across South Asia.',
    industry: 'Financial Technology',
    websiteUrl: 'https://lankafintech.example.lk',
    headquartersCity: 'Colombo',
    headquartersCountry: 'Sri Lanka',
    isVerified: true,
  },
  {
    id: 2,
    ownerUserId: 3,
    name: 'Serendib Cloud Systems',
    slug: 'serendib-cloud-systems',
    description: 'Enterprise SaaS, observability tooling, and distributed cloud infrastructure engineered in Colombo.',
    industry: 'Cloud & SaaS',
    websiteUrl: 'https://serendibcloud.example.lk',
    headquartersCity: 'Colombo',
    headquartersCountry: 'Sri Lanka',
    isVerified: true,
  },
  {
    id: 3,
    ownerUserId: 4,
    name: 'Kandy AI & Robotics',
    slug: 'kandy-ai-robotics',
    description: 'Applied machine learning, computer vision, and smart agritech automation based in Kandy.',
    industry: 'Artificial Intelligence',
    websiteUrl: 'https://kandyai.example.lk',
    headquartersCity: 'Kandy',
    headquartersCountry: 'Sri Lanka',
    isVerified: true,
  },
  {
    id: 4,
    ownerUserId: 5,
    name: 'Galle Digital Commerce',
    slug: 'galle-digital-commerce',
    description: 'High-conversion e-commerce storefronts, logistics platforms, and coastal design studios.',
    industry: 'E-Commerce',
    websiteUrl: 'https://galledigital.example.lk',
    headquartersCity: 'Galle',
    headquartersCountry: 'Sri Lanka',
    isVerified: true,
  },
  {
    id: 5,
    ownerUserId: 6,
    name: 'Ceylon HealthTech',
    slug: 'ceylon-healthtech',
    description: 'Telemedicine, diagnostic workflow software, and electronic health record platforms.',
    industry: 'Healthcare Technology',
    websiteUrl: 'https://ceylonhealthtech.example.lk',
    headquartersCity: 'Colombo',
    headquartersCountry: 'Sri Lanka',
    isVerified: true,
  },
  {
    id: 6,
    ownerUserId: 7,
    name: 'Horizon Remote Global',
    slug: 'horizon-remote-global',
    description: 'Remote-first distributed product engineering consultancy partnering with global startups.',
    industry: 'Software Engineering',
    websiteUrl: 'https://horizonremote.example.io',
    headquartersCity: 'Remote',
    headquartersCountry: 'Global',
    isVerified: true,
  },
];

const SEED_SKILLS_DATA: Skill[] = [
  { id: 1, name: 'TypeScript', slug: 'typescript' },
  { id: 2, name: 'Vue.js', slug: 'vuejs' },
  { id: 3, name: 'Node.js', slug: 'nodejs' },
  { id: 4, name: 'MySQL', slug: 'mysql' },
  { id: 5, name: 'Elasticsearch', slug: 'elasticsearch' },
  { id: 6, name: 'Docker', slug: 'docker' },
  { id: 7, name: 'Python', slug: 'python' },
  { id: 8, name: 'Java', slug: 'java' },
  { id: 9, name: 'Spring Boot', slug: 'spring-boot' },
  { id: 10, name: 'AWS', slug: 'aws' },
  { id: 11, name: 'Kubernetes', slug: 'kubernetes' },
  { id: 12, name: 'Tailwind CSS', slug: 'tailwind-css' },
  { id: 13, name: 'React', slug: 'react' },
  { id: 14, name: 'PostgreSQL', slug: 'postgresql' },
  { id: 15, name: 'GraphQL', slug: 'graphql' },
  { id: 16, name: 'Go', slug: 'go' },
  { id: 17, name: 'Flutter', slug: 'flutter' },
  { id: 18, name: 'QA Automation', slug: 'qa-automation' },
  { id: 19, name: 'Figma', slug: 'figma' },
  { id: 20, name: 'Data Engineering', slug: 'data-engineering' },
  { id: 21, name: 'Cybersecurity', slug: 'cybersecurity' },
  { id: 22, name: 'DevOps', slug: 'devops' },
  { id: 23, name: 'Product Management', slug: 'product-management' },
  { id: 24, name: 'Technical Writing', slug: 'technical-writing' },
];

const LOCATIONS_DATA = [
  { address: 'World Trade Center, West Tower, Colombo 01', city: 'Colombo', country: 'Sri Lanka', lat: 6.932456, lng: 79.843712, workMode: 'hybrid' as const },
  { address: 'Galle Road, Kollupitiya, Colombo 03', city: 'Colombo', country: 'Sri Lanka', lat: 6.910214, lng: 79.849821, workMode: 'onsite' as const },
  { address: 'Duplication Road, Bambalapitiya, Colombo 04', city: 'Colombo', country: 'Sri Lanka', lat: 6.891904, lng: 79.855743, workMode: 'hybrid' as const },
  { address: 'Orion City IT Park, Dematagoda, Colombo 09', city: 'Colombo', country: 'Sri Lanka', lat: 6.936912, lng: 79.878122, workMode: 'hybrid' as const },
  { address: 'Trace Expert City, Maradana, Colombo 10', city: 'Colombo', country: 'Sri Lanka', lat: 6.929315, lng: 79.863421, workMode: 'onsite' as const },
  { address: 'Nawala Road, Rajagiriya', city: 'Rajagiriya', country: 'Sri Lanka', lat: 6.906112, lng: 79.892341, workMode: 'hybrid' as const },
  { address: 'New Kandy Road, Malabe', city: 'Malabe', country: 'Sri Lanka', lat: 6.904182, lng: 79.954721, workMode: 'onsite' as const },
  { address: 'Station Road, Dehiwala', city: 'Dehiwala', country: 'Sri Lanka', lat: 6.851245, lng: 79.865412, workMode: 'hybrid' as const },
  { address: 'Peradeniya Road, Kandy', city: 'Kandy', country: 'Sri Lanka', lat: 7.283312, lng: 80.625114, workMode: 'hybrid' as const },
  { address: 'Dalada Veediya, Kandy City Centre', city: 'Kandy', country: 'Sri Lanka', lat: 7.293572, lng: 80.635012, workMode: 'onsite' as const },
  { address: 'Church Street, Galle Fort, Galle', city: 'Galle', country: 'Sri Lanka', lat: 6.026781, lng: 80.217542, workMode: 'hybrid' as const },
  { address: 'Main Street, Negombo', city: 'Negombo', country: 'Sri Lanka', lat: 7.208321, lng: 79.835814, workMode: 'onsite' as const },
  { address: 'Colombo Road, Kurunegala', city: 'Kurunegala', country: 'Sri Lanka', lat: 7.481761, lng: 80.360882, workMode: 'hybrid' as const },
  { address: 'Anagarika Dharmapala Mawatha, Matara', city: 'Matara', country: 'Sri Lanka', lat: 5.948512, lng: 80.535281, workMode: 'onsite' as const },
  { address: 'Hospital Road, Jaffna', city: 'Jaffna', country: 'Sri Lanka', lat: 9.664182, lng: 80.015742, workMode: 'hybrid' as const },
  { address: 'Remote — Sri Lanka (GMT+5:30)', city: 'Remote (Sri Lanka)', country: 'Sri Lanka', lat: 6.927079, lng: 79.861244, workMode: 'remote' as const },
  { address: 'Remote — APAC Timezone', city: 'Remote (APAC)', country: 'Singapore', lat: 1.352083, lng: 103.819836, workMode: 'remote' as const },
  { address: 'Remote — Worldwide', city: 'Remote (Global)', country: 'Global', lat: 51.507218, lng: -0.127586, workMode: 'remote' as const },
];

const JOB_TEMPLATES_DATA = [
  { title: 'Senior Full-Stack Engineer (Vue 3 & Node.js)', jobType: 'full_time' as const, experienceLevel: 'senior' as const, salaryMinLkr: 480000, salaryMaxLkr: 680000, skills: ['TypeScript', 'Vue.js', 'Node.js', 'MySQL', 'Docker'], summary: 'Lead end-to-end delivery of customer-facing web applications using Vue 3 Composition API, TypeScript, Express REST APIs, and MySQL 8.' },
  { title: 'Backend Software Engineer (Node.js & MySQL)', jobType: 'full_time' as const, experienceLevel: 'mid' as const, salaryMinLkr: 320000, salaryMaxLkr: 460000, skills: ['TypeScript', 'Node.js', 'MySQL', 'Docker'], summary: 'Design parameterized relational queries, transactional workflows, and high-throughput REST endpoints for mission-critical services.' },
  { title: 'Frontend Engineer (Vue 3 & Tailwind CSS)', jobType: 'full_time' as const, experienceLevel: 'mid' as const, salaryMinLkr: 280000, salaryMaxLkr: 420000, skills: ['Vue.js', 'TypeScript', 'Tailwind CSS', 'Figma'], summary: 'Build accessible, responsive interfaces with Pinia state management, clean component architecture, and WCAG AA compliance.' },
  { title: 'Search & Data Platform Engineer (Elasticsearch)', jobType: 'full_time' as const, experienceLevel: 'senior' as const, salaryMinLkr: 520000, salaryMaxLkr: 740000, skills: ['Elasticsearch', 'Node.js', 'MySQL', 'Docker', 'AWS'], summary: 'Architect Elasticsearch 8 index mappings, geo-distance filtering, relevance tuning, and reliable database-to-search sync pipelines.' },
  { title: 'DevOps & Cloud Infrastructure Engineer', jobType: 'full_time' as const, experienceLevel: 'senior' as const, salaryMinLkr: 490000, salaryMaxLkr: 700000, skills: ['AWS', 'Kubernetes', 'Docker', 'DevOps', 'Cybersecurity'], summary: 'Manage containerized production clusters, zero-downtime deployments, least-privilege IAM policies, and automated observability.' },
  { title: 'Junior Software Engineer (Web Platform)', jobType: 'full_time' as const, experienceLevel: 'entry' as const, salaryMinLkr: 150000, salaryMaxLkr: 230000, skills: ['TypeScript', 'Vue.js', 'Node.js', 'MySQL'], summary: 'Collaborate with senior mentors to ship UI features, write integration tests, and maintain clean REST API services.' },
  { title: 'Software Engineering Intern (Full Stack)', jobType: 'internship' as const, experienceLevel: 'entry' as const, salaryMinLkr: 65000, salaryMaxLkr: 95000, skills: ['TypeScript', 'React', 'Node.js', 'Docker'], summary: 'Six-month structured internship for undergraduate computing students covering Git workflows, testing, SQL, and modern frontend stacks.' },
  { title: 'Java & Spring Boot Microservices Developer', jobType: 'full_time' as const, experienceLevel: 'mid' as const, salaryMinLkr: 350000, salaryMaxLkr: 510000, skills: ['Java', 'Spring Boot', 'PostgreSQL', 'Docker', 'Kubernetes'], summary: 'Develop resilient payment and ledger microservices with strict idempotency, schema migrations, and automated test coverage.' },
  { title: 'QA Automation Engineer', jobType: 'full_time' as const, experienceLevel: 'mid' as const, salaryMinLkr: 240000, salaryMaxLkr: 360000, skills: ['QA Automation', 'TypeScript', 'Docker', 'PostgreSQL'], summary: 'Build end-to-end regression suites, API contract tests, and CI quality gates across web and mobile releases.' },
  { title: 'Mobile App Developer (Flutter)', jobType: 'full_time' as const, experienceLevel: 'mid' as const, salaryMinLkr: 290000, salaryMaxLkr: 440000, skills: ['Flutter', 'TypeScript', 'GraphQL', 'Figma'], summary: 'Craft cross-platform iOS and Android applications with smooth offline-first caching and biometric authentication.' },
  { title: 'Application Security Engineer', jobType: 'full_time' as const, experienceLevel: 'senior' as const, salaryMinLkr: 550000, salaryMaxLkr: 780000, skills: ['Cybersecurity', 'Node.js', 'Docker', 'AWS'], summary: 'Perform threat modeling, OWASP Top 10 audits, OAuth/OIDC security reviews, and CI/CD dependency scanning.' },
  { title: 'Machine Learning & Python Engineer', jobType: 'full_time' as const, experienceLevel: 'mid' as const, salaryMinLkr: 380000, salaryMaxLkr: 540000, skills: ['Python', 'Data Engineering', 'Docker', 'AWS'], summary: 'Productionize ranking, document extraction, and forecasting models with reproducible training pipelines.' },
  { title: 'UI/UX Product Designer', jobType: 'full_time' as const, experienceLevel: 'mid' as const, salaryMinLkr: 260000, salaryMaxLkr: 390000, skills: ['Figma', 'Tailwind CSS', 'Product Management'], summary: 'Own user research, design systems, accessible interaction flows, and responsive web prototypes.' },
  { title: 'Technical Lead — Distributed Systems', jobType: 'full_time' as const, experienceLevel: 'lead' as const, salaryMinLkr: 700000, salaryMaxLkr: 950000, skills: ['Go', 'Kubernetes', 'PostgreSQL', 'Elasticsearch', 'AWS'], summary: 'Guide architecture reviews, mentor engineering squads, and scale high-availability APIs across multi-region clusters.' },
  { title: 'Technical Product Manager', jobType: 'full_time' as const, experienceLevel: 'senior' as const, salaryMinLkr: 480000, salaryMaxLkr: 690000, skills: ['Product Management', 'Figma', 'Data Engineering'], summary: 'Translate customer discovery into prioritized roadmaps, crisp specifications, and measurable product outcomes.' },
  { title: 'Part-Time Technical Writer (API & SDK Docs)', jobType: 'part_time' as const, experienceLevel: 'mid' as const, salaryMinLkr: 140000, salaryMaxLkr: 210000, skills: ['Technical Writing', 'TypeScript', 'GraphQL'], summary: 'Author clear OpenAPI guides, developer onboarding tutorials, and security architecture documentation.' },
  { title: 'Contract Go Systems Developer', jobType: 'contract' as const, experienceLevel: 'senior' as const, salaryMinLkr: 540000, salaryMaxLkr: 760000, skills: ['Go', 'Docker', 'Kubernetes', 'MySQL'], summary: 'Six-month contract optimizing worker queues, telemetry ingestion, and low-latency webhook delivery.' },
  { title: 'Freelance Frontend Specialist (Vue & Maps)', jobType: 'freelance' as const, experienceLevel: 'mid' as const, salaryMinLkr: 250000, salaryMaxLkr: 380000, skills: ['Vue.js', 'TypeScript', 'Tailwind CSS'], summary: 'Deliver interactive geospatial dashboards, marker clustering views, and responsive mobile-first layouts.' },
];

export interface StoredApplication {
  id: number;
  jobId: number;
  userId: number;
  status: ApplicationStatus;
  coverLetter: string | null;
  resumeStorageKey: string | null;
  resumeOriginalName: string | null;
  resumeMimeType: string | null;
  resumeSizeBytes: number | null;
  seekerNotes: string | null;
  appliedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

class InMemoryStore {
  users = new Map<number, UserRecord>();
  usersByEmail = new Map<string, UserRecord>();
  usersByLinkedin = new Map<string, UserRecord>();
  refreshTokens = new Map<string, RefreshTokenRecord>();
  companies = new Map<number, Company>();
  skills = new Map<number, Skill>();
  skillsByName = new Map<string, Skill>();
  jobs = new Map<number, Job>();
  applications = new Map<number, StoredApplication>();
  applicationEvents: ApplicationEvent[] = [];
  savedJobs = new Set<string>(); // "userId:jobId"
  auditLogs: InMemAuditLog[] = [];

  private nextUserId = 12;
  private nextCompanyId = 7;
  private nextJobId = 57;
  private nextAppId = 7;
  private nextEventId = 7;
  private nextTokenId = 1;
  private nextAuditId = 1;

  constructor() {
    this.seed();
  }

  private seed() {
    const now = new Date();

    // 1. Users
    for (const u of SEED_USERS_DATA) {
      const record: UserRecord = {
        id: u.id,
        email: u.email,
        passwordHash: DEV_PASSWORD_HASH,
        fullName: u.fullName,
        role: u.role,
        avatarUrl: null,
        isActive: true,
        failedLoginAttempts: 0,
        lockedUntil: null,
        deletedAt: null,
        createdAt: now,
      };
      this.users.set(record.id, record);
      this.usersByEmail.set(record.email.toLowerCase(), record);
    }

    // 2. Skills
    for (const s of SEED_SKILLS_DATA) {
      this.skills.set(s.id, s);
      this.skillsByName.set(s.name.toLowerCase(), s);
    }

    // 3. Companies
    for (const c of SEED_COMPANIES_DATA) {
      const comp: Company = {
        id: c.id,
        ownerUserId: c.ownerUserId,
        name: c.name,
        slug: c.slug,
        description: c.description,
        industry: c.industry,
        websiteUrl: c.websiteUrl,
        logoUrl: null,
        headquartersCity: c.headquartersCity,
        headquartersCountry: c.headquartersCountry,
        isVerified: c.isVerified,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      this.companies.set(comp.id, comp);
    }

    // 4. Jobs
    for (let i = 0; i < 56; i++) {
      const compData = SEED_COMPANIES_DATA[i % SEED_COMPANIES_DATA.length];
      const template = JOB_TEMPLATES_DATA[i % JOB_TEMPLATES_DATA.length];
      const loc = compData.slug === 'horizon-remote-global' ? LOCATIONS_DATA[15 + (i % 3)] : LOCATIONS_DATA[i % 16];
      const isUsd = loc.country !== 'Sri Lanka';
      const salaryMin = isUsd ? Math.round(template.salaryMinLkr / 300) : template.salaryMinLkr;
      const salaryMax = isUsd ? Math.round(template.salaryMaxLkr / 300) : template.salaryMaxLkr;
      const currency = isUsd ? 'USD' : 'LKR';
      const status = i >= 52 ? 'closed' : 'open';
      const daysAgo = i % 30;
      const postedAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
      const expiresAt = new Date(postedAt.getTime() + 45 * 24 * 60 * 60 * 1000);
      const jitterLat = Number((loc.lat + ((i % 7) - 3) * 0.0012).toFixed(6));
      const jitterLng = Number((loc.lng + ((i % 5) - 2) * 0.0012).toFixed(6));

      const jobSkills = template.skills
        .map((s) => this.skillsByName.get(s.toLowerCase()))
        .filter((s): s is Skill => Boolean(s));

      const jobId = i + 1;
      const job: Job = {
        id: jobId,
        companyId: compData.id,
        postedByUserId: compData.ownerUserId,
        title: template.title,
        slug: `${compData.slug}-${template.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${jobId}`,
        description: `<p><strong>${compData.name}</strong> is hiring a <strong>${template.title}</strong>.</p><p>${template.summary}</p><p>Key requirements: ${template.skills.join(', ')}.</p>`,
        jobType: template.jobType,
        workMode: loc.workMode,
        experienceLevel: template.experienceLevel,
        salaryMin,
        salaryMax,
        salaryCurrency: currency,
        locationAddress: loc.address,
        city: loc.city,
        country: loc.country,
        latitude: jitterLat,
        longitude: jitterLng,
        status,
        postedAt: postedAt.toISOString(),
        expiresAt: expiresAt.toISOString(),
        createdAt: postedAt.toISOString(),
        updatedAt: postedAt.toISOString(),
        company: {
          id: compData.id,
          name: compData.name,
          slug: compData.slug,
          logoUrl: null,
          isVerified: compData.isVerified,
        },
        skills: jobSkills,
      };
      this.jobs.set(jobId, job);
    }

    // 5. Applications & Saved Jobs
    this.savedJobs.add('8:1');
    this.savedJobs.add('8:2');
    this.savedJobs.add('8:3');
    this.savedJobs.add('8:4');

    const sampleApps: Array<{
      id: number;
      jobId: number;
      userId: number;
      status: ApplicationStatus;
      notes: string;
    }> = [
      { id: 1, jobId: 1, userId: 8, status: 'interview', notes: 'Technical interview scheduled for Thursday at 10:00 AM IST.' },
      { id: 2, jobId: 2, userId: 8, status: 'applied', notes: 'Submitted tailored backend portfolio and GitHub links.' },
      { id: 3, jobId: 3, userId: 8, status: 'saved', notes: 'Prepare Vue 3 Pinia case study before applying.' },
      { id: 4, jobId: 4, userId: 8, status: 'offer', notes: 'Received formal compensation breakdown to review.' },
      { id: 5, jobId: 5, userId: 8, status: 'rejected', notes: 'Role required 5+ years Kubernetes production experience.' },
      { id: 6, jobId: 1, userId: 9, status: 'applied', notes: 'Applied via JobHunt profile.' },
    ];

    for (const a of sampleApps) {
      const app: StoredApplication = {
        id: a.id,
        jobId: a.jobId,
        userId: a.userId,
        status: a.status,
        coverLetter: 'Excited to bring production TypeScript, Vue 3, and SQL engineering experience to your team.',
        resumeStorageKey: null,
        resumeOriginalName: null,
        resumeMimeType: null,
        resumeSizeBytes: null,
        seekerNotes: a.notes,
        appliedAt: a.status === 'saved' ? null : now.toISOString(),
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      this.applications.set(app.id, app);
      this.applicationEvents.push({
        id: a.id,
        applicationId: a.id,
        actorUserId: a.userId,
        actorName: this.users.get(a.userId)?.fullName ?? 'Seeker',
        fromStatus: null,
        toStatus: a.status,
        note: a.notes,
        createdAt: now.toISOString(),
      });
    }

    // 6. Audit logs
    this.auditLogs.push({
      id: this.nextAuditId++,
      userId: 1,
      userEmail: 'admin@jobhunt.lk',
      action: 'SYSTEM_BOOT',
      entityType: 'system',
      entityId: null,
      details: 'JobHunt in-memory sandbox initialized with 56 open jobs and 11 demo accounts',
      ipAddress: '127.0.0.1',
      createdAt: now.toISOString(),
    });
  }

  // --- Auth Repository Methods ---
  findUserByEmail(email: string): UserRecord | null {
    return this.usersByEmail.get(email.toLowerCase().trim()) ?? null;
  }

  findUserById(id: number): UserRecord | null {
    return this.users.get(id) ?? null;
  }

  findUserByLinkedinId(linkedinId: string): UserRecord | null {
    return this.usersByLinkedin.get(linkedinId) ?? null;
  }

  createUser(params: {
    email: string;
    passwordHash: string | null;
    fullName: string;
    role: 'seeker' | 'employer';
    linkedinId?: string | null;
    avatarUrl?: string | null;
  }): UserRecord {
    const id = this.nextUserId++;
    const user: UserRecord = {
      id,
      email: params.email.toLowerCase().trim(),
      passwordHash: params.passwordHash,
      fullName: params.fullName,
      role: params.role,
      avatarUrl: params.avatarUrl ?? null,
      isActive: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      deletedAt: null,
      createdAt: new Date(),
    };
    this.users.set(id, user);
    this.usersByEmail.set(user.email, user);
    if (params.linkedinId) {
      this.usersByLinkedin.set(params.linkedinId, user);
    }
    return user;
  }

  updateUserLinkedInId(userId: number, linkedinId: string, avatarUrl?: string | null): void {
    const user = this.users.get(userId);
    if (user) {
      if (avatarUrl) user.avatarUrl = avatarUrl;
      this.usersByLinkedin.set(linkedinId, user);
    }
  }

  recordFailedLogin(userId: number, maxAttempts: number, lockMinutes: number): void {
    const user = this.users.get(userId);
    if (!user) return;
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= maxAttempts) {
      user.lockedUntil = new Date(Date.now() + lockMinutes * 60 * 1000);
    }
  }

  resetFailedLogins(userId: number): void {
    const user = this.users.get(userId);
    if (user) {
      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
    }
  }

  insertRefreshToken(params: {
    userId: number;
    tokenHash: string;
    familyId: string;
    expiresAt: Date;
    ipAddress: string | null;
    userAgent: string | null;
  }): number {
    const id = this.nextTokenId++;
    const record: RefreshTokenRecord = {
      id,
      userId: params.userId,
      tokenHash: params.tokenHash,
      familyId: params.familyId,
      replacedByTokenId: null,
      expiresAt: params.expiresAt,
      revokedAt: null,
    };
    this.refreshTokens.set(params.tokenHash, record);
    return id;
  }

  findRefreshTokenByHash(tokenHash: string): RefreshTokenRecord | null {
    return this.refreshTokens.get(tokenHash) ?? null;
  }

  rotateRefreshToken(params: {
    oldTokenId: number;
    userId: number;
    newTokenHash: string;
    familyId: string;
    expiresAt: Date;
    ipAddress: string | null;
    userAgent: string | null;
  }): void {
    for (const token of this.refreshTokens.values()) {
      if (token.id === params.oldTokenId && token.revokedAt === null) {
        token.revokedAt = new Date();
      }
    }
    this.insertRefreshToken({
      userId: params.userId,
      tokenHash: params.newTokenHash,
      familyId: params.familyId,
      expiresAt: params.expiresAt,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
  }

  revokeTokenFamily(familyId: string): void {
    const now = new Date();
    for (const token of this.refreshTokens.values()) {
      if (token.familyId === familyId && token.revokedAt === null) {
        token.revokedAt = now;
      }
    }
  }

  revokeRefreshTokenByHash(tokenHash: string): void {
    const token = this.refreshTokens.get(tokenHash);
    if (token && token.revokedAt === null) {
      token.revokedAt = new Date();
    }
  }

  revokeAllUserRefreshTokens(userId: number): void {
    const now = new Date();
    for (const token of this.refreshTokens.values()) {
      if (token.userId === userId && token.revokedAt === null) {
        token.revokedAt = now;
      }
    }
  }

  // --- Jobs Repository Methods ---
  listPublicJobs(params: { page: number; limit: number; companyId?: number }): {
    items: Job[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  } {
    let list = Array.from(this.jobs.values()).filter((j) => j.status === 'open');
    if (params.companyId) {
      list = list.filter((j) => j.companyId === params.companyId);
    }
    const total = list.length;
    const start = (params.page - 1) * params.limit;
    return {
      items: list.slice(start, start + params.limit),
      pagination: {
        page: params.page,
        limit: params.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / params.limit)),
      },
    };
  }

  searchJobs(query: JobSearchQuery): JobSearchResult {
    let list = Array.from(this.jobs.values()).filter((j) => j.status === 'open');

    // Keyword
    if (query.q?.trim()) {
      const q = query.q.trim().toLowerCase();
      list = list.filter(
        (j) =>
          j.title.toLowerCase().includes(q) ||
          j.company.name.toLowerCase().includes(q) ||
          j.description.toLowerCase().includes(q) ||
          j.skills.some((s) => s.name.toLowerCase().includes(q)),
      );
    }

    // City
    if (query.city?.trim()) {
      const c = query.city.trim().toLowerCase();
      list = list.filter((j) => j.city.toLowerCase().includes(c));
    }

    // Lat / Lng Radius
    if (query.lat !== undefined && query.lng !== undefined && query.radiusKm !== undefined) {
      const maxDist = query.radiusKm;
      list = list.filter((j) => {
        if (j.latitude === null || j.longitude === null) return false;
        const d = computeDistanceKm(query.lat!, query.lng!, j.latitude, j.longitude);
        return d !== null && d <= maxDist;
      });
    }

    // Work Mode
    if (query.workMode && query.workMode.length > 0) {
      const modes = new Set(query.workMode);
      list = list.filter((j) => modes.has(j.workMode));
    }

    // Job Type
    if (query.jobType && query.jobType.length > 0) {
      const types = new Set(query.jobType);
      list = list.filter((j) => types.has(j.jobType));
    }

    // Experience Level
    if (query.experienceLevel && query.experienceLevel.length > 0) {
      const exps = new Set(query.experienceLevel);
      list = list.filter((j) => exps.has(j.experienceLevel));
    }

    // Skills
    if (query.skills && query.skills.length > 0) {
      const required = new Set(query.skills.map((s) => s.toLowerCase()));
      list = list.filter((j) => j.skills.some((s) => required.has(s.slug) || required.has(s.name.toLowerCase())));
    }

    // Salary Min
    if (query.salaryMin !== undefined) {
      const min = query.salaryMin;
      list = list.filter((j) => (j.salaryMax ?? j.salaryMin ?? 0) >= min);
    }

    // Posted Within
    if (query.postedWithin) {
      const days = query.postedWithin === '24h' ? 1 : query.postedWithin === '7d' ? 7 : 30;
      const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
      list = list.filter((j) => new Date(j.postedAt).getTime() >= cutoff);
    }

    // Sort
    if (query.sort === 'salary_desc') {
      list.sort((a, b) => (b.salaryMax ?? b.salaryMin ?? 0) - (a.salaryMax ?? a.salaryMin ?? 0));
    } else {
      list.sort((a, b) => new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime());
    }

    // Facet counts
    const jobTypesMap = new Map<string, number>();
    const workModesMap = new Map<string, number>();
    const expMap = new Map<string, number>();
    const skillMap = new Map<string, { label: string; count: number }>();

    for (const j of list) {
      jobTypesMap.set(j.jobType, (jobTypesMap.get(j.jobType) ?? 0) + 1);
      workModesMap.set(j.workMode, (workModesMap.get(j.workMode) ?? 0) + 1);
      expMap.set(j.experienceLevel, (expMap.get(j.experienceLevel) ?? 0) + 1);
      for (const s of j.skills) {
        const cur = skillMap.get(s.slug) ?? { label: s.name, count: 0 };
        cur.count += 1;
        skillMap.set(s.slug, cur);
      }
    }

    const total = list.length;
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
    const start = (page - 1) * limit;

    const items = list.slice(start, start + limit).map((j) => {
      let distanceKm: number | null = null;
      if (query.lat !== undefined && query.lng !== undefined && j.latitude !== null && j.longitude !== null) {
        const d = computeDistanceKm(query.lat, query.lng, j.latitude, j.longitude);
        distanceKm = d !== null ? Number(d.toFixed(1)) : null;
      }
      return { ...j, distanceKm };
    });

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      facets: {
        jobTypes: Array.from(jobTypesMap.entries()).map(([value, count]) => ({ value, count })),
        workModes: Array.from(workModesMap.entries()).map(([value, count]) => ({ value, count })),
        experienceLevels: Array.from(expMap.entries()).map(([value, count]) => ({ value, count })),
        skills: Array.from(skillMap.entries()).map(([value, info]) => ({
          value,
          label: info.label,
          count: info.count,
        })),
      },
    };
  }

  suggestJobs(prefix: string, limit: number): JobSuggestion[] {
    const p = prefix.trim().toLowerCase();
    if (!p) return [];
    const suggestions: JobSuggestion[] = [];

    // Titles
    for (const j of this.jobs.values()) {
      if (j.title.toLowerCase().includes(p) && !suggestions.some((s) => s.text === j.title)) {
        suggestions.push({ text: j.title, kind: 'title' });
      }
      if (suggestions.length >= limit) return suggestions;
    }

    // Skills
    for (const s of this.skills.values()) {
      if (s.name.toLowerCase().includes(p) && !suggestions.some((item) => item.text === s.name)) {
        suggestions.push({ text: s.name, kind: 'skill' });
      }
      if (suggestions.length >= limit) return suggestions;
    }

    // Companies
    for (const c of this.companies.values()) {
      if (c.name.toLowerCase().includes(p) && !suggestions.some((item) => item.text === c.name)) {
        suggestions.push({ text: c.name, kind: 'company' });
      }
      if (suggestions.length >= limit) return suggestions;
    }

    return suggestions.slice(0, limit);
  }

  searchMapPins(query: JobMapPinsQuery): JobMapPin[] {
    let list = Array.from(this.jobs.values()).filter(
      (j) => j.status === 'open' && j.latitude !== null && j.longitude !== null,
    );

    if (query.city?.trim()) {
      const c = query.city.trim().toLowerCase();
      list = list.filter((j) => j.city.toLowerCase().includes(c));
    }

    if (query.lat !== undefined && query.lng !== undefined && query.radiusKm !== undefined) {
      const maxDist = query.radiusKm;
      list = list.filter((j) => {
        const d = computeDistanceKm(query.lat!, query.lng!, j.latitude!, j.longitude!);
        return d !== null && d <= maxDist;
      });
    }

    return list.slice(0, 200).map((j) => {
      let distanceKm: number | null = null;
      if (query.lat !== undefined && query.lng !== undefined && j.latitude !== null && j.longitude !== null) {
        const d = computeDistanceKm(query.lat, query.lng, j.latitude, j.longitude);
        distanceKm = d !== null ? Number(d.toFixed(1)) : null;
      }
      return {
        id: j.id,
        title: j.title,
        companyName: j.company.name,
        isVerified: j.company.isVerified,
        jobType: j.jobType,
        workMode: j.workMode,
        experienceLevel: j.experienceLevel,
        salaryMin: j.salaryMin,
        salaryMax: j.salaryMax,
        salaryCurrency: j.salaryCurrency,
        city: j.city,
        country: j.country,
        latitude: j.latitude!,
        longitude: j.longitude!,
        distanceKm,
        postedAt: j.postedAt,
        skills: j.skills.map((s) => s.name),
      };
    });
  }

  findJobById(id: number): Job | null {
    return this.jobs.get(id) ?? null;
  }

  findSimilarJobs(jobId: number, limit: number): Job[] {
    const job = this.jobs.get(jobId);
    if (!job) return [];
    const jobSkills = new Set(job.skills.map((s) => s.slug));
    const others = Array.from(this.jobs.values()).filter((j) => j.id !== jobId && j.status === 'open');
    others.sort((a, b) => {
      const aOverlap = a.skills.filter((s) => jobSkills.has(s.slug)).length;
      const bOverlap = b.skills.filter((s) => jobSkills.has(s.slug)).length;
      return bOverlap - aOverlap;
    });
    return others.slice(0, limit);
  }

  listSkills(): Skill[] {
    return Array.from(this.skills.values());
  }

  listJobsByEmployerUser(
    userId: number,
    page: number,
    limit: number,
  ): PaginatedResult<Job> {
    const employerCompanies = new Set(
      Array.from(this.companies.values())
        .filter((c) => c.ownerUserId === userId)
        .map((c) => c.id),
    );
    const list = Array.from(this.jobs.values()).filter(
      (j) => employerCompanies.has(j.companyId) && j.status !== 'removed',
    );
    const safeLimit = Math.max(1, Math.min(50, Math.trunc(limit)));
    const safePage = Math.max(1, Math.trunc(page));
    const offset = (safePage - 1) * safeLimit;
    return {
      items: list.slice(offset, offset + safeLimit),
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: list.length,
        totalPages: Math.max(1, Math.ceil(list.length / safeLimit)),
      },
    };
  }

  createJob(params: {
    companyId: number;
    postedByUserId: number;
    title: string;
    slug: string;
    description: string;
    jobType: JobType;
    workMode: WorkMode;
    experienceLevel: ExperienceLevel;
    salaryMin?: number | null;
    salaryMax?: number | null;
    salaryCurrency?: string;
    locationAddress: string;
    city: string;
    country: string;
    latitude?: number | null;
    longitude?: number | null;
    status: JobStatus;
    expiresAt?: Date | null;
    skills: string[];
  }): Job {
    const company = this.companies.get(params.companyId) ?? {
      id: params.companyId,
      ownerUserId: params.postedByUserId,
      name: 'Company',
      slug: 'company',
      description: null,
      industry: null,
      websiteUrl: null,
      logoUrl: null,
      headquartersCity: 'Colombo',
      headquartersCountry: 'Sri Lanka',
      isVerified: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const now = new Date().toISOString();
    const id = this.nextJobId++;
    const jobSkills: Skill[] = params.skills.map((name, idx) => {
      const existing = this.skillsByName.get(name.toLowerCase());
      if (existing) return existing;
      return {
        id: 100 + idx,
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      };
    });
    const job: Job = {
      id,
      companyId: params.companyId,
      postedByUserId: params.postedByUserId,
      title: params.title,
      slug: params.slug,
      description: params.description,
      jobType: params.jobType,
      workMode: params.workMode,
      experienceLevel: params.experienceLevel,
      salaryMin: params.salaryMin ?? null,
      salaryMax: params.salaryMax ?? null,
      salaryCurrency: params.salaryCurrency ?? 'LKR',
      locationAddress: params.locationAddress,
      city: params.city,
      country: params.country,
      latitude: params.latitude ?? null,
      longitude: params.longitude ?? null,
      status: params.status,
      postedAt: now,
      expiresAt: params.expiresAt ? params.expiresAt.toISOString() : null,
      createdAt: now,
      updatedAt: now,
      company: {
        id: company.id,
        name: company.name,
        slug: company.slug,
        logoUrl: company.logoUrl,
        isVerified: company.isVerified,
      },
      skills: jobSkills,
    };
    this.jobs.set(id, job);
    return job;
  }

  updateJob(
    id: number,
    fields: Partial<{
      title: string;
      slug: string;
      description: string;
      jobType: JobType;
      workMode: WorkMode;
      experienceLevel: ExperienceLevel;
      salaryMin: number | null;
      salaryMax: number | null;
      salaryCurrency: string;
      locationAddress: string;
      city: string;
      country: string;
      latitude: number | null;
      longitude: number | null;
      status: JobStatus;
      expiresAt: Date | null;
    }>,
    skills?: string[],
  ): Job | null {
    const existing = this.jobs.get(id);
    if (!existing) return null;
    const updated: Job = {
      ...existing,
      ...fields,
      expiresAt:
        fields.expiresAt !== undefined
          ? fields.expiresAt
            ? fields.expiresAt.toISOString()
            : null
          : existing.expiresAt,
      skills: skills
        ? skills.map((name, idx) => ({
            id: 100 + idx,
            name,
            slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          }))
        : existing.skills,
      updatedAt: new Date().toISOString(),
    };
    this.jobs.set(id, updated);
    return updated;
  }

  deleteJob(id: number): boolean {
    return this.jobs.delete(id);
  }

  listJobsForIndex(limit: number, offset: number): Job[] {
    return Array.from(this.jobs.values()).slice(offset, offset + limit);
  }

  listJobIdsByCompany(companyId: number): number[] {
    return Array.from(this.jobs.values())
      .filter((j) => j.companyId === companyId)
      .map((j) => j.id);
  }

  // --- Company Repository Methods ---
  findCompanyById(id: number): Company | null {
    return this.companies.get(id) ?? null;
  }

  findCompanyBySlug(slug: string): Company | null {
    for (const c of this.companies.values()) {
      if (c.slug === slug) return c;
    }
    return null;
  }

  listCompanies(page: number, limit: number): {
    items: Company[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  } {
    const all = Array.from(this.companies.values());
    const start = (page - 1) * limit;
    return {
      items: all.slice(start, start + limit),
      pagination: {
        page,
        limit,
        total: all.length,
        totalPages: Math.max(1, Math.ceil(all.length / limit)),
      },
    };
  }

  // --- Company Repository Methods ---
  listCompaniesByOwner(ownerUserId: number): Company[] {
    return Array.from(this.companies.values()).filter((c) => c.ownerUserId === ownerUserId);
  }

  createCompany(params: {
    ownerUserId: number;
    name: string;
    slug: string;
    description: string | null;
    industry: string | null;
    websiteUrl: string | null;
    logoUrl: string | null;
    headquartersCity: string | null;
    headquartersCountry: string;
  }): Company {
    const now = new Date().toISOString();
    const company: Company = {
      id: this.nextCompanyId++,
      ownerUserId: params.ownerUserId,
      name: params.name,
      slug: params.slug,
      description: params.description,
      industry: params.industry,
      websiteUrl: params.websiteUrl,
      logoUrl: params.logoUrl,
      headquartersCity: params.headquartersCity,
      headquartersCountry: params.headquartersCountry,
      isVerified: false,
      createdAt: now,
      updatedAt: now,
    };
    this.companies.set(company.id, company);
    return company;
  }

  updateCompany(
    id: number,
    fields: Partial<{
      name: string;
      slug: string;
      description: string | null;
      industry: string | null;
      websiteUrl: string | null;
      logoUrl: string | null;
      headquartersCity: string | null;
      headquartersCountry: string;
    }>,
  ): Company | null {
    const existing = this.companies.get(id);
    if (!existing) return null;
    const updated: Company = {
      ...existing,
      ...fields,
      updatedAt: new Date().toISOString(),
    };
    this.companies.set(id, updated);
    return updated;
  }

  deleteCompany(id: number): boolean {
    return this.companies.delete(id);
  }

  // --- Application Repository Methods ---
  toApplicationItem(app: StoredApplication): ApplicationItem {
    const job = this.jobs.get(app.jobId);
    const events = this.applicationEvents.filter((e) => e.applicationId === app.id);
    return {
      id: app.id,
      jobId: app.jobId,
      userId: app.userId,
      status: app.status,
      coverLetter: app.coverLetter,
      hasResume: Boolean(app.resumeStorageKey),
      resumeOriginalName: app.resumeOriginalName,
      resumeMimeType: app.resumeMimeType,
      resumeSizeBytes: app.resumeSizeBytes,
      seekerNotes: app.seekerNotes,
      appliedAt: app.appliedAt,
      createdAt: app.createdAt,
      updatedAt: app.updatedAt,
      job: {
        id: job?.id ?? app.jobId,
        companyId: job?.company.id ?? 1,
        title: job?.title ?? 'Unknown Position',
        slug: job?.slug ?? '',
        jobType: job?.jobType ?? 'full_time',
        workMode: job?.workMode ?? 'remote',
        experienceLevel: job?.experienceLevel ?? 'mid',
        salaryMin: job?.salaryMin ?? null,
        salaryMax: job?.salaryMax ?? null,
        salaryCurrency: job?.salaryCurrency ?? 'LKR',
        city: job?.city ?? 'Colombo',
        country: job?.country ?? 'Sri Lanka',
        status: (job?.status ?? 'open') as 'open' | 'closed' | 'removed',
        postedAt: job?.postedAt ?? app.createdAt,
        company: {
          id: job?.company.id ?? 1,
          name: job?.company.name ?? 'Company',
          slug: job?.company.slug ?? 'company',
          logoUrl: job?.company.logoUrl ?? null,
          isVerified: job?.company.isVerified ?? false,
        },
      },
      events,
    };
  }

  listApplicationsByUser(userId: number): ApplicationItem[] {
    return Array.from(this.applications.values())
      .filter((a) => a.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((a) => this.toApplicationItem(a));
  }

  findApplicationById(id: number): ApplicationItem | null {
    const app = this.applications.get(id);
    return app ? this.toApplicationItem(app) : null;
  }

  findApplicationByUserAndJob(userId: number, jobId: number): ApplicationItem | null {
    for (const app of this.applications.values()) {
      if (app.userId === userId && app.jobId === jobId) {
        return this.toApplicationItem(app);
      }
    }
    return null;
  }

  findResumeByApplicationId(applicationId: number): ApplicationResumeDownload | null {
    const app = this.applications.get(applicationId);
    if (!app || !app.resumeStorageKey) return null;
    const job = this.jobs.get(app.jobId);
    return {
      applicationId: app.id,
      userId: app.userId,
      companyOwnerUserId: job?.postedByUserId ?? 2,
      storageKey: app.resumeStorageKey,
      originalName: app.resumeOriginalName || 'resume.pdf',
      mimeType: app.resumeMimeType || 'application/pdf',
    };
  }

  createApplicationWithEvent(params: {
    jobId: number;
    userId: number;
    status: 'saved' | 'applied';
    coverLetter: string | null;
    resumeStorageKey: string | null;
    resumeOriginalName: string | null;
    resumeMimeType: string | null;
    resumeSizeBytes: number | null;
    seekerNotes: string | null;
    eventNote: string;
  }): ApplicationItem {
    const id = this.nextAppId++;
    const now = new Date().toISOString();
    const stored: StoredApplication = {
      id,
      jobId: params.jobId,
      userId: params.userId,
      status: params.status,
      coverLetter: params.coverLetter,
      resumeStorageKey: params.resumeStorageKey,
      resumeOriginalName: params.resumeOriginalName,
      resumeMimeType: params.resumeMimeType,
      resumeSizeBytes: params.resumeSizeBytes,
      seekerNotes: params.seekerNotes,
      appliedAt: params.status === 'applied' ? now : null,
      createdAt: now,
      updatedAt: now,
    };
    this.applications.set(id, stored);
    const user = this.users.get(params.userId);
    this.applicationEvents.push({
      id: this.nextEventId++,
      applicationId: id,
      actorUserId: params.userId,
      actorName: user?.fullName ?? null,
      fromStatus: null,
      toStatus: params.status,
      note: params.eventNote,
      createdAt: now,
    });
    return this.toApplicationItem(stored);
  }

  updateApplicationBySeeker(params: {
    id: number;
    actorUserId: number;
    previousStatus: ApplicationStatus;
    nextStatus?: ApplicationStatus;
    seekerNotes?: string | null;
    eventNote?: string;
  }): ApplicationItem | null {
    const app = this.applications.get(params.id);
    if (!app) return null;
    const effectiveStatus = params.nextStatus ?? params.previousStatus;
    const statusChanged =
      params.nextStatus !== undefined && params.nextStatus !== params.previousStatus;
    if (statusChanged && params.nextStatus !== undefined) {
      app.status = params.nextStatus;
      if (params.nextStatus !== 'saved' && !app.appliedAt) {
        app.appliedAt = new Date().toISOString();
      }
    }
    if (params.seekerNotes !== undefined) {
      app.seekerNotes = params.seekerNotes;
    }
    app.updatedAt = new Date().toISOString();
    if (statusChanged) {
      const user = this.users.get(params.actorUserId);
      this.applicationEvents.push({
        id: this.nextEventId++,
        applicationId: app.id,
        actorUserId: params.actorUserId,
        actorName: user?.fullName ?? null,
        fromStatus: params.previousStatus,
        toStatus: effectiveStatus,
        note: params.eventNote ?? `Moved from ${params.previousStatus} to ${effectiveStatus}`,
        createdAt: new Date().toISOString(),
      });
    }
    return this.toApplicationItem(app);
  }

  deleteApplicationById(id: number): { deleted: boolean; resumeStorageKey: string | null } {
    const app = this.applications.get(id);
    if (!app) return { deleted: false, resumeStorageKey: null };
    const resumeStorageKey = app.resumeStorageKey;
    this.applications.delete(id);
    return { deleted: true, resumeStorageKey };
  }

  // --- Saved Jobs Repository Methods ---
  saveJob(userId: number, jobId: number): void {
    this.savedJobs.add(`${userId}:${jobId}`);
  }

  unsaveJob(userId: number, jobId: number): void {
    this.savedJobs.delete(`${userId}:${jobId}`);
  }

  isJobSaved(userId: number, jobId: number): boolean {
    return this.savedJobs.has(`${userId}:${jobId}`);
  }

  listSavedJobIdsByUser(userId: number): number[] {
    const prefix = `${userId}:`;
    const ids: number[] = [];
    for (const key of this.savedJobs) {
      if (key.startsWith(prefix)) {
        ids.push(Number(key.slice(prefix.length)));
      }
    }
    return ids;
  }

  listSavedJobsByUser(userId: number): SavedJobItem[] {
    const ids = this.listSavedJobIdsByUser(userId);
    const result: SavedJobItem[] = [];
    for (const jobId of ids) {
      const job = this.jobs.get(jobId);
      if (job && job.status !== 'removed') {
        result.push({
          jobId,
          savedAt: new Date().toISOString(),
          job,
        });
      }
    }
    return result;
  }

  // --- Employer Repository Methods ---
  getEmployerStats(userId: number): {
    activeJobs: number;
    totalApplications: number;
    hiredApplications: number;
    conversionRate: number;
  } {
    const employerCompanies = new Set(
      Array.from(this.companies.values())
        .filter((c) => c.ownerUserId === userId)
        .map((c) => c.id),
    );
    const employerJobIds = new Set(
      Array.from(this.jobs.values())
        .filter((j) => employerCompanies.has(j.companyId))
        .map((j) => j.id),
    );
    const activeJobs = Array.from(this.jobs.values()).filter(
      (j) => employerCompanies.has(j.companyId) && j.status === 'open',
    ).length;

    const apps = Array.from(this.applications.values()).filter((a) => employerJobIds.has(a.jobId));
    const totalApplications = apps.length;
    const hiredApplications = apps.filter((a) => a.status === 'offer').length;
    const conversionRate = totalApplications > 0 ? Number(((hiredApplications / totalApplications) * 100).toFixed(1)) : 0;

    return {
      activeJobs,
      totalApplications,
      hiredApplications,
      conversionRate,
    };
  }

  listEmployerJobs(userId: number, page: number, limit: number) {
    const employerCompanies = new Set(
      Array.from(this.companies.values())
        .filter((c) => c.ownerUserId === userId)
        .map((c) => c.id),
    );
    const list = Array.from(this.jobs.values()).filter((j) => employerCompanies.has(j.companyId));
    const total = list.length;
    const start = (page - 1) * limit;

    const items = list.slice(start, start + limit).map((j) => {
      const apps = Array.from(this.applications.values()).filter((a) => a.jobId === j.id);
      return {
        id: j.id,
        title: j.title,
        slug: j.slug,
        status: j.status,
        city: j.city,
        companyName: j.company.name,
        createdAt: j.createdAt,
        applicantCount: apps.length,
        hiredCount: apps.filter((a) => a.status === 'offer').length,
      };
    });

    return {
      items,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  // --- Admin Repository Methods ---
  listAllJobsAdmin(page: number, limit: number) {
    const all = Array.from(this.jobs.values());
    const total = all.length;
    const start = (page - 1) * limit;
    const items = all.slice(start, start + limit).map((j) => ({
      id: j.id,
      title: j.title,
      status: j.status,
      city: j.city,
      companyName: j.company.name,
      postedBy: this.users.get(j.postedByUserId)?.email ?? 'admin@jobhunt.lk',
      createdAt: j.createdAt,
    }));
    return {
      items,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  updateJobStatusAdmin(jobId: number, status: string): void {
    const job = this.jobs.get(jobId);
    if (job) {
      job.status = status as JobStatus;
    }
  }

  listAllCompaniesAdmin() {
    return Array.from(this.companies.values()).map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      isVerified: c.isVerified,
      ownerEmail: this.users.get(c.ownerUserId)?.email ?? 'admin@jobhunt.lk',
      createdAt: c.createdAt,
    }));
  }

  updateCompanyVerificationAdmin(companyId: number, isVerified: boolean): void {
    const comp = this.companies.get(companyId);
    if (comp) {
      comp.isVerified = isVerified;
    }
  }

  listAuditLogsAdmin(limit: number): InMemAuditLog[] {
    return this.auditLogs.slice(-limit).reverse();
  }

  logActionAdmin(params: {
    userId?: number | null;
    action: string;
    entityType: string;
    entityId?: number | null;
    details?: string;
    ipAddress?: string | null;
  }): void {
    this.auditLogs.push({
      id: this.nextAuditId++,
      userId: params.userId ?? null,
      userEmail: params.userId ? this.users.get(params.userId)?.email ?? 'User' : 'System',
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      details: params.details ?? null,
      ipAddress: params.ipAddress ?? null,
      createdAt: new Date().toISOString(),
    });
  }
}

export const inMemoryStore = new InMemoryStore();
