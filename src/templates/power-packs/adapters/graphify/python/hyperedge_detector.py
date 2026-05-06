#!/usr/bin/env python3
"""
Hyperedge detection for Magneto AI Graphify adapter.
Identifies n-ary relationships (cliques, co-location patterns, etc.)
"""

import json
from typing import List, Dict, Any, Set, Tuple
from collections import defaultdict


def detect_import_cliques(nodes: List[Dict], edges: List[Dict]) -> List[Dict]:
    """
    Detect cliques of files that all import the same module.
    Returns hyperedges where 3+ files share a common import target.
    """
    # Build adjacency: import_target -> set of source files
    import_to_files = defaultdict(set)
    
    for edge in edges:
        if edge.get('type') == 'imports' or edge.get('relation') == 'imports':
            source = edge.get('source')
            target = edge.get('target')
            if source and target:
                import_to_files[target].add(source)
    
    hyperedges = []
    hyperedge_id = 0
    
    for import_target, source_files in import_to_files.items():
        if len(source_files) >= 3:  # Clique threshold
            # Get import node details
            import_node = next((n for n in nodes if n['id'] == import_target), None)
            import_label = import_node.get('label', import_target) if import_node else import_target
            
            hyperedges.append({
                "id": f"he-import-{hyperedge_id}",
                "type": "import-clique",
                "nodes": list(source_files),
                "weight": len(source_files),
                "metadata": {
                    "commonImport": import_target,
                    "importLabel": import_label,
                    "detectedBy": "graphify",
                    "detectionMethod": "shared-import-target",
                    "confidence": min(1.0, len(source_files) / 10.0)  # Higher confidence for larger cliques
                }
            })
            hyperedge_id += 1
    
    return hyperedges


def detect_co_location_hyperedges(nodes: List[Dict], similarity_threshold: float = 0.6) -> List[Dict]:
    """
    Detect hyperedges from files in the same directory with similar names.
    Uses Jaccard similarity on path components.
    """
    # Group files by directory
    dir_to_files = defaultdict(list)
    file_nodes = [n for n in nodes if n.get('type') == 'file']
    
    for node in file_nodes:
        file_path = node.get('file', node.get('id', ''))
        # Remove 'file:' prefix if present
        if file_path.startswith('file:'):
            file_path = file_path[5:]
        
        directory = '/'.join(file_path.split('/')[:-1]) if '/' in file_path else ''
        dir_to_files[directory].append(node)
    
    hyperedges = []
    hyperedge_id = 0
    
    for directory, files in dir_to_files.items():
        if len(files) < 3:
            continue
        
        # Group by name similarity
        name_groups = defaultdict(list)
        
        for f in files:
            label = f.get('label', '')
            # Extract base name without extension
            base = label.split('.')[0] if '.' in label else label
            # Use prefix for grouping
            prefix = base.split('-')[0] if '-' in base else base
            name_groups[prefix].append(f['id'])
        
        for prefix, group_files in name_groups.items():
            if len(group_files) >= 3:
                hyperedges.append({
                    "id": f"he-coloc-{hyperedge_id}",
                    "type": "co-location",
                    "nodes": group_files,
                    "weight": len(group_files),
                    "metadata": {
                        "directory": directory,
                        "namePrefix": prefix,
                        "detectedBy": "graphify",
                        "detectionMethod": "co-location-similar-names",
                        "confidence": 0.7 + (len(group_files) / 20.0)  # Boost confidence for larger groups
                    }
                })
                hyperedge_id += 1
    
    return hyperedges


def detect_export_families(nodes: List[Dict], edges: List[Dict]) -> List[Dict]:
    """
    Detect families of symbols that are always exported together.
    Looks for files that export the same set of symbols.
    """
    # Build file -> exports mapping
    file_exports = defaultdict(set)
    
    for edge in edges:
        if edge.get('type') == 'exports' or edge.get('relation') == 'exports_from':
            source = edge.get('source')
            target = edge.get('target')
            if source and target:
                file_exports[source].add(target)
    
    # Find files with similar export signatures
    export_signature_to_files = defaultdict(list)
    
    for file_id, exports in file_exports.items():
        if len(exports) >= 2:  # Only consider files with multiple exports
            signature = frozenset(exports)
            export_signature_to_files[signature].append(file_id)
    
    hyperedges = []
    hyperedge_id = 0
    
    for signature, files in export_signature_to_files.items():
        if len(files) >= 2:  # 2+ files with same export pattern
            hyperedges.append({
                "id": f"he-export-{hyperedge_id}",
                "type": "export-family",
                "nodes": files,
                "weight": len(files),
                "metadata": {
                    "sharedExports": len(signature),
                    "detectedBy": "graphify",
                    "detectionMethod": "shared-export-pattern",
                    "confidence": min(1.0, len(files) / 5.0)
                }
            })
            hyperedge_id += 1
    
    return hyperedges


def detect_module_clusters(nodes: List[Dict], edges: List[Dict]) -> List[Dict]:
    """
    Detect dense clusters within modules.
    Files in the same module with many internal connections.
    """
    # Group nodes by module
    module_to_files = defaultdict(list)
    
    for node in nodes:
        module = node.get('module')
        if module:
            module_to_files[module].append(node['id'])
    
    # Count internal edges per module
    module_internal_edges = defaultdict(list)
    
    for edge in edges:
        source = edge.get('source')
        target = edge.get('target')
        
        # Find modules of source and target
        source_module = None
        target_module = None
        
        for node in nodes:
            if node['id'] == source:
                source_module = node.get('module')
            if node['id'] == target:
                target_module = node.get('module')
        
        if source_module and source_module == target_module:
            module_internal_edges[source_module].append(edge)
    
    hyperedges = []
    hyperedge_id = 0
    
    for module, internal_edges in module_internal_edges.items():
        files_in_module = module_to_files[module]
        
        # If high internal connectivity, create hyperedge
        if len(files_in_module) >= 3 and len(internal_edges) >= len(files_in_module):
            hyperedges.append({
                "id": f"he-module-{hyperedge_id}",
                "type": "module-cluster",
                "nodes": files_in_module,
                "weight": len(internal_edges),
                "metadata": {
                    "module": module,
                    "internalEdges": len(internal_edges),
                    "detectedBy": "graphify",
                    "detectionMethod": "dense-internal-connectivity",
                    "confidence": min(1.0, len(internal_edges) / (len(files_in_module) * 2.0))
                }
            })
            hyperedge_id += 1
    
    return hyperedges


def detect_all_hyperedges(nodes: List[Dict], edges: List[Dict]) -> Dict[str, Any]:
    """
    Detect all types of hyperedges in the graph.
    
    Returns:
        Dictionary with hyperedges by type and metadata
    """
    if not nodes:
        return {"hyperedges": [], "byType": {}, "error": "No nodes provided"}
    
    try:
        all_hyperedges = []
        by_type = defaultdict(list)
        
        # Detect each type
        import_cliques = detect_import_cliques(nodes, edges)
        all_hyperedges.extend(import_cliques)
        by_type['import-clique'].extend(import_cliques)
        
        co_location = detect_co_location_hyperedges(nodes)
        all_hyperedges.extend(co_location)
        by_type['co-location'].extend(co_location)
        
        export_families = detect_export_families(nodes, edges)
        all_hyperedges.extend(export_families)
        by_type['export-family'].extend(export_families)
        
        module_clusters = detect_module_clusters(nodes, edges)
        all_hyperedges.extend(module_clusters)
        by_type['module-cluster'].extend(module_clusters)
        
        return {
            "hyperedges": all_hyperedges,
            "byType": dict(by_type),
            "total": len(all_hyperedges),
            "coverage": len(set(
                node_id for he in all_hyperedges for node_id in he['nodes']
            )) / len(nodes) if nodes else 0
        }
        
    except Exception as e:
        return {
            "hyperedges": [],
            "byType": {},
            "error": str(e)
        }


def main():
    """CLI entry point for testing."""
    import sys
    
    if len(sys.argv) < 2:
        print("Usage: python hyperedge_detector.py <graph.json>", file=sys.stderr)
        sys.exit(1)
    
    with open(sys.argv[1], 'r') as f:
        graph = json.load(f)
    
    result = detect_all_hyperedges(
        graph.get('nodes', []),
        graph.get('edges', [])
    )
    
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    main()
