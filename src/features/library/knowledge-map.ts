export type MapCollection = { id: number; name: string; localOnly: boolean };
export type MapDocument = { id: number; name: string; localOnly: boolean };
export type MapMembership = { collectionId: number; documentId: number };

export type MapDocumentNode = MapDocument & { collectionIds: number[] };
export type MapCollectionNode = MapCollection & { documentIds: number[] };
export type KnowledgeMap = {
  collections: MapCollectionNode[];
  documents: MapDocumentNode[];
  shared: MapDocumentNode[];
  ungrouped: MapDocumentNode[];
  stats: { documents: number; collections: number; links: number; private: number };
};

export function buildKnowledgeMap(
  collections: readonly MapCollection[],
  memberships: readonly MapMembership[],
  documents: readonly MapDocument[],
): KnowledgeMap {
  const collectionDocuments = new Map<number, number[]>();
  const documentCollections = new Map<number, number[]>();
  for (const link of memberships) {
    const docs = collectionDocuments.get(link.collectionId) ?? [];
    if (!docs.includes(link.documentId)) docs.push(link.documentId);
    collectionDocuments.set(link.collectionId, docs);
    const cols = documentCollections.get(link.documentId) ?? [];
    if (!cols.includes(link.collectionId)) cols.push(link.collectionId);
    documentCollections.set(link.documentId, cols);
  }
  const documentNodes: MapDocumentNode[] = documents.map((document) => ({
    ...document,
    collectionIds: documentCollections.get(document.id) ?? [],
  }));
  const collectionNodes: MapCollectionNode[] = collections.map((collection) => ({
    ...collection,
    documentIds: collectionDocuments.get(collection.id) ?? [],
  }));
  const privateCount = documents.filter((document) => document.localOnly).length
    + collections.filter((collection) => collection.localOnly).length;
  return {
    collections: collectionNodes,
    documents: documentNodes,
    shared: documentNodes.filter((document) => document.collectionIds.length > 1),
    ungrouped: documentNodes.filter((document) => document.collectionIds.length === 0),
    stats: {
      documents: documents.length,
      collections: collections.length,
      links: memberships.length,
      private: privateCount,
    },
  };
}

export type Point = { x: number; y: number };

export function ringLayout(count: number, radius: number, center: Point, startAngle = -Math.PI / 2): Point[] {
  if (count <= 0) return [];
  return Array.from({ length: count }, (_, index) => {
    const angle = startAngle + (index / count) * Math.PI * 2;
    return { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius };
  });
}
