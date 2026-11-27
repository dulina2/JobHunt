import type { estypes } from '@elastic/elasticsearch';
import type {
  FacetBucket,
  Job,
  JobMapPin,
  JobSearchItem,
  JobSearchResult,
  JobSuggestion,
  SearchFacets,
} from '../types/jobs.js';
import type { JobMapPinsQuery, JobSearchQuery } from '../validators/job.validator.js';
import { getEsClient, getJobsIndexName } from './esClient.js';
import { computeDistanceKm, type EsJobDocument } from './jobIndex.js';

function buildJobFilterAndMust(
  query: JobMapPinsQuery,
  requireLocation = false,
): {
  filters: estypes.QueryDslQueryContainer[];
  must: estypes.QueryDslQueryContainer[];
  hasGeo: boolean;
  hasKeyword: boolean;
} {
  const filters: estypes.QueryDslQueryContainer[] = [{ term: { status: 'open' } }];

  if (requireLocation) {
    filters.push({ exists: { field: 'location' } });
  }

  if (query.companyId !== undefined) {
    filters.push({ term: { companyId: query.companyId } });
  }

  if (query.jobType && query.jobType.length > 0) {
    filters.push({ terms: { jobType: query.jobType } });
  }

  if (query.workMode && query.workMode.length > 0) {
    filters.push({ terms: { workMode: query.workMode } });
  }

  if (query.experienceLevel && query.experienceLevel.length > 0) {
    filters.push({ terms: { experienceLevel: query.experienceLevel } });
  }

  if (query.skills && query.skills.length > 0) {
    filters.push({ terms: { 'skills.slug': query.skills } });
  }

  if (query.salaryMin !== undefined) {
    filters.push({
      bool: {
        should: [
          { bool: { must_not: [{ exists: { field: 'salaryMax' } }] } },
          { range: { salaryMax: { gte: query.salaryMin } } },
        ],
        minimum_should_match: 1,
      },
    });
  }

  if (query.salaryMax !== undefined) {
    filters.push({
      bool: {
        should: [
          { bool: { must_not: [{ exists: { field: 'salaryMin' } }] } },
          { range: { salaryMin: { lte: query.salaryMax } } },
        ],
        minimum_should_match: 1,
      },
    });
  }

  if (query.postedWithin === '24h') {
    filters.push({ range: { postedAt: { gte: 'now-24h/h' } } });
  } else if (query.postedWithin === '7d') {
    filters.push({ range: { postedAt: { gte: 'now-7d/h' } } });
  } else if (query.postedWithin === '30d') {
    filters.push({ range: { postedAt: { gte: 'now-30d/h' } } });
  }

  const hasGeo = query.lat !== undefined && query.lng !== undefined;
  if (hasGeo) {
    filters.push({
      geo_distance: {
        distance: `${query.radiusKm}km`,
        location: {
          lat: query.lat!,
          lon: query.lng!,
        },
      },
    });
  } else if (query.city && query.city.trim().length > 0) {
    filters.push({
      multi_match: {
        query: query.city.trim(),
        fields: ['city^2', 'locationAddress'],
        fuzziness: 'AUTO',
      },
    });
  }

  const keyword = query.q?.trim() ?? '';
  const hasKeyword = keyword.length > 0;
  const must: estypes.QueryDslQueryContainer[] = [];

  if (hasKeyword) {
    must.push({
      bool: {
        should: [
          {
            multi_match: {
              query: keyword,
              fields: ['title^4', 'skills.name^3', 'company.name^2', 'descriptionText'],
              type: 'best_fields',
              fuzziness: 'AUTO',
              prefix_length: 1,
              operator: 'and',
            },
          },
          {
            multi_match: {
              query: keyword,
              fields: ['title.suggest^3', 'skills.name.suggest^2', 'company.name.suggest'],
              type: 'bool_prefix',
            },
          },
        ],
        minimum_should_match: 1,
      },
    });
  }

  return { filters, must, hasGeo, hasKeyword };
}

export function buildJobSearchRequest(index: string, query: JobSearchQuery): estypes.SearchRequest {
  const safeLimit = Math.max(1, Math.min(50, Math.trunc(query.limit)));
  const safePage = Math.max(1, Math.trunc(query.page));
  const from = (safePage - 1) * safeLimit;
  const { filters, must, hasGeo, hasKeyword } = buildJobFilterAndMust(query, false);

  let sort: estypes.Sort = [{ postedAt: 'desc' }, { id: 'desc' }];
  if (query.sort === 'salary_desc') {
    sort = [{ salaryMaxEffective: 'desc' }, { postedAt: 'desc' }, { id: 'desc' }];
  } else if (query.sort === 'relevance' && hasKeyword) {
    sort = ['_score', { postedAt: 'desc' }, { id: 'desc' }];
  } else if (hasGeo && query.sort === 'relevance') {
    sort = [
      {
        _geo_distance: {
          location: { lat: query.lat!, lon: query.lng! },
          order: 'asc',
          unit: 'km',
        },
      },
      { postedAt: 'desc' },
      { id: 'desc' },
    ];
  }

  return {
    index,
    from,
    size: safeLimit,
    track_total_hits: true,
    query: {
      bool: {
        filter: filters,
        ...(must.length > 0 ? { must } : {}),
      },
    },
    sort,
    aggs: {
      jobTypes: { terms: { field: 'jobType', size: 10 } },
      workModes: { terms: { field: 'workMode', size: 10 } },
      experienceLevels: { terms: { field: 'experienceLevel', size: 10 } },
      skills: { terms: { field: 'skillFacetKeys', size: 12 } },
    },
  };
}

function mapEsDocToJob(doc: EsJobDocument): Job {
  return {
    id: doc.id,
    companyId: doc.companyId,
    postedByUserId: doc.postedByUserId,
    title: doc.title,
    slug: doc.slug,
    description: doc.description,
    jobType: doc.jobType,
    workMode: doc.workMode,
    experienceLevel: doc.experienceLevel,
    salaryMin: doc.salaryMin,
    salaryMax: doc.salaryMax,
    salaryCurrency: doc.salaryCurrency,
    locationAddress: doc.locationAddress,
    city: doc.city,
    country: doc.country,
    latitude: doc.latitude,
    longitude: doc.longitude,
    status: doc.status,
    postedAt: doc.postedAt,
    expiresAt: doc.expiresAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    company: doc.company,
    skills: doc.skills,
  };
}

interface EsTermsBucket {
  key: string | number;
  doc_count: number;
}

function extractTermsBuckets(agg: unknown, parseSkillKey = false): FacetBucket[] {
  if (!agg || typeof agg !== 'object' || !('buckets' in agg)) {
    return [];
  }
  const buckets = (agg as { buckets?: unknown }).buckets;
  if (!Array.isArray(buckets)) {
    return [];
  }
  return (buckets as EsTermsBucket[]).map((bucket) => {
    const rawKey = String(bucket.key);
    if (parseSkillKey) {
      const separatorIdx = rawKey.indexOf('::');
      if (separatorIdx !== -1) {
        return {
          value: rawKey.slice(0, separatorIdx),
          label: rawKey.slice(separatorIdx + 2),
          count: Number(bucket.doc_count),
        };
      }
    }
    return {
      value: rawKey,
      count: Number(bucket.doc_count),
    };
  });
}

export async function searchJobsEs(query: JobSearchQuery): Promise<JobSearchResult> {
  const client = getEsClient();
  const index = getJobsIndexName();
  const requestBody = buildJobSearchRequest(index, query);

  const response = await client.search<EsJobDocument>(requestBody);
  const safeLimit = Math.max(1, Math.min(50, Math.trunc(query.limit)));
  const safePage = Math.max(1, Math.trunc(query.page));

  const totalHits = response.hits.total;
  const total = typeof totalHits === 'number' ? totalHits : Number(totalHits?.value ?? 0);

  const hasGeo = query.lat !== undefined && query.lng !== undefined;
  const items: JobSearchItem[] = response.hits.hits
    .map((hit) => hit._source)
    .filter((doc): doc is EsJobDocument => Boolean(doc))
    .map((doc) => ({
      ...mapEsDocToJob(doc),
      distanceKm: hasGeo
        ? computeDistanceKm(query.lat!, query.lng!, doc.latitude, doc.longitude)
        : null,
    }));

  const aggs = response.aggregations ?? {};
  const facets: SearchFacets = {
    jobTypes: extractTermsBuckets(aggs.jobTypes),
    workModes: extractTermsBuckets(aggs.workModes),
    experienceLevels: extractTermsBuckets(aggs.experienceLevels),
    skills: extractTermsBuckets(aggs.skills, true),
  };

  return {
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
    facets,
  };
}

export async function suggestJobsEs(prefix: string, limit = 6): Promise<JobSuggestion[]> {
  const trimmed = prefix.trim();
  if (!trimmed) {
    return [];
  }

  const client = getEsClient();
  const index = getJobsIndexName();
  const safeLimit = Math.max(1, Math.min(10, Math.trunc(limit)));

  const response = await client.search<EsJobDocument>({
    index,
    size: 20,
    _source: ['title', 'skills.name', 'company.name'],
    query: {
      bool: {
        filter: [{ term: { status: 'open' } }],
        must: [
          {
            multi_match: {
              query: trimmed,
              fields: ['title.suggest^3', 'skills.name.suggest^2', 'company.name.suggest'],
              type: 'bool_prefix',
            },
          },
        ],
      },
    },
  });

  const lower = trimmed.toLowerCase();
  const seen = new Set<string>();
  const suggestions: JobSuggestion[] = [];

  const pushUnique = (text: string, kind: JobSuggestion['kind']): void => {
    const clean = text.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key) || suggestions.length >= safeLimit) return;
    seen.add(key);
    suggestions.push({ text: clean, kind });
  };

  const docs = response.hits.hits
    .map((hit) => hit._source)
    .filter((doc): doc is EsJobDocument => Boolean(doc));

  // Prioritize skills, then titles, then companies that explicitly match the typed prefix
  for (const doc of docs) {
    for (const skill of doc.skills ?? []) {
      if (skill.name.toLowerCase().includes(lower)) {
        pushUnique(skill.name, 'skill');
      }
    }
  }
  for (const doc of docs) {
    if (doc.title.toLowerCase().includes(lower)) {
      pushUnique(doc.title, 'title');
    }
  }
  for (const doc of docs) {
    if (doc.company?.name && doc.company.name.toLowerCase().includes(lower)) {
      pushUnique(doc.company.name, 'company');
    }
  }
  // Fill remaining slots with top ES hit titles if fuzzy/edge-ngram matched
  for (const doc of docs) {
    pushUnique(doc.title, 'title');
  }

  return suggestions;
}

export async function searchMapPinsEs(query: JobMapPinsQuery): Promise<JobMapPin[]> {
  const client = getEsClient();
  const index = getJobsIndexName();
  const { filters, must, hasGeo } = buildJobFilterAndMust(query, true);

  const response = await client.search<EsJobDocument>({
    index,
    size: 200,
    _source: [
      'id',
      'title',
      'company.name',
      'company.isVerified',
      'jobType',
      'workMode',
      'experienceLevel',
      'salaryMin',
      'salaryMax',
      'salaryCurrency',
      'city',
      'country',
      'latitude',
      'longitude',
      'postedAt',
      'skills.name',
    ],
    query: {
      bool: {
        filter: filters,
        ...(must.length > 0 ? { must } : {}),
      },
    },
    sort: [{ postedAt: 'desc' }, { id: 'desc' }],
  });

  return response.hits.hits
    .map((hit) => hit._source)
    .filter((doc): doc is EsJobDocument =>
      Boolean(doc && doc.latitude !== null && doc.longitude !== null),
    )
    .map((doc) => ({
      id: doc.id,
      title: doc.title,
      companyName: doc.company.name,
      isVerified: doc.company.isVerified,
      jobType: doc.jobType,
      workMode: doc.workMode,
      experienceLevel: doc.experienceLevel,
      salaryMin: doc.salaryMin,
      salaryMax: doc.salaryMax,
      salaryCurrency: doc.salaryCurrency,
      city: doc.city,
      country: doc.country,
      latitude: doc.latitude!,
      longitude: doc.longitude!,
      distanceKm: hasGeo
        ? computeDistanceKm(query.lat!, query.lng!, doc.latitude, doc.longitude)
        : null,
      postedAt: doc.postedAt,
      skills: (doc.skills ?? []).slice(0, 4).map((s) => s.name),
    }));
}
