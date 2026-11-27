import type { estypes } from '@elastic/elasticsearch';
import sanitizeHtml from 'sanitize-html';
import type {
  ExperienceLevel,
  Job,
  JobCompanySummary,
  JobStatus,
  JobType,
  Skill,
  WorkMode,
} from '../types/jobs.js';

export interface EsJobDocument {
  id: number;
  companyId: number;
  postedByUserId: number;
  title: string;
  slug: string;
  description: string;
  descriptionText: string;
  jobType: JobType;
  workMode: WorkMode;
  experienceLevel: ExperienceLevel;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryMaxEffective: number;
  salaryCurrency: string;
  locationAddress: string;
  city: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  location?: { lat: number; lon: number };
  status: JobStatus;
  postedAt: string;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  company: JobCompanySummary;
  skills: Skill[];
  skillFacetKeys: string[];
}

export const TECH_SYNONYMS = [
  'js, javascript',
  'ts, typescript',
  'vue, vuejs, vue.js',
  'react, reactjs, react.js',
  'node, nodejs, node.js',
  'py, python',
  'k8s, kubernetes',
  'es, elasticsearch',
  'ml, machine learning',
  'qa, quality assurance, sdet',
  'devops, sre, site reliability',
  'fe, frontend, front-end',
  'be, backend, back-end',
  'fullstack, full-stack, full stack',
  'postgres, postgresql',
  'mysql, sql',
];

export const JOBS_INDEX_SETTINGS: estypes.IndicesIndexSettings = {
  number_of_shards: 1,
  number_of_replicas: 0,
  analysis: {
    filter: {
      tech_synonyms: {
        type: 'synonym',
        synonyms: TECH_SYNONYMS,
      },
      autocomplete_edge_ngram: {
        type: 'edge_ngram',
        min_gram: 2,
        max_gram: 20,
      },
    },
    analyzer: {
      job_text_analyzer: {
        type: 'custom',
        tokenizer: 'standard',
        filter: ['lowercase', 'asciifolding', 'tech_synonyms'],
      },
      autocomplete_index_analyzer: {
        type: 'custom',
        tokenizer: 'standard',
        filter: ['lowercase', 'asciifolding', 'autocomplete_edge_ngram'],
      },
      autocomplete_search_analyzer: {
        type: 'custom',
        tokenizer: 'standard',
        filter: ['lowercase', 'asciifolding'],
      },
    },
  },
};

export const JOBS_INDEX_MAPPINGS: estypes.MappingTypeMapping = {
  dynamic: 'strict',
  properties: {
    id: { type: 'integer' },
    companyId: { type: 'integer' },
    postedByUserId: { type: 'integer' },
    title: {
      type: 'text',
      analyzer: 'job_text_analyzer',
      fields: {
        keyword: { type: 'keyword' },
        suggest: {
          type: 'text',
          analyzer: 'autocomplete_index_analyzer',
          search_analyzer: 'autocomplete_search_analyzer',
        },
      },
    },
    slug: { type: 'keyword' },
    description: { type: 'text', index: false },
    descriptionText: {
      type: 'text',
      analyzer: 'job_text_analyzer',
    },
    jobType: { type: 'keyword' },
    workMode: { type: 'keyword' },
    experienceLevel: { type: 'keyword' },
    salaryMin: { type: 'integer' },
    salaryMax: { type: 'integer' },
    salaryMaxEffective: { type: 'integer' },
    salaryCurrency: { type: 'keyword' },
    locationAddress: { type: 'text' },
    city: {
      type: 'text',
      fields: {
        keyword: { type: 'keyword' },
        suggest: {
          type: 'text',
          analyzer: 'autocomplete_index_analyzer',
          search_analyzer: 'autocomplete_search_analyzer',
        },
      },
    },
    country: { type: 'keyword' },
    latitude: { type: 'double' },
    longitude: { type: 'double' },
    location: { type: 'geo_point' },
    status: { type: 'keyword' },
    postedAt: { type: 'date' },
    expiresAt: { type: 'date' },
    createdAt: { type: 'date' },
    updatedAt: { type: 'date' },
    company: {
      type: 'object',
      properties: {
        id: { type: 'integer' },
        name: {
          type: 'text',
          analyzer: 'job_text_analyzer',
          fields: {
            keyword: { type: 'keyword' },
            suggest: {
              type: 'text',
              analyzer: 'autocomplete_index_analyzer',
              search_analyzer: 'autocomplete_search_analyzer',
            },
          },
        },
        slug: { type: 'keyword' },
        logoUrl: { type: 'keyword', index: false },
        isVerified: { type: 'boolean' },
      },
    },
    skills: {
      type: 'object',
      properties: {
        id: { type: 'integer' },
        name: {
          type: 'text',
          analyzer: 'job_text_analyzer',
          fields: {
            keyword: { type: 'keyword' },
            suggest: {
              type: 'text',
              analyzer: 'autocomplete_index_analyzer',
              search_analyzer: 'autocomplete_search_analyzer',
            },
          },
        },
        slug: { type: 'keyword' },
      },
    },
    skillFacetKeys: { type: 'keyword' },
  },
};

export function stripHtmlToText(html: string): string {
  const plain = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} });
  return plain
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

export function mapJobToEsDocument(job: Job): EsJobDocument {
  const hasCoordinates =
    job.latitude !== null &&
    job.longitude !== null &&
    Number.isFinite(job.latitude) &&
    Number.isFinite(job.longitude);

  return {
    id: job.id,
    companyId: job.companyId,
    postedByUserId: job.postedByUserId,
    title: job.title,
    slug: job.slug,
    description: job.description,
    descriptionText: stripHtmlToText(job.description),
    jobType: job.jobType,
    workMode: job.workMode,
    experienceLevel: job.experienceLevel,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    salaryMaxEffective: job.salaryMax ?? job.salaryMin ?? 0,
    salaryCurrency: job.salaryCurrency,
    locationAddress: job.locationAddress,
    city: job.city,
    country: job.country,
    latitude: job.latitude,
    longitude: job.longitude,
    ...(hasCoordinates ? { location: { lat: job.latitude!, lon: job.longitude! } } : {}),
    status: job.status,
    postedAt: job.postedAt,
    expiresAt: job.expiresAt,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    company: job.company,
    skills: job.skills,
    skillFacetKeys: job.skills.map((s) => `${s.slug}::${s.name}`),
  };
}

export function computeDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number | null,
  lng2: number | null,
): number | null {
  if (lat2 === null || lng2 === null || !Number.isFinite(lat2) || !Number.isFinite(lng2)) {
    return null;
  }
  const toRad = (deg: number): number => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((earthRadiusKm * c).toFixed(1));
}
