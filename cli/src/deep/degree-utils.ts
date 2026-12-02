/**
 * On-demand degree computation for entity nodes.
 *
 * Degree is NOT stored in node attributes — it's computed on-the-fly
 * from the graph topology using graphology's O(1) inDegree/outDegree.
 * This ensures degree is always consistent with the current graph state.
 */

import { DirectedGraph } from 'graphology';
import { GraphNodeAttrs, GraphEdgeAttrs } from './graph.js';

/** Get the total degree (in + out) for a single node. O(1) via graphology. */
export function getEntityDegree(graph: DirectedGraph<GraphNodeAttrs, GraphEdgeAttrs>, nodeId: string): number {
    return graph.inDegree(nodeId) + graph.outDegree(nodeId);
}
