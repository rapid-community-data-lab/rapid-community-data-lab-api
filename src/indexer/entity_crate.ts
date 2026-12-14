import { ROCrate } from 'ro-crate';
import { config } from '../configuration.ts';

type Json = Record<string, any>;

const STRUCTURAL_LINKS = new Set(['hasPart', 'hasMember', 'pcdm:hasMember', 'isPartOf', 'memberOf', 'pcdm:memberOf']);

function linkedIds(value: unknown): string[] {
  const values = Array.isArray(value) ? value : value == null ? [] : [value];
  const ids: string[] = [];
  for (const item of values) {
    if (item && typeof item === 'object' && typeof (item as Json)['@id'] === 'string') {
      ids.push((item as Json)['@id']);
    }
  }
  return ids;
}

function flat(entity: any): Json {
  return entity.toJSON() as Json;
}

function stub(crate: ROCrate, id: string): Json | undefined {
  const entity = crate.getEntity(id);
  if (!entity) return undefined;
  const source = flat(entity);
  const result: Json = { '@id': source['@id'], '@type': source['@type'] };
  if (source.name != null) result.name = source.name;
  return result;
}

function emptyCrateLike(crate: ROCrate) {
  return new ROCrate({ '@context': crate['@context'] }, { array: true, link: true });
}

function fullGraphCrate(crate: ROCrate, entity: any) {
  const newCrate = emptyCrateLike(crate);
  for (const key in entity) {
    newCrate.root[key] = entity[key];
  }
  newCrate.root['@type'].push('Dataset');
  if (!entity.conformsTo) {
    newCrate.root.conformsTo = crate.root.conformsTo;
  }
  return newCrate.toJSON();
}

function boundedCrate(crate: ROCrate, entity: any) {
  const root = flat(entity);
  const rootId = root['@id'];
  const expand = new Set<string>();
  const stubs = new Set<string>();
  for (const [key, value] of Object.entries(root)) {
    if (key.startsWith('@')) continue;
    for (const id of linkedIds(value)) {
      if (id !== rootId) (STRUCTURAL_LINKS.has(key) ? stubs : expand).add(id);
    }
  }
  const included = new Map<string, Json>();
  for (const id of expand) {
    const linked = crate.getEntity(id);
    if (linked) included.set(id, flat(linked));
  }
  for (const linked of [...included.values()]) {
    for (const [key, value] of Object.entries(linked)) {
      if (key.startsWith('@') || STRUCTURAL_LINKS.has(key)) continue;
      for (const id of linkedIds(value)) {
        if (id !== rootId && !included.has(id)) stubs.add(id);
      }
    }
  }
  for (const id of stubs) {
    if (included.has(id)) continue;
    const item = stub(crate, id);
    if (item) included.set(id, item);
  }
  const newCrate = emptyCrateLike(crate);
  for (const item of included.values()) {
    newCrate.addEntity(item);
  }
  for (const key in root) {
    newCrate.root[key] = root[key];
  }
  newCrate.root['@type'].push('Dataset');
  if (!root.conformsTo) {
    newCrate.root.conformsTo = flat(crate.root).conformsTo;
  }
  return newCrate.toJSON();
}

const largeCrates = new WeakMap<ROCrate, boolean>();

export function isLargeCrate(crate: ROCrate) {
  let large = largeCrates.get(crate);
  if (large === undefined) {
    large = crate.graphSize > config.entityCrateGraphLimit;
    largeCrates.set(crate, large);
  }
  return large;
}

export function entityAsCrate(crate: ROCrate, entity: any) {
  return isLargeCrate(crate) ? boundedCrate(crate, entity) : fullGraphCrate(crate, entity);
}
