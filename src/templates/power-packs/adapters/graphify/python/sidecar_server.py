#!/usr/bin/env python3
"""
JSON-RPC sidecar server for Magneto AI Graphify adapter.
Communicates with TypeScript via stdin/stdout.
"""

import json
import sys
import traceback
from typing import Dict, Any, Optional

from leiden_communities import detect_communities_leiden
from hyperedge_detector import detect_all_hyperedges


class SidecarServer:
    """Simple JSON-RPC server over stdin/stdout."""
    
    def __init__(self):
        self.methods = {
            'detectCommunities': self.handle_detect_communities,
            'detectHyperedges': self.handle_detect_hyperedges,
            'analyzeGraph': self.handle_analyze_graph,
            'health': self.handle_health,
        }
    
    def handle_detect_communities(self, params: Dict) -> Dict:
        """Detect communities using Leiden algorithm."""
        nodes = params.get('nodes', [])
        edges = params.get('edges', [])
        resolution = params.get('resolution', 1.0)
        hierarchical = params.get('hierarchical', True)
        
        return detect_communities_leiden(nodes, edges, resolution, hierarchical)
    
    def handle_detect_hyperedges(self, params: Dict) -> Dict:
        """Detect hyperedges in the graph."""
        nodes = params.get('nodes', [])
        edges = params.get('edges', [])
        
        return detect_all_hyperedges(nodes, edges)
    
    def handle_analyze_graph(self, params: Dict) -> Dict:
        """Full graph analysis: communities + hyperedges."""
        nodes = params.get('nodes', [])
        edges = params.get('edges', [])
        resolution = params.get('resolution', 1.0)
        hierarchical = params.get('hierarchical', True)
        
        # Run both analyses
        communities_result = detect_communities_leiden(
            nodes, edges, resolution, hierarchical
        )
        hyperedges_result = detect_all_hyperedges(nodes, edges)
        
        return {
            'communities': communities_result,
            'hyperedges': hyperedges_result,
            'metadata': {
                'algorithm': 'leiden',
                'resolution': resolution,
                'hierarchical': hierarchical,
                'totalNodes': len(nodes),
                'totalEdges': len(edges)
            }
        }
    
    def handle_health(self, params: Dict) -> Dict:
        """Health check - return available capabilities."""
        return {
            'status': 'healthy',
            'capabilities': [
                'detectCommunities',
                'detectHyperedges',
                'analyzeGraph'
            ],
            'algorithms': {
                'communityDetection': ['leiden', 'louvain'],
                'hyperedgeDetection': [
                    'import-clique',
                    'co-location',
                    'export-family',
                    'module-cluster'
                ]
            }
        }
    
    def process_request(self, request: Dict) -> Dict:
        """Process a single JSON-RPC request."""
        jsonrpc = request.get('jsonrpc', '2.0')
        method_name = request.get('method')
        params = request.get('params', {})
        request_id = request.get('id')
        
        if not method_name:
            return self.make_error(-32600, 'Invalid Request: missing method', request_id)
        
        if method_name not in self.methods:
            return self.make_error(-32601, f'Method not found: {method_name}', request_id)
        
        try:
            result = self.methods[method_name](params)
            return {
                'jsonrpc': jsonrpc,
                'result': result,
                'id': request_id
            }
        except Exception as e:
            traceback_str = traceback.format_exc()
            sys.stderr.write(f"Error processing {method_name}: {traceback_str}\n")
            sys.stderr.flush()
            return self.make_error(-32603, str(e), request_id)
    
    def make_error(self, code: int, message: str, request_id: Any) -> Dict:
        """Create an error response."""
        return {
            'jsonrpc': '2.0',
            'error': {
                'code': code,
                'message': message
            },
            'id': request_id
        }
    
    def run(self):
        """Main server loop - read from stdin, write to stdout."""
        sys.stderr.write("Graphify sidecar server started\n")
        sys.stderr.flush()
        
        while True:
            try:
                line = sys.stdin.readline()
                if not line:
                    break
                
                line = line.strip()
                if not line:
                    continue
                
                try:
                    request = json.loads(line)
                except json.JSONDecodeError as e:
                    response = self.make_error(-32700, f'Parse error: {e}', None)
                    print(json.dumps(response), flush=True)
                    continue
                
                response = self.process_request(request)
                print(json.dumps(response), flush=True)
                
            except KeyboardInterrupt:
                break
            except Exception as e:
                sys.stderr.write(f"Server error: {e}\n")
                sys.stderr.flush()
        
        sys.stderr.write("Graphify sidecar server stopped\n")
        sys.stderr.flush()


def main():
    """Entry point."""
    server = SidecarServer()
    server.run()


if __name__ == '__main__':
    main()
