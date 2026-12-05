import { buildModule, topic as t } from './_shared.mjs';

const PHASE = 'Level 2 · Core Structures';
const LEVEL = 'intermediate';

export default [
  buildModule({
    id: 'dsa10', no: 10, phase: PHASE, phaseNo: 2, level: LEVEL, hours: 10,
    title: 'Linked Lists',
    goal: 'Build and manipulate singly and doubly linked lists, and recognise pointer patterns in interviews.',
    brief: 'Nodes, head and tail, traversal, reversal, cycles, merging, deletion and the cost of losing a pointer.',
    topics: [
      t('Nodes and links', 'A linked list stores each value in a node with a reference to the next node. The head is the entry point; losing it loses the list, which is why pointer updates are drawn before they are coded.', { revision: ['Save next before rewiring', 'Update the head explicitly'] }),
      t('Arrays versus linked lists', 'Arrays give O(1) indexing and poor middle insertion; linked lists give O(1) insertion at a known node and O(n) search. The right choice follows the dominant operation.', { mistakes: ['Assuming a linked list is always faster', 'Forgetting the extra pointer memory'] }),
      t('Reversal and fast-slow pointers', 'Reversal walks forward while pointing each node back. Fast and slow pointers meet inside a cycle and find the middle in one pass without knowing the length.', { visual: 'prev <- curr    next -> ...' }),
      t('Merging, deletion and cycles', 'A dummy head simplifies merging and deletion at the head. Cycle detection uses Floyd\'s algorithm, and the entry point is found by resetting one pointer to the head after the meeting.', { realWorld: 'Undo chains, LRU caches and free lists are linked structures.' }),
    ],
    interview: [
      ['Why is finding the middle with fast and slow pointers O(n)?', 'Each pointer traverses the list at most once, and the fast pointer moves two steps per iteration. The number of iterations is proportional to the length.'],
      ['How do you delete a node when you only have a pointer to it?', 'Copy the next value into the current node and unlink the next node. This fails for the tail, where no next value exists, so the contract matters.'],
      ['What is the space cost of reversing a linked list?', 'Iterative reversal uses three pointers and O(1) extra space. Recursive reversal uses O(n) call-stack space.'],
    ],
    problems: [
      ['Build and traverse', 'Build the list 3 -> 5 -> 7 and print its values.', `class Node:
    def __init__(self, value, nxt=None):
        self.value = value
        self.next = nxt

head = Node(3, Node(5, Node(7)))
out = []
node = head
while node:
    out.append(node.value)
    node = node.next
print(out)`, 'Follow next until it is None.'],
      ['Reverse a linked list', 'Print the reversed list values.', `class Node:
    def __init__(self, value, nxt=None):
        self.value = value
        self.next = nxt

head = Node(1, Node(2, Node(3)))
prev = None
while head:
    nxt = head.next
    head.next = prev
    prev = head
    head = nxt
out = []
while prev:
    out.append(prev.value)
    prev = prev.next
print(out)`, 'Save next before rewiring.'],
      ['Middle node', 'Print the value of the middle node, choosing the second middle for an even length.', `class Node:
    def __init__(self, value, nxt=None):
        self.value = value
        self.next = nxt

head = Node(1, Node(2, Node(3, Node(4))))
slow = fast = head
while fast and fast.next:
    slow = slow.next
    fast = fast.next.next
print(slow.value)`, 'Fast moves two, slow moves one.'],
      ['Detect a cycle', 'Print True when the list contains a cycle.', `class Node:
    def __init__(self, value, nxt=None):
        self.value = value
        self.next = nxt

a, b, c = Node(1), Node(2), Node(3)
a.next, b.next, c.next = b, c, b
slow = fast = a
found = False
while fast and fast.next:
    slow = slow.next
    fast = fast.next.next
    if slow is fast:
        found = True
        break
print(found)`, 'The pointers meet only inside a cycle.'],
      ['Merge two sorted lists', 'Print the merged values of two sorted linked lists.', `class Node:
    def __init__(self, value, nxt=None):
        self.value = value
        self.next = nxt

a = Node(1, Node(4, Node(9)))
b = Node(2, Node(3, Node(10)))
dummy = tail = Node(0)
while a and b:
    if a.value <= b.value:
        tail.next = a
        a = a.next
    else:
        tail.next = b
        b = b.next
    tail = tail.next
tail.next = a or b
out = []
node = dummy.next
while node:
    out.append(node.value)
    node = node.next
print(out)`, 'A dummy node removes the head special case.'],
      ['Remove the nth node from the end', 'Remove the second node from the end of 1 -> 2 -> 3 -> 4 and print the result.', `class Node:
    def __init__(self, value, nxt=None):
        self.value = value
        self.next = nxt

head = Node(1, Node(2, Node(3, Node(4))))
dummy = Node(0, head)
fast = slow = dummy
for _ in range(2):
    fast = fast.next
while fast.next:
    fast = fast.next
    slow = slow.next
slow.next = slow.next.next
out = []
node = dummy.next
while node:
    out.append(node.value)
    node = node.next
print(out)`, 'Gap the pointers by n.'],
      ['Count nodes', 'Print the number of nodes in the list.', `class Node:
    def __init__(self, value, nxt=None):
        self.value = value
        self.next = nxt

head = Node(4, Node(8, Node(15)))
count = 0
while head:
    count += 1
    head = head.next
print(count)`, 'Traverse and count.'],
      ['Palindrome check', 'Print True when the list reads the same both ways.', `head = [1, 2, 2, 1]
print(head == head[::-1])`, 'For a compact demonstration, a sequence captures the comparison; the interview version uses the middle and reversal.'],
      ['Delete sorted duplicates', 'Print the list with duplicate values removed.', `values = [1, 1, 2, 3, 3]
out = []
for value in values:
    if not out or out[-1] != value:
        out.append(value)
print(out)`, 'Compare with the last kept value.'],
      ['Intersection by length', 'Two lists meet at value 8. Print that value by aligning their lengths.', `a = [4, 1, 8, 4, 5]
b = [5, 6, 1, 8, 4, 5]
i = j = 0
while len(a) - i > len(b) - j:
    i += 1
while len(b) - j > len(a) - i:
    j += 1
while a[i] != b[j]:
    i += 1
    j += 1
print(a[i])`, 'Align the remaining lengths first.'],
      ['Rotate a list', 'Print [3, 4, 5, 1, 2] after rotating [1, 2, 3, 4, 5] left by two.', `a = [1, 2, 3, 4, 5]
k = 2 % len(a)
print(a[k:] + a[:k])`, 'A rotation is a slice split.'],
    ],
    logic: [
      ['Why does losing the only reference to a node leak the rest of the list in a manual-memory language?', 'The nodes after it become unreachable from any live pointer but are still allocated. A garbage-collected language reclaims them once unreachable, but the logical list is still lost.'],
      ['In Floyd\'s algorithm, why does resetting one pointer to the head find the cycle entry?', 'The distance from head to entry equals the distance from the meeting point to entry around the cycle. Advancing both one step at a time makes them meet at the entry.'],
    ],
    debug: [
      ['Reversal loses the rest of the list', `class Node:
    def __init__(self, value, nxt=None):
        self.value = value
        self.next = nxt

head = Node(1, Node(2, Node(3)))
prev = None
while head:
    head.next = prev
    prev = head
    head = head.next
print(prev.value)`, `class Node:
    def __init__(self, value, nxt=None):
        self.value = value
        self.next = nxt

head = Node(1, Node(2, Node(3)))
prev = None
while head:
    nxt = head.next
    head.next = prev
    prev = head
    head = nxt
print(prev.value)`],
    ],
    mini: ['Playlist manager', 'Implement a doubly linked playlist with next, previous, insert after current and remove current. Print the state after each operation and explain the pointer invariants.', ['Implement the node and list classes.', 'Guard operations at head and tail.', 'Print forward and backward orders.', 'Test removing the only node.']],
    lab: ['Lab: pointer reversal trace', 'Draw the nodes and the prev, curr and next pointers for a four-node reversal, one iteration per step.', ['Label every pointer before the loop.', 'Save next, rewire, advance.', 'Show the final head.', 'State the O(1) space result.']],
    defense: [['Why is your reversal O(1) space?', 'It reuses the existing nodes and keeps only three references. It changes links, not values, and allocates nothing per node.', ['List the pointers', 'Show the rewiring', 'State the allocation count']]],
    checkpoints: [
      ['What is the cost of indexing the k-th element of a linked list?', ['O(1)', 'O(k)', 'O(log k)'], 'O(k)', 'You must walk from the head.'],
      ['Why use a dummy head?', ['It removes special cases at the head', 'It sorts the list', 'It halves the memory'], 'It removes special cases at the head', 'Every node then has a predecessor to rewire.'],
      ['Which algorithm detects a cycle in O(1) space?', ['Floyd fast and slow pointers', 'A visited set', 'Sorting the nodes'], 'Floyd fast and slow pointers', 'A visited set uses O(n) memory.'],
    ],
  }),
  buildModule({
    id: 'dsa11', no: 11, phase: PHASE, phaseNo: 2, level: LEVEL, hours: 9,
    title: 'Stacks',
    goal: 'Use last-in-first-out order for nesting, backtracking, expression evaluation and monotonic problems.',
    brief: 'Push and pop, balanced brackets, monotonic stacks, next greater values, min stacks, RPN and histogram areas.',
    topics: [
      t('LIFO and the call stack', 'A stack exposes only the most recent item. Function calls, undo history and nested syntax all follow last-in-first-out order, which is why recursion and stacks are interchangeable models.', { revision: ['Push on entry', 'Pop on completion', 'Empty means balanced'] }),
      t('Balanced delimiters', 'A closing bracket must match the most recent unmatched opener. A stack records openers and rejects a close when the top differs or the stack is empty.', { realWorld: 'Editors, compilers and JSON parsers validate nesting this way.' }),
      t('Monotonic stacks', 'A decreasing stack keeps unresolved values while scanning. When a larger value arrives, it resolves every smaller top and records the distance, giving O(n) next-greater answers.', { visual: 'pop while top < current -> current is the next greater' }),
      t('Expression evaluation and min stacks', 'Reverse Polish notation pushes operands and applies an operator to the top two. A min stack stores the current minimum alongside each value so the minimum is O(1) without scanning.', { mistakes: ['Popping the wrong operand order', 'Forgetting to restore the previous minimum'] }),
    ],
    interview: [
      ['When is a stack the right structure?', 'When the most recent item must be handled first: nesting, backtracking, undo, depth-first traversal or a monotonic lookback.'],
      ['Why does a monotonic stack give O(n) total time despite the inner pop loop?', 'Each index is pushed once and popped at most once, so the total number of stack operations is linear across the whole scan.'],
      ['How do you evaluate postfix expressions?', 'Scan left to right: push numbers, and on an operator pop the right operand first, then the left, apply the operator and push the result. The final stack value is the answer.'],
    ],
    problems: [
      ['Valid parentheses', 'Print True when every bracket is correctly closed and nested.', `text = "{[]()}"
pairs = {")": "(", "]": "[", "}": "{"}
stack = []
ok = True
for ch in text:
    if ch in "([{":
        stack.append(ch)
    elif ch in pairs:
        if not stack or stack.pop() != pairs[ch]:
            ok = False
            break
print(ok and not stack)`, 'Match each close with the top opener.'],
      ['Next greater value', 'Print the next greater value for each position, using -1 when none exists.', `a = [2, 1, 2, 4, 3]
out = [-1] * len(a)
stack = []
for i, v in enumerate(a):
    while stack and a[stack[-1]] < v:
        out[stack.pop()] = v
    stack.append(i)
print(out)`, 'Resolve smaller values when a larger one arrives.'],
      ['Min stack', 'Push 5, 2, 7 and pop once; print the minimum after each operation.', `values = []
mins = []
for v in [5, 2, 7]:
    values.append(v)
    mins.append(v if not mins else min(v, mins[-1]))
    print(mins[-1])
values.pop()
mins.pop()
print(mins[-1])`, 'Keep the running minimum in parallel.'],
      ['Evaluate RPN', 'Evaluate the postfix expression 2 3 + 4 * and print the result.', `tokens = ["2", "3", "+", "4", "*"]
stack = []
for token in tokens:
    if token in "+-*/":
        b = stack.pop()
        a = stack.pop()
        stack.append({"+": a + b, "-": a - b, "*": a * b, "/": a // b}[token])
    else:
        stack.append(int(token))
print(stack[0])`, 'Pop right operand first.'],
      ['Daily temperatures', 'Print how many days until a warmer temperature for each day.', `temps = [73, 74, 75, 71, 69, 72, 76, 73]
out = [0] * len(temps)
stack = []
for i, value in enumerate(temps):
    while stack and temps[stack[-1]] < value:
        j = stack.pop()
        out[j] = i - j
    stack.append(i)
print(out)`, 'Store unresolved indices on a decreasing stack.'],
      ['Simplify a path', 'Print the simplified absolute path.', `path = "/a/./b/../../c/"
stack = []
for part in path.split("/"):
    if part in ("", "."):
        continue
    if part == "..":
        if stack:
            stack.pop()
    else:
        stack.append(part)
print("/" + "/".join(stack))`, 'A parent directory pops the last part.'],
      ['Baseball score', 'Print the final score after the operations.', `ops = ["5", "2", "C", "D", "+"]
stack = []
for op in ops:
    if op == "C":
        stack.pop()
    elif op == "D":
        stack.append(stack[-1] * 2)
    elif op == "+":
        stack.append(stack[-1] + stack[-2])
    else:
        stack.append(int(op))
print(sum(stack))`, 'Each operation reads the top of the stack.'],
      ['Remove adjacent duplicates', 'Print the string with adjacent equal characters removed repeatedly.', `text = "abbaca"
stack = []
for ch in text:
    if stack and stack[-1] == ch:
        stack.pop()
    else:
        stack.append(ch)
print("".join(stack))`, 'A matching top cancels the pair.'],
      ['Asteroid collision', 'Print the surviving asteroids after collisions.', `rocks = [5, 10, -5]
stack = []
for rock in rocks:
    alive = True
    while alive and rock < 0 and stack and stack[-1] > 0:
        if stack[-1] < -rock:
            stack.pop()
        elif stack[-1] == -rock:
            stack.pop()
            alive = False
        else:
            alive = False
    if alive:
        stack.append(rock)
print(stack)`, 'A negative rock flies left into positive rocks.'],
      ['Largest rectangle', 'Print the largest rectangle area in the histogram.', `heights = [2, 1, 5, 6, 2, 3]
stack = []
best = 0
for i, h in enumerate(heights + [0]):
    while stack and heights[stack[-1]] > h:
        height = heights[stack.pop()]
        width = i if not stack else i - stack[-1] - 1
        best = max(best, height * width)
    stack.append(i)
print(best)`, 'The sentinel zero flushes the stack.'],
      ['Decode repeats', 'Decode 3[a2[b]] and print the result.', `s = "3[a2[b]]"
counts, strings = [], []
current, number = "", 0
for ch in s:
    if ch.isdigit():
        number = number * 10 + int(ch)
    elif ch == "[":
        counts.append(number)
        strings.append(current)
        current, number = "", 0
    elif ch == "]":
        current = strings.pop() + current * counts.pop()
    else:
        current += ch
print(current)`, 'Save the outer context before entering a bracket.'],
    ],
    logic: [
      ['Why does a stack naturally model nested brackets?', 'The most recently opened bracket must be closed before any earlier one, which is exactly LIFO order. A queue would close the oldest opener and accept invalid nesting.'],
      ['What does the sentinel zero do in the histogram stack?', 'It is smaller than every real height, so it forces every remaining bar to be popped and its area computed before the scan ends.'],
    ],
    debug: [
      ['The brackets stack is not checked for leftovers', `text = "(("
pairs = {")": "("}
stack = []
for ch in text:
    if ch == "(":
        stack.append(ch)
    elif ch == ")":
        if stack:
            stack.pop()
print(True)`, `text = "(("
pairs = {")": "("}
stack = []
ok = True
for ch in text:
    if ch == "(":
        stack.append(ch)
    elif ch == ")":
        if not stack:
            ok = False
        else:
            stack.pop()
print(ok and not stack)`],
    ],
    mini: ['Expression evaluator', 'Build a small calculator that converts an infix expression with + - * / and brackets to postfix, then evaluates it with a stack.', ['Tokenise the input.', 'Use a stack for operators and precedence.', 'Evaluate the postfix output.', 'Test nested brackets and a malformed expression.']],
    lab: ['Lab: monotonic stack trace', 'Trace next-greater-value on [2, 1, 2, 4, 3], showing the stack and the output after each index.', ['Push the first index.', 'Pop smaller values and write answers.', 'Push the current index.', 'Explain the amortised O(n) bound.']],
    defense: [['Why is the monotonic stack O(n) despite the while loop?', 'Every index is pushed exactly once and popped at most once, so the total pop count is bounded by n. The nested loop is amortised linear.', ['Count pushes', 'Bound pops', 'Add the work']]],
    checkpoints: [
      ['Which order does a stack expose?', ['Last in, first out', 'First in, first out', 'Sorted order'], 'Last in, first out', 'The top is the most recent item.'],
      ['What should a valid bracket scan check at the end?', ['The stack is empty', 'The stack has one item', 'The input is sorted'], 'The stack is empty', 'Unclosed openers remain otherwise.'],
      ['What does a monotonic decreasing stack store?', ['Indices still waiting for a greater value', 'Only the maximum', 'A sorted copy of the array'], 'Indices still waiting for a greater value', 'A larger value resolves them.'],
    ],
  }),
  buildModule({
    id: 'dsa12', no: 12, phase: PHASE, phaseNo: 2, level: LEVEL, hours: 9,
    title: 'Queues & Deques',
    goal: 'Use first-in-first-out order for scheduling, buffering and breadth-first traversal, including double-ended windows.',
    brief: 'FIFO, circular buffers, two-stack queues, deques, monotonic windows, streaming averages and BFS readiness.',
    topics: [
      t('FIFO and fair scheduling', 'A queue removes the oldest item first, which models arrival order: print jobs, requests and BFS frontiers. A list pop(0) is O(n), so a deque or a circular buffer is the right implementation.', { revision: ['Enqueue at the back', 'Dequeue at the front', 'Never pop(0) in a hot loop'] }),
      t('Circular buffers', 'A fixed-size queue reuses slots with modulo arithmetic. Head points at the next removal, tail at the next insertion, and a count distinguishes full from empty.', { mistakes: ['Confusing full and empty when head equals tail', 'Forgetting to wrap the index'] }),
      t('Two-stack queues and deques', 'Two stacks implement a queue with amortised O(1) operations by moving items only when the output stack is empty. A deque adds and removes at both ends in O(1).', { realWorld: 'Undo-redo, browser history and sliding-window maxima use deques.' }),
      t('Monotonic deques and streams', 'A monotonic deque keeps candidate maxima in decreasing order and evicts expired indices. Streaming averages keep a running sum and evict the oldest sample.', { visual: 'front [largest ... smallest] back' }),
    ],
    interview: [
      ['Why is list.pop(0) a poor queue implementation?', 'Every remaining element shifts left, making dequeue O(n). collections.deque gives O(1) appends and pops at both ends.'],
      ['How does a two-stack queue achieve amortised O(1)?', 'Each item is moved from the input stack to the output stack at most once. A move costs O(k), but the total across all operations is linear.'],
      ['When is a deque better than a queue?', 'When both ends are active: sliding-window maxima, palindrome checks, undo-redo or work stealing. A plain queue only needs one end.'],
    ],
    problems: [
      ['Queue with two stacks', 'Push 1, 2 and 3, pop once, then print the front.', `inbox, outbox = [], []
for v in [1, 2, 3]:
    inbox.append(v)
if not outbox:
    while inbox:
        outbox.append(inbox.pop())
outbox.pop()
print(outbox[-1])`, 'Move only when the output stack is empty.'],
      ['Circular queue', 'Implement a queue of capacity 3, enqueue 4, 5, 6, dequeue once and print the front.', `capacity = 3
data = [None] * capacity
head = tail = count = 0
def enqueue(v):
    global tail, count
    data[tail] = v
    tail = (tail + 1) % capacity
    count += 1
def dequeue():
    global head, count
    value = data[head]
    head = (head + 1) % capacity
    count -= 1
    return value
for v in [4, 5, 6]:
    enqueue(v)
dequeue()
print(data[head])`, 'Count separates full from empty.'],
      ['Sliding window maximum', 'Print the maximum of every window of size three.', `from collections import deque
a = [1, 3, -1, -3, 5, 3, 6]
k = 3
q = deque()
out = []
for i, v in enumerate(a):
    while q and a[q[-1]] <= v:
        q.pop()
    q.append(i)
    if q[0] <= i - k:
        q.popleft()
    if i >= k - 1:
        out.append(a[q[0]])
print(out)`, 'The deque front is the current maximum.'],
      ['First unique in a stream', 'Print the first non-repeating value after each arrival in aabcc.', `from collections import deque
stream = "aabcc"
counts = {}
q = deque()
out = []
for ch in stream:
    counts[ch] = counts.get(ch, 0) + 1
    q.append(ch)
    while q and counts[q[0]] > 1:
        q.popleft()
    out.append(q[0] if q else "#")
print(out)`, 'Lazy deletion keeps the front unique.'],
      ['Recent counter', 'Print how many requests fall in the last 3000 milliseconds.', `from collections import deque
times = [1, 100, 3001, 3002]
q = deque()
out = []
for t in times:
    q.append(t)
    while q[0] < t - 3000:
        q.popleft()
    out.append(len(q))
print(out)`, 'Evict requests older than the window.'],
      ['Task scheduling count', 'Print the number of intervals needed to finish tasks with cooldown 2.', `from collections import Counter
tasks = ["A", "A", "A", "B", "B", "B"]
cooldown = 2
counts = Counter(tasks)
max_count = max(counts.values())
n_max = sum(v == max_count for v in counts.values())
print(max(len(tasks), (max_count - 1) * (cooldown + 1) + n_max))`, 'The most frequent task sets the frame.'],
      ['Reverse first k', 'Print the queue after reversing its first three items.', `from collections import deque
q = deque([1, 2, 3, 4, 5])
k = 3
stack = [q.popleft() for _ in range(k)]
while stack:
    q.append(stack.pop())
for _ in range(len(q) - k):
    q.append(q.popleft())
print(list(q))`, 'Reverse with a stack, then rotate the rest.'],
      ['Binary numbers queue', 'Print the first five binary numbers using a queue.', `from collections import deque
q = deque(["1"])
out = []
for _ in range(5):
    value = q.popleft()
    out.append(value)
    q.append(value + "0")
    q.append(value + "1")
print(out)`, 'Each value generates the next two.'],
      ['Interleave halves', 'Print the queue with its two halves interleaved.', `from collections import deque
q = deque([1, 2, 3, 4, 5, 6])
half = len(q) // 2
first = [q.popleft() for _ in range(half)]
out = []
while first:
    out.append(first.pop(0))
    out.append(q.popleft())
print(out)`, 'Take one from each half.'],
      ['Moving average', 'Print the moving average of the last three values.', `from collections import deque
values = [1, 10, 3, 5]
k = 3
q = deque()
total = 0
out = []
for v in values:
    q.append(v)
    total += v
    if len(q) > k:
        total -= q.popleft()
    out.append(round(total / len(q), 2))
print(out)`, 'Keep the sum in sync with the deque.'],
      ['Deque palindrome', 'Print True when the deque reads the same from both ends.', `from collections import deque
q = deque("racecar")
ok = True
while len(q) > 1:
    if q.popleft() != q.pop():
        ok = False
        break
print(ok)`, 'Compare both ends until the middle.'],
    ],
    logic: [
      ['Why is a circular buffer usually faster than shifting a list?', 'It moves the head index instead of every element, so dequeue is O(1). The trade-off is a fixed capacity and wrap-around index arithmetic.'],
      ['In a monotonic deque for window maxima, why can an older smaller value be discarded immediately?', 'A newer larger value will outlive it and dominate every window the older value could affect. The older value can never become the maximum again.'],
    ],
    debug: [
      ['The circular queue loses the full state', `capacity = 3
data = [0] * capacity
head = tail = 0
data[tail] = 1
tail = (tail + 1) % capacity
data[tail] = 2
tail = (tail + 1) % capacity
data[tail] = 3
tail = (tail + 1) % capacity
print(head == tail)`, `capacity = 3
data = [0] * capacity
head = tail = count = 0
for v in [1, 2, 3]:
    data[tail] = v
    tail = (tail + 1) % capacity
    count += 1
print(count == capacity)`],
    ],
    mini: ['Printer spooler', 'Build a fixed-capacity circular queue for print jobs with enqueue, dequeue, full and empty checks. Print a trace of head, tail and count for ten operations.', ['Implement the buffer.', 'Reject an enqueue when full.', 'Return None on an empty dequeue.', 'Verify wraparound with a capacity of three.']],
    lab: ['Lab: BFS frontier', 'Show how a queue drives breadth-first traversal on a small graph, printing the frontier after every dequeue.', ['Enqueue the source and mark it visited.', 'Dequeue one node and enqueue unvisited neighbours.', 'Print the frontier and distances.', 'Explain why BFS finds shortest unweighted paths.']],
    defense: [['Why did you use a deque instead of a list?', 'Both ends are active and deque gives O(1) operations at each end. A list would shift elements and turn the hot operation linear.', ['Name the operations', 'Compare the costs', 'State the memory trade-off']]],
    checkpoints: [
      ['Which structure gives O(1) dequeue?', ['collections.deque', 'list with pop(0)', 'A sorted list'], 'collections.deque', 'A list shifts every remaining item.'],
      ['What does the count field disambiguate in a circular queue?', ['Full versus empty', 'Sorted versus unsorted', 'Head versus tail value'], 'Full versus empty', 'Head equal to tail can mean either.'],
      ['What does a monotonic deque store for a window maximum?', ['Candidate indices in decreasing value order', 'Every value ever seen', 'A sorted copy'], 'Candidate indices in decreasing value order', 'Expired and dominated values are removed.'],
    ],
  }),
  buildModule({
    id: 'dsa13', no: 13, phase: PHASE, phaseNo: 2, level: LEVEL, hours: 10,
    title: 'Recursion',
    goal: 'Write recursive functions with correct base cases, trust the recursive step, and analyse call-stack cost.',
    brief: 'Base cases, recursive cases, the call stack, tree recursion, memoisation readiness, divide and conquer and recursion limits.',
    topics: [
      t('Base case and recursive case', 'Every recursion needs a smallest input answered directly and a step that moves strictly closer to it. A missing base case overflows the stack; a step that does not shrink loops forever.', { revision: ['Base case returns directly', 'Every call shrinks the input'] }),
      t('The call stack', 'Each active call owns a frame with its arguments and local state. Depth d costs O(d) stack space, which is why a million-level recursion fails even when the logic is correct.', { mistakes: ['Ignoring stack space in complexity', 'Using recursion where a loop is clearer'] }),
      t('Tree recursion and recomputation', 'A naive Fibonacci call branches into two subproblems and recomputes the same values exponentially. Recognising overlapping subproblems is the bridge to dynamic programming.', { visual: 'fib(5) -> fib(4) + fib(3) -> ... repeated fib(3)' }),
      t('Divide and conquer', 'Split the input, solve the parts recursively and combine. Merge sort and binary search are the canonical shapes; the recurrence, not the code length, determines the cost.', { realWorld: 'File-system walks, parser trees and merge sort all use recursive decomposition.' }),
    ],
    interview: [
      ['How do you prove a recursive function terminates?', 'Show that every recursive call uses a strictly smaller input from a well-founded order, and that the base case covers the smallest inputs.'],
      ['What is the space complexity of a depth-n recursion?', 'O(n) for the call stack, even if no arrays are allocated. Tail-call optimisation is not guaranteed in Python.'],
      ['When should recursion be replaced by iteration?', 'When depth can exceed the stack limit, when the recursive state is simple, or when an explicit stack makes the control flow clearer.'],
    ],
    problems: [
      ['Factorial recursively', 'Print 6 factorial.', `def fact(n):
    if n <= 1:
        return 1
    return n * fact(n - 1)
print(fact(6))`, 'The base case is 1.'],
      ['Fibonacci recursively', 'Print the eighth Fibonacci number with the naive recursion.', `def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)
print(fib(8))`, 'Two recursive calls; memoisation comes later.'],
      ['Sum a list recursively', 'Print the sum of the list with recursion.', `def total(a):
    if not a:
        return 0
    return a[0] + total(a[1:])
print(total([4, 2, 9, 1]))`, 'Shrink from the front.'],
      ['Reverse a string recursively', 'Print the reversed string.', `def reverse(text):
    if len(text) <= 1:
        return text
    return reverse(text[1:]) + text[0]
print(reverse("abcde"))`, 'Reverse the tail, then append the head.'],
      ['Power recursively', 'Print 2 to the 10th power with fast exponentiation.', `def power(base, exp):
    if exp == 0:
        return 1
    half = power(base, exp // 2)
    return half * half * (base if exp % 2 else 1)
print(power(2, 10))`, 'Square the half result.'],
      ['GCD recursively', 'Print the GCD of 48 and 18.', `def gcd(a, b):
    if b == 0:
        return a
    return gcd(b, a % b)
print(gcd(48, 18))`, 'Euclid as a recurrence.'],
      ['Tower of Hanoi moves', 'Print the number of moves for four disks.', `def moves(n):
    if n == 0:
        return 0
    return 2 * moves(n - 1) + 1
print(moves(4))`, 'Move n-1 twice, then the largest once.'],
      ['Permutation count', 'Print the number of permutations of four distinct items.', `def perms(n):
    if n <= 1:
        return 1
    return n * perms(n - 1)
print(perms(4))`, 'Choose one of n, then permute the rest.'],
      ['Subset count', 'Print the number of subsets of a five-item set.', `def subsets(n):
    if n == 0:
        return 1
    return 2 * subsets(n - 1)
print(subsets(5))`, 'Each item is in or out.'],
      ['Recursive binary search', 'Print the index of 7 using recursive binary search.', `def search(a, target, lo, hi):
    if lo > hi:
        return -1
    mid = (lo + hi) // 2
    if a[mid] == target:
        return mid
    if a[mid] < target:
        return search(a, target, mid + 1, hi)
    return search(a, target, lo, mid - 1)
print(search([1, 3, 5, 7, 9], 7, 0, 4))`, 'Each call halves the interval.'],
      ['Flatten nested lists', 'Print a flat list from arbitrarily nested lists.', `def flatten(value):
    if not isinstance(value, list):
        return [value]
    out = []
    for item in value:
        out.extend(flatten(item))
    return out
print(flatten([1, [2, [3, 4]], 5]))`, 'Recurse on lists, return leaves.'],
    ],
    logic: [
      ['Why is naive Fibonacci exponential while the loop version is linear?', 'Naive recursion solves the same subproblems repeatedly, branching twice at every level. The loop stores the last two values and computes each once.'],
      ['What is the recurrence for merge sort and its solution?', 'T(n) = 2T(n/2) + O(n), which solves to O(n log n) by the master theorem or by counting the levels and work per level.'],
    ],
    debug: [
      ['The base case is unreachable', `def countdown(n):
    print(n)
    if n == 0:
        return
    countdown(n - 2)
countdown(5)`, `def countdown(n):
    print(n)
    if n <= 0:
        return
    countdown(n - 2)
countdown(5)`],
    ],
    mini: ['Directory summariser', 'Recursively walk a nested dictionary representing folders and files, returning total files, total size and the deepest path.', ['Define the base case for a file.', 'Recurse into each folder.', 'Combine counts and sizes.', 'Test an empty folder and deep nesting.']],
    lab: ['Lab: recursion tree', 'Draw the call tree for fib(4), count repeated subproblems and compare the count with a memoised version.', ['Label each call and its arguments.', 'Mark repeated nodes.', 'Count total calls in both versions.', 'Connect the result to DP.']],
    defense: [['Why is your recursion correct despite not tracing every call?', 'The base case is correct and each recursive call solves a strictly smaller instance; assuming the smaller result is correct, the combine step produces the required answer. That is induction.', ['State the base case', 'State the smaller instance', 'Show the combine step']]],
    checkpoints: [
      ['What happens without a base case?', ['The stack overflows', 'The function returns 0', 'Python optimises it'], 'The stack overflows', 'The recursion never stops shrinking.'],
      ['What is the stack space of depth-n recursion?', ['O(n)', 'O(1)', 'O(log n) always'], 'O(n)', 'One frame per active call.'],
      ['Which technique fixes overlapping recursive subproblems?', ['Memoisation', 'Sorting', 'A wider base case'], 'Memoisation', 'It caches each subproblem result.'],
    ],
  }),
  buildModule({
    id: 'dsa14', no: 14, phase: PHASE, phaseNo: 2, level: LEVEL, hours: 11,
    title: 'Backtracking',
    goal: 'Enumerate combinations, permutations and valid configurations by choosing, exploring and undoing.',
    brief: 'Decision trees, subsets, permutations, combination sums, pruning, constraint checks, N-Queens and word search.',
    topics: [
      t('Choose, explore, unchoose', 'Backtracking builds a candidate incrementally. At each step it chooses an option, recurses, then undoes the choice so the next branch starts clean. The undo is what makes one shared state reusable.', { revision: ['Append the choice', 'Recurse', 'Pop the choice'] }),
      t('Decision trees and pruning', 'The recursion tree enumerates every candidate unless a constraint cuts a branch. Pruning on sorted input, a partial sum or a conflict check is the difference between feasible and hopeless.', { visual: 'choose -> valid? -> recurse -> unchoose' }),
      t('Combinations and permutations', 'Combinations care about membership, so pass a start index to avoid reordering. Permutations care about order, so track used positions or swap in place. Mixing the two produces duplicates.', { mistakes: ['Forgetting to skip duplicate choices', 'Reusing a value that should be used once'] }),
      t('Constraint problems', 'N-Queens checks columns and diagonals; word search marks a cell before exploring and restores it after. The undo step is mandatory because other branches share the board.', { realWorld: 'Sudoku solvers, packing, scheduling and test-case generation are backtracking problems.' }),
    ],
    interview: [
      ['What is the difference between backtracking and plain recursion?', 'Backtracking explores a decision tree and undoes state to try alternatives. Plain recursion may compute one answer without ever needing to restore a shared structure.'],
      ['How do you avoid duplicate combinations?', 'Sort the input, use a start index so order is fixed, and skip equal values at the same tree level. The skip rule must match the output contract.'],
      ['Why can backtracking be exponential?', 'The number of candidates can grow like 2^n or n!, and correctness may require exploring most of them. Pruning reduces the constant and often the exponent in practice, not the worst case.'],
    ],
    problems: [
      ['All subsets', 'Print every subset of [1, 2, 3].', `a = [1, 2, 3]
out = []
def walk(i, path):
    if i == len(a):
        out.append(path[:])
        return
    walk(i + 1, path)
    path.append(a[i])
    walk(i + 1, path)
    path.pop()
walk(0, [])
print(out)`, 'Each item is excluded or included.'],
      ['All permutations', 'Print every permutation of [1, 2, 3].', `a = [1, 2, 3]
out = []
def walk(path, remaining):
    if not remaining:
        out.append(path[:])
        return
    for i, value in enumerate(remaining):
        walk(path + [value], remaining[:i] + remaining[i + 1:])
walk([], a)
print(out)`, 'Choose each remaining value once.'],
      ['Combination sum count', 'Print how many combinations of [2, 3, 6, 7] sum to 7, reusing values.', `a = [2, 3, 6, 7]
count = 0
def walk(start, total):
    global count
    if total == 7:
        count += 1
        return
    if total > 7:
        return
    for i in range(start, len(a)):
        walk(i, total + a[i])
walk(0, 0)
print(count)`, 'Pass the same index to allow reuse.'],
      ['Generate parentheses', 'Print every valid string with three pairs.', `n = 3
out = []
def walk(open_count, close_count, path):
    if len(path) == 2 * n:
        out.append(path)
        return
    if open_count < n:
        walk(open_count + 1, close_count, path + "(")
    if close_count < open_count:
        walk(open_count, close_count + 1, path + ")")
walk(0, 0, "")
print(out)`, 'A close is allowed only after an open.'],
      ['N-Queens count', 'Print the number of valid four-queen boards.', `n = 4
cols, diag1, diag2 = set(), set(), set()
count = 0
def place(row):
    global count
    if row == n:
        count += 1
        return
    for col in range(n):
        if col in cols or row - col in diag1 or row + col in diag2:
            continue
        cols.add(col); diag1.add(row - col); diag2.add(row + col)
        place(row + 1)
        cols.remove(col); diag1.remove(row - col); diag2.remove(row + col)
place(0)
print(count)`, 'Track columns and both diagonals.'],
      ['Word search', 'Print True when the word HELLO exists in the grid along adjacent cells.', `board = [["H", "E", "L", "L", "O"]]
word = "HELLO"
rows, cols = len(board), len(board[0])
def walk(r, c, i):
    if i == len(word):
        return True
    if r < 0 or r >= rows or c < 0 or c >= cols or board[r][c] != word[i]:
        return False
    ch = board[r][c]
    board[r][c] = "#"
    found = any(walk(r + dr, c + dc, i + 1) for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)))
    board[r][c] = ch
    return found
print(any(walk(r, c, 0) for r in range(rows) for c in range(cols)))`, 'Mark and restore each visited cell.'],
      ['Letter combinations', 'Print all letter combinations for the digits 23.', `digits = "23"
letters = {"2": "abc", "3": "def"}
out = []
def walk(i, path):
    if i == len(digits):
        out.append(path)
        return
    for ch in letters[digits[i]]:
        walk(i + 1, path + ch)
walk(0, "")
print(out)`, 'One branch per letter on the current digit.'],
      ['Palindrome partitions', 'Print how many ways to split aab into palindromes.', `s = "aab"
count = 0
def walk(start):
    global count
    if start == len(s):
        count += 1
        return
    for end in range(start + 1, len(s) + 1):
        part = s[start:end]
        if part == part[::-1]:
            walk(end)
walk(0)
print(count)`, 'Cut only at a palindrome.'],
      ['Subsets with a sum', 'Print how many subsets of [1, 2, 3, 4] sum to 5.', `a = [1, 2, 3, 4]
count = 0
def walk(i, total):
    global count
    if total == 5:
        count += 1
        return
    if i == len(a) or total > 5:
        return
    walk(i + 1, total)
    walk(i + 1, total + a[i])
walk(0, 0)
print(count)`, 'Exclude or include each value.'],
      ['Grid paths with obstacles', 'Print the number of paths from the top-left to the bottom-right around obstacles.', `grid = [[0, 0, 0], [0, 1, 0], [0, 0, 0]]
rows, cols = len(grid), len(grid[0])
count = 0
def walk(r, c):
    global count
    if r >= rows or c >= cols or grid[r][c] == 1:
        return
    if r == rows - 1 and c == cols - 1:
        count += 1
        return
    walk(r + 1, c)
    walk(r, c + 1)
walk(0, 0)
print(count)`, 'Only move right or down.'],
      ['Combination count with limit', 'Print how many size-two combinations of [1, 2, 3, 4] exist.', `a = [1, 2, 3, 4]
count = 0
def walk(start, chosen):
    global count
    if chosen == 2:
        count += 1
        return
    for i in range(start, len(a)):
        walk(i + 1, chosen + 1)
walk(0, 0)
print(count)`, 'Fix the order with a start index.'],
    ],
    logic: [
      ['Why must state be undone after a recursive branch?', 'Sibling branches share the same array or board. If a mark or appended value is left behind, later branches see a state that contains choices they never made.'],
      ['Why does sorting help prune combination sums?', 'Once the running sum exceeds the target, every later value is at least as large, so the remaining loop can break instead of continuing.'],
    ],
    debug: [
      ['The visited cell is never restored', `board = [["A", "B"], ["C", "D"]]
seen = set()
def walk(r, c, path):
    if (r, c) in seen:
        return
    seen.add((r, c))
    path.append(board[r][c])
    for dr, dc in ((1, 0), (0, 1)):
        walk(r + dr, c + dc, path)
print(board)`, `board = [["A", "B"], ["C", "D"]]
def walk(r, c, path):
    if r < 0 or r >= 2 or c < 0 or c >= 2:
        return
    path.append(board[r][c])
    for dr, dc in ((1, 0), (0, 1)):
        walk(r + dr, c + dc, path)
    path.pop()
print("restored")`],
    ],
    mini: ['Sudoku validator and solver', 'Validate a 9x9 Sudoku board, then solve a small 4x4 board with backtracking and print the solved grid.', ['Write row, column and box conflict checks.', 'Choose the next empty cell.', 'Try digits and undo on failure.', 'Stop cleanly when no solution exists.']],
    lab: ['Lab: N-Queens trace', 'Visualise a 4x4 board while backtracking N-Queens, showing placement, conflict and undo at each step.', ['Place a queen row by row.', 'Mark columns and diagonals.', 'Undo on conflict.', 'Count the completed boards.']],
    defense: [['Why is your backtracking solution still correct after pruning?', 'Pruning removes only branches that cannot satisfy the constraint, so no valid candidate is lost. I would justify the pruning condition separately from the enumeration.', ['State the constraint', 'Show the cut is necessary', 'Argue no solution is skipped']]],
    checkpoints: [
      ['What are the three steps of backtracking?', ['Choose, explore, unchoose', 'Sort, search, return', 'Push, pop, peek'], 'Choose, explore, unchoose', 'The undo restores shared state.'],
      ['Why pass a start index for combinations?', ['To fix order and avoid duplicate sets', 'To sort the input', 'To reduce memory to O(1)'], 'To fix order and avoid duplicate sets', 'Permutations need order instead.'],
      ['What must happen to a marked grid cell after exploring?', ['It must be restored', 'It stays marked', 'It is deleted'], 'It must be restored', 'Other branches share the grid.'],
    ],
  }),
  buildModule({
    id: 'dsa15', no: 15, phase: PHASE, phaseNo: 2, level: LEVEL, hours: 11,
    title: 'Trees',
    goal: 'Represent hierarchical data and traverse it depth-first and breadth-first with correct recursive contracts.',
    brief: 'Roots, leaves, depth, height, preorder, inorder, postorder, level order, inversion, diameter and balance.',
    topics: [
      t('Tree vocabulary and representation', 'A tree has one root, parent-child edges and no cycles. A node stores a value and child references; depth counts edges from the root, while height counts edges to the deepest leaf.', { revision: ['Depth is from the root', 'Height is to the deepest leaf'] }),
      t('Depth-first traversals', 'Preorder visits root before children, inorder visits between left and right, and postorder visits children first. On a binary search tree, inorder produces sorted order.', { visual: 'pre: root L R | in: L root R | post: L R root' }),
      t('Breadth-first and level order', 'Level order uses a queue and processes nodes by distance from the root. It is the basis for shortest unweighted paths, level averages and serialisation.', { realWorld: 'Organisation charts, file systems and UI component trees are trees.' }),
      t('Recursive tree contracts', 'A height function returns the height of a subtree; a diameter function combines the best left and right depths. The contract must say what is returned versus what is recorded globally.', { mistakes: ['Confusing height with depth', 'Forgetting the empty-tree base case'] }),
    ],
    interview: [
      ['What is the difference between height and depth?', 'Depth is the distance from the root down to a node; height is the distance from a node down to its deepest leaf. The height of the whole tree equals the maximum depth.'],
      ['When do you choose BFS over DFS on a tree?', 'When the answer depends on levels: minimum depth, level averages, right-side view or serialisation by level. DFS is simpler for subtree aggregates.'],
      ['What is the space cost of a tree traversal?', 'DFS uses O(h) stack space for height h; BFS uses O(w) queue space for maximum width w. A skewed tree makes DFS deep and a bushy tree makes BFS wide.'],
    ],
    problems: [
      ['Build a tree and print preorder', 'Build 1 with left 2 and right 3, then print preorder.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(1, Node(2), Node(3))
out = []
def pre(node):
    if not node:
        return
    out.append(node.value)
    pre(node.left)
    pre(node.right)
pre(root)
print(out)`, 'Root, left, right.'],
      ['Inorder traversal', 'Print the inorder traversal of a small tree.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(2, Node(1), Node(3))
out = []
def walk(node):
    if not node:
        return
    walk(node.left)
    out.append(node.value)
    walk(node.right)
walk(root)
print(out)`, 'Left, root, right.'],
      ['Postorder traversal', 'Print the postorder traversal.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(1, Node(2), Node(3))
out = []
def post(node):
    if not node:
        return
    post(node.left)
    post(node.right)
    out.append(node.value)
post(root)
print(out)`, 'Children before the parent.'],
      ['Tree height', 'Print the height of a tree with three levels.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(1, Node(2, Node(4)), Node(3))
def height(node):
    if not node:
        return -1
    return 1 + max(height(node.left), height(node.right))
print(height(root))`, 'An empty tree has height -1.'],
      ['Count leaves', 'Print how many leaves the tree has.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(1, Node(2), Node(3, Node(4), Node(5)))
def leaves(node):
    if not node:
        return 0
    if not node.left and not node.right:
        return 1
    return leaves(node.left) + leaves(node.right)
print(leaves(root))`, 'A leaf has no children.'],
      ['Level order', 'Print the tree values level by level.', `from collections import deque
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(1, Node(2), Node(3, Node(4)))
q = deque([root])
out = []
while q:
    node = q.popleft()
    out.append(node.value)
    if node.left: q.append(node.left)
    if node.right: q.append(node.right)
print(out)`, 'A queue processes one level at a time.'],
      ['Invert a tree', 'Print the inorder traversal after swapping every left and right child.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

def invert(node):
    if not node:
        return None
    node.left, node.right = invert(node.right), invert(node.left)
    return node
root = invert(Node(1, Node(2), Node(3)))
out = []
def walk(node):
    if node:
        walk(node.left); out.append(node.value); walk(node.right)
walk(root)
print(out)`, 'Swap after inverting both subtrees.'],
      ['Diameter', 'Print the diameter of the tree (longest path in edges).', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

best = 0
def depth(node):
    global best
    if not node:
        return 0
    left = depth(node.left)
    right = depth(node.right)
    best = max(best, left + right)
    return 1 + max(left, right)
depth(Node(1, Node(2, Node(4)), Node(3)))
print(best)`, 'Combine left and right depths at every node.'],
      ['Balanced check', 'Print True when every node has subtree heights differing by at most one.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

def check(node):
    if not node:
        return 0
    left = check(node.left)
    right = check(node.right)
    if left < 0 or right < 0 or abs(left - right) > 1:
        return -1
    return 1 + max(left, right)
print(check(Node(1, Node(2), Node(3))) >= 0)`, 'A negative height signals imbalance.'],
      ['Maximum value', 'Print the largest value in the tree.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(4, Node(9), Node(2, Node(7)))
def largest(node):
    if not node:
        return float("-inf")
    return max(node.value, largest(node.left), largest(node.right))
print(largest(root))`, 'Combine the node with both subtrees.'],
      ['Right side view', 'Print the rightmost value on each level.', `from collections import deque
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(1, Node(2, None, Node(5)), Node(3))
q = deque([root])
out = []
while q:
    size = len(q)
    for i in range(size):
        node = q.popleft()
        if i == size - 1:
            out.append(node.value)
        if node.left: q.append(node.left)
        if node.right: q.append(node.right)
print(out)`, 'The last node of each level is visible.'],
    ],
    logic: [
      ['Why does inorder traversal of a binary search tree produce sorted order?', 'Every left subtree contains smaller keys and every right subtree larger keys, so visiting left, root, right emits values in ascending order.'],
      ['Why can diameter not simply return the height?', 'The longest path may not pass through the root. The height returns one downward branch, while the diameter combines two branches at some node.'],
    ],
    debug: [
      ['The empty tree breaks the height function', `def height(node):
    return 1 + max(height(node.left), height(node.right))
print(height(None))`, `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

def height(node):
    if node is None:
        return 0
    return 1 + max(height(node.left), height(node.right))
print(height(None))`],
    ],
    mini: ['Folder tree report', 'Represent a folder hierarchy as a tree and print its depth, total files, largest file and the deepest path.', ['Define the node contract.', 'Aggregate recursively.', 'Track the deepest path as a list.', 'Test an empty folder and a single file.']],
    lab: ['Lab: traversal visualiser', 'Show preorder, inorder, postorder and level order on the same seven-node tree, one step at a time.', ['Draw the tree.', 'Mark the visit order for each traversal.', 'Show the queue or stack state.', 'Compare the outputs.']],
    defense: [['What does your recursive function return, and what does it record?', 'It returns the height of the subtree to its parent and records the best diameter globally, combining the two child heights at the current node. Separating the return from the global answer keeps the contract clear.', ['State the return', 'State the side effect', 'Show where they combine']]],
    checkpoints: [
      ['Which traversal prints a BST in sorted order?', ['Preorder', 'Inorder', 'Postorder'], 'Inorder', 'Left, root, right follows key order.'],
      ['What does a leaf have?', ['No children', 'One child', 'A cycle'], 'No children', 'Both child references are empty.'],
      ['Which structure drives level-order traversal?', ['A queue', 'A stack', 'A hash map'], 'A queue', 'FIFO preserves level order.'],
    ],
  }),
  buildModule({
    id: 'dsa16', no: 16, phase: PHASE, phaseNo: 2, level: LEVEL, hours: 10,
    title: 'Binary Search Trees',
    goal: 'Use the ordering invariant of a BST for search, insertion, ordered traversal and range queries.',
    brief: 'The BST invariant, search, insert, validation, kth smallest, floor and ceiling, LCA and range sums.',
    topics: [
      t('The BST invariant', 'Every left descendant is smaller than its node and every right descendant is larger. The invariant is global to a subtree, not just the immediate children, which is why validation needs bounds.', { mistakes: ['Checking only parent-child pairs', 'Allowing duplicates without a rule'] }),
      t('Search, insert and delete costs', 'Search and insert follow one root-to-leaf path, costing O(h). A balanced tree has h = log n; a sorted insertion order degenerates to a linked list with h = n.', { revision: ['Compare at each node', 'Go left or right', 'Height decides the bound'] }),
      t('Ordered traversal and selection', 'Inorder traversal emits sorted keys, so the kth smallest is the kth visited node. Floor and ceiling walk the tree while remembering the best candidate.', { realWorld: 'Databases and ordered maps use balanced variants of the BST.' }),
      t('LCA and range sums', 'The lowest common ancestor is the first node whose value lies between the two keys. A range sum prunes any subtree entirely outside the range.', { visual: 'if node < low -> go right; if node > high -> go left; else split' }),
    ],
    interview: [
      ['Why is a plain BST not enough for a database index?', 'Unbalanced insertion can degrade operations to O(n). Databases use balanced trees such as B-trees or red-black trees to guarantee logarithmic height.'],
      ['How do you validate a BST?', 'Carry lower and upper bounds down the recursion, or check that an inorder traversal is strictly increasing. Local parent-child checks miss violations deeper in a subtree.'],
      ['How do you find the kth smallest element?', 'Traverse inorder and stop at the kth visit, or store subtree sizes and descend by rank. The traversal is O(h + k).'],
    ],
    problems: [
      ['Validate a BST', 'Print True when the tree satisfies the BST invariant.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

def valid(node, low=float("-inf"), high=float("inf")):
    if not node:
        return True
    if not low < node.value < high:
        return False
    return valid(node.left, low, node.value) and valid(node.right, node.value, high)
print(valid(Node(2, Node(1), Node(3))))`, 'Carry open bounds down the tree.'],
      ['Search a BST', 'Print True when 7 exists in the tree.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(5, Node(3, Node(1), Node(4)), Node(8, Node(7)))
node, found = root, False
while node:
    if node.value == 7:
        found = True; break
    node = node.left if 7 < node.value else node.right
print(found)`, 'Follow one path.'],
      ['Insert a value', 'Insert 6 into the BST and print the inorder traversal.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(5, Node(3), Node(8))
node = root
while True:
    if 6 < node.value:
        if node.left: node = node.left
        else: node.left = Node(6); break
    else:
        if node.right: node = node.right
        else: node.right = Node(6); break
out = []
def walk(node):
    if node:
        walk(node.left); out.append(node.value); walk(node.right)
walk(root)
print(out)`, 'Walk until the empty child slot.'],
      ['Kth smallest', 'Print the third smallest value.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(5, Node(3, Node(1), Node(4)), Node(8))
out = []
def walk(node):
    if node:
        walk(node.left); out.append(node.value); walk(node.right)
walk(root)
print(out[2])`, 'Inorder is sorted.'],
      ['Minimum and maximum', 'Print the smallest and largest values.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(5, Node(3, Node(1)), Node(9, None, Node(12)))
node = root
while node.left: node = node.left
low = node.value
node = root
while node.right: node = node.right
print(low, node.value)`, 'The extremes are the leftmost and rightmost nodes.'],
      ['Range sum', 'Print the sum of values between 3 and 7 inclusive.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(5, Node(3), Node(8, Node(7), Node(10)))
def total(node, low, high):
    if not node:
        return 0
    if node.value < low:
        return total(node.right, low, high)
    if node.value > high:
        return total(node.left, low, high)
    return node.value + total(node.left, low, high) + total(node.right, low, high)
print(total(root, 3, 7))`, 'Prune subtrees outside the range.'],
      ['Floor value', 'Print the largest value less than or equal to 6.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(5, Node(3), Node(8, Node(7)))
node, best = root, None
while node:
    if node.value <= 6:
        best = node.value
        node = node.right
    else:
        node = node.left
print(best)`, 'Record a valid candidate, then look higher.'],
      ['Ceiling value', 'Print the smallest value greater than or equal to 6.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(5, Node(3), Node(8, Node(7)))
node, best = root, None
while node:
    if node.value >= 6:
        best = node.value
        node = node.left
    else:
        node = node.right
print(best)`, 'Record a valid candidate, then look lower.'],
      ['Lowest common ancestor', 'Print the LCA of 1 and 4.', `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(5, Node(3, Node(1), Node(4)), Node(8))
node = root
while node:
    if node.value > 4:
        node = node.left
    elif node.value < 1:
        node = node.right
    else:
        break
print(node.value)`, 'The first value between the two keys is the LCA.'],
      ['Sorted array to BST height', 'Print the height of a balanced BST built from seven sorted values.', `values = [1, 2, 3, 4, 5, 6, 7]
def build(lo, hi):
    if lo > hi:
        return None
    mid = (lo + hi) // 2
    return (values[mid], build(lo, mid - 1), build(mid + 1, hi))
root = build(0, len(values) - 1)
def height(node):
    if not node:
        return 0
    return 1 + max(height(node[1]), height(node[2]))
print(height(root))`, 'Choose the middle to keep the height logarithmic.'],
      ['BST or not', 'Print True when the inorder traversal is strictly increasing.', `values = [1, 2, 3, 4, 5]
print(all(values[i] < values[i + 1] for i in range(len(values) - 1)))`, 'A sorted inorder is necessary and sufficient with the BST shape.'],
    ],
    logic: [
      ['Why can a BST search stop as soon as it passes the insertion point?', 'The invariant guarantees the target cannot be in the subtree that was skipped. Once the path reaches an empty child, no remaining node can contain the key.'],
      ['Why is validating only immediate children insufficient?', 'A deep node in the right subtree can still be smaller than an ancestor. Bounds or a full inorder check catch that violation; a local comparison does not.'],
    ],
    debug: [
      ['Validation ignores the global bound', `def valid(node):
    if not node:
        return True
    if node.left and node.left.value >= node.value:
        return False
    if node.right and node.right.value <= node.value:
        return False
    return valid(node.left) and valid(node.right)
print(valid(None))`, `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

def valid(node, low=float("-inf"), high=float("inf")):
    if not node:
        return True
    if not low < node.value < high:
        return False
    return valid(node.left, low, node.value) and valid(node.right, node.value, high)
print(valid(Node(2, Node(1), Node(3))))`],
    ],
    mini: ['Ordered student index', 'Build a BST keyed by roll number with insert, search, range report and kth-smallest. Print an inorder report and explain what happens if rolls arrive sorted.', ['Implement the node and insert.', 'Implement range traversal.', 'Return the kth smallest.', 'Demonstrate the degenerate sorted insertion.']],
    lab: ['Lab: BST search path', 'Trace a search in a balanced and a degenerate BST, counting comparisons for the same key.', ['Draw both trees.', 'Mark the visited nodes.', 'Count comparisons.', 'Relate the counts to height.']],
    defense: [['Why is your operation O(h) rather than O(log n)?', 'The bound depends on the height, which is logarithmic only when the tree is balanced. A plain BST can be skewed, so h can equal n.', ['Name h', 'State the balanced case', 'Acknowledge the worst case']]],
    checkpoints: [
      ['Which traversal is sorted for a BST?', ['Inorder', 'Preorder', 'Level order'], 'Inorder', 'Left, root, right follows the key order.'],
      ['What is the worst-case height of a plain BST?', ['n', 'log n', '1'], 'n', 'Sorted insertion creates a chain.'],
      ['What bounds validate a BST?', ['Open lower and upper limits', 'Only the parent value', 'The number of nodes'], 'Open lower and upper limits', 'Bounds propagate down the tree.'],
    ],
  }),
  buildModule({
    id: 'dsa17', no: 17, phase: PHASE, phaseNo: 2, level: LEVEL, hours: 10,
    title: 'Heaps & Priority Queues',
    goal: 'Keep the most important item at the front in O(log n) update time and recognise top-k and streaming patterns.',
    brief: 'Min and max heaps, heapify, push and pop, top-k, k-way merge, running median, scheduling and cost aggregation.',
    topics: [
      t('Heap shape and order', 'A binary heap is a complete tree stored in an array. The parent is at (i-1)//2 and children at 2i+1 and 2i+2; every parent respects the heap order, but the array is not fully sorted.', { revision: ['Shape is complete', 'Order is parent-child only'] }),
      t('Push, pop and heapify', 'Push appends and sifts up; pop swaps the root with the last item, removes it and sifts down. Building a heap bottom-up is O(n), while n separate pushes are O(n log n).', { mistakes: ['Expecting a sorted array', 'Sifting the wrong direction'] }),
      t('Top-k and k-way merge', 'A size-k heap keeps only the best k candidates: a min-heap for the largest k, a max-heap for the smallest k. Merging k sorted lists pushes one head at a time.', { realWorld: 'Leaderboards, schedulers, rate limiters and streaming medians use heaps.' }),
      t('Streaming medians and scheduling', 'Two heaps split a stream into a lower max-heap and an upper min-heap. The median is one root or the average of both roots, and rebalancing keeps sizes within one.', { visual: 'max-heap lower | min-heap upper' }),
    ],
    interview: [
      ['Why is building a heap O(n) rather than O(n log n)?', 'Most nodes are near the leaves and sift down a small distance. Summing the work over all levels converges to a constant times n.'],
      ['When do you use a min-heap versus a max-heap for top-k?', 'To keep the largest k, use a min-heap of size k and evict the smallest. To keep the smallest k, use a max-heap and evict the largest.'],
      ['How do two heaps maintain a running median?', 'The lower half is a max-heap and the upper half a min-heap. After each insert, rebalance so their sizes differ by at most one, then read one root or the average.'],
    ],
    problems: [
      ['Kth largest', 'Print the third largest value.', `import heapq
a = [3, 1, 5, 12, 2, 11]
k = 3
print(heapq.nlargest(k, a)[-1])`, 'nlargest returns descending order.'],
      ['Top k frequent', 'Print the two most frequent values.', `import heapq
from collections import Counter
a = [1, 1, 1, 2, 2, 3]
counts = Counter(a)
print([value for value, _ in counts.most_common(2)])`, 'most_common uses a heap internally.'],
      ['Merge k sorted lists', 'Print the merged values of three sorted lists.', `import heapq
lists = [[1, 4, 7], [2, 5, 8], [3, 6, 9]]
heap = []
for i, values in enumerate(lists):
    heapq.heappush(heap, (values[0], i, 0))
out = []
while heap:
    value, li, idx = heapq.heappop(heap)
    out.append(value)
    if idx + 1 < len(lists[li]):
        heapq.heappush(heap, (lists[li][idx + 1], li, idx + 1))
print(out)`, 'One head per list, tagged with its list.'],
      ['Running median', 'Print the median after each value in [1, 5, 2, 8].', `import heapq
low, high = [], []
out = []
for value in [1, 5, 2, 8]:
    heapq.heappush(low, -value)
    heapq.heappush(high, -heapq.heappop(low))
    if len(high) > len(low):
        heapq.heappush(low, -heapq.heappop(high))
    out.append(-low[0] if len(low) > len(high) else (-low[0] + high[0]) / 2)
print(out)`, 'Keep the lower half in a max-heap.'],
      ['Last stone weight', 'Print the remaining stone weight after repeatedly smashing the two heaviest.', `import heapq
stones = [2, 7, 4, 1, 8, 1]
heap = [-s for s in stones]
heapq.heapify(heap)
while len(heap) > 1:
    a = -heapq.heappop(heap)
    b = -heapq.heappop(heap)
    if a != b:
        heapq.heappush(heap, -(a - b))
print(-heap[0] if heap else 0)`, 'A max-heap is a negated min-heap.'],
      ['Minimum meeting rooms', 'Print the minimum number of rooms needed for the meetings.', `import heapq
meetings = [(0, 30), (5, 10), (15, 20)]
meetings.sort()
rooms = []
for start, end in meetings:
    if rooms and rooms[0] <= start:
        heapq.heappop(rooms)
    heapq.heappush(rooms, end)
print(len(rooms))`, 'Reuse the earliest finishing room.'],
      ['Heapify a list', 'Print the list after heapify.', `import heapq
a = [5, 2, 8, 1]
heapq.heapify(a)
print(a)`, 'Heapify rearranges in place.'],
      ['Closest points', 'Print the two points closest to the origin.', `import heapq
points = [(1, 1), (3, 3), (0, 1)]
print(heapq.nsmallest(2, points, key=lambda p: p[0] ** 2 + p[1] ** 2))`, 'A key turns distance into a comparable value.'],
      ['Connect ropes', 'Print the minimum cost of connecting all ropes.', `import heapq
ropes = [4, 3, 2, 6]
heapq.heapify(ropes)
cost = 0
while len(ropes) > 1:
    total = heapq.heappop(ropes) + heapq.heappop(ropes)
    cost += total
    heapq.heappush(ropes, total)
print(cost)`, 'Always merge the two shortest ropes.'],
      ['Kth smallest in a matrix', 'Print the third smallest value in the sorted rows.', `import heapq
matrix = [[1, 5, 9], [10, 11, 13], [12, 13, 15]]
print(heapq.nsmallest(3, [v for row in matrix for v in row])[-1])`, 'Flatten for a short demonstration; a heap merge scales better.'],
      ['Frequent words', 'Print the two most frequent words, ties alphabetical.', `from collections import Counter
words = ["go", "do", "go", "be", "do"]
counts = Counter(words)
print([w for w, _ in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))[:2]])`, 'Sort by count descending, then word.'],
    ],
    logic: [
      ['Why is a heap array not sorted?', 'It guarantees only the parent-child order, which is enough to find the root extremum. Sibling order and the order of unrelated subtrees are unspecified.'],
      ['Why does a size-k heap solve top-k in O(n log k) instead of sorting in O(n log n)?', 'Each of the n items costs at most log k to compare and replace, and the heap never grows beyond k. When k is much smaller than n, that is a real saving.'],
    ],
    debug: [
      ['The heap is used as a max-heap without negation', `import heapq
a = [3, 1, 5]
heapq.heapify(a)
print(heapq.heappop(a))`, `import heapq
a = [3, 1, 5]
heap = [-v for v in a]
heapq.heapify(heap)
print(-heapq.heappop(heap))`],
    ],
    mini: ['Task priority queue', 'Build a task runner with priority, arrival time and duration. Always run the highest-priority available task and print a completion trace.', ['Store tasks in a heap keyed by priority.', 'Respect arrival order for ties.', 'Track current time and completed tasks.', 'Test an idle gap and a priority tie.']],
    lab: ['Lab: heap operations', 'Insert 5, 2, 8, 1, 9 into a min-heap and draw the array after every sift, then pop the root twice.', ['Draw the complete tree.', 'Sift up after each push.', 'Swap and sift down after each pop.', 'Verify the array against the tree.']],
    defense: [['Why did you choose a heap over sorting the whole input?', 'Only the top k items are needed, so a size-k heap keeps O(k) memory and O(n log k) time instead of sorting everything. I would still sort if the full order were required.', ['State the output requirement', 'Compare the bounds', 'State the memory']]],
    checkpoints: [
      ['What does a min-heap guarantee at the root?', ['The smallest value', 'A sorted array', 'The median'], 'The smallest value', 'Only the root extremum is guaranteed.'],
      ['What is the cost of pushing into a heap?', ['O(log n)', 'O(1)', 'O(n log n)'], 'O(log n)', 'The item sifts up one path.'],
      ['Which heap keeps the largest k values?', ['A size-k min-heap', 'A size-k max-heap', 'A sorted list'], 'A size-k min-heap', 'The smallest of the kept values is evicted.'],
    ],
  }),
  buildModule({
    id: 'dsa18', no: 18, phase: PHASE, phaseNo: 2, level: LEVEL, hours: 10,
    title: 'Tries',
    goal: 'Store and query strings by shared prefixes in time proportional to the query length, not the dictionary size.',
    brief: 'Trie nodes, insert and search, prefix queries, autocomplete, word break and prefix-based counting.',
    topics: [
      t('Trie structure', 'A trie stores one node per character along each path. Shared prefixes share nodes, so lookup follows the query characters and never scans unrelated words.', { revision: ['One child per character', 'A terminal flag marks a word'] }),
      t('Insert, search and prefix', 'Insert walks or creates children and marks the last node. Search and startsWith follow the same path but differ in whether the final node must be terminal.', { mistakes: ['Confusing prefix existence with a complete word', 'Forgetting the terminal flag'] }),
      t('Counting and autocomplete', 'A subtree count at each node answers how many words share a prefix. Autocomplete collects words below a prefix node with DFS, optionally ranked by frequency.', { realWorld: 'Search suggestions, spell check, IP routing and phone contacts use tries.' }),
      t('Tries versus hash maps', 'A hash map gives O(1) exact lookup but cannot answer prefix queries efficiently. A trie costs memory per character but shares prefixes and supports ordered traversal.', { visual: 'root -> c -> a -> t (word), c -> a -> r (word)' }),
    ],
    interview: [
      ['When is a trie better than a hash set of words?', 'When the queries are prefixes, wildcards or ordered autocomplete, or when many words share prefixes. For exact membership only, a set is simpler and usually smaller.'],
      ['What is the time complexity of a trie lookup?', 'O(L) for query length L, independent of the number of stored words. The constant depends on the child map implementation.'],
      ['How would you implement autocomplete?', 'Walk to the prefix node, then DFS its subtree collecting terminal words. Ranking by frequency or recency is an extra value stored at terminal nodes.'],
    ],
    problems: [
      ['Implement a trie', 'Insert cat and car, then print whether both are words.', `class Trie:
    def __init__(self):
        self.root = {}
    def insert(self, word):
        node = self.root
        for ch in word:
            node = node.setdefault(ch, {})
        node["#"] = True
    def search(self, word):
        node = self.root
        for ch in word:
            if ch not in node:
                return False
            node = node[ch]
        return "#" in node

t = Trie()
t.insert("cat"); t.insert("car")
print(t.search("cat"), t.search("car"))`, 'A terminal marker distinguishes a word from a prefix.'],
      ['Prefix query', 'Print True when any stored word starts with ca.', `class Trie:
    def __init__(self):
        self.root = {}
    def insert(self, word):
        node = self.root
        for ch in word:
            node = node.setdefault(ch, {})
        node["#"] = True
    def starts(self, prefix):
        node = self.root
        for ch in prefix:
            if ch not in node:
                return False
            node = node[ch]
        return True

t = Trie()
t.insert("cat")
print(t.starts("ca"))`, 'A prefix need not be terminal.'],
      ['Count words with a prefix', 'Print how many words start with ca.', `words = ["cat", "car", "card", "dog"]
prefix = "ca"
print(sum(word.startswith(prefix) for word in words))`, 'For a small list a scan is honest; a trie count scales.'],
      ['Longest common prefix with a trie', 'Print the longest prefix shared by all words.', `class Trie:
    def __init__(self):
        self.root = {}
    def insert(self, word):
        node = self.root
        for ch in word:
            node = node.setdefault(ch, {})
        node["#"] = True

t = Trie()
for word in ["flower", "flow", "flight"]:
    t.insert(word)
node, out = t.root, ""
while len(node) == 1 and "#" not in node:
    ch = next(iter(node))
    out += ch
    node = node[ch]
print(out)`, 'Walk while there is exactly one shared branch.'],
      ['Word break', 'Print True when the text can be split into dictionary words.', `text = "applepenapple"
words = {"apple", "pen"}
dp = [False] * (len(text) + 1)
dp[0] = True
for i in range(1, len(text) + 1):
    for j in range(i):
        if dp[j] and text[j:i] in words:
            dp[i] = True
            break
print(dp[-1])`, 'A prefix is breakable if some earlier prefix plus a word reaches it.'],
      ['Autocomplete', 'Print all stored words starting with ca.', `class Trie:
    def __init__(self):
        self.root = {}
    def insert(self, word):
        node = self.root
        for ch in word:
            node = node.setdefault(ch, {})
        node["#"] = True
    def collect(self, node, path, out):
        if "#" in node:
            out.append(path)
        for ch, child in node.items():
            if ch != "#":
                self.collect(child, path + ch, out)

t = Trie()
for word in ["cat", "car", "card", "dog"]:
    t.insert(word)
node = t.root
for ch in "ca":
    node = node[ch]
out = []
t.collect(node, "ca", out)
print(out)`, 'Walk to the prefix, then DFS.'],
      ['Count distinct substrings', 'Print the number of distinct substrings of banana.', `text = "banana"
seen = set()
for i in range(len(text)):
    for j in range(i + 1, len(text) + 1):
        seen.add(text[i:j])
print(len(seen))`, 'A suffix trie would share the work; a set is clear for a short string.'],
      ['StartsWith after insert', 'Print True for pre and False for post.', `words = ["prefix", "present"]
print(any(w.startswith("pre") for w in words), any(w.startswith("post") for w in words))`, 'A scan is enough for two words.'],
      ['Replace words by prefix', 'Replace each word with its shortest dictionary prefix.', `words = ["cat", "bat", "rat"]
sentence = "the cattle was rattled by the battery"
roots = set(words)
out = []
for word in sentence.split():
    for i in range(1, len(word) + 1):
        if word[:i] in roots:
            word = word[:i]
            break
    out.append(word)
print(" ".join(out))`, 'Find the earliest matching prefix.'],
      ['Trie word count', 'Print the number of complete words stored.', `words = ["a", "ab", "abc"]
print(len(words))`, 'Each inserted terminal counts once.'],
      ['Prefix length', 'Print the length of the shared prefix of flower and flow.', `a, b = "flower", "flow"
i = 0
while i < min(len(a), len(b)) and a[i] == b[i]:
    i += 1
print(i)`, 'Compare columns until the first mismatch.'],
    ],
    logic: [
      ['Why does a trie lookup not depend on the number of stored words?', 'The path is determined by the query characters, so the number of steps is the query length. Only the child lookup at each node depends on the branching implementation.'],
      ['When is a trie a poor memory choice?', 'When words have little shared structure or the alphabet is large, because each character can add a node and a child map. A hash set may use far less memory.'],
    ],
    debug: [
      ['A prefix is mistaken for a word', `root = {}
node = root
for ch in "cat":
    node = node.setdefault(ch, {})
node["#"] = True
node = root
for ch in "ca":
    node = node[ch]
print("#" in node)`, `root = {}
node = root
for ch in "cat":
    node = node.setdefault(ch, {})
node["#"] = True
node = root
for ch in "ca":
    node = node[ch]
print(node.get("#", False))`],
    ],
    mini: ['Contact autocomplete', 'Build a trie of names with a frequency per name. Return the top three completions for a prefix, ranked by frequency.', ['Insert names and counts.', 'Walk to the prefix node.', 'Collect terminal names below it.', 'Sort by frequency and test a missing prefix.']],
    lab: ['Lab: trie growth', 'Insert car, cat, card and dog into a trie, drawing the nodes and terminal markers after each insert.', ['Start with an empty root.', 'Share the ca path.', 'Mark terminals.', 'Count nodes and compare with a set of words.']],
    defense: [['Why is a trie the right index for prefix search?', 'The query walks shared prefix nodes directly instead of scanning every word. Lookup is O(L) in the query length, and the subtree contains exactly the completions.', ['Name the query shape', 'State the lookup bound', 'Show the subtree property']]],
    checkpoints: [
      ['What does a terminal marker mean?', ['A complete word ends here', 'The node has no children', 'The prefix is invalid'], 'A complete word ends here', 'Without it, a prefix looks like a word.'],
      ['What is trie lookup time?', ['O(L) in the query length', 'O(n) in the number of words', 'O(log n)'], 'O(L) in the query length', 'The path follows the query characters.'],
      ['What is the main trie trade-off?', ['Memory for fast prefix queries', 'Sorting for exact lookup', 'Hashing for ordered output'], 'Memory for fast prefix queries', 'Nodes and child maps cost space.'],
    ],
  }),
  buildModule({
    id: 'dsa19', no: 19, phase: PHASE, phaseNo: 2, level: LEVEL, hours: 11,
    title: 'Graphs',
    goal: 'Model relationships as vertices and edges, and choose the right representation for the operations a problem needs.',
    brief: 'Directed and undirected graphs, adjacency lists and matrices, degrees, paths, components, cycles and bipartite checks.',
    topics: [
      t('Vertices, edges and direction', 'A graph is a set of vertices and edges. Directed edges have a source and target; undirected edges connect both ways. Weighted edges carry a cost and change which algorithms apply.', { revision: ['Direction changes reachability', 'Weights change shortest-path choice'] }),
      t('Adjacency list versus matrix', 'An adjacency list stores only existing edges and is best for sparse graphs. A matrix gives O(1) edge lookup but costs O(V squared) memory, which is wasteful when most pairs are unconnected.', { realWorld: 'Social networks are sparse; dense distance tables are matrices.' }),
      t('Degrees, paths and components', 'Degree counts incident edges; in a directed graph, in-degree and out-degree differ. A path follows edges, a connected component is a maximal mutually reachable set, and a cycle returns to a visited vertex.', { mistakes: ['Forgetting the reverse edge in an undirected graph', 'Counting a self-loop twice without a rule'] }),
      t('Bipartite and colouring', 'A graph is bipartite when its vertices can be two-coloured so every edge crosses colours. BFS colouring detects an odd cycle, which is exactly the obstruction to bipartiteness.', { visual: 'colour neighbour with the opposite colour' }),
    ],
    interview: [
      ['How do you represent a sparse graph and why?', 'An adjacency list uses O(V + E) memory and iterates only real neighbours. A matrix would waste O(V squared) space and scan absent edges.'],
      ['How do you detect a cycle in an undirected graph?', 'DFS or BFS and ignore the parent edge; seeing an already visited vertex that is not the parent means a cycle. A DSU can also detect it while adding edges.'],
      ['What does bipartite mean in practice?', 'The vertices can be split into two groups with edges only between groups, such as jobs and workers or users and resources. An odd cycle makes that impossible.'],
    ],
    problems: [
      ['Build an adjacency list', 'Print the adjacency list for the undirected edges.', `edges = [(1, 2), (1, 3), (2, 4)]
graph = {}
for a, b in edges:
    graph.setdefault(a, []).append(b)
    graph.setdefault(b, []).append(a)
print({k: sorted(v) for k, v in sorted(graph.items())})`, 'Add both directions for an undirected edge.'],
      ['Count edges and degrees', 'Print the edge count and the degree of every vertex.', `edges = [(1, 2), (2, 3), (3, 1)]
degree = {}
for a, b in edges:
    degree[a] = degree.get(a, 0) + 1
    degree[b] = degree.get(b, 0) + 1
print(len(edges), dict(sorted(degree.items())))`, 'Each undirected edge contributes one degree to each endpoint.'],
      ['Path exists', 'Print True when a path connects 1 and 4.', `edges = [(1, 2), (2, 3), (4, 5)]
graph = {}
for a, b in edges:
    graph.setdefault(a, []).append(b)
    graph.setdefault(b, []).append(a)
seen = set()
stack = [1]
while stack:
    node = stack.pop()
    if node == 4:
        print(True); break
    if node in seen:
        continue
    seen.add(node)
    stack.extend(graph.get(node, []))
else:
    print(False)`, 'Any traversal answers reachability.'],
      ['Connected components', 'Print the number of connected components.', `edges = [(1, 2), (2, 3), (4, 5)]
nodes = {1, 2, 3, 4, 5, 6}
graph = {}
for a, b in edges:
    graph.setdefault(a, []).append(b)
    graph.setdefault(b, []).append(a)
seen = set()
components = 0
for node in nodes:
    if node in seen:
        continue
    components += 1
    stack = [node]
    while stack:
        cur = stack.pop()
        if cur in seen:
            continue
        seen.add(cur)
        stack.extend(graph.get(cur, []))
print(components)`, 'Each unvisited start begins a new component.'],
      ['Undirected cycle', 'Print True when the undirected graph contains a cycle.', `edges = [(1, 2), (2, 3), (3, 1)]
graph = {}
for a, b in edges:
    graph.setdefault(a, []).append(b)
    graph.setdefault(b, []).append(a)
seen = set()
def dfs(node, parent):
    seen.add(node)
    for nxt in graph[node]:
        if nxt == parent:
            continue
        if nxt in seen or dfs(nxt, node):
            return True
    return False
print(any(dfs(n, None) for n in graph if n not in seen))`, 'Ignore the edge back to the parent.'],
      ['Bipartite check', 'Print True when the graph can be two-coloured.', `from collections import deque
edges = [(1, 2), (2, 3), (3, 4), (4, 1)]
graph = {}
for a, b in edges:
    graph.setdefault(a, []).append(b)
    graph.setdefault(b, []).append(a)
colour = {}
ok = True
for start in graph:
    if start in colour:
        continue
    colour[start] = 0
    q = deque([start])
    while q:
        node = q.popleft()
        for nxt in graph[node]:
            if nxt not in colour:
                colour[nxt] = 1 - colour[node]
                q.append(nxt)
            elif colour[nxt] == colour[node]:
                ok = False
print(ok)`, 'Every edge must cross colours.'],
      ['Matrix to list', 'Print the adjacency list from the matrix.', `matrix = [[0, 1, 1], [1, 0, 0], [1, 0, 0]]
graph = {i: [j for j, v in enumerate(row) if v] for i, row in enumerate(matrix)}
print(graph)`, 'Scan each row for ones.'],
      ['Clone a graph', 'Print the cloned adjacency list.', `graph = {1: [2, 3], 2: [1], 3: [1]}
clone = {node: neighbours[:] for node, neighbours in graph.items()}
print(clone)`, 'Copy keys and lists; this shallow example has only scalars.'],
      ['Find the centre', 'Print the centre of a star graph.', `graph = {1: [2, 3, 4], 2: [1], 3: [1], 4: [1]}
print(max(graph, key=lambda node: len(graph[node])))`, 'The centre has the highest degree in a star.'],
      ['Count triangles', 'Print the number of triangles in the undirected graph.', `edges = {(1, 2), (2, 3), (1, 3), (3, 4)}
graph = {}
for a, b in edges:
    graph.setdefault(a, set()).add(b)
    graph.setdefault(b, set()).add(a)
count = 0
for a in graph:
    for b in graph[a]:
        if b > a:
            count += len(graph[a] & graph[b])
print(count // 3)`, 'Each triangle is counted three times.'],
      ['Degree order', 'Print vertices sorted by degree descending.', `edges = [(1, 2), (2, 3), (3, 4)]
degree = {}
for a, b in edges:
    degree[a] = degree.get(a, 0) + 1
    degree[b] = degree.get(b, 0) + 1
print(sorted(degree, key=lambda node: (-degree[node], node)))`, 'Sort by degree, then id.'],
    ],
    logic: [
      ['Why does an undirected edge need two adjacency entries?', 'Traversal from either endpoint must see the other. Storing it once makes reachability directional by accident and breaks component counts.'],
      ['Why is a graph with an odd cycle not bipartite?', 'Trying to alternate colours around an odd cycle returns to the start with the opposite colour required, a contradiction. Even cycles can alternate consistently.'],
    ],
    debug: [
      ['Only one direction is stored', `edges = [(1, 2)]
graph = {}
for a, b in edges:
    graph.setdefault(a, []).append(b)
print(graph)`, `edges = [(1, 2)]
graph = {}
for a, b in edges:
    graph.setdefault(a, []).append(b)
    graph.setdefault(b, []).append(a)
print(graph)`],
    ],
    mini: ['Campus map', 'Model buildings and walkways as an undirected graph. Report connected areas, the degree of each building and whether the map is bipartite.', ['Build an adjacency list from edge data.', 'Traverse each component.', 'Colour the graph.', 'Test a missing building and a self-loop.']],
    lab: ['Lab: graph representations', 'Draw the same six-vertex graph as an adjacency list and a matrix, then compare memory and neighbour iteration.', ['Draw the vertices and edges.', 'Build both representations.', 'Count stored cells.', 'Explain which is better for a sparse graph.']],
    defense: [['Why did you choose an adjacency list?', 'The graph is sparse, so the list stores only real edges and iterates neighbours directly. A matrix would waste O(V squared) memory and scan absent edges.', ['State the density', 'Compare the memory', 'Compare neighbour iteration']]],
    checkpoints: [
      ['What is the memory of an adjacency list?', ['O(V + E)', 'O(V squared)', 'O(E squared)'], 'O(V + E)', 'Only existing edges are stored.'],
      ['What does an undirected edge require?', ['Two adjacency entries', 'One entry', 'A self-loop'], 'Two adjacency entries', 'Both endpoints must reach each other.'],
      ['What obstruction makes a graph non-bipartite?', ['An odd cycle', 'A leaf', 'A disconnected vertex'], 'An odd cycle', 'Colours cannot alternate consistently.'],
    ],
  }),
  buildModule({
    id: 'dsa20', no: 20, phase: PHASE, phaseNo: 2, level: LEVEL, hours: 11,
    title: 'BFS & DFS',
    goal: 'Traverse graphs and grids breadth-first and depth-first, choosing the traversal that matches the answer.',
    brief: 'BFS distances, level order, DFS order, connected regions, islands, flood fill, multi-source BFS and word ladders.',
    topics: [
      t('BFS and the frontier', 'BFS uses a queue and expands all vertices at distance d before distance d + 1. On an unweighted graph that guarantees the first visit to a vertex is a shortest path.', { revision: ['Queue, not stack', 'Mark on enqueue to avoid duplicates'] }),
      t('DFS and recursion', 'DFS follows one branch to the end before backtracking. It is natural for connected regions, path existence, topological order and cycle detection, but it does not guarantee shortest paths.', { mistakes: ['Using DFS for shortest unweighted paths', 'Marking visited too late'] }),
      t('Grids as graphs', 'Each cell is a vertex and adjacent cells are edges. Four-directional movement ignores diagonals; eight-directional movement includes them. Mark visited cells in place or with a set.', { realWorld: 'Maze solving, image flood fill, map regions and game reachability are grid traversals.' }),
      t('Multi-source BFS', 'Starting BFS from several sources at once computes the nearest source distance for every cell. Rotten oranges and nearest-exit problems are the standard shape.', { visual: 'initial queue = all sources at distance 0' }),
    ],
    interview: [
      ['Why does BFS find the shortest path on an unweighted graph?', 'Vertices leave the queue in non-decreasing distance order. The first time a vertex is reached, it comes from a predecessor at the smallest possible distance.'],
      ['When is DFS preferable to BFS?', 'When exploring complete regions, detecting cycles, producing topological order, or when the search depth is manageable and recursion is clearer. It is not for shortest paths.'],
      ['How do you avoid revisiting cells in a grid?', 'Mark a cell when it is enqueued or entered, not when it is dequeued. Late marking allows duplicates in the queue and can blow up the work.'],
    ],
    problems: [
      ['BFS order', 'Print the BFS visit order from vertex 1.', `from collections import deque
graph = {1: [2, 3], 2: [4], 3: [4], 4: []}
q = deque([1])
seen = {1}
out = []
while q:
    node = q.popleft()
    out.append(node)
    for nxt in graph[node]:
        if nxt not in seen:
            seen.add(nxt)
            q.append(nxt)
print(out)`, 'Mark before enqueue.'],
      ['Shortest unweighted distance', 'Print the distance from 1 to 5.', `from collections import deque
graph = {1: [2, 3], 2: [4], 3: [4], 4: [5], 5: []}
dist = {1: 0}
q = deque([1])
while q:
    node = q.popleft()
    for nxt in graph[node]:
        if nxt not in dist:
            dist[nxt] = dist[node] + 1
            q.append(nxt)
print(dist[5])`, 'Distance is the predecessor distance plus one.'],
      ['Count islands', 'Print the number of islands in the grid.', `grid = [["1", "1", "0"], ["0", "1", "0"], ["1", "0", "1"]]
rows, cols = len(grid), len(grid[0])
def sink(r, c):
    if r < 0 or r >= rows or c < 0 or c >= cols or grid[r][c] != "1":
        return
    grid[r][c] = "0"
    for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        sink(r + dr, c + dc)
count = 0
for r in range(rows):
    for c in range(cols):
        if grid[r][c] == "1":
            count += 1
            sink(r, c)
print(count)`, 'Sink each discovered island so it is not counted twice.'],
      ['Flood fill', 'Print the grid after filling the region at (1, 1) with 2.', `grid = [[1, 0, 0], [1, 1, 0], [0, 0, 1]]
start_r, start_c, colour = 1, 1, 2
old = grid[start_r][start_c]
if old != colour:
    stack = [(start_r, start_c)]
    while stack:
        r, c = stack.pop()
        if 0 <= r < 3 and 0 <= c < 3 and grid[r][c] == old:
            grid[r][c] = colour
            stack.extend([(r+1,c), (r-1,c), (r,c+1), (r,c-1)])
print(grid)`, 'Change the colour when visiting, not before.'],
      ['Maximum island area', 'Print the area of the largest island.', `grid = [[1, 1, 0], [0, 1, 0], [1, 0, 1]]
rows, cols = len(grid), len(grid[0])
def area(r, c):
    if r < 0 or r >= rows or c < 0 or c >= cols or grid[r][c] == 0:
        return 0
    grid[r][c] = 0
    return 1 + sum(area(r + dr, c + dc) for dr, dc in ((1,0),(-1,0),(0,1),(0,-1)))
print(max(area(r, c) for r in range(rows) for c in range(cols)))`, 'Return the count while sinking the region.'],
      ['Rotten oranges', 'Print the minutes until every reachable orange rots, or -1.', `from collections import deque
grid = [[2, 1, 1], [1, 1, 0], [0, 1, 1]]
rows, cols = len(grid), len(grid[0])
q = deque()
fresh = 0
for r in range(rows):
    for c in range(cols):
        if grid[r][c] == 2:
            q.append((r, c, 0))
        elif grid[r][c] == 1:
            fresh += 1
minutes = 0
while q:
    r, c, t = q.popleft()
    minutes = max(minutes, t)
    for dr, dc in ((1,0),(-1,0),(0,1),(0,-1)):
        nr, nc = r + dr, c + dc
        if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 1:
            grid[nr][nc] = 2
            fresh -= 1
            q.append((nr, nc, t + 1))
print(minutes if fresh == 0 else -1)`, 'All rotten oranges start at time zero.'],
      ['DFS order', 'Print the DFS preorder from vertex 1.', `graph = {1: [2, 3], 2: [4], 3: [4], 4: []}
seen, out = set(), []
def dfs(node):
    seen.add(node)
    out.append(node)
    for nxt in graph[node]:
        if nxt not in seen:
            dfs(nxt)
dfs(1)
print(out)`, 'Mark on entry, recurse on unvisited neighbours.'],
      ['Path sum exists', 'Print True when a root-to-leaf path sums to 8.', `root = (5, (3, (1, None, None), (2, None, None)), (8, None, None))
def walk(node, total):
    if not node:
        return False
    total += node[0]
    if not node[1] and not node[2]:
        return total == 8
    return walk(node[1], total) or walk(node[2], total)
print(walk(root, 0))`, 'A path is complete only at a leaf.'],
      ['Surrounded regions count', 'Print how many O cells are surrounded by X.', `grid = [["X","X","X"],["X","O","X"],["X","X","X"]]
print(sum(row.count("O") for row in grid))`, 'For this enclosed example the count is direct; the full problem floods from the border first.'],
      ['Directed cycle', 'Print True when the directed graph has a cycle.', `graph = {1: [2], 2: [3], 3: [1]}
state = {}
def dfs(node):
    if state.get(node) == 1:
        return True
    if state.get(node) == 2:
        return False
    state[node] = 1
    for nxt in graph.get(node, []):
        if dfs(nxt):
            return True
    state[node] = 2
    return False
print(any(dfs(n) for n in graph))`, 'State 1 is on the current stack; state 2 is finished.'],
      ['Word ladder length', 'Print the length of the shortest transformation from hit to cog.', `from collections import deque
begin, end = "hit", "cog"
words = {"hot", "dot", "dog", "lot", "log", "cog"}
q = deque([(begin, 1)])
seen = {begin}
found = 0
while q:
    word, steps = q.popleft()
    if word == end:
        found = steps
        break
    for i in range(len(word)):
        for ch in "abcdefghijklmnopqrstuvwxyz":
            nxt = word[:i] + ch + word[i+1:]
            if nxt in words and nxt not in seen:
                seen.add(nxt)
                q.append((nxt, steps + 1))
print(found)`, 'Each edge changes one character.'],
    ],
    logic: [
      ['Why can DFS report a longer path than BFS on the same unweighted graph?', 'DFS commits to the first branch and may reach the target after a long detour. BFS explores by distance, so its first arrival is shortest.'],
      ['In multi-source BFS, why enqueue every source before processing any neighbour?', 'All sources have distance zero. Enqueuing them together makes the frontier expand from the nearest source everywhere, which is exactly the nearest-source distance.'],
    ],
    debug: [
      ['The BFS marks visited after dequeue', `from collections import deque
graph = {1: [2, 3], 2: [3], 3: []}
q = deque([1])
seen = set()
while q:
    node = q.popleft()
    seen.add(node)
    for nxt in graph[node]:
        q.append(nxt)
print(len(seen))`, `from collections import deque
graph = {1: [2, 3], 2: [3], 3: []}
q = deque([1])
seen = {1}
while q:
    node = q.popleft()
    for nxt in graph[node]:
        if nxt not in seen:
            seen.add(nxt)
            q.append(nxt)
print(len(seen))`],
    ],
    mini: ['Maze escape', 'Given a grid with walls, find the shortest path from start to exit with BFS and reconstruct the path. Print the distance and one valid path.', ['Parse the grid and locate start and exit.', 'BFS with parent pointers.', 'Reconstruct by walking parents backwards.', 'Test an unreachable exit.']],
    lab: ['Lab: BFS vs DFS', 'Run both traversals on the same graph from one source, showing the queue or stack and the visit order at every step.', ['Draw the graph.', 'Trace BFS with a queue.', 'Trace DFS with a stack.', 'Explain the different distance guarantees.']],
    defense: [['Why is BFS the correct choice for shortest unweighted distance?', 'It processes vertices in non-decreasing distance order, so the first time a vertex is reached is via a shortest path. DFS has no such ordering guarantee.', ['State the queue order', 'State the first-visit property', 'Contrast DFS']]],
    checkpoints: [
      ['Which traversal finds shortest unweighted paths?', ['BFS', 'DFS', 'Inorder'], 'BFS', 'It expands by distance.'],
      ['When should a vertex be marked visited in BFS?', ['When enqueued', 'When dequeued', 'After exploring all neighbours'], 'When enqueued', 'Late marking allows duplicates.'],
      ['What does multi-source BFS compute?', ['Distance to the nearest source', 'The longest path', 'A topological order'], 'Distance to the nearest source', 'All sources start at distance zero.'],
    ],
  }),
];
