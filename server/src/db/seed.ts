import argon2 from 'argon2';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { logger } from '../utils/logger.js';
import { closePool, withTransaction } from './pool.js';

interface IdRow extends RowDataPacket {
  id: number;
}

interface SeedUser {
  email: string;
  fullName: string;
  role: 'seeker' | 'employer' | 'admin';
}

interface SeedCompany {
  ownerEmail: string;
  name: string;
  slug: string;
  description: string;
  industry: string;
  websiteUrl: string;
  headquartersCity: string;
  headquartersCountry: string;
}

interface LocationPoint {
  address: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  workMode: 'onsite' | 'hybrid' | 'remote';
}

interface JobTemplate {
  title: string;
  jobType: 'full_time' | 'part_time' | 'contract' | 'internship' | 'freelance';
  experienceLevel: 'entry' | 'mid' | 'senior' | 'lead';
  salaryMinLkr: number;
  salaryMaxLkr: number;
  skills: string[];
  summary: string;
}

const SEED_USERS: SeedUser[] = [
  { email: 'admin@jobhunt.lk', fullName: 'Kasun Perera', role: 'admin' },
  { email: 'hr@lankafintech.lk', fullName: 'Nadeesha Silva', role: 'employer' },
  { email: 'talent@serendibcloud.lk', fullName: 'Tharindu Jayawardena', role: 'employer' },
  { email: 'careers@kandyai.lk', fullName: 'Dilani Wickramasinghe', role: 'employer' },
  { email: 'jobs@galledigital.lk', fullName: 'Roshan Fernando', role: 'employer' },
  { email: 'people@ceylonhealthtech.lk', fullName: 'Amaya Senanayake', role: 'employer' },
  { email: 'hiring@horizonremote.io', fullName: 'Liam De Alwis', role: 'employer' },
  { email: 'seeker1@jobhunt.lk', fullName: 'Dulina Hansaja', role: 'seeker' },
  { email: 'seeker2@jobhunt.lk', fullName: 'Kavindi Rajapaksa', role: 'seeker' },
  { email: 'seeker3@jobhunt.lk', fullName: 'Shehan Bandara', role: 'seeker' },
  { email: 'seeker4@jobhunt.lk', fullName: 'Malithi Gunasekara', role: 'seeker' },
];

const SEED_COMPANIES: SeedCompany[] = [
  {
    ownerEmail: 'hr@lankafintech.lk',
    name: 'LankaFinTech Labs',
    slug: 'lankafintech-labs',
    description:
      'Building real-time payment rails, digital wallets, and merchant compliance systems across South Asia.',
    industry: 'Financial Technology',
    websiteUrl: 'https://lankafintech.example.lk',
    headquartersCity: 'Colombo',
    headquartersCountry: 'Sri Lanka',
  },
  {
    ownerEmail: 'talent@serendibcloud.lk',
    name: 'Serendib Cloud Systems',
    slug: 'serendib-cloud-systems',
    description:
      'Enterprise SaaS, observability tooling, and distributed cloud infrastructure engineered in Colombo.',
    industry: 'Cloud & SaaS',
    websiteUrl: 'https://serendibcloud.example.lk',
    headquartersCity: 'Colombo',
    headquartersCountry: 'Sri Lanka',
  },
  {
    ownerEmail: 'careers@kandyai.lk',
    name: 'Kandy AI & Robotics',
    slug: 'kandy-ai-robotics',
    description:
      'Applied machine learning, computer vision, and smart agritech automation based in Kandy.',
    industry: 'Artificial Intelligence',
    websiteUrl: 'https://kandyai.example.lk',
    headquartersCity: 'Kandy',
    headquartersCountry: 'Sri Lanka',
  },
  {
    ownerEmail: 'jobs@galledigital.lk',
    name: 'Galle Digital Commerce',
    slug: 'galle-digital-commerce',
    description:
      'High-conversion e-commerce storefronts, logistics platforms, and coastal design studios.',
    industry: 'E-Commerce',
    websiteUrl: 'https://galledigital.example.lk',
    headquartersCity: 'Galle',
    headquartersCountry: 'Sri Lanka',
  },
  {
    ownerEmail: 'people@ceylonhealthtech.lk',
    name: 'Ceylon HealthTech',
    slug: 'ceylon-healthtech',
    description:
      'Telemedicine, diagnostic workflow software, and electronic health record platforms.',
    industry: 'Healthcare Technology',
    websiteUrl: 'https://ceylonhealthtech.example.lk',
    headquartersCity: 'Colombo',
    headquartersCountry: 'Sri Lanka',
  },
  {
    ownerEmail: 'hiring@horizonremote.io',
    name: 'Horizon Remote Global',
    slug: 'horizon-remote-global',
    description:
      'Remote-first distributed product engineering consultancy partnering with global startups.',
    industry: 'Software Engineering',
    websiteUrl: 'https://horizonremote.example.io',
    headquartersCity: 'Remote',
    headquartersCountry: 'Global',
  },
];

const SEED_SKILLS: Array<{ name: string; slug: string }> = [
  { name: 'TypeScript', slug: 'typescript' },
  { name: 'Vue.js', slug: 'vuejs' },
  { name: 'Node.js', slug: 'nodejs' },
  { name: 'MySQL', slug: 'mysql' },
  { name: 'Elasticsearch', slug: 'elasticsearch' },
  { name: 'Docker', slug: 'docker' },
  { name: 'Python', slug: 'python' },
  { name: 'Java', slug: 'java' },
  { name: 'Spring Boot', slug: 'spring-boot' },
  { name: 'AWS', slug: 'aws' },
  { name: 'Kubernetes', slug: 'kubernetes' },
  { name: 'Tailwind CSS', slug: 'tailwind-css' },
  { name: 'React', slug: 'react' },
  { name: 'PostgreSQL', slug: 'postgresql' },
  { name: 'GraphQL', slug: 'graphql' },
  { name: 'Go', slug: 'go' },
  { name: 'Flutter', slug: 'flutter' },
  { name: 'QA Automation', slug: 'qa-automation' },
  { name: 'Figma', slug: 'figma' },
  { name: 'Data Engineering', slug: 'data-engineering' },
  { name: 'Cybersecurity', slug: 'cybersecurity' },
  { name: 'DevOps', slug: 'devops' },
  { name: 'Product Management', slug: 'product-management' },
  { name: 'Technical Writing', slug: 'technical-writing' },
];

const LOCATIONS: LocationPoint[] = [
  {
    address: 'World Trade Center, West Tower, Colombo 01',
    city: 'Colombo',
    country: 'Sri Lanka',
    lat: 6.932456,
    lng: 79.843712,
    workMode: 'hybrid',
  },
  {
    address: 'Galle Road, Kollupitiya, Colombo 03',
    city: 'Colombo',
    country: 'Sri Lanka',
    lat: 6.910214,
    lng: 79.849821,
    workMode: 'onsite',
  },
  {
    address: 'Duplication Road, Bambalapitiya, Colombo 04',
    city: 'Colombo',
    country: 'Sri Lanka',
    lat: 6.891904,
    lng: 79.855743,
    workMode: 'hybrid',
  },
  {
    address: 'Orion City IT Park, Dematagoda, Colombo 09',
    city: 'Colombo',
    country: 'Sri Lanka',
    lat: 6.936912,
    lng: 79.878122,
    workMode: 'hybrid',
  },
  {
    address: 'Trace Expert City, Maradana, Colombo 10',
    city: 'Colombo',
    country: 'Sri Lanka',
    lat: 6.929315,
    lng: 79.863421,
    workMode: 'onsite',
  },
  {
    address: 'Nawala Road, Rajagiriya',
    city: 'Rajagiriya',
    country: 'Sri Lanka',
    lat: 6.906112,
    lng: 79.892341,
    workMode: 'hybrid',
  },
  {
    address: 'New Kandy Road, Malabe',
    city: 'Malabe',
    country: 'Sri Lanka',
    lat: 6.904182,
    lng: 79.954721,
    workMode: 'onsite',
  },
  {
    address: 'Station Road, Dehiwala',
    city: 'Dehiwala',
    country: 'Sri Lanka',
    lat: 6.851245,
    lng: 79.865412,
    workMode: 'hybrid',
  },
  {
    address: 'Peradeniya Road, Kandy',
    city: 'Kandy',
    country: 'Sri Lanka',
    lat: 7.283312,
    lng: 80.625114,
    workMode: 'hybrid',
  },
  {
    address: 'Dalada Veediya, Kandy City Centre',
    city: 'Kandy',
    country: 'Sri Lanka',
    lat: 7.293572,
    lng: 80.635012,
    workMode: 'onsite',
  },
  {
    address: 'Church Street, Galle Fort, Galle',
    city: 'Galle',
    country: 'Sri Lanka',
    lat: 6.026781,
    lng: 80.217542,
    workMode: 'hybrid',
  },
  {
    address: 'Main Street, Negombo',
    city: 'Negombo',
    country: 'Sri Lanka',
    lat: 7.208321,
    lng: 79.835814,
    workMode: 'onsite',
  },
  {
    address: 'Colombo Road, Kurunegala',
    city: 'Kurunegala',
    country: 'Sri Lanka',
    lat: 7.481761,
    lng: 80.360882,
    workMode: 'hybrid',
  },
  {
    address: 'Anagarika Dharmapala Mawatha, Matara',
    city: 'Matara',
    country: 'Sri Lanka',
    lat: 5.948512,
    lng: 80.535281,
    workMode: 'onsite',
  },
  {
    address: 'Hospital Road, Jaffna',
    city: 'Jaffna',
    country: 'Sri Lanka',
    lat: 9.664182,
    lng: 80.015742,
    workMode: 'hybrid',
  },
  {
    address: 'Remote — Sri Lanka (GMT+5:30)',
    city: 'Remote (Sri Lanka)',
    country: 'Sri Lanka',
    lat: 6.927079,
    lng: 79.861244,
    workMode: 'remote',
  },
  {
    address: 'Remote — APAC Timezone',
    city: 'Remote (APAC)',
    country: 'Singapore',
    lat: 1.352083,
    lng: 103.819836,
    workMode: 'remote',
  },
  {
    address: 'Remote — Worldwide',
    city: 'Remote (Global)',
    country: 'Global',
    lat: 51.507218,
    lng: -0.127586,
    workMode: 'remote',
  },
];

const JOB_TEMPLATES: JobTemplate[] = [
  {
    title: 'Senior Full-Stack Engineer (Vue 3 & Node.js)',
    jobType: 'full_time',
    experienceLevel: 'senior',
    salaryMinLkr: 480000,
    salaryMaxLkr: 680000,
    skills: ['TypeScript', 'Vue.js', 'Node.js', 'MySQL', 'Docker'],
    summary:
      'Lead end-to-end delivery of customer-facing web applications using Vue 3 Composition API, TypeScript, Express REST APIs, and MySQL 8.',
  },
  {
    title: 'Backend Software Engineer (Node.js & MySQL)',
    jobType: 'full_time',
    experienceLevel: 'mid',
    salaryMinLkr: 320000,
    salaryMaxLkr: 460000,
    skills: ['TypeScript', 'Node.js', 'MySQL', 'Docker'],
    summary:
      'Design parameterized relational queries, transactional workflows, and high-throughput REST endpoints for mission-critical services.',
  },
  {
    title: 'Frontend Engineer (Vue 3 & Tailwind CSS)',
    jobType: 'full_time',
    experienceLevel: 'mid',
    salaryMinLkr: 280000,
    salaryMaxLkr: 420000,
    skills: ['Vue.js', 'TypeScript', 'Tailwind CSS', 'Figma'],
    summary:
      'Build accessible, responsive interfaces with Pinia state management, clean component architecture, and WCAG AA compliance.',
  },
  {
    title: 'Search & Data Platform Engineer (Elasticsearch)',
    jobType: 'full_time',
    experienceLevel: 'senior',
    salaryMinLkr: 520000,
    salaryMaxLkr: 740000,
    skills: ['Elasticsearch', 'Node.js', 'MySQL', 'Docker', 'AWS'],
    summary:
      'Architect Elasticsearch 8 index mappings, geo-distance filtering, relevance tuning, and reliable database-to-search sync pipelines.',
  },
  {
    title: 'DevOps & Cloud Infrastructure Engineer',
    jobType: 'full_time',
    experienceLevel: 'senior',
    salaryMinLkr: 490000,
    salaryMaxLkr: 700000,
    skills: ['AWS', 'Kubernetes', 'Docker', 'DevOps', 'Cybersecurity'],
    summary:
      'Manage containerized production clusters, zero-downtime deployments, least-privilege IAM policies, and automated observability.',
  },
  {
    title: 'Junior Software Engineer (Web Platform)',
    jobType: 'full_time',
    experienceLevel: 'entry',
    salaryMinLkr: 150000,
    salaryMaxLkr: 230000,
    skills: ['TypeScript', 'Vue.js', 'Node.js', 'MySQL'],
    summary:
      'Collaborate with senior mentors to ship UI features, write integration tests, and maintain clean REST API services.',
  },
  {
    title: 'Software Engineering Intern (Full Stack)',
    jobType: 'internship',
    experienceLevel: 'entry',
    salaryMinLkr: 65000,
    salaryMaxLkr: 95000,
    skills: ['TypeScript', 'React', 'Node.js', 'Docker'],
    summary:
      'Six-month structured internship for undergraduate computing students covering Git workflows, testing, SQL, and modern frontend stacks.',
  },
  {
    title: 'Java & Spring Boot Microservices Developer',
    jobType: 'full_time',
    experienceLevel: 'mid',
    salaryMinLkr: 350000,
    salaryMaxLkr: 510000,
    skills: ['Java', 'Spring Boot', 'PostgreSQL', 'Docker', 'Kubernetes'],
    summary:
      'Develop resilient payment and ledger microservices with strict idempotency, schema migrations, and automated test coverage.',
  },
  {
    title: 'QA Automation Engineer',
    jobType: 'full_time',
    experienceLevel: 'mid',
    salaryMinLkr: 240000,
    salaryMaxLkr: 360000,
    skills: ['QA Automation', 'TypeScript', 'Docker', 'PostgreSQL'],
    summary:
      'Build end-to-end regression suites, API contract tests, and CI quality gates across web and mobile releases.',
  },
  {
    title: 'Mobile App Developer (Flutter)',
    jobType: 'full_time',
    experienceLevel: 'mid',
    salaryMinLkr: 290000,
    salaryMaxLkr: 440000,
    skills: ['Flutter', 'TypeScript', 'GraphQL', 'Figma'],
    summary:
      'Craft cross-platform iOS and Android applications with smooth offline-first caching and biometric authentication.',
  },
  {
    title: 'Application Security Engineer',
    jobType: 'full_time',
    experienceLevel: 'senior',
    salaryMinLkr: 550000,
    salaryMaxLkr: 780000,
    skills: ['Cybersecurity', 'Node.js', 'Docker', 'AWS'],
    summary:
      'Perform threat modeling, OWASP Top 10 audits, OAuth/OIDC security reviews, and CI/CD dependency scanning.',
  },
  {
    title: 'Machine Learning & Python Engineer',
    jobType: 'full_time',
    experienceLevel: 'mid',
    salaryMinLkr: 380000,
    salaryMaxLkr: 540000,
    skills: ['Python', 'Data Engineering', 'Docker', 'AWS'],
    summary:
      'Productionize ranking, document extraction, and forecasting models with reproducible training pipelines.',
  },
  {
    title: 'UI/UX Product Designer',
    jobType: 'full_time',
    experienceLevel: 'mid',
    salaryMinLkr: 260000,
    salaryMaxLkr: 390000,
    skills: ['Figma', 'Tailwind CSS', 'Product Management'],
    summary:
      'Own user research, design systems, accessible interaction flows, and responsive web prototypes.',
  },
  {
    title: 'Technical Lead — Distributed Systems',
    jobType: 'full_time',
    experienceLevel: 'lead',
    salaryMinLkr: 700000,
    salaryMaxLkr: 950000,
    skills: ['Go', 'Kubernetes', 'PostgreSQL', 'Elasticsearch', 'AWS'],
    summary:
      'Guide architecture reviews, mentor engineering squads, and scale high-availability APIs across multi-region clusters.',
  },
  {
    title: 'Technical Product Manager',
    jobType: 'full_time',
    experienceLevel: 'senior',
    salaryMinLkr: 480000,
    salaryMaxLkr: 690000,
    skills: ['Product Management', 'Figma', 'Data Engineering'],
    summary:
      'Translate customer discovery into prioritized roadmaps, crisp specifications, and measurable product outcomes.',
  },
  {
    title: 'Part-Time Technical Writer (API & SDK Docs)',
    jobType: 'part_time',
    experienceLevel: 'mid',
    salaryMinLkr: 140000,
    salaryMaxLkr: 210000,
    skills: ['Technical Writing', 'TypeScript', 'GraphQL'],
    summary:
      'Author clear OpenAPI guides, developer onboarding tutorials, and security architecture documentation.',
  },
  {
    title: 'Contract Go Systems Developer',
    jobType: 'contract',
    experienceLevel: 'senior',
    salaryMinLkr: 540000,
    salaryMaxLkr: 760000,
    skills: ['Go', 'Docker', 'Kubernetes', 'MySQL'],
    summary:
      'Six-month contract optimizing worker queues, telemetry ingestion, and low-latency webhook delivery.',
  },
  {
    title: 'Freelance Frontend Specialist (Vue & Maps)',
    jobType: 'freelance',
    experienceLevel: 'mid',
    salaryMinLkr: 250000,
    salaryMaxLkr: 380000,
    skills: ['Vue.js', 'TypeScript', 'Tailwind CSS'],
    summary:
      'Deliver interactive geospatial dashboards, marker clustering views, and responsive mobile-first layouts.',
  },
];

function buildJobDescription(
  title: string,
  companyName: string,
  summary: string,
  skills: string[],
): string {
  return [
    `${companyName} is hiring a ${title}.`,
    '',
    'Role Overview:',
    summary,
    '',
    'Key Responsibilities:',
    '- Collaborate in cross-functional product squads to deliver tested, maintainable software.',
    '- Write clean, well-documented code with strong attention to security, performance, and accessibility.',
    '- Participate in code reviews, architecture discussions, and production readiness checks.',
    '',
    `Core Technologies: ${skills.join(', ')}.`,
  ].join('\n');
}

async function seedDatabase(): Promise<void> {
  // Dev seed password documented in README; hashed with Argon2id
  const devPasswordHash = await argon2.hash('Password123!', {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  await withTransaction(async (conn) => {
    const userIds = new Map<string, number>();

    for (const user of SEED_USERS) {
      await conn.execute(
        `INSERT INTO users (email, password_hash, full_name, role, is_active)
         VALUES (?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE
           full_name = VALUES(full_name),
           role = VALUES(role),
           is_active = 1`,
        [user.email, devPasswordHash, user.fullName, user.role],
      );
      const [rows] = await conn.execute<IdRow[]>('SELECT id FROM users WHERE email = ?', [
        user.email,
      ]);
      userIds.set(user.email, rows[0].id);
    }

    const companyIds = new Map<string, number>();
    for (const company of SEED_COMPANIES) {
      const ownerId = userIds.get(company.ownerEmail)!;
      await conn.execute(
        `INSERT INTO companies (
           owner_user_id, name, slug, description, industry, website_url,
           headquarters_city, headquarters_country, is_verified
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           description = VALUES(description),
           industry = VALUES(industry),
           is_verified = 1`,
        [
          ownerId,
          company.name,
          company.slug,
          company.description,
          company.industry,
          company.websiteUrl,
          company.headquartersCity,
          company.headquartersCountry,
        ],
      );
      const [rows] = await conn.execute<IdRow[]>('SELECT id FROM companies WHERE slug = ?', [
        company.slug,
      ]);
      companyIds.set(company.slug, rows[0].id);
    }

    const skillIds = new Map<string, number>();
    for (const skill of SEED_SKILLS) {
      await conn.execute(
        `INSERT INTO skills (name, slug)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name)`,
        [skill.name, skill.slug],
      );
      const [rows] = await conn.execute<IdRow[]>('SELECT id FROM skills WHERE slug = ?', [
        skill.slug,
      ]);
      skillIds.set(skill.name, rows[0].id);
    }

    // Seed 56 realistic jobs (>= 50 required) across Sri Lanka and Remote locations
    const totalJobs = 56;
    const seededJobIds: number[] = [];

    for (let i = 0; i < totalJobs; i++) {
      const company = SEED_COMPANIES[i % SEED_COMPANIES.length];
      const companyId = companyIds.get(company.slug)!;
      const postedByUserId = userIds.get(company.ownerEmail)!;
      const template = JOB_TEMPLATES[i % JOB_TEMPLATES.length];
      const loc =
        company.slug === 'horizon-remote-global' ? LOCATIONS[15 + (i % 3)] : LOCATIONS[i % 16];

      const slug = `${company.slug}-${template.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')}-${i + 1}`;

      const isUsd = loc.country !== 'Sri Lanka';
      const salaryMin = isUsd ? Math.round(template.salaryMinLkr / 300) : template.salaryMinLkr;
      const salaryMax = isUsd ? Math.round(template.salaryMaxLkr / 300) : template.salaryMaxLkr;
      const currency = isUsd ? 'USD' : 'LKR';
      const status = i >= 52 ? 'closed' : 'open';
      const daysAgo = i % 30;
      const postedAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
      const expiresAt = new Date(postedAt.getTime() + 45 * 24 * 60 * 60 * 1000);

      // Slight coordinate jitter (up to ~400m) so co-located jobs render cleanly on maps
      const jitterLat = Number((loc.lat + ((i % 7) - 3) * 0.0012).toFixed(6));
      const jitterLng = Number((loc.lng + ((i % 5) - 2) * 0.0012).toFixed(6));

      const description = buildJobDescription(
        template.title,
        company.name,
        template.summary,
        template.skills,
      );

      await conn.execute(
        `INSERT INTO jobs (
           company_id, posted_by_user_id, title, slug, description,
           job_type, work_mode, experience_level,
           salary_min, salary_max, salary_currency,
           location_address, city, country, latitude, longitude,
           status, posted_at, expires_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           title = VALUES(title),
           description = VALUES(description),
           status = VALUES(status)`,
        [
          companyId,
          postedByUserId,
          template.title,
          slug,
          description,
          template.jobType,
          loc.workMode,
          template.experienceLevel,
          salaryMin,
          salaryMax,
          currency,
          loc.address,
          loc.city,
          loc.country,
          jitterLat,
          jitterLng,
          status,
          postedAt,
          expiresAt,
        ],
      );

      const [jobRows] = await conn.execute<IdRow[]>('SELECT id FROM jobs WHERE slug = ?', [slug]);
      const jobId = jobRows[0].id;
      seededJobIds.push(jobId);

      for (const skillName of template.skills) {
        const skillId = skillIds.get(skillName);
        if (skillId) {
          await conn.execute('INSERT IGNORE INTO job_skills (job_id, skill_id) VALUES (?, ?)', [
            jobId,
            skillId,
          ]);
        }
      }
    }

    // Seed sample saved jobs & applications across all 5 Kanban statuses for seeker1
    const seeker1Id = userIds.get('seeker1@jobhunt.lk')!;
    const seeker2Id = userIds.get('seeker2@jobhunt.lk')!;

    for (const jobId of seededJobIds.slice(0, 4)) {
      await conn.execute('INSERT IGNORE INTO saved_jobs (user_id, job_id) VALUES (?, ?)', [
        seeker1Id,
        jobId,
      ]);
    }

    const sampleApplications: Array<{
      jobId: number;
      userId: number;
      status: 'saved' | 'applied' | 'interview' | 'offer' | 'rejected';
      note: string;
    }> = [
      {
        jobId: seededJobIds[0],
        userId: seeker1Id,
        status: 'interview',
        note: 'Technical interview scheduled for Thursday at 10:00 AM IST.',
      },
      {
        jobId: seededJobIds[1],
        userId: seeker1Id,
        status: 'applied',
        note: 'Submitted tailored backend portfolio and GitHub links.',
      },
      {
        jobId: seededJobIds[2],
        userId: seeker1Id,
        status: 'saved',
        note: 'Prepare Vue 3 Pinia case study before applying.',
      },
      {
        jobId: seededJobIds[3],
        userId: seeker1Id,
        status: 'offer',
        note: 'Received formal compensation breakdown to review.',
      },
      {
        jobId: seededJobIds[4],
        userId: seeker1Id,
        status: 'rejected',
        note: 'Role required 5+ years Kubernetes production experience.',
      },
      {
        jobId: seededJobIds[0],
        userId: seeker2Id,
        status: 'applied',
        note: 'Applied via JobHunt profile.',
      },
    ];

    for (const app of sampleApplications) {
      const [existing] = await conn.execute<IdRow[]>(
        'SELECT id FROM applications WHERE job_id = ? AND user_id = ?',
        [app.jobId, app.userId],
      );

      if (existing.length === 0) {
        const appliedAt = app.status === 'saved' ? null : new Date();
        const [insertRes] = await conn.execute<ResultSetHeader>(
          `INSERT INTO applications (job_id, user_id, status, cover_letter, seeker_notes, applied_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            app.jobId,
            app.userId,
            app.status,
            'Excited to bring production TypeScript, Vue 3, and SQL engineering experience to your team.',
            app.note,
            appliedAt,
          ],
        );

        await conn.execute(
          `INSERT INTO application_events (application_id, actor_user_id, from_status, to_status, note)
           VALUES (?, ?, NULL, ?, ?)`,
          [insertRes.insertId, app.userId, app.status, app.note],
        );
      }
    }

    logger.info('Seed completed inside transaction', {
      users: SEED_USERS.length,
      companies: SEED_COMPANIES.length,
      skills: SEED_SKILLS.length,
      jobs: seededJobIds.length,
    });
  });
}

seedDatabase()
  .then(async () => {
    await closePool();
    process.exit(0);
  })
  .catch(async (error: unknown) => {
    logger.error('Database seed failed', {
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
    });
    await closePool();
    process.exit(1);
  });
