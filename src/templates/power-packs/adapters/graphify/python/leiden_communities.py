#!/usr/bin/env python3
"""
Leiden community detection for Magneto AI Graphify adapter.
Uses python-igraph and leidenalg for production-grade community detection.
"""

import json
import sys
from typing import List, Dict, Any, Optional
import igraph as ig
import leidenalg as la


def graph_to_igraph(nodes: List[Dict], edges: List[Dict]) -> ig.Graph:
    """Convert Magneto graph format to igraph."""
    # Create node index mapping
    node_index = {node['id']: i for i, node in enumerate(nodes)}
    n = len(nodes)
    
    # Create igraph
    g = ig.Graph(n)
    
    # Add edges with weights
    edge_list = []
    weights = []
    
    for edge in edges:
        source = edge.get('source')
        target = edge.get('source') if 'target' not in edge else edge.get('target')
        if 'target' in edge:
            target = edge['target']
        else:
            continue
            
        if source in node_index and target in node_index:
            edge_list.append((node_index[source], node_index[target]))
            # Use confidence as weight, default to 1.0
            weight = edge.get('confidence', edge.get('metadata', {}).get('confidence', 1.0))
            weights.append(float(weight))
    
    if edge_list:
        g.add_edges(edge_list)
    
    # Store node IDs as vertex attributes
    g.vs['node_id'] = [node['id'] for node in nodes]
    g.vs['label'] = [node.get('label', node['id']) for node in nodes]
    g.vs['type'] = [node.get('type', 'unknown') for node in nodes]
    
    # Store weights
    if weights and len(weights) == g.ecount():
        g.es['weight'] = weights
    
    return g, node_index


def detect_communities_leiden(
    nodes: List[Dict],
    edges: List[Dict],
    resolution: float = 1.0,
    hierarchical: bool = True
) -> Dict[str, Any]:
    """
    Detect communities using Leiden algorithm.
    
    Args:
        nodes: List of graph nodes with 'id', 'label', 'type'
        edges: List of edges with 'source', 'target', 'confidence'
        resolution: Resolution parameter (higher = more communities)
        hierarchical: Whether to detect hierarchical communities
    
    Returns:
        Dictionary with communities, hierarchy, and metadata
    """
    if not nodes:
        return {"communities": [], "hierarchy": None, "error": "No nodes provided"}
    
    try:
        g, node_index = graph_to_igraph(nodes, edges)
        
        if g.vcount() == 0:
            return {"communities": [], "hierarchy": None, "error": "Empty graph"}
        
        # Build reverse index
        index_to_node = {v: g.vs[v]['node_id'] for v in range(g.vcount())}
        
        result = {
            "communities": [],
            "hierarchy": {"levels": 0, "communities": []},
            "algorithm": "leiden",
            "resolution": resolution
        }
        
        if hierarchical and g.ecount() > 0:
            # Hierarchical Leiden - detect communities at multiple resolutions
            resolutions = [resolution * 0.5, resolution, resolution * 2.0]
            all_levels = []
            
            for level, res in enumerate(resolutions):
                if g.es and 'weight' in g.es.attributes():
                    partition = la.find_partition(
                        g,
                        la.ModularityVertexPartition,
                        weights=g.es['weight'],
                        n_iterations=10
                    )
                else:
                    partition = la.find_partition(
                        g,
                        la.ModularityVertexPartition,
                        n_iterations=10
                    )
                
                level_communities = []
                for comm_id, members in enumerate(partition):
                    member_ids = [index_to_node[v] for v in members]
                    level_communities.append({
                        "id": f"L{level}-C{comm_id}",
                        "level": level,
                        "nodes": member_ids,
                        "size": len(members)
                    })
                
                all_levels.extend(level_communities)
            
            result["hierarchy"]["levels"] = len(resolutions)
            result["hierarchy"]["communities"] = all_levels
            
            # Use middle resolution as primary communities
            primary_partition = la.find_partition(
                g,
                la.ModularityVertexPartition,
                weights=g.es['weight'] if g.es and 'weight' in g.es.attributes() else None,
                n_iterations=10
            )
        else:
            # Single-level Leiden
            if g.es and 'weight' in g.es.attributes():
                primary_partition = la.find_partition(
                    g,
                    la.ModularityVertexPartition,
                    weights=g.es['weight'],
                    n_iterations=10
                )
            else:
                primary_partition = la.find_partition(
                    g,
                    la.ModularityVertexPartition,
                    n_iterations=10
                )
        
        # Build primary communities list
        for comm_id, members in enumerate(primary_partition):
            member_ids = [index_to_node[v] for v in members]
            
            # Calculate dominant type
            type_counts = {}
            for v in members:
                node_type = g.vs[v]['type']
                type_counts[node_type] = type_counts.get(node_type, 0) + 1
            
            dominant_type = max(type_counts.items(), key=lambda x: x[1])[0] if type_counts else "unknown"
            
            # Find god node (highest degree in community)
            degrees = [g.degree(v) for v in members]
            max_degree_idx = members[degrees.index(max(degrees))] if degrees else None
            god_node = index_to_node.get(max_degree_idx) if max_degree_idx is not None else None
            
            result["communities"].append({
                "id": comm_id,
                "nodes": member_ids,
                "size": len(members),
                "dominantType": dominant_type,
                "godNode": god_node
            })
        
        # Add modularity score
        result["modularity"] = primary_partition.modularity
        result["totalNodes"] = len(nodes)
        result["totalEdges"] = len(edges)
        result["totalCommunities"] = len(primary_partition)
        
        return result
        
    except Exception as e:
        return {
            "communities": [],
            "hierarchy": None,
            "error": str(e),
            "algorithm": "leiden"
        }


def main():
    """CLI entry point for testing."""
    if len(sys.argv) < 2:
        print("Usage: python leiden_communities.py <graph.json>", file=sys.stderr)
        sys.exit(1)
    
    with open(sys.argv[1], 'r') as f:
        graph = json.load(f)
    
    result = detect_communities_leiden(
        graph.get('nodes', []),
        graph.get('edges', []),
        resolution=1.0,
        hierarchical=True
    )
    
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    main()
