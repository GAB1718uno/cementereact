declare module '*.geojson' {
    import { GeoJSON } from 'geojson';
    const value: GeoJSON;
    export default value;
  }
  declare module 'graphlib/lib/graph' {
  import { Graph } from 'graphlib';
  export default Graph;
}

declare module "dijkstrajs" {
  type Graph = {
    [node: string]: {
      [neighbor: string]: number;
    };
  };

  export function find_path(graph: Graph, start: string, end: string): string[];
}