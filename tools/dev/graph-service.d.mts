import type { Projection } from '../graph/project.ts';
export function graphService(nodes: number): Promise<{ want: Pick<Projection, 'nodes' | 'rels'>; answer: (request: Request) => Promise<Response> }>;
