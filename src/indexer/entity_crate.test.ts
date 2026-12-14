import { ROCrate } from 'ro-crate';
import { afterEach, describe, expect, it } from 'vitest';
import { config } from '../configuration.ts';
import { entityAsCrate, isLargeCrate } from './entity_crate.ts';

const defaultLimit = config.entityCrateGraphLimit;

type Json = Record<string, any>;

const asArray = (value: unknown) => (Array.isArray(value) ? value : value == null ? [] : [value]);

function sampleCrate() {
  return ROCrate.create({
    '@context': ['https://w3id.org/ro/crate/1.2/context'],
    '@graph': [
      {
        '@id': 'ro-crate-metadata.json',
        '@type': 'CreativeWork',
        conformsTo: { '@id': 'https://w3id.org/ro/crate/1.2' },
        about: { '@id': 'arcp://name,c' },
      },
      {
        '@id': 'arcp://name,c',
        '@type': ['Dataset', 'RepositoryCollection'],
        name: 'Collection',
        conformsTo: { '@id': 'https://w3id.org/ldac/profile#Collection' },
        hasPart: [{ '@id': 'arcp://name,c/o1' }, { '@id': 'arcp://name,c/o2' }],
        'pcdm:hasMember': [{ '@id': 'arcp://name,c/o1' }, { '@id': 'arcp://name,c/o2' }],
      },
      {
        '@id': 'arcp://name,c/o1',
        '@type': ['Dataset', 'RepositoryObject'],
        name: 'Object 1',
        isPartOf: { '@id': 'arcp://name,c' },
        hasPart: [{ '@id': 'docs/a.pdf' }],
        author: { '@id': '#person' },
        'ds:conductingCommittee': { '@id': '#committee' },
      },
      {
        '@id': 'arcp://name,c/o2',
        '@type': ['Dataset', 'RepositoryObject'],
        name: 'Object 2',
        isPartOf: { '@id': 'arcp://name,c' },
        hasPart: [{ '@id': 'docs/b.pdf' }],
      },
      { '@id': 'docs/a.pdf', '@type': 'File', name: 'A', contentSize: 10, isPartOf: { '@id': 'arcp://name,c/o1' } },
      { '@id': 'docs/b.pdf', '@type': 'File', name: 'B', contentSize: 20, isPartOf: { '@id': 'arcp://name,c/o2' } },
      { '@id': '#person', '@type': 'Person', name: 'Author', affiliation: { '@id': '#org' } },
      { '@id': '#org', '@type': 'Organization', name: 'Org', description: 'Org description' },
      { '@id': '#committee', '@type': 'Organization', name: 'Committee', description: 'Committee description' },
    ],
  });
}

const graphIds = (json: Json) => json['@graph'].map((item: Json) => item['@id']);
const find = (json: Json, id: string) => json['@graph'].find((item: Json) => item['@id'] === id);

describe('entityAsCrate', () => {
  afterEach(() => {
    config.entityCrateGraphLimit = defaultLimit;
  });

  it('keeps the full linked graph for crates within the limit', async () => {
    const crate = await sampleCrate();
    expect(isLargeCrate(crate)).toBe(false);
    const json = entityAsCrate(crate, crate.getEntity('arcp://name,c/o1'));
    expect(graphIds(json)).toEqual(expect.arrayContaining(['arcp://name,c/o2', 'docs/b.pdf', '#org']));
  });

  it('bounds the entity crate for crates above the limit', async () => {
    config.entityCrateGraphLimit = 3;
    const crate = await sampleCrate();
    expect(isLargeCrate(crate)).toBe(true);
    const json = entityAsCrate(crate, crate.getEntity('arcp://name,c/o1'));
    const ids = graphIds(json);
    expect(ids).not.toContain('arcp://name,c/o2');
    expect(ids).not.toContain('docs/b.pdf');
    const root = find(json, 'arcp://name,c/o1');
    expect(asArray(root['@type'])).toEqual(expect.arrayContaining(['RepositoryObject', 'Dataset']));
    expect(asArray(root.hasPart).map((item: Json) => item['@id'])).toEqual(['docs/a.pdf']);
    const file = find(json, 'docs/a.pdf');
    expect(Object.keys(file).sort()).toEqual(['@id', '@type', 'name']);
    expect(asArray(file.name)).toEqual(['A']);
    const collection = find(json, 'arcp://name,c');
    expect(Object.keys(collection).sort()).toEqual(['@id', '@type', 'name']);
    expect(asArray(find(json, '#committee').description)).toEqual(['Committee description']);
    expect(asArray(find(json, '#person').affiliation).map((item: Json) => item['@id'])).toEqual(['#org']);
    const org = find(json, '#org');
    expect(Object.keys(org).sort()).toEqual(['@id', '@type', 'name']);
  });

  it.each([defaultLimit, 3])('keeps the original context with a graph limit of %i', async (limit) => {
    config.entityCrateGraphLimit = limit;
    const crate = await sampleCrate();
    const json = entityAsCrate(crate, crate.getEntity('arcp://name,c/o1'));
    expect(json['@context']).toEqual(crate['@context']);
  });

  it('keeps a file crate small for crates above the limit', async () => {
    config.entityCrateGraphLimit = 3;
    const crate = await sampleCrate();
    const json = entityAsCrate(crate, crate.getEntity('docs/b.pdf'));
    const ids = graphIds(json);
    expect(ids).toEqual(expect.arrayContaining(['docs/b.pdf', 'arcp://name,c/o2']));
    expect(ids).not.toContain('docs/a.pdf');
    expect(ids).not.toContain('arcp://name,c');
    expect(asArray(find(json, 'docs/b.pdf').contentSize)).toEqual([20]);
  });
});
