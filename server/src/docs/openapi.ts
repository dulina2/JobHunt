export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'JobHunt API',
    version: '1.0.0',
    description:
      'REST API for JobHunt — a job search, map discovery, and application tracking platform.',
  },
  servers: [
    {
      url: '/api/v1',
      description: 'Version 1 API',
    },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      RefreshCookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'jobhunt_refresh_token',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
            },
          },
        },
      },
      PaginationMeta: {
        type: 'object',
        properties: {
          page: { type: 'integer' },
          limit: { type: 'integer' },
          total: { type: 'integer' },
          totalPages: { type: 'integer' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Liveness probe',
        responses: { '200': { description: 'API is alive' } },
      },
    },
    '/health/ready': {
      get: {
        tags: ['System'],
        summary: 'MySQL and Elasticsearch readiness probe',
        responses: {
          '200': { description: 'Dependencies connected' },
          '503': { description: 'Primary database unavailable' },
        },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register seeker or employer account',
        responses: {
          '201': { description: 'Account created and session issued' },
          '400': { description: 'Validation error' },
          '409': { description: 'Email already registered' },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate with email and password',
        responses: {
          '200': { description: 'Authenticated' },
          '401': { description: 'Invalid credentials' },
          '423': { description: 'Account temporarily locked' },
        },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate refresh cookie and issue new access JWT',
        security: [{ RefreshCookieAuth: [] }],
        responses: {
          '200': { description: 'Session rotated' },
          '401': { description: 'Invalid, expired, or reused refresh token' },
          '403': { description: 'Invalid CSRF token' },
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke refresh token and clear auth cookie',
        responses: { '200': { description: 'Signed out' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get authenticated user profile',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'Current user' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/companies': {
      get: {
        tags: ['Companies'],
        summary: 'List companies (paginated)',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 } },
        ],
        responses: { '200': { description: 'Paginated companies' } },
      },
      post: {
        tags: ['Companies'],
        summary: 'Create a company profile (Employer / Admin)',
        security: [{ BearerAuth: [] }],
        responses: {
          '201': { description: 'Company created' },
          '403': { description: 'Employer or admin role required' },
        },
      },
    },
    '/companies/mine': {
      get: {
        tags: ['Companies'],
        summary: 'List companies owned by the current employer',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Employer companies' } },
      },
    },
    '/companies/{id}': {
      get: {
        tags: ['Companies'],
        summary: 'Get company by ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          '200': { description: 'Company detail' },
          '404': { description: 'Not found' },
        },
      },
      patch: {
        tags: ['Companies'],
        summary: 'Update owned company',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Updated' }, '403': { description: 'Not owner' } },
      },
      delete: {
        tags: ['Companies'],
        summary: 'Delete owned company',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Deleted' }, '403': { description: 'Not owner' } },
      },
    },
    '/jobs': {
      get: {
        tags: ['Jobs'],
        summary: 'List open jobs (paginated)',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 } },
          { name: 'companyId', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { '200': { description: 'Paginated open jobs' } },
      },
      post: {
        tags: ['Jobs'],
        summary: 'Post a new job under an owned company (Employer / Admin)',
        security: [{ BearerAuth: [] }],
        responses: {
          '201': { description: 'Job created' },
          '400': { description: 'Validation error' },
          '403': { description: 'Forbidden' },
        },
      },
    },
    '/jobs/search': {
      get: {
        tags: ['Jobs'],
        summary:
          'Search open jobs via Elasticsearch 8 (fuzzy + synonyms + geo_distance + aggregations) with MySQL FULLTEXT fallback',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'city', in: 'query', schema: { type: 'string' } },
          { name: 'lat', in: 'query', schema: { type: 'number' } },
          { name: 'lng', in: 'query', schema: { type: 'number' } },
          { name: 'radiusKm', in: 'query', schema: { type: 'number', default: 25 } },
          { name: 'jobType', in: 'query', schema: { type: 'string' } },
          { name: 'workMode', in: 'query', schema: { type: 'string' } },
          { name: 'experienceLevel', in: 'query', schema: { type: 'string' } },
          { name: 'skills', in: 'query', schema: { type: 'string' } },
          { name: 'salaryMin', in: 'query', schema: { type: 'integer' } },
          {
            name: 'postedWithin',
            in: 'query',
            schema: { type: 'string', enum: ['24h', '7d', '30d'] },
          },
          {
            name: 'sort',
            in: 'query',
            schema: { type: 'string', enum: ['relevance', 'newest', 'salary_desc'] },
          },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 } },
        ],
        responses: { '200': { description: 'Paginated search results and facets' } },
      },
    },
    '/jobs/suggest': {
      get: {
        tags: ['Jobs'],
        summary:
          'Autocomplete job titles, skills, and company names from Elasticsearch edge n-grams',
        parameters: [
          { name: 'q', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 6 } },
        ],
        responses: {
          '200': { description: 'Deduplicated autocomplete suggestions' },
          '400': { description: 'Missing or invalid search prefix' },
        },
      },
    },
    '/jobs/map-pins': {
      get: {
        tags: ['Jobs'],
        summary:
          'Fetch up to 200 geocoded job pins matching active search filters for Leaflet map clustering',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'city', in: 'query', schema: { type: 'string' } },
          { name: 'lat', in: 'query', schema: { type: 'number' } },
          { name: 'lng', in: 'query', schema: { type: 'number' } },
          { name: 'radiusKm', in: 'query', schema: { type: 'number', default: 25 } },
          { name: 'jobType', in: 'query', schema: { type: 'string' } },
          { name: 'workMode', in: 'query', schema: { type: 'string' } },
          { name: 'experienceLevel', in: 'query', schema: { type: 'string' } },
          { name: 'skills', in: 'query', schema: { type: 'string' } },
          { name: 'salaryMin', in: 'query', schema: { type: 'integer' } },
          {
            name: 'postedWithin',
            in: 'query',
            schema: { type: 'string', enum: ['24h', '7d', '30d'] },
          },
        ],
        responses: { '200': { description: 'Geocoded job pins list' } },
      },
    },
    '/jobs/mine': {
      get: {
        tags: ['Jobs'],
        summary: 'List jobs posted under companies owned by the current employer',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 } },
        ],
        responses: { '200': { description: 'Employer jobs' } },
      },
    },
    '/jobs/{id}/similar': {
      get: {
        tags: ['Jobs'],
        summary: 'Get up to 4 similar open jobs by shared skills and city',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          '200': { description: 'Similar open jobs' },
          '404': { description: 'Not found' },
        },
      },
    },
    '/jobs/{id}': {
      get: {
        tags: ['Jobs'],
        summary: 'Get job details by ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Job detail' }, '404': { description: 'Not found' } },
      },
      patch: {
        tags: ['Jobs'],
        summary: 'Update an owned job posting',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Updated' }, '403': { description: 'Not owner' } },
      },
      delete: {
        tags: ['Jobs'],
        summary: 'Delete an owned job posting',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Deleted' }, '403': { description: 'Not owner' } },
      },
    },
    '/skills': {
      get: {
        tags: ['Skills'],
        summary: 'List all available skills',
        responses: { '200': { description: 'Skill list' } },
      },
    },
    '/saved-jobs': {
      get: {
        tags: ['Saved Jobs'],
        summary: 'List saved jobs for authenticated user',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Saved jobs list' } },
      },
    },
    '/saved-jobs/ids': {
      get: {
        tags: ['Saved Jobs'],
        summary: 'List saved job IDs for authenticated user',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Saved job IDs' } },
      },
    },
    '/saved-jobs/{jobId}': {
      put: {
        tags: ['Saved Jobs'],
        summary: 'Save a job posting',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'jobId', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Job saved' }, '404': { description: 'Job not found' } },
      },
      delete: {
        tags: ['Saved Jobs'],
        summary: 'Remove a saved job posting',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'jobId', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Job unsaved' } },
      },
    },
    '/applications': {
      get: {
        tags: ['Applications'],
        summary: 'List applications & event timelines for the authenticated seeker',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Applications list' } },
      },
      post: {
        tags: ['Applications'],
        summary: 'Submit a job application (JSON or multipart/form-data with PDF/DOCX resume)',
        security: [{ BearerAuth: [] }],
        responses: {
          '201': { description: 'Application created' },
          '400': { description: 'Validation or resume upload error' },
          '409': { description: 'Duplicate application' },
        },
      },
    },
    '/applications/{id}': {
      get: {
        tags: ['Applications'],
        summary: 'Get a single owned application with timeline events',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          '200': { description: 'Application detail' },
          '403': { description: 'Forbidden' },
        },
      },
      patch: {
        tags: ['Applications'],
        summary: 'Update Kanban stage or seeker notes (records timeline event on stage change)',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Updated' }, '403': { description: 'Forbidden' } },
      },
      delete: {
        tags: ['Applications'],
        summary: 'Withdraw / remove application from tracker',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Deleted' }, '403': { description: 'Forbidden' } },
      },
    },
    '/applications/{id}/resume': {
      get: {
        tags: ['Applications'],
        summary: 'Download uploaded resume (applicant, job owner employer, or admin)',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          '200': { description: 'Resume attachment' },
          '403': { description: 'Forbidden' },
        },
      },
    },
  },
};
