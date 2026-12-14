import { env } from 'node:process';
import packageJson from '../package.json' with { type: 'json' };

const isDev = env.NODE_ENV ? (env.NODE_ENV === 'development' || env.NODE_ENV === 'dev') : true;
export default {
  package: packageJson,
  isDev,
  databaseUrl: env.DATABASE_URL || 'postgresql://rapid_community_data_lab:rapid_community_data_lab@localhost:5432/rapid_community_data_lab',
  opensearchUrl: env.OPENSEARCH_URL || 'http://localhost:9200',
  port: parseInt(env.RAPID_COMMUNITY_DATA_LAB_API_PORT || '8080'),
  logLevel: env.LOG_LEVEL || (isDev ? 'debug' : 'info'),
  // Must be the same secret used by rapid-cdl-admin/api to sign login JWTs.
  apiAuthJwtSecret: env.API_AUTH_JWT_SECRET || '',
  defaultLicense: 'https://creativecommons.org/licenses/by/4.0/',
  defaultMetadataLicense: 'https://creativecommons.org/licenses/by/4.0/',

  extractedTextProperties: [
    'ds:extractedText',
    'https://docu-search.internal/terms#extractedText'
  ],

  entityCrateGraphLimit: parseInt(env.ENTITY_CRATE_GRAPH_LIMIT || '5000'),

  indexType: {
    RepositoryCollection: 'https://w3id.org/ldac/profile#Collection',
    RepositoryObject: 'https://w3id.org/ldac/profile#Object',
    File: '',
    Person: 'https://w3id.org/ldac/profile#Person',
    Organization: 'https://w3id.org/ldac/profile#Organization',
    SoftwareApplication: 'https://w3id.org/ldac/profile#SoftwareApplication'
  },
  search: {
    cluster: {
      persistent: {
        "search.max_open_scroll_context": 5000
      },
      transient: {
        "search.max_open_scroll_context": 5000
      }
    },
    create: {
      settings: {
        index: {
          auto_expand_replicas: '0-1',
          max_result_window: 100000,
          highlight: {
            max_analyzed_offset: 1000000
          },
          mapping: {
            total_fields: {
              limit: 1000
            }
          }
        }
      },
      mappings: {
        _source: {
          excludes: ['_text']
        },
        // _source: { enabled: false },
        dynamic: true,
        date_detection: false,
        properties: {
          '@id': { type: 'keyword' },
          '@type': { type: 'keyword' },
          rocrateRootId: { type: 'keyword' },
          id: { type: 'keyword' },
          entityId: { type: 'keyword' },
          entityType: { type: 'keyword' },
          memberOf: { type: 'keyword' },
          rootCollection: { type: 'keyword' },
          metadataLicenseId: { type: 'keyword' },
          contentLicenseId: { type: 'keyword' },
          name: {
            type: 'text',
            fields: {
              keyword: { type: 'keyword' },
            },
          },
          description: { type: 'text' },
          conformsTo: {
            properties: {
              '@id': { type: 'keyword' },
            }
          },
          //recordType: { type: 'keyword' },
          //root: { type: 'keyword' },
          inLanguage: { type: 'keyword' },
          // doc_values must be true so geohash_grid aggregation (Map View) works on geo_shape.
          location: { type: 'geo_shape', doc_values: true },
          mediaType: { type: 'keyword' },
          datePublished: { type: 'date_range' },
          dateCreated: { type: 'date_range' },
          temporalCoverage: { type: 'date_range' },
          _text: { type: 'text', store: true, term_vector: 'with_positions_offsets' }
          //communicationMode: { type: 'keyword' },
          // createdAt: { type: 'date' },
          // updatedAt: { type: 'date' },
        }
      }
    },
    aggregations: {
//      entityType: { terms: { field: 'entityType' } },
      '@type': { terms: { field: '@type' } },
      inLanguage: { terms: { field: 'inLanguage' } }
    },
    entityIndex: env.ENTITY_INDEX || 'entities',
    textIndexConcurrency: parseInt(env.TEXT_INDEX_CONCURRENCY || '2'),
    bulkBatchSize: parseInt(env.BULK_BATCH_SIZE || '250'),
    retryAttempts: parseInt(env.INDEX_RETRY_ATTEMPTS || '6'),
    retryDelayMs: parseInt(env.INDEX_RETRY_DELAY_MS || '2000')
  }
}
