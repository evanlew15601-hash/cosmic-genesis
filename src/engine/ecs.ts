// Minimal ECS - Entity Component System

export type EntityId = number;

export interface ComponentStore<T> {
  data: Map<EntityId, T>;
  add(entity: EntityId, component: T): void;
  get(entity: EntityId): T | undefined;
  remove(entity: EntityId): void;
  has(entity: EntityId): boolean;
  all(): IterableIterator<[EntityId, T]>;
}

function createComponentStore<T>(): ComponentStore<T> {
  const data = new Map<EntityId, T>();
  return {
    data,
    add: (e, c) => { data.set(e, c); },
    get: (e) => data.get(e),
    remove: (e) => { data.delete(e); },
    has: (e) => data.has(e),
    all: () => data.entries(),
  };
}

export class World {
  private nextId = 1;
  private alive = new Set<EntityId>();
  private stores = new Map<string, ComponentStore<any>>();

  spawn(): EntityId {
    const id = this.nextId++;
    this.alive.add(id);
    return id;
  }

  destroy(entity: EntityId): void {
    this.alive.delete(entity);
    for (const store of this.stores.values()) {
      store.remove(entity);
    }
  }

  isAlive(entity: EntityId): boolean {
    return this.alive.has(entity);
  }

  register<T>(name: string): ComponentStore<T> {
    if (this.stores.has(name)) return this.stores.get(name)!;
    const store = createComponentStore<T>();
    this.stores.set(name, store);
    return store;
  }

  getStore<T>(name: string): ComponentStore<T> {
    return this.stores.get(name) as ComponentStore<T>;
  }

  query(...componentNames: string[]): EntityId[] {
    const entities: EntityId[] = [];
    for (const id of this.alive) {
      if (componentNames.every(name => this.stores.get(name)?.has(id))) {
        entities.push(id);
      }
    }
    return entities;
  }

  get entityCount(): number {
    return this.alive.size;
  }
}
