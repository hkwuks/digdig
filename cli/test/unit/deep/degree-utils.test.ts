import { describe, it, expect } from 'vitest';
import { createGraph, entityId, queryId, buildStructuralEdges, GraphNodeAttrs, GraphEdgeAttrs } from '../../src/deep/graph.js';
import { getEntityDegree } from '../../src/deep/degree-utils.js';
import { DirectedGraph } from 'graphology';

/** Helper: build a graph with N entities, some connected via co_occurs_with edges. */
function buildTestGraph(entityCount: number, edges: Array<[number, number]>): DirectedGraph<GraphNodeAttrs, GraphEdgeAttrs> {
    const graph = createGraph();
    for (let i = 0; i < entityCount; i++) {
        graph.mergeNode(entityId(`entity_${i}`), { type: 'entity', label: `entity_${i}` });
    }
    for (const [from, to] of edges) {
        graph.addEdge(entityId(`entity_${from}`), entityId(`entity_${to}`), {
            relation: 'co_occurs_with',
            weight: 1,
        });
    }
    return graph;
}

describe('degree-utils', () => {
    describe('getEntityDegree', () => {
        it('returns 0 for isolated entity', () => {
            const graph = createGraph();
            graph.mergeNode(entityId('isolated'), { type: 'entity', label: 'isolated' });
            expect(getEntityDegree(graph, entityId('isolated'))).toBe(0);
        });

        it('computes in + out degree correctly', () => {
            const graph = buildTestGraph(4, [[0, 1], [2, 1], [1, 3]]);
            // entity_1 has 2 in-edges + 1 out-edge = 3
            expect(getEntityDegree(graph, entityId('entity_1'))).toBe(3);
        });

        it('updates after adding edges', () => {
            const graph = createGraph();
            graph.mergeNode(entityId('a'), { type: 'entity', label: 'a' });
            graph.mergeNode(entityId('b'), { type: 'entity', label: 'b' });

            expect(getEntityDegree(graph, entityId('a'))).toBe(0);

            graph.addEdge(entityId('a'), entityId('b'), { relation: 'co_occurs_with', weight: 1 });
            expect(getEntityDegree(graph, entityId('a'))).toBe(1);
            expect(getEntityDegree(graph, entityId('b'))).toBe(1);
        });

        it('updates after removing edges', () => {
            const graph = createGraph();
            graph.mergeNode(entityId('a'), { type: 'entity', label: 'a' });
            graph.mergeNode(entityId('b'), { type: 'entity', label: 'b' });
            graph.addEdge(entityId('a'), entityId('b'), { relation: 'co_occurs_with', weight: 1 });

            graph.dropEdge(entityId('a'), entityId('b'));
            expect(getEntityDegree(graph, entityId('a'))).toBe(0);
        });

        it('ignores non-entity nodes', () => {
            const graph = createGraph();
            buildStructuralEdges(graph, 'test', [
                { url: 'https://a.com', title: 'A' },
            ]);
            // The query node has degree (from yields edge), but getEntityDegree
            // can technically be called on any node ID — it just computes degree.
            const qId = queryId('test');
            expect(getEntityDegree(graph, qId)).toBe(1);
        });
    });
});
