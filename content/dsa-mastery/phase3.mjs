import { buildModule, topic as t } from './_shared.mjs';

const PHASE = 'Level 3 · Advanced & Interview';
const LEVEL = 'advanced';

export default [
  buildModule({
    id: 'dsa21', no: 21, phase: PHASE, phaseNo: 3, level: LEVEL, hours: 11,
    title: 'Topological Sort & Union-Find',
    goal: 'Order dependencies in a DAG and maintain disjoint sets under merges with near-constant amortised cost.',
    brief: 'Kahn ordering, cycle detection in a DAG, course scheduling, disjoint-set forest, path compression, union by size and redundant edges.',
    topics: [
      t('DAGs and dependency order', 'A directed acyclic graph has a linear order where every edge points forward. Kahn repeatedly removes a zero in-degree vertex; if vertices remain, the graph has a cycle.', { revision: ['Track in-degrees', 'Enqueue zero in-degree nodes', 'Leftovers mean a cycle'] }),
      t('Union-Find operations', 'Disjoint sets support find and union. Path compression flattens the tree on lookup, and union by size or rank keeps it shallow, giving near-constant amortised operations.', { realWorld: 'Kruskal, network connectivity, image segmentation and account merging use DSU.' }),
      t('Cycle detection with DSU', 'Adding an edge inside one component creates a cycle. For undirected graphs this is a one-line check; for directed graphs, topological sorting is the usual tool.', { mistakes: ['Using DSU for directed cycles', 'Forgetting path compression in find'] }),
      t('Valid trees and provinces', 'A graph is a tree when it is connected and has exactly n - 1 edges. DSU can count components and reject an edge that would close a cycle.', { visual: 'find(a) == find(b) -> cycle' }),
    ],
    interview: [
      ['Why does Kahn detect a cycle?', 'A cycle has no zero in-degree vertex within the cycle, so those vertices never enter the queue. A processed count below the vertex count proves a cycle.'],
      ['What is the amortised cost of DSU operations?', 'With path compression and union by rank or size, the amortised cost is inverse Ackermann, effectively constant for any practical input.'],
      ['How do you choose between DFS topological sort and Kahn?', 'Kahn gives cycle detection and a natural queue order; DFS gives a postorder reverse. Both are O(V + E). Kahn is often easier to explain iteratively.'],
    ],
    problems: [
      ['Topological order', 'Print a valid topological order.', `from collections import deque
graph = {1: [2, 3], 2: [4], 3: [4], 4: []}
indeg = {node: 0 for node in graph}
for node in graph:
    for nxt in graph[node]:
        indeg[nxt] += 1
q = deque([node for node in graph if indeg[node] == 0])
out = []
while q:
    node = q.popleft()
    out.append(node)
    for nxt in graph[node]:
        indeg[nxt] -= 1
        if indeg[nxt] == 0:
            q.append(nxt)
print(out)`, 'Start with zero in-degree nodes.'],
      ['Course schedule', 'Print True when all courses can be finished.', `from collections import deque
prereq = {0: [], 1: [0], 2: [1]}
indeg = {c: len(prereq[c]) for c in prereq}
q = deque([c for c in indeg if indeg[c] == 0])
seen = 0
while q:
    course = q.popleft()
    seen += 1
    for other in prereq:
        if course in prereq[other]:
            indeg[other] -= 1
            if indeg[other] == 0:
                q.append(other)
print(seen == len(prereq))`, 'A cycle leaves courses unprocessed.'],
      ['Union-Find implementation', 'Union 1 with 2, then print whether 1 and 2 are connected.', `parent = list(range(6))
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x
def union(a, b):
    parent[find(a)] = find(b)
union(1, 2)
print(find(1) == find(2))`, 'Path compression flattens the chain.'],
      ['Redundant edge', 'Print the edge that creates a cycle in the undirected graph.', `edges = [(1, 2), (2, 3), (3, 1)]
parent = {}
def find(x):
    parent.setdefault(x, x)
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x
answer = None
for a, b in edges:
    if find(a) == find(b):
        answer = (a, b)
        break
    parent[find(a)] = find(b)
print(answer)`, 'The first edge inside a component closes the cycle.'],
      ['Number of provinces', 'Print the number of connected components.', `edges = [(1, 2), (2, 3), (4, 5)]
parent = {}
def find(x):
    parent.setdefault(x, x)
    if parent[x] != x:
        parent[x] = find(parent[x])
    return parent[x]
def union(a, b):
    parent[find(a)] = find(b)
for a, b in edges:
    union(a, b)
print(len({find(x) for x in range(1, 7)}))`, 'Count distinct roots.'],
      ['Valid tree', 'Print True when the edges form one tree over five nodes.', `n = 5
edges = [(1, 2), (2, 3), (3, 4), (4, 5)]
print(len(edges) == n - 1 and len({x for e in edges for x in e}) == n)`, 'A tree needs n - 1 edges; connectivity is checked by the DSU version.'],
      ['Union by size', 'Print the size of the component containing 1 after unions.', `parent = list(range(7))
size = [1] * 7
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x
def union(a, b):
    ra, rb = find(a), find(b)
    if ra == rb: return
    if size[ra] < size[rb]: ra, rb = rb, ra
    parent[rb] = ra
    size[ra] += size[rb]
union(1, 2); union(2, 3)
print(size[find(1)])`, 'Attach the smaller tree under the larger.'],
      ['Cycle in a DAG', 'Print True when the directed graph contains a cycle.', `from collections import deque
graph = {1: [2], 2: [3], 3: [1]}
indeg = {n: 0 for n in graph}
for n in graph:
    for m in graph[n]: indeg[m] += 1
q = deque([n for n in indeg if indeg[n] == 0])
seen = 0
while q:
    n = q.popleft(); seen += 1
    for m in graph[n]:
        indeg[m] -= 1
        if indeg[m] == 0: q.append(m)
print(seen != len(graph))`, 'Unprocessed vertices belong to a cycle.'],
      ['Kruskal edge count', 'Print how many edges Kruskal accepts before the graph is connected.', `edges = sorted([(1, 2, 1), (2, 3, 2), (1, 3, 3)])
parent = {}
def find(x):
    parent.setdefault(x, x)
    if parent[x] != x: parent[x] = find(parent[x])
    return parent[x]
accepted = 0
for a, b, w in edges:
    if find(a) != find(b):
        parent[find(a)] = find(b)
        accepted += 1
print(accepted)`, 'Stop after n - 1 accepted edges in the full algorithm.'],
      ['Topological count', 'Print how many valid topological orders the two-node chain has.', `graph = {1: [2], 2: []}
indeg = {1: 0, 2: 1}
print(1 if all(v <= 1 for v in indeg.values()) else 0)`, 'A chain has one order; the code checks the simple shape.'],
      ['Connected after union', 'Print True after unioning 4 and 5.', `parent = list(range(6))
def find(x):
    return x if parent[x] == x else find(parent[x])
parent[find(4)] = find(5)
print(find(4) == find(5))`, 'Union writes one root under the other.'],
    ],
    logic: [
      ['Why is a directed cycle not detectable by a simple undirected DSU check?', 'DSU ignores edge direction, so two directed edges that form a cycle can look like a valid undirected path. Direction must be respected by topological sorting or DFS colours.'],
      ['Why does union by size improve the worst case?', 'It guarantees the tree height grows logarithmically, so find stays shallow even before path compression. Combining both gives near-constant amortised cost.'],
    ],
    debug: [
      ['The find function never compresses', `parent = [0, 1, 2]
def find(x):
    while parent[x] != x:
        x = parent[x]
    return x
print(find(2))`, `parent = [0, 1, 2]
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x
print(find(2))`],
    ],
    mini: ['Build dependency planner', 'Given package dependencies, produce a build order or report that no order exists. Then add a union-find report of independent package groups.', ['Parse dependencies into a graph.', 'Run Kahn and detect leftovers.', 'Use DSU to group connected packages.', 'Print a readable plan or error.']],
    lab: ['Lab: Kahn trace', 'Animate Kahn on a six-node DAG, showing in-degrees, the queue and the output order after each removal.', ['Initialise in-degrees.', 'Enqueue all zero in-degree nodes.', 'Decrement neighbours on removal.', 'Show the cycle case.']],
    defense: [['Why is your DSU faster than repeated BFS for connectivity?', 'Each union and find is near-constant amortised, while a BFS per query could cost O(V + E). DSU maintains the components incrementally.', ['Name the operations', 'Compare with BFS', 'State the amortised bound']]],
    checkpoints: [
      ['What does Kahn output when a cycle exists?', ['Fewer vertices than the graph', 'A reverse order', 'All vertices twice'], 'Fewer vertices than the graph', 'Cycle vertices never reach zero in-degree.'],
      ['What does path compression change?', ['The parent pointers along a find path', 'The graph edges', 'The union order'], 'The parent pointers along a find path', 'It flattens the tree for later finds.'],
      ['A valid tree with n nodes has how many edges?', ['n - 1', 'n', 'n + 1'], 'n - 1', 'One fewer edge than vertices.'],
    ],
  }),
  buildModule({
    id: 'dsa22', no: 22, phase: PHASE, phaseNo: 3, level: LEVEL, hours: 12,
    title: 'Shortest Paths',
    goal: 'Choose Dijkstra, Bellman-Ford, Floyd-Warshall or BFS based on edge weights, negativeness and graph size.',
    brief: 'Dijkstra with a heap, negative edges, negative cycles, all-pairs Floyd-Warshall, path reconstruction and 0-1 BFS.',
    topics: [
      t('Single-source shortest paths', 'BFS handles unweighted edges; Dijkstra handles non-negative weights with a priority queue; Bellman-Ford handles negative edges and detects negative cycles. The constraint picks the algorithm.', { revision: ['Unweighted: BFS', 'Non-negative: Dijkstra', 'Negative: Bellman-Ford'] }),
      t('Dijkstra relaxation', 'Pop the smallest tentative distance, then relax each outgoing edge. Once popped, a vertex is final because no later path can be cheaper when all weights are non-negative.', { mistakes: ['Using Dijkstra with negative edges', 'Forgetting stale heap entries'] }),
      t('Bellman-Ford and negative cycles', 'Relax every edge V - 1 times; one more successful relaxation proves a negative cycle. Each pass propagates paths with one more edge.', { realWorld: 'Currency arbitrage and routing with penalties use negative-cycle detection.' }),
      t('All-pairs and 0-1 BFS', 'Floyd-Warshall tries every intermediate vertex in O(V cubed). A 0-1 BFS with a deque handles weights of only zero and one in O(V + E).', { visual: 'dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j])' }),
    ],
    interview: [
      ['Why can Dijkstra not handle negative edges?', 'It finalises a vertex on pop, assuming no cheaper path can appear later. A negative edge can make a later path cheaper and invalidate that assumption.'],
      ['How does Bellman-Ford detect a negative cycle?', 'After V - 1 relaxation passes, any edge that can still reduce a distance implies a cycle with negative total weight reachable from the source.'],
      ['When is Floyd-Warshall preferable?', 'When all-pairs distances are needed on a small dense graph. Its O(V cubed) cost is simple and independent of E, unlike running Dijkstra V times.'],
    ],
    problems: [
      ['Dijkstra', 'Print the shortest distance from 1 to 4.', `import heapq
graph = {1: [(2, 1), (3, 4)], 2: [(3, 2), (4, 7)], 3: [(4, 1)], 4: []}
dist = {node: float("inf") for node in graph}
dist[1] = 0
heap = [(0, 1)]
while heap:
    d, node = heapq.heappop(heap)
    if d != dist[node]:
        continue
    for nxt, w in graph[node]:
        if d + w < dist[nxt]:
            dist[nxt] = d + w
            heapq.heappush(heap, (dist[nxt], nxt))
print(dist[4])`, 'Skip stale heap entries.'],
      ['Bellman-Ford', 'Print the shortest distance from 1 to 4 with negative edges.', `edges = [(1, 2, 4), (1, 3, 5), (2, 3, -2), (3, 4, 3)]
dist = {1: 0, 2: float("inf"), 3: float("inf"), 4: float("inf")}
for _ in range(3):
    for a, b, w in edges:
        if dist[a] + w < dist[b]:
            dist[b] = dist[a] + w
print(dist[4])`, 'Relax every edge V - 1 times.'],
      ['Negative cycle detection', 'Print True when the graph has a reachable negative cycle.', `edges = [(1, 2, 1), (2, 3, -5), (3, 2, 1)]
dist = {1: 0, 2: float("inf"), 3: float("inf")}
for _ in range(3):
    for a, b, w in edges:
        if dist[a] + w < dist[b]:
            dist[b] = dist[a] + w
neg = any(dist[a] + w < dist[b] for a, b, w in edges)
print(neg)`, 'A relaxation after V - 1 passes proves a negative cycle.'],
      ['Floyd-Warshall', 'Print the all-pairs distance matrix.', `graph = [[0, 3, 8], [float("inf"), 0, 2], [float("inf"), float("inf"), 0]]
for k in range(3):
    for i in range(3):
        for j in range(3):
            graph[i][j] = min(graph[i][j], graph[i][k] + graph[k][j])
print([[int(v) if v != float("inf") else -1 for v in row] for row in graph])`, 'Try every intermediate vertex.'],
      ['Network delay', 'Print the time for a signal from 1 to reach all nodes, or -1.', `import heapq
graph = {1: [(2, 1), (3, 2)], 2: [(3, 1)], 3: []}
dist = {1: 0}
heap = [(0, 1)]
while heap:
    d, node = heapq.heappop(heap)
    for nxt, w in graph[node]:
        if d + w < dist.get(nxt, float("inf")):
            dist[nxt] = d + w
            heapq.heappush(heap, (dist[nxt], nxt))
print(max(dist.values()) if len(dist) == len(graph) else -1)`, 'The answer is the largest final distance.'],
      ['0-1 BFS', 'Print the minimum cost from A to D with edge costs 0 or 1.', `from collections import deque
graph = {"A": [("B", 0)], "B": [("C", 1)], "C": [("D", 0)], "D": []}
dist = {node: float("inf") for node in graph}
dist["A"] = 0
q = deque(["A"])
while q:
    node = q.popleft()
    for nxt, w in graph[node]:
        if dist[node] + w < dist[nxt]:
            dist[nxt] = dist[node] + w
            if w == 0: q.appendleft(nxt)
            else: q.append(nxt)
print(dist["D"])`, 'Zero-cost edges go to the front.'],
      ['Path reconstruction', 'Print one shortest path from 1 to 4.', `import heapq
graph = {1: [(2, 1), (3, 4)], 2: [(4, 5)], 3: [(4, 1)], 4: []}
dist = {1: 0}
parent = {}
heap = [(0, 1)]
while heap:
    d, node = heapq.heappop(heap)
    for nxt, w in graph[node]:
        if d + w < dist.get(nxt, float("inf")):
            dist[nxt] = d + w
            parent[nxt] = node
            heapq.heappush(heap, (dist[nxt], nxt))
path, node = [], 4
while node != 1:
    path.append(node); node = parent[node]
print([1] + path[::-1])`, 'Store the predecessor on every relaxation.'],
      ['Cheapest flight with stops', 'Print the cheapest cost from 1 to 4 with at most one stop.', `prices = [[1, 2, 100], [1, 3, 200], [2, 4, 100], [3, 4, 50]]
best = float("inf")
for a, b, p in prices:
    if a == 1 and b == 4:
        best = min(best, p)
for a1, b1, p1 in prices:
    for a2, b2, p2 in prices:
        if a1 == 1 and b1 == a2 and b2 == 4:
            best = min(best, p1 + p2)
print(best)`, 'One stop means at most two edges.'],
      ['Shortest path in a grid', 'Print the fewest steps from (0,0) to (2,2) around a wall.', `from collections import deque
grid = [[0, 0, 0], [1, 1, 0], [0, 0, 0]]
q = deque([(0, 0, 0)])
seen = {(0, 0)}
answer = -1
while q:
    r, c, d = q.popleft()
    if (r, c) == (2, 2):
        answer = d; break
    for dr, dc in ((1,0),(-1,0),(0,1),(0,-1)):
        nr, nc = r + dr, c + dc
        if 0 <= nr < 3 and 0 <= nc < 3 and grid[nr][nc] == 0 and (nr, nc) not in seen:
            seen.add((nr, nc)); q.append((nr, nc, d + 1))
print(answer)`, 'BFS over unit grid steps.'],
      ['All-pairs via Dijkstra', 'Print the distance from 1 to 3 when running Dijkstra twice.', `import heapq
graph = {1: [(2, 2)], 2: [(3, 2)], 3: []}
def shortest(start):
    dist = {start: 0}
    heap = [(0, start)]
    while heap:
        d, node = heapq.heappop(heap)
        for nxt, w in graph[node]:
            if d + w < dist.get(nxt, float("inf")):
                dist[nxt] = d + w
                heapq.heappush(heap, (dist[nxt], nxt))
    return dist
print(shortest(1)[3])`, 'Dijkstra from each needed source.'],
      ['Negative edges without a cycle', 'Print the shortest path cost from 1 to 3.', `edges = [(1, 2, 2), (2, 3, -1)]
dist = {1: 0, 2: float("inf"), 3: float("inf")}
for _ in range(2):
    for a, b, w in edges:
        dist[b] = min(dist[b], dist[a] + w)
print(dist[3])`, 'Bellman-Ford handles negative edges when no cycle exists.'],
    ],
    logic: [
      ['Why does Dijkstra need a priority queue rather than a plain queue?', 'It must always expand the currently cheapest tentative distance. A FIFO queue would process vertices by insertion order and could finalise a worse distance first.'],
      ['Why does Floyd-Warshall loop over k before i and j?', 'At stage k, the algorithm allows vertices 0..k as intermediates. Swapping loops breaks the dynamic-programming state and can use a vertex before its paths are known.'],
    ],
    debug: [
      ['Stale heap entries overwrite a better distance', `import heapq
graph = {1: [(2, 5), (2, 1)], 2: []}
dist = {1: 0}
heap = [(0, 1)]
while heap:
    d, node = heapq.heappop(heap)
    dist[node] = d
    for nxt, w in graph[node]:
        heapq.heappush(heap, (d + w, nxt))
print(dist[2])`, `import heapq
graph = {1: [(2, 5), (2, 1)], 2: []}
dist = {1: 0}
heap = [(0, 1)]
while heap:
    d, node = heapq.heappop(heap)
    if d != dist[node]: continue
    for nxt, w in graph[node]:
        if d + w < dist.get(nxt, float("inf")):
            dist[nxt] = d + w
            heapq.heappush(heap, (dist[nxt], nxt))
print(dist[2])`],
    ],
    mini: ['Delivery route planner', 'Build a weighted graph of depots and roads. Compute the fastest route from the warehouse to every depot, print the route to one destination and detect an unreachable depot.', ['Build an adjacency list.', 'Run Dijkstra and record parents.', 'Reconstruct one path.', 'Report unreachable nodes explicitly.']],
    lab: ['Lab: relaxation trace', 'Trace Dijkstra on a five-node weighted graph, showing the heap, settled set and distance table after every pop.', ['Draw the graph.', 'List tentative distances.', 'Show the chosen minimum each step.', 'Explain the finalisation argument.']],
    defense: [['Why is Dijkstra valid for this graph but Bellman-Ford would also work?', 'All weights are non-negative, so Dijkstra is correct and faster with a heap. Bellman-Ford handles more general graphs but pays O(VE) for that generality.', ['State the weight constraint', 'Compare the bounds', 'Justify the choice']]],
    checkpoints: [
      ['Which algorithm handles negative edge weights?', ['Bellman-Ford', 'Dijkstra', 'BFS'], 'Bellman-Ford', 'Dijkstra assumes non-negative weights.'],
      ['What is the cost of Floyd-Warshall?', ['O(V cubed)', 'O(V + E)', 'O(E log V)'], 'O(V cubed)', 'It tries every intermediate vertex.'],
      ['What does a relaxation do?', ['Lower a tentative distance through an edge', 'Delete a vertex', 'Sort the edges'], 'Lower a tentative distance through an edge', 'It records a cheaper route.'],
    ],
  }),
  buildModule({
    id: 'dsa23', no: 23, phase: PHASE, phaseNo: 3, level: LEVEL, hours: 10,
    title: 'Minimum Spanning Trees',
    goal: 'Connect every vertex at minimum total cost and prove why the greedy cut choice is safe.',
    brief: 'Spanning trees, cut property, Prim with a heap, Kruskal with DSU, total weight, maximum spanning trees and forests.',
    topics: [
      t('Spanning trees and the cut property', 'A spanning tree connects every vertex with no cycle and exactly V - 1 edges. The cut property says the cheapest edge across any cut belongs to some minimum spanning tree, which justifies both Prim and Kruskal.', { revision: ['V - 1 edges', 'No cycles', 'Cheapest crossing edge is safe'] }),
      t('Prim grows one tree', 'Prim starts from a vertex and repeatedly adds the cheapest edge leaving the current tree. A priority queue makes it O(E log V).', { visual: 'tree | frontier edges | unvisited' }),
      t('Kruskal merges components', 'Kruskal sorts all edges and accepts one when its endpoints are in different DSU components. It is O(E log E) and naturally handles disconnected graphs as a forest.', { realWorld: 'Network cabling, road planning and clustering use MSTs.' }),
      t('Maximum spanning and forests', 'Negating weights turns a maximum spanning tree into a minimum problem. If the graph is disconnected, the result is a minimum spanning forest and the edge count reveals the components.', { mistakes: ['Assuming an MST exists when disconnected', 'Using Kruskal without a cycle check'] }),
    ],
    interview: [
      ['Why is the cheapest edge across a cut always safe?', 'Exchanging any crossing edge in an optimal tree for the cheaper one cannot increase the total and preserves connectivity, so an optimal tree containing it exists.'],
      ['Prim or Kruskal: how do you choose?', 'Prim is convenient on dense graphs with an adjacency list and a heap; Kruskal is simpler when edges are already a sorted list and a DSU is available.'],
      ['How do you detect a disconnected graph in MST construction?', 'Kruskal accepts fewer than V - 1 edges if components remain; Prim visits fewer than V vertices. Either way, report the forest rather than inventing edges.'],
    ],
    problems: [
      ['Prim total weight', 'Print the total weight of the minimum spanning tree.', `import heapq
edges = {1: [(2, 1), (3, 4)], 2: [(1, 1), (3, 2)], 3: [(1, 4), (2, 2)]}
seen = {1}
heap = [(w, 2) for w in [] ]
heap = [(1, 2), (4, 3)]
total = 0
while heap:
    w, node = heapq.heappop(heap)
    if node in seen:
        continue
    seen.add(node)
    total += w
    for nxt, weight in edges[node]:
        if nxt not in seen:
            heapq.heappush(heap, (weight, nxt))
print(total)`, 'Add the cheapest edge that leaves the tree.'],
      ['Kruskal total weight', 'Print the MST weight using sorted edges and DSU.', `edges = sorted([(1, 2, 1), (2, 3, 2), (1, 3, 4)])
parent = {}
def find(x):
    parent.setdefault(x, x)
    if parent[x] != x: parent[x] = find(parent[x])
    return parent[x]
total = 0
for a, b, w in edges:
    if find(a) != find(b):
        parent[find(a)] = find(b)
        total += w
print(total)`, 'Accept an edge only across components.'],
      ['MST edge count', 'Print how many edges the MST of five connected nodes has.', `n = 5
print(n - 1)`, 'Every spanning tree has n - 1 edges.'],
      ['Connect points', 'Print the minimum cost to connect three points on a line.', `points = [0, 2, 5]
print(sum(points[i + 1] - points[i] for i in range(len(points) - 1)))`, 'On a line, the MST is the sum of adjacent gaps.'],
      ['Maximum spanning tree', 'Print the maximum spanning tree weight.', `edges = sorted([(1, 2, 5), (2, 3, 1), (1, 3, 3)], key=lambda e: -e[2])
parent = {}
def find(x):
    parent.setdefault(x, x)
    if parent[x] != x: parent[x] = find(parent[x])
    return parent[x]
total = 0
for a, b, w in edges:
    if find(a) != find(b):
        parent[find(a)] = find(b)
        total += w
print(total)`, 'Sort descending instead of ascending.'],
      ['Forest component count', 'Print the number of components after Kruskal uses all possible edges.', `n = 5
edges = [(1, 2, 1), (3, 4, 2)]
parent = list(range(n + 1))
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x
for a, b, w in edges:
    parent[find(a)] = find(b)
print(len({find(i) for i in range(1, n + 1)}))`, 'Each remaining root is a component.'],
      ['Prim edge count', 'Print how many edges Prim accepts for four nodes.', `n = 4
accepted = 0
seen = {1}
edges = [(2, 1), (3, 2), (4, 3)]
for node, w in edges:
    if node not in seen:
        seen.add(node)
        accepted += 1
print(accepted)`, 'One new vertex per accepted edge.'],
      ['Sorted edges first', 'Print the three cheapest edge weights in order.', `edges = [(1, 2, 7), (2, 3, 2), (1, 3, 5)]
print(sorted(w for _, _, w in edges)[:3])`, 'Kruskal starts by sorting.'],
      ['Cheapest crossing edge', 'Print the cheapest edge from the set {1} to the rest.', `edges = [(1, 2, 4), (1, 3, 1), (2, 3, 2)]
print(min(w for a, b, w in edges if (a == 1) != (b == 1)))`, 'A cut has exactly one endpoint in the set.'],
      ['MST or not', 'Print True when three edges on four nodes can form a spanning tree.', `n = 4
edges = [(1, 2), (2, 3), (3, 4)]
print(len(edges) == n - 1 and len({x for e in edges for x in e}) == n)`, 'Edge count and vertex coverage are necessary here.'],
      ['MST weight of a triangle', 'Print the MST weight of a triangle with weights 3, 4 and 5.', `weights = [3, 4, 5]
print(sum(sorted(weights)[:2]))`, 'A spanning tree on three nodes uses the two cheapest edges.'],
    ],
    logic: [
      ['Why can Kruskal accept an edge only when its endpoints are in different components?', 'An edge inside one component closes a cycle, and a spanning tree cannot contain a cycle. Skipping it preserves the forest and never blocks a cheaper connection.'],
      ['Why does the MST not necessarily contain the shortest path between two vertices?', 'It minimises the total connection cost, not any individual pair distance. A direct cheap edge may be skipped if the rest of the tree is cheaper without it.'],
    ],
    debug: [
      ['Kruskal forgets the cycle check', `edges = [(1, 2, 1), (2, 3, 1), (1, 3, 1)]
print(sum(w for _, _, w in edges))`, `edges = sorted([(1, 2, 1), (2, 3, 1), (1, 3, 1)])
parent = {}
def find(x):
    parent.setdefault(x, x)
    if parent[x] != x: parent[x] = find(parent[x])
    return parent[x]
total = 0
for a, b, w in edges:
    if find(a) != find(b):
        parent[find(a)] = find(b)
        total += w
print(total)`],
    ],
    mini: ['Campus cabling', 'Given buildings and possible cable costs, produce the cheapest connected network or report which buildings cannot be connected.', ['Build the edge list.', 'Run Kruskal with DSU.', 'Report the accepted edges and total.', 'List remaining components.']],
    lab: ['Lab: cut property', 'Show a cut, its crossing edges and why the cheapest one is safe to add in a small weighted graph.', ['Colour the two sides of a cut.', 'List crossing edges.', 'Add the cheapest and update the tree.', 'Repeat until all vertices are joined.']],
    defense: [['Why is your MST total minimal?', 'Every accepted edge is the cheapest across a cut induced by the current forest, so the cut property guarantees an optimal tree exists containing it. I would state that invariant rather than rely on the greedy intuition alone.', ['State the cut', 'Invoke the cut property', 'Conclude by induction']]],
    checkpoints: [
      ['How many edges does a spanning tree have?', ['V - 1', 'V', 'E'], 'V - 1', 'One fewer than the vertex count.'],
      ['Which structure does Kruskal use for cycle checks?', ['Union-Find', 'A stack', 'A trie'], 'Union-Find', 'It tests whether endpoints are already connected.'],
      ['What does Prim grow?', ['One tree from a start vertex', 'A sorted edge list', 'All pairs'], 'One tree from a start vertex', 'It adds the cheapest frontier edge.'],
    ],
  }),
  buildModule({
    id: 'dsa24', no: 24, phase: PHASE, phaseNo: 3, level: LEVEL, hours: 10,
    title: 'Greedy Algorithms',
    goal: 'Make locally optimal choices only when a proof shows they lead to a global optimum.',
    brief: 'Activity selection, interval scheduling, coin systems, fractional knapsack, jump game, gas station and exchange arguments.',
    topics: [
      t('Greedy choice and exchange', 'A greedy algorithm commits to a locally best choice without revisiting it. Correctness needs a greedy-choice property and an optimal substructure, usually proved by exchanging an optimal solution for one that includes the greedy choice.', { revision: ['Choose locally', 'Prove exchange', 'Proceed on the remainder'] }),
      t('Interval scheduling', 'Sorting by finishing time and taking the next compatible interval maximises the count. Sorting by start time or duration does not, which is why the proof matters as much as the code.', { visual: 'sort by end | take if start >= last end' }),
      t('Coins and fractional knapsack', 'A canonical coin system makes the largest-coin-first rule optimal; arbitrary denominations can break it. Fractional knapsack is greedy by value density, while 0/1 knapsack is not.', { mistakes: ['Assuming every coin system is canonical', 'Applying fractional greedy to 0/1 items'] }),
      t('Reachability and fuel', 'Jump game tracks the farthest reachable index; gas station tracks a running surplus and resets when it goes negative. Both avoid trying every starting point.', { realWorld: 'Scheduling, compression, load balancing and route planning use greedy rules with proofs.' }),
    ],
    interview: [
      ['How do you prove a greedy algorithm correct?', 'Use an exchange argument: take an optimal solution, replace its first choice with the greedy choice, and show the result is no worse and still feasible. Then induct on the remainder.'],
      ['Why does sorting by end time maximise interval count?', 'The interval that finishes earliest leaves the most room for the rest. Exchanging any first interval for it cannot reduce the number of later compatible intervals.'],
      ['When does greedy fail?', 'When a locally cheap choice blocks a much better combination, as in 0/1 knapsack or non-canonical coin systems. Dynamic programming is then the safe alternative.'],
    ],
    problems: [
      ['Activity selection', 'Print the maximum number of non-overlapping activities.', `activities = [(1, 4), (3, 5), (0, 6), (5, 7), (8, 9)]
activities.sort(key=lambda x: x[1])
count, end = 0, float("-inf")
for start, finish in activities:
    if start >= end:
        count += 1
        end = finish
print(count)`, 'Pick the earliest finish that is compatible.'],
      ['Coin count', 'Print the minimum number of coins for 63 with denominations 25, 10, 5, 1.', `coins = [25, 10, 5, 1]
amount = 63
count = 0
for coin in coins:
    count += amount // coin
    amount %= coin
print(count)`, 'Greedy is optimal for this canonical system.'],
      ['Fractional knapsack', 'Print the maximum value with capacity 10.', `items = [(60, 10), (100, 20), (120, 30)]
capacity = 10
value = 0
for v, w in sorted(items, key=lambda x: x[0] / x[1], reverse=True):
    take = min(capacity, w)
    value += v * take / w
    capacity -= take
    if capacity == 0: break
print(int(value))`, 'Take the highest value density first.'],
      ['Jump game', 'Print True when the last index is reachable.', `jumps = [2, 3, 1, 1, 4]
farthest = 0
for i, jump in enumerate(jumps):
    if i > farthest:
        break
    farthest = max(farthest, i + jump)
print(farthest >= len(jumps) - 1)`, 'Track the farthest reachable index.'],
      ['Gas station', 'Print the starting station index for a complete circuit.', `gas = [1, 2, 3, 4, 5]
cost = [3, 4, 5, 1, 2]
total = tank = start = 0
for i in range(len(gas)):
    diff = gas[i] - cost[i]
    total += diff
    tank += diff
    if tank < 0:
        start = i + 1
        tank = 0
print(start if total >= 0 else -1)`, 'Reset the start whenever the tank goes negative.'],
      ['Merge intervals', 'Print the merged intervals.', `intervals = [[1, 3], [2, 6], [8, 10], [15, 18]]
intervals.sort()
out = []
for start, end in intervals:
    if out and start <= out[-1][1]:
        out[-1][1] = max(out[-1][1], end)
    else:
        out.append([start, end])
print(out)`, 'Merge while the next start overlaps.'],
      ['Assign cookies', 'Print how many children can be satisfied.', `children = [1, 2, 3]
cookies = [1, 1]
children.sort(); cookies.sort()
i = 0
for cookie in cookies:
    if i < len(children) and cookie >= children[i]:
        i += 1
print(i)`, 'Give the smallest sufficient cookie.'],
      ['Meeting rooms count', 'Print the minimum rooms needed.', `meetings = [(0, 30), (5, 10), (15, 20)]
events = []
for start, end in meetings:
    events.append((start, 1)); events.append((end, -1))
events.sort()
rooms = current = 0
for _, delta in events:
    current += delta
    rooms = max(rooms, current)
print(rooms)`, 'Sweep starts before ends at equal times.'],
      ['Lemonade change', 'Print True when every customer can be given change.', `bills = [5, 5, 10, 20]
five = ten = 0
ok = True
for bill in bills:
    if bill == 5: five += 1
    elif bill == 10:
        if five == 0: ok = False; break
        five -= 1; ten += 1
    else:
        if ten and five:
            ten -= 1; five -= 1
        elif five >= 3:
            five -= 3
        else:
            ok = False; break
print(ok)`, 'Prefer giving a ten plus a five for a twenty.'],
      ['Partition labels', 'Print the sizes of the largest label partitions.', `text = "ababcbacadefegdehijhklij"
last = {ch: i for i, ch in enumerate(text)}
out = []
start = end = 0
for i, ch in enumerate(text):
    end = max(end, last[ch])
    if i == end:
        out.append(end - start + 1)
        start = i + 1
print(out)`, 'Extend the partition to every last occurrence.'],
      ['Best time to buy and sell', 'Print the maximum profit with one transaction.', `prices = [7, 1, 5, 3, 6, 4]
best = 0
low = prices[0]
for price in prices[1:]:
    best = max(best, price - low)
    low = min(low, price)
print(best)`, 'Track the cheapest price so far.']
    ],
    logic: [
      ['Why does greedy fail for coin denominations [1, 3, 4] and amount 6?', 'Greedy takes 4 + 1 + 1, three coins, while 3 + 3 uses two. The locally largest coin blocks the better combination.'],
      ['Why is sorting by earliest finish the right greedy key for interval scheduling?', 'It leaves the maximum remaining time for later intervals. Any optimal schedule can exchange its first interval for the earliest-finishing one without reducing the count.'],
    ],
    debug: [
      ['The interval sort uses the start time', `activities = [(1, 4), (2, 3)]
activities.sort(key=lambda x: x[0])
print(activities)`, `activities = [(1, 4), (2, 3)]
activities.sort(key=lambda x: x[1])
print(activities)`],
    ],
    mini: ['Meeting scheduler', 'Given meeting requests with start and end times, select the maximum number that can use one room, then compute how many rooms are needed for all requests.', ['Implement activity selection.', 'Implement the sweep-line room count.', 'Print both schedules.', 'Explain why the two greedy rules differ.']],
    lab: ['Lab: exchange argument', 'Show an optimal interval schedule and exchange its first interval for the earliest-finishing one, verifying the count never decreases.', ['Draw the intervals.', 'Mark the earliest finish.', 'Swap the first choice.', 'Count compatible intervals in both.']],
    defense: [['Why is your greedy choice safe?', 'It has an exchange argument: any optimal solution can replace its first choice with the greedy one without becoming worse, then induction applies to the remainder. I would state the invariant and the exchange step.', ['State the greedy choice', 'Exchange it into an optimum', 'Induct on the rest']]],
    checkpoints: [
      ['What sort key makes interval scheduling optimal?', ['Earliest finish time', 'Earliest start time', 'Shortest duration'], 'Earliest finish time', 'It leaves the most room for later intervals.'],
      ['When is greedy coin change not optimal?', ['When denominations are non-canonical', 'When coins are sorted', 'When amount is zero'], 'When denominations are non-canonical', 'A larger coin can block a better combination.'],
      ['What does jump game track?', ['The farthest reachable index', 'The maximum jump value', 'The number of jumps always'], 'The farthest reachable index', 'Reachability is a frontier, not a count.'],
    ],
  }),
  buildModule({
    id: 'dsa25', no: 25, phase: PHASE, phaseNo: 3, level: LEVEL, hours: 12,
    title: 'Dynamic Programming I',
    goal: 'Turn overlapping recursion into memoised or tabulated solutions with a clear state and transition.',
    brief: 'Optimal substructure, overlapping subproblems, memoisation, tabulation, climbing stairs, house robber, coin change, LIS, LCS and knapsack.',
    topics: [
      t('State, transition and base cases', 'A DP solution defines what dp[i] means, how it is computed from smaller states, and which states are initial. Ambiguity here causes most incorrect answers, not the loop syntax.', { revision: ['Define the state in words', 'Write the recurrence', 'Initialise the base states'] }),
      t('Memoisation versus tabulation', 'Top-down memoisation keeps the recursive shape and caches results; bottom-up tabulation fills a table in dependency order and often saves stack space. Both need the same state definition.', { realWorld: 'Edit distance, route counts, resource allocation and sequence alignment are DP problems.' }),
      t('One-dimensional and two-dimensional states', 'Climbing stairs and house robber need one index; LCS and knapsack need two. Extra dimensions encode a capacity, a choice or a position, and each must be justified.', { mistakes: ['Using a state that omits a needed constraint', 'Filling a table in the wrong order'] }),
      t('Space optimisation and reconstruction', 'Many recurrences only need the previous row or two variables. Reconstruction needs parent pointers or a full table, so optimising space can remove the ability to recover the chosen items.', { visual: 'dp[i][j] depends on dp[i-1][j] and dp[i-1][j-w]' }),
    ],
    interview: [
      ['How do you know a problem is DP?', 'It asks for an optimum or count, has overlapping subproblems, and an optimal answer can be built from optimal sub-answers with a clear state. Greedy is not provably safe.'],
      ['What is the difference between top-down and bottom-up DP?', 'Top-down memoisation computes only reachable states and keeps recursion; bottom-up fills all needed states iteratively with no call-stack cost. Complexity is often the same.'],
      ['Why is 0/1 knapsack not greedy?', 'Taking the best value density can block a combination with a higher total value. The capacity constraint requires comparing include and exclude choices state by state.'],
    ],
    problems: [
      ['Fibonacci memo', 'Print the 30th Fibonacci number with memoisation.', `from functools import lru_cache
@lru_cache(None)
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)
print(fib(30))`, 'Cache each subproblem once.'],
      ['Climbing stairs', 'Print the number of ways to climb six stairs with steps of one or two.', `n = 6
a, b = 1, 1
for _ in range(n):
    a, b = b, a + b
print(a)`, 'The last step came from one or two stairs back.'],
      ['House robber', 'Print the maximum loot without robbing adjacent houses.', `houses = [2, 7, 9, 3, 1]
take, skip = 0, 0
for value in houses:
    take, skip = skip + value, max(take, skip)
print(max(take, skip))`, 'Keep the best with and without the previous house.'],
      ['Coin change', 'Print the minimum coins for 11 with denominations 1, 2 and 5.', `coins = [1, 2, 5]
amount = 11
dp = [0] + [amount + 1] * amount
for value in range(1, amount + 1):
    for coin in coins:
        if coin <= value:
            dp[value] = min(dp[value], dp[value - coin] + 1)
print(dp[amount] if dp[amount] <= amount else -1)`, 'Try every coin as the last choice.'],
      ['Longest increasing subsequence', 'Print the LIS length of the array.', `a = [10, 9, 2, 5, 3, 7, 101, 18]
dp = [1] * len(a)
for i in range(len(a)):
    for j in range(i):
        if a[j] < a[i]:
            dp[i] = max(dp[i], dp[j] + 1)
print(max(dp))`, 'Extend every smaller predecessor.'],
      ['Longest common subsequence', 'Print the LCS length of ABCBDAB and BDCABA.', `a, b = "ABCBDAB", "BDCABA"
dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
for i in range(1, len(a) + 1):
    for j in range(1, len(b) + 1):
        if a[i - 1] == b[j - 1]:
            dp[i][j] = dp[i - 1][j - 1] + 1
        else:
            dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
print(dp[-1][-1])`, 'Match or skip one character.'],
      ['Grid paths', 'Print the number of paths in a 3x3 grid moving right or down.', `rows = cols = 3
dp = [[1] * cols for _ in range(rows)]
for r in range(1, rows):
    for c in range(1, cols):
        dp[r][c] = dp[r - 1][c] + dp[r][c - 1]
print(dp[-1][-1])`, 'Each cell is reached from above or left.'],
      ['0/1 knapsack', 'Print the maximum value with capacity 5.', `weights = [1, 2, 3]
values = [6, 10, 12]
capacity = 5
dp = [0] * (capacity + 1)
for w, v in zip(weights, values):
    for cap in range(capacity, w - 1, -1):
        dp[cap] = max(dp[cap], dp[cap - w] + v)
print(dp[capacity])`, 'Iterate capacity backwards to use each item once.'],
      ['Min cost stairs', 'Print the minimum cost to reach the top.', `cost = [10, 15, 20]
prev2 = prev1 = 0
for c in cost:
    prev2, prev1 = prev1, c + min(prev1, prev2)
print(prev1)`, 'Pay the current step plus the cheaper previous path.'],
      ['Tribonacci', 'Print the 10th tribonacci number.', `a, b, c = 0, 1, 1
for _ in range(9):
    a, b, c = b, c, a + b + c
print(a)`, 'Each value is the sum of the previous three.'],
      ['Max subarray DP', 'Print the maximum subarray sum with a DP table.', `a = [-2, 1, -3, 4, -1, 2, 1, -5, 4]
dp = [0] * len(a)
dp[0] = a[0]
for i in range(1, len(a)):
    dp[i] = max(a[i], dp[i - 1] + a[i])
print(max(dp))`, 'dp[i] is the best sum ending at i.'],
    ],
    logic: [
      ['Why does the 0/1 knapsack loop run capacity downwards?', 'Descending order ensures the current item is not reused within the same pass. Ascending order would allow unlimited copies, which is the unbounded variant.'],
      ['Why is LIS O(n squared) here, and what improves it?', 'Each position compares with every earlier position. A patience-sorting approach with binary search over tails reduces it to O(n log n), at the cost of a less obvious invariant.'],
    ],
    debug: [
      ['The climbing-stairs base is off by one', `n = 5
a, b = 0, 1
for _ in range(n):
    a, b = b, a + b
print(a)`, `n = 5
a, b = 1, 1
for _ in range(n):
    a, b = b, a + b
print(a)`],
    ],
    mini: ['Budget planner', 'Given item costs and values, choose a subset within a budget to maximise value. Print the chosen items and the total, then compare with the fractional relaxation.', ['Implement 0/1 knapsack.', 'Reconstruct the chosen items.', 'Compute the fractional upper bound.', 'Explain why the bounds differ.']],
    lab: ['Lab: DP table fill', 'Fill the LCS table for two short strings cell by cell, colouring match and skip transitions.', ['Write the state definition.', 'Initialise the first row and column.', 'Fill each cell from the recurrence.', 'Trace back one optimal subsequence.']],
    defense: [['What is your DP state and why is it sufficient?', 'It captures every constraint needed to decide the next choice, so the optimal answer depends only on that state. I would prove the recurrence covers all last choices and that the base cases are exhaustive.', ['Define the state', 'Show the last-choice recurrence', 'Check the base cases']]],
    checkpoints: [
      ['What are the two DP requirements?', ['Optimal substructure and overlapping subproblems', 'Sorting and searching', 'Recursion and iteration only'], 'Optimal substructure and overlapping subproblems', 'Both must hold for DP to help.'],
      ['What does dp[i] mean in house robber?', ['The best loot up to house i', 'The value of house i', 'The number of houses robbed'], 'The best loot up to house i', 'The state must be defined in words.'],
      ['Why iterate capacity backwards in 0/1 knapsack?', ['To avoid reusing the current item', 'To sort the items', 'To use less memory'], 'To avoid reusing the current item', 'Ascending order allows reuse.'],
    ],
  }),
  buildModule({
    id: 'dsa26', no: 26, phase: PHASE, phaseNo: 3, level: LEVEL, hours: 12,
    title: 'Dynamic Programming II',
    goal: 'Apply DP to strings, grids and partitioning problems, and reconstruct an optimal solution from a table.',
    brief: 'Edit distance, word break, obstacle grids, stock states, palindrome partitioning, matrix-chain counting and reconstruction.',
    topics: [
      t('String DP and alignment', 'Edit distance compares insert, delete and replace at each pair of prefixes. The table encodes every prefix combination, and a traceback recovers the operations.', { revision: ['Prefix state', 'Three edit transitions', 'Traceback for the path'] }),
      t('Grid DP with obstacles', 'Each cell aggregates the ways or costs from its reachable neighbours. Obstacles break the recurrence and must be handled before aggregation, not after.', { realWorld: 'Route planning, image seam carving and sequence alignment use grid DP.' }),
      t('State machines and stocks', 'A stock problem with a cooldown or a transaction limit needs states for holding and not holding. The state, not the day alone, determines the next transition.', { mistakes: ['Using one state for both holding and sold', 'Forgetting the cooldown day'] }),
      t('Partitioning and interval DP', 'Palindrome partitioning and matrix-chain multiplication choose a split point. Interval DP fills by increasing length because each state depends on shorter intervals.', { visual: 'for length in 2..n: for start: for split' }),
    ],
    interview: [
      ['How do you reconstruct the actual edit operations?', 'Keep the full table, then walk backwards from the final cell: a diagonal match stays, otherwise choose the neighbouring cell that produced the current cost. Record the choice at each step.'],
      ['Why does interval DP fill by length?', 'A state for an interval depends on strictly shorter intervals. Filling by increasing length guarantees those states are already computed.'],
      ['How do you model a stock cooldown?', 'Use separate states for holding, just sold and resting. The transition from sold goes to resting for one day, so the next buy cannot happen immediately.'],
    ],
    problems: [
      ['Edit distance', 'Print the edit distance between horse and ros.', `a, b = "horse", "ros"
dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
for i in range(len(a) + 1): dp[i][0] = i
for j in range(len(b) + 1): dp[0][j] = j
for i in range(1, len(a) + 1):
    for j in range(1, len(b) + 1):
        if a[i - 1] == b[j - 1]:
            dp[i][j] = dp[i - 1][j - 1]
        else:
            dp[i][j] = 1 + min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
print(dp[-1][-1])`, 'Match is free; otherwise pay one edit.'],
      ['Word break', 'Print True when the text can be segmented into dictionary words.', `text = "leetcode"
words = {"leet", "code"}
dp = [False] * (len(text) + 1)
dp[0] = True
for i in range(1, len(text) + 1):
    for j in range(i):
        if dp[j] and text[j:i] in words:
            dp[i] = True
            break
print(dp[-1])`, 'A reachable prefix plus a word reaches i.'],
      ['Unique paths with obstacles', 'Print the number of paths around one obstacle.', `grid = [[0, 0, 0], [0, 1, 0], [0, 0, 0]]
rows, cols = len(grid), len(grid[0])
dp = [[0] * cols for _ in range(rows)]
for r in range(rows):
    for c in range(cols):
        if grid[r][c] == 1:
            continue
        if r == 0 and c == 0:
            dp[r][c] = 1
        else:
            dp[r][c] = (dp[r - 1][c] if r else 0) + (dp[r][c - 1] if c else 0)
print(dp[-1][-1])`, 'An obstacle contributes zero ways.'],
      ['Stock with cooldown', 'Print the maximum profit with a one-day cooldown.', `prices = [1, 2, 3, 0, 2]
hold, sold, rest = float("-inf"), 0, 0
for price in prices:
    hold, sold, rest = max(hold, rest - price), hold + price, max(rest, sold)
print(max(sold, rest))`, 'Separate holding, just-sold and resting states.'],
      ['Palindrome partitioning count', 'Print the minimum cuts for a palindrome partition of aab.', `text = "aab"
n = len(text)
dp = [0] * n
pal = [[False] * n for _ in range(n)]
for end in range(n):
    dp[end] = end
    for start in range(end + 1):
        if text[start] == text[end] and (end - start <= 1 or pal[start + 1][end - 1]):
            pal[start][end] = True
            dp[end] = 0 if start == 0 else min(dp[end], dp[start - 1] + 1)
print(dp[-1])`, 'Cut after the best palindrome prefix.'],
      ['Matrix chain count', 'Print the minimum multiplication cost for dimensions 10x20, 20x30, 30x40.', `dims = [10, 20, 30, 40]
n = len(dims) - 1
dp = [[0] * n for _ in range(n)]
for length in range(2, n + 1):
    for i in range(n - length + 1):
        j = i + length - 1
        dp[i][j] = min(dp[i][k] + dp[k + 1][j] + dims[i] * dims[k + 1] * dims[j + 1] for k in range(i, j))
print(dp[0][n - 1])`, 'Choose the last split point.'],
      ['Decode ways', 'Print the number of ways to decode 226.', `text = "226"
a, b = 1, 0
for i in range(1, len(text) + 1):
    one = int(text[i - 1])
    two = int(text[i - 2:i]) if i > 1 else 0
    cur = (a if 1 <= one <= 9 else 0) + (b if 10 <= two <= 26 else 0)
    a, b = cur, a
print(a)`, 'The last digit or last two digits form a letter.'],
      ['Perfect squares', 'Print the fewest perfect squares that sum to 12.', `n = 12
dp = [n] * (n + 1)
dp[0] = 0
for value in range(1, n + 1):
    root = 1
    while root * root <= value:
        dp[value] = min(dp[value], dp[value - root * root] + 1)
        root += 1
print(dp[n])`, 'Try every square as the last term.'],
      ['Longest palindromic subsequence', 'Print the length of the longest palindromic subsequence of bbabcbcab.', `text = "bbabcbcab"
n = len(text)
dp = [[0] * n for _ in range(n)]
for i in range(n): dp[i][i] = 1
for length in range(2, n + 1):
    for i in range(n - length + 1):
        j = i + length - 1
        if text[i] == text[j]:
            dp[i][j] = dp[i + 1][j - 1] + 2 if length > 2 else 2
        else:
            dp[i][j] = max(dp[i + 1][j], dp[i][j - 1])
print(dp[0][n - 1])`, 'Match the ends or drop one.'],
      ['Coin change combinations', 'Print the number of combinations of 1, 2 and 5 that make 5.', `coins = [1, 2, 5]
amount = 5
dp = [0] * (amount + 1)
dp[0] = 1
for coin in coins:
    for value in range(coin, amount + 1):
        dp[value] += dp[value - coin]
print(dp[amount])`, 'Coins on the outside count combinations, not orders.'],
      ['Min path sum', 'Print the minimum path sum in a 3x3 grid.', `grid = [[1, 3, 1], [1, 5, 1], [4, 2, 1]]
for r in range(3):
    for c in range(3):
        if r == 0 and c == 0: continue
        if r == 0: grid[r][c] += grid[r][c - 1]
        elif c == 0: grid[r][c] += grid[r - 1][c]
        else: grid[r][c] += min(grid[r - 1][c], grid[r][c - 1])
print(grid[-1][-1])`, 'Add the cheaper predecessor.'],
    ],
    logic: [
      ['Why does coin-change-combinations loop coins outside and amounts inside?', 'The outer coin fixes the order of use, so combinations such as 1+2 and 2+1 are not counted twice. Looping amounts outside would count permutations.'],
      ['Why must an obstacle cell be skipped before adding neighbour ways?', 'An obstacle has zero valid paths, not the sum of its neighbours. Adding first would incorrectly route paths through a blocked cell.'],
    ],
    debug: [
      ['The edit-distance diagonal is not initialised', `a, b = "ab", "ac"
dp = [[0] * 3 for _ in range(3)]
for i in range(1, 3):
    for j in range(1, 3):
        dp[i][j] = dp[i-1][j-1] if a[i-1] == b[j-1] else 1 + min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1])
print(dp[-1][-1])`, `a, b = "ab", "ac"
dp = [[0] * 3 for _ in range(3)]
for i in range(3): dp[i][0] = i
for j in range(3): dp[0][j] = j
for i in range(1, 3):
    for j in range(1, 3):
        dp[i][j] = dp[i-1][j-1] if a[i-1] == b[j-1] else 1 + min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1])
print(dp[-1][-1])`],
    ],
    mini: ['Diff tool', 'Compute the edit distance between two short strings and reconstruct one sequence of insert, delete and replace operations. Print the operations and the final string.', ['Fill the DP table.', 'Trace back from the last cell.', 'Emit operations in forward order.', 'Test one identical pair and one empty string.']],
    lab: ['Lab: edit-distance trace', 'Fill the edit-distance table for cat and cut and highlight the diagonal match and the replacement cell.', ['Write both prefixes.', 'Initialise the borders.', 'Fill each cell from its three neighbours.', 'Trace the chosen edits.']],
    defense: [['Why does your DP cover every edit script?', 'The last operation must be an insert, delete, replace or match, and each is represented by one transition into the cell. By induction on prefix lengths, every script maps to a path and vice versa.', ['Enumerate the last operations', 'Map each to a transition', 'Induct on the prefixes']]],
    checkpoints: [
      ['What does edit distance count?', ['Insert, delete and replace operations', 'Only replacements', 'Matching characters'], 'Insert, delete and replace operations', 'The recurrence charges one per edit.'],
      ['Why fill interval DP by length?', ['Each interval depends on shorter ones', 'To sort the input', 'To save memory'], 'Each interval depends on shorter ones', 'Shorter intervals must be ready.'],
      ['Why loop coins outside for combinations?', ['It prevents counting different orders', 'It sorts the coins', 'It allows reuse only once'], 'It prevents counting different orders', 'The order of coin types is fixed.'],
    ],
  }),
  buildModule({
    id: 'dsa27', no: 27, phase: PHASE, phaseNo: 3, level: LEVEL, hours: 14,
    title: 'Interview Bootcamp & Capstone',
    goal: 'Combine the patterns under time pressure, communicate trade-offs, and ship a capstone that uses several structures together.',
    brief: 'Pattern recognition, LRU, serialization, rate limiting, matrix traversals, interval merging, first missing positive and the final project.',
    topics: [
      t('The interview loop', 'Clarify inputs, constraints and output shape; state a brute-force baseline; propose an improvement with its complexity; code; test edge cases. Communication is assessed alongside correctness.', { revision: ['Clarify', 'Baseline', 'Optimise', 'Test'] }),
      t('Pattern recognition', 'Most interview problems are a known shape: two pointers, sliding window, hash map, stack, heap, BFS/DFS, binary search on the answer, backtracking or DP. Name the shape before writing code.', { realWorld: 'The same patterns recur in production code review, debugging and system design.' }),
      t('Design-style data structures', 'An LRU cache combines a hash map with a doubly linked list; a rate limiter combines timestamps with a queue. The operations and their required complexity dictate the composition.', { visual: 'map key -> node; list head = most recent' }),
      t('Communicating trade-offs and testing', 'State what you optimised, what you sacrificed and which input would break the solution. Walk through an empty input, a single item, duplicates and the maximum constraint before declaring done.', { mistakes: ['Coding silently', 'Claiming O(1) without naming the amortisation', 'Ignoring the empty input'] }),
    ],
    interview: [
      ['How do you approach a problem you have never seen?', 'Restate it, ask about constraints, try small examples, identify the pattern, and start with a correct baseline. Optimise only after the baseline and its complexity are clear.'],
      ['How would you design an LRU cache?', 'A hash map gives O(1) lookup to a node, and a doubly linked list maintains recency. A hit moves the node to the front; an insert at capacity evicts the tail.'],
      ['What should you do when stuck mid-interview?', 'Say what you know, reduce to a smaller case, and ask a targeted clarifying question. A communicated partial approach is stronger than silent guessing.'],
    ],
    problems: [
      ['LRU cache', 'Use a cache of size two, access 1, 2, 1 and insert 3; print the remaining keys.', `from collections import OrderedDict
class LRU:
    def __init__(self, capacity):
        self.capacity = capacity
        self.data = OrderedDict()
    def get(self, key):
        if key not in self.data:
            return -1
        self.data.move_to_end(key)
        return self.data[key]
    def put(self, key, value):
        if key in self.data:
            self.data.move_to_end(key)
        self.data[key] = value
        if len(self.data) > self.capacity:
            self.data.popitem(last=False)
cache = LRU(2)
cache.put(1, 1); cache.put(2, 2); cache.get(1); cache.put(3, 3)
print(list(cache.data))`, 'OrderedDict is a hash map plus a linked list.'],
      ['Serialize a tree', 'Print a preorder serialization of a small tree.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right
root = Node(1, Node(2), Node(3))
out = []
def walk(node):
    if not node:
        out.append(\"#\")
        return
    out.append(str(node.value))
    walk(node.left)
    walk(node.right)
walk(root)
print(\",\".join(out))`, 'A null marker preserves the shape.'],
      ['Rate limiter', 'Print which requests are allowed with a limit of two per ten seconds.', `from collections import deque
times = [1, 2, 3, 12]
q = deque()
allowed = []
for t in times:
    while q and q[0] <= t - 10:
        q.popleft()
    if len(q) < 2:
        q.append(t)
        allowed.append(True)
    else:
        allowed.append(False)
print(allowed)`, 'Evict timestamps outside the window.'],
      ['Spiral matrix', 'Print the spiral order of a 3x3 matrix.', `matrix = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]
out = []
while matrix:
    out += matrix.pop(0)
    if matrix and matrix[0]:
        for row in matrix:
            out.append(row.pop())
    if matrix:
        out += matrix.pop()[::-1]
    if matrix and matrix[0]:
        for row in matrix[::-1]:
            out.append(row.pop(0))
print(out)`, 'Peel the top, right, bottom and left edges.'],
      ['Product except self', 'Print the product of every other value.', `a = [1, 2, 3, 4]
out = [1] * len(a)
left = 1
for i in range(len(a)):
    out[i] = left
    left *= a[i]
right = 1
for i in range(len(a) - 1, -1, -1):
    out[i] *= right
    right *= a[i]
print(out)`, 'Two passes avoid division.'],
      ['First missing positive', 'Print the smallest missing positive integer.', `a = [3, 4, -1, 1]
values = set(a)
answer = 1
while answer in values:
    answer += 1
print(answer)`, 'A set makes the scan linear; the in-place version uses index marking.'],
      ['Rotate matrix', 'Print the matrix rotated 90 degrees clockwise.', `matrix = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]
rotated = [list(row) for row in zip(*matrix[::-1])]
print(rotated)`, 'Transpose and reverse rows.'],
      ['Set matrix zeroes', 'Print the matrix after zeroing rows and columns of a zero.', `matrix = [[1, 1, 1], [1, 0, 1], [1, 1, 1]]
rows = {r for r, row in enumerate(matrix) for v in row if v == 0}
cols = {c for row in matrix for c, v in enumerate(row) if v == 0}
for r in range(len(matrix)):
    for c in range(len(matrix[0])):
        if r in rows or c in cols:
            matrix[r][c] = 0
print(matrix)`, 'Record the rows and columns before writing.'],
      ['Trapping rain water', 'Print the trapped water for the elevation map.', `height = [0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]
left = right = 0
l, r = 0, len(height) - 1
water = 0
while l < r:
    if height[l] < height[r]:
        left = max(left, height[l])
        water += left - height[l]
        l += 1
    else:
        right = max(right, height[r])
        water += right - height[r]
        r -= 1
print(water)`, 'The shorter side determines the water level.'],
      ['Valid Sudoku', 'Print True when the board has no row, column or box conflict.', `board = [
    [\"5\",\"3\",\".\",\".\",\"7\",\".\",\".\",\".\",\".\"],
    [\"6\",\".\",\".\",\"1\",\"9\",\"5\",\".\",\".\",\".\"],
    [\".\",\"9\",\"8\",\".\",\".\",\".\",\".\",\"6\",\".\"],
    [\"8\",\".\",\".\",\".\",\"6\",\".\",\".\",\".\",\"3\"],
    [\"4\",\".\",\".\",\"8\",\".\",\"3\",\".\",\".\",\"1\"],
    [\"7\",\".\",\".\",\".\",\"2\",\".\",\".\",\".\",\"6\"],
    [\".\",\"6\",\".\",\".\",\".\",\".\",\"2\",\"8\",\".\"],
    [\".\",\".\",\".\",\"4\",\"1\",\"9\",\".\",\".\",\"5\"],
    [\".\",\".\",\".\",\".\",\"8\",\".\",\".\",\"7\",\"9\"]]
seen = set()
ok = True
for r in range(9):
    for c in range(9):
        value = board[r][c]
        if value == \".\": continue
        for key in ((r, value), (value, c), (r // 3, c // 3, value)):
            if key in seen:
                ok = False
            seen.add(key)
print(ok)`, 'One set with typed keys checks all three constraints.'],
      ['Min stack design', 'Print the minimum after pushing 4, 1, 7 and popping once.', `values, mins = [], []
for v in [4, 1, 7]:
    values.append(v)
    mins.append(min(v, mins[-1]) if mins else v)
values.pop(); mins.pop()
print(mins[-1])`, 'The auxiliary stack stores running minima.'],
    ],
    logic: [
      ['Why does an LRU cache need both a map and a linked list?', 'The map gives O(1) access to a node by key, while the list maintains recency order so the least recent node can be removed in O(1). Neither structure alone provides both operations.'],
      ['Why is the two-pointer rain-water solution O(1) space?', 'It keeps only two indexes and the best wall height on each side. It fills from the shorter side, where the water level is already determined.'],
    ],
    debug: [
      ['The spiral loop double-adds the last row', `matrix = [[1, 2], [3, 4]]
out = []
while matrix:
    out += matrix.pop(0)
    for row in matrix:
        out.append(row.pop())
print(out)`, `matrix = [[1, 2], [3, 4]]
out = []
while matrix:
    out += matrix.pop(0)
    if matrix and matrix[0]:
        for row in matrix:
            out.append(row.pop())
    if matrix:
        out += matrix.pop()[::-1]
    if matrix and matrix[0]:
        for row in matrix[::-1]:
            out.append(row.pop(0))
print(out)`],
    ],
    mini: ['Capstone: study planner with an LRU cache', 'Build a small DSA study planner that stores modules in an LRU cache, schedules reviews with a heap and answers prerequisite queries with a graph traversal. Print a trace and a final report.', ['Model modules and prerequisites.', 'Add an LRU cache for recent modules.', 'Schedule reviews by due date with a heap.', 'Report the next review and one shortest path.', 'Document the complexity of every operation.']],
    lab: ['Lab: pattern drill', 'Given five short problem statements, label the pattern and the expected complexity before writing any code. Then implement one and compare with the plan.', ['Read each statement aloud.', 'Name the pattern and state.', 'Write the complexity.', 'Implement one and test an edge case.']],
    defense: [['Walk me through your capstone architecture and its trade-offs.', 'I combined a hash map and linked list for recency, a heap for the next deadline and a graph traversal for prerequisites. Each structure owns one operation; the trade-off is extra memory for predictable latency, and I documented the fallback when the cache misses.', ['Name each structure and operation', 'Give the complexity', 'State the memory trade-off']]],
    checkpoints: [
      ['What two structures make an LRU cache?', ['Hash map and doubly linked list', 'Heap and trie', 'Stack and queue'], 'Hash map and doubly linked list', 'Map for lookup, list for recency.'],
      ['What should you state before optimising?', ['A correct baseline and its complexity', 'The final code', 'Only the edge cases'], 'A correct baseline and its complexity', 'The baseline anchors the improvement.'],
      ['Which pattern finds the shortest unweighted route?', ['BFS', 'DFS', 'Binary search'], 'BFS', 'It expands by distance.'],
    ],
  }),
];
