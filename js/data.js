/**
 * StudyMate AI — Data & LocalStorage Persistence Module
 * Holds realistic sample student data, localStorage helpers, and the
 * predefined offline knowledge bank used when Demo Mode is active.
 */

export const STORAGE_KEY = 'studymate_ai_state_v1';

/**
 * Helper to generate YYYY-MM-DD date strings offset from today so
 * sample deadlines remain relevant whenever the app is opened.
 * @param {number} daysOffset
 * @returns {string}
 */
export function getRelativeDate(daysOffset) {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns a fresh copy of the default sample student workspace state.
 */
export function getDefaultState() {
  return {
    theme: 'light',
    aiModePreference: 'auto', // 'auto' (Live AI when available) or 'demo'
    profile: {
      name: 'Maya Brooks',
      email: 'maya.brooks@university.edu',
      program: 'B.S. Computer Science',
      semester: 'Semester 5',
      weeklyGoalHours: 22,
    },
    weeklyHours: [
      { day: 'Mon', hours: 2.5 },
      { day: 'Tue', hours: 3.2 },
      { day: 'Wed', hours: 2.0 },
      { day: 'Thu', hours: 3.8 },
      { day: 'Fri', hours: 2.8 },
      { day: 'Sat', hours: 2.7 },
      { day: 'Sun', hours: 1.5 },
    ],
    recentSubjects: [
      {
        subject: 'Data Structures & Algorithms',
        topic: 'Binary Search Trees & Traversals',
        lastStudied: 'Today, 09:15 AM',
        progress: 78,
      },
      {
        subject: 'Database Management Systems',
        topic: 'Normalization (1NF to BCNF)',
        lastStudied: 'Yesterday',
        progress: 64,
      },
      {
        subject: 'Operating Systems',
        topic: 'CPU Scheduling & Process Deadlocks',
        lastStudied: '2 days ago',
        progress: 71,
      },
      {
        subject: 'Linear Algebra',
        topic: 'Eigenvalues & Eigenvectors',
        lastStudied: '3 days ago',
        progress: 55,
      },
      {
        subject: 'Computer Networks',
        topic: 'TCP Congestion Control & UDP',
        lastStudied: '4 days ago',
        progress: 62,
      },
    ],
    tasks: [
      {
        id: 'task-1',
        title: 'Complete Graph Traversal (BFS & DFS) Lab Report',
        subject: 'Data Structures & Algorithms',
        deadline: getRelativeDate(1),
        priority: 'High',
        completed: false,
      },
      {
        id: 'task-2',
        title: 'Solve 3NF & BCNF Schema Normalization Sheet',
        subject: 'Database Management Systems',
        deadline: getRelativeDate(3),
        priority: 'High',
        completed: false,
      },
      {
        id: 'task-3',
        title: 'Compare Round-Robin vs SJF Scheduling Metrics',
        subject: 'Operating Systems',
        deadline: getRelativeDate(5),
        priority: 'Medium',
        completed: false,
      },
      {
        id: 'task-4',
        title: 'Practice 2x2 and 3x3 Eigenvalue Diagonalization',
        subject: 'Linear Algebra',
        deadline: getRelativeDate(7),
        priority: 'Low',
        completed: false,
      },
      {
        id: 'task-5',
        title: 'Submit Balanced AVL Tree Rotation Worksheet',
        subject: 'Data Structures & Algorithms',
        deadline: getRelativeDate(-2),
        priority: 'Medium',
        completed: true,
      },
      {
        id: 'task-6',
        title: 'Summarize OSI 7-Layer Packet Encapsulation',
        subject: 'Computer Networks',
        deadline: getRelativeDate(-4),
        priority: 'Low',
        completed: true,
      },
    ],
    chatHistory: [
      {
        role: 'assistant',
        source: 'welcome',
        timestamp: 'Ready',
        text: 'Welcome to StudyMate AI. Ask any question from your courses—or choose a style above for a plain-language explanation, worked examples, or a quick exam summary.',
      },
    ],
    savedNotes: [
      {
        id: 'note-sample-1',
        title: 'Database Normalization (1NF to 3NF)',
        subject: 'Database Management Systems',
        createdAt: 'Sample Revision Sheet',
        source: 'demo',
        overview:
          'Database normalization systematically organizes relational tables to eliminate redundant data and prevent insertion, update, and deletion anomalies.',
        importantPoints: [
          'First Normal Form (1NF) requires atomic values in every cell and no repeating attribute groups.',
          'Second Normal Form (2NF) removes partial dependencies on composite primary keys.',
          'Third Normal Form (3NF) removes transitive dependencies between non-key attributes.',
          'Higher normal forms improve write integrity, though heavy read queries sometimes selectively denormalize.',
        ],
        definitions: [
          { term: 'Functional Dependency (X -> Y)', meaning: 'Attribute set X uniquely determines attribute set Y across every valid tuple.' },
          { term: 'Partial Dependency', meaning: 'A non-prime attribute depends on only part of a composite candidate key.' },
          { term: 'Transitive Dependency', meaning: 'A non-key attribute depends on another non-key attribute rather than directly on the primary key.' },
        ],
        examples: [
          {
            label: 'Fixing a 3NF Violation',
            detail: 'In Student(StudentID, DeptID, DeptName), DeptName depends on DeptID (non-key). Split into Student(StudentID, DeptID) and Department(DeptID, DeptName).',
          },
        ],
      },
    ],
    pomodoro: {
      completedSessionsToday: 2,
      minutesLoggedToday: 50,
    },
    cgpa: {
      scale: 10,
      prevCgpa: '8.65',
      prevCredits: '84',
      courses: [
        { id: 'c-1', name: 'Data Structures & Algorithms', credits: 4, gradePoint: 9 },
        { id: 'c-2', name: 'Operating Systems', credits: 4, gradePoint: 9 },
        { id: 'c-3', name: 'Database Management Systems', credits: 3, gradePoint: 10 },
        { id: 'c-4', name: 'Linear Algebra', credits: 3, gradePoint: 8 },
        { id: 'c-5', name: 'Computer Networks Lab', credits: 2, gradePoint: 9 },
      ],
    },
    notifications: [
      {
        id: 'notif-1',
        title: 'Graph Traversal Lab Report is due tomorrow',
        meta: 'Data Structures & Algorithms · High priority',
        read: false,
      },
      {
        id: 'notif-2',
        title: 'Weekly study pace: 18.5 / 22 hours logged',
        meta: 'Study Progress · 3.5 hours left to hit your weekly target',
        read: false,
      },
      {
        id: 'notif-3',
        title: 'Saved revision sheet ready for review',
        meta: 'Notes Generator · Database Normalization (1NF to 3NF)',
        read: true,
      },
    ],
  };
}

/**
 * Loads persisted application state from localStorage safely.
 */
export function loadState() {
  const fallback = getDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw);
    return {
      ...fallback,
      ...parsed,
      profile: { ...fallback.profile, ...(parsed.profile || {}) },
      pomodoro: { ...fallback.pomodoro, ...(parsed.pomodoro || {}) },
      cgpa: { ...fallback.cgpa, ...(parsed.cgpa || {}) },
    };
  } catch {
    return fallback;
  }
}

/**
 * Persists application state to localStorage.
 * @param {object} state
 */
export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('StudyMate AI: Unable to write to localStorage.', err);
  }
}

/* ==========================================================================
   Grade Scales for CGPA Calculator
   ========================================================================== */
export const GRADE_SCALES = {
  10: [
    { label: 'O (10)', points: 10 },
    { label: 'A+ (9)', points: 9 },
    { label: 'A (8)', points: 8 },
    { label: 'B+ (7)', points: 7 },
    { label: 'B (6)', points: 6 },
    { label: 'C (5)', points: 5 },
    { label: 'P (4)', points: 4 },
    { label: 'F (0)', points: 0 },
  ],
  4: [
    { label: 'A (4.0)', points: 4.0 },
    { label: 'A- (3.7)', points: 3.7 },
    { label: 'B+ (3.3)', points: 3.3 },
    { label: 'B (3.0)', points: 3.0 },
    { label: 'B- (2.7)', points: 2.7 },
    { label: 'C+ (2.3)', points: 2.3 },
    { label: 'C (2.0)', points: 2.0 },
    { label: 'D (1.0)', points: 1.0 },
    { label: 'F (0.0)', points: 0.0 },
  ],
};

/* ==========================================================================
   Predefined Demo Mode Knowledge Bank (Clearly Labelled When Used)
   ========================================================================== */
export const DEMO_NOTES_BANK = {
  'binary search trees': {
    title: 'Binary Search Trees (BST)',
    subject: 'Data Structures & Algorithms',
    overview:
      'A Binary Search Tree is a hierarchical node-based data structure where every node’s left subtree holds smaller keys and its right subtree holds larger keys, enabling fast ordered lookup.',
    importantPoints: [
      'Average search, insertion, and deletion run in O(log n) time when the tree stays balanced.',
      'Worst-case height degrades to O(n) if elements are inserted in strictly sorted order without self-balancing.',
      'An in-order traversal (Left → Root → Right) always visits BST elements in ascending sorted order.',
      'Deleting a node with two children replaces it with either its in-order successor or in-order predecessor.',
      'Self-balancing variants such as AVL trees and Red-Black trees enforce O(log n) height guarantees.',
    ],
    definitions: [
      { term: 'BST Invariant', meaning: 'For every node x, all keys in x.left are less than x.key and all keys in x.right are greater than x.key.' },
      { term: 'In-Order Successor', meaning: 'The smallest key in a node’s right subtree; used during two-child deletion.' },
      { term: 'Tree Height', meaning: 'The number of edges along the longest downward path from the root to a leaf node.' },
    ],
    examples: [
      {
        label: 'Inserting Keys [50, 30, 70, 20, 40]',
        detail: '50 becomes the root. 30 goes left of 50; 70 goes right of 50. Next, 20 goes left of 30 and 40 goes right of 30. In-order traversal produces 20, 30, 40, 50, 70.',
      },
      {
        label: 'Searching for Key 40',
        detail: 'Start at 50 (40 < 50 → go left to 30). At 30 (40 > 30 → go right to 40). Found in 3 comparisons instead of scanning all 5 nodes.',
      },
    ],
  },
  'process deadlocks': {
    title: 'Process Deadlocks in Operating Systems',
    subject: 'Operating Systems',
    overview:
      'A deadlock occurs when two or more processes wait indefinitely for resources currently held by each other, bringing execution of all involved processes to a permanent halt.',
    importantPoints: [
      'Deadlock can only happen when all four Coffman conditions hold simultaneously.',
      'Prevention breaks at least one Coffman condition—most practically by imposing a global lock acquisition ordering to eliminate circular wait.',
      'Avoidance (such as the Banker’s Algorithm) checks whether granting a request leaves the system in a safe execution sequence.',
      'Detection builds a wait-for graph and scans periodically for cycles, then recovers via preemption or process termination.',
    ],
    definitions: [
      { term: 'Mutual Exclusion', meaning: 'At least one resource is non-shareable and can be held by only one process at a time.' },
      { term: 'Hold and Wait', meaning: 'A process holds at least one allocated resource while waiting to acquire additional resources.' },
      { term: 'No Preemption', meaning: 'Resources cannot be forcibly reclaimed; they are released only voluntarily by the holding process.' },
      { term: 'Circular Wait', meaning: 'A closed chain of processes exists where each process waits for a resource held by the next process.' },
    ],
    examples: [
      {
        label: 'Two-Lock Deadlock Scenario',
        detail: 'Process P1 locks Mutex A then requests Mutex B, while Process P2 locks Mutex B then requests Mutex A. Neither can proceed unless both always lock A before B.',
      },
    ],
  },
  'database normalization': {
    title: 'Database Normalization (1NF, 2NF, 3NF)',
    subject: 'Database Management Systems',
    overview:
      'Normalization decomposes relational tables into smaller, well-structured relations to minimize data duplication and prevent insertion, update, and deletion anomalies.',
    importantPoints: [
      '1NF eliminates repeating groups and guarantees atomic column values.',
      '2NF requires 1NF and removes partial functional dependencies on composite keys.',
      '3NF requires 2NF and eliminates transitive dependencies among non-key attributes.',
      'BCNF strengthens 3NF by requiring every determinant of a non-trivial functional dependency to be a superkey.',
    ],
    definitions: [
      { term: 'Update Anomaly', meaning: 'Inconsistent data created when duplicated facts are updated in some rows but missed in others.' },
      { term: 'Candidate Key', meaning: 'A minimal set of attributes that uniquely identifies every tuple in a relation.' },
      { term: 'Lossless Join', meaning: 'A decomposition property ensuring natural joins reconstruct the original table with zero spurious tuples.' },
    ],
    examples: [
      {
        label: 'Moving from 2NF to 3NF',
        detail: 'Table Course(CourseID, InstructorID, InstructorEmail) has CourseID → InstructorID → InstructorEmail. Splitting into Course(CourseID, InstructorID) and Instructor(InstructorID, InstructorEmail) achieves 3NF.',
      },
    ],
  },
  'tcp vs udp protocol': {
    title: 'TCP vs UDP Transport Layer Protocols',
    subject: 'Computer Networks',
    overview:
      'TCP and UDP are the two primary transport-layer protocols in the TCP/IP stack: TCP prioritizes reliable, ordered delivery, whereas UDP prioritizes minimal latency and low overhead.',
    importantPoints: [
      'TCP is connection-oriented and establishes state using a three-way handshake (SYN, SYN-ACK, ACK).',
      'TCP guarantees in-order delivery via sequence numbers, acknowledgments, retransmissions, flow control, and congestion control.',
      'UDP is connectionless with a compact 8-byte header, making it ideal for real-time audio/video, DNS lookups, and telemetry.',
      'Choosing between TCP and UDP depends on whether accuracy or real-time responsiveness matters more for the application.',
    ],
    definitions: [
      { term: 'Three-Way Handshake', meaning: 'Connection setup exchange (SYN → SYN-ACK → ACK) synchronizing initial sequence numbers between client and server.' },
      { term: 'Congestion Control', meaning: 'TCP mechanisms (Slow Start, Congestion Avoidance) that regulate sending rate to prevent network overload.' },
      { term: 'Datagram', meaning: 'An independent, self-contained UDP packet sent without prior connection setup or delivery guarantees.' },
    ],
    examples: [
      {
        label: 'Real-World Application Choice',
        detail: 'HTTPS web pages and file transfers rely on TCP because missing bytes corrupt content; live video conferencing uses UDP because re-sending a late video frame causes noticeable lag.',
      },
    ],
  },
};

export const DEMO_QUIZ_BANK = {
  'Data Structures & Algorithms': [
    {
      question: 'Which traversal of a Binary Search Tree visits all node keys in ascending sorted order?',
      options: ['Pre-order traversal', 'In-order traversal', 'Post-order traversal', 'Level-order traversal'],
      correctIndex: 1,
      explanation: 'In-order traversal visits the left subtree (smaller keys), then the root, then the right subtree (larger keys), yielding ascending order.',
    },
    {
      question: 'What is the average-case time complexity of looking up a key in a well-designed hash table?',
      options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
      correctIndex: 0,
      explanation: 'With a uniform hash function and low load factor, hash table lookups compute the bucket index directly in O(1) expected time.',
    },
    {
      question: 'Which data structure is used internally to manage Breadth-First Search (BFS) frontier nodes?',
      options: ['Stack', 'Queue', 'Min-Heap', 'Trie'],
      correctIndex: 1,
      explanation: 'BFS explores vertices level by level using a FIFO Queue so closer vertices are always expanded before deeper ones.',
    },
    {
      question: 'What is the worst-case time complexity of Merge Sort on an array of n elements?',
      options: ['O(n)', 'O(n log n)', 'O(n²)', 'O(log n)'],
      correctIndex: 1,
      explanation: 'Merge Sort splits the array in half recursively (log n levels) and merges n elements at each level, guaranteeing O(n log n) even in the worst case.',
    },
    {
      question: 'Why does Dijkstra’s shortest-path algorithm fail on graphs containing negative edge weights?',
      options: [
        'It cannot handle cycles of positive weight',
        'Once a node is finalized, it assumes no later path can shorten its distance',
        'It requires an adjacency matrix instead of an adjacency list',
        'It only works on directed acyclic graphs',
      ],
      correctIndex: 1,
      explanation: 'Dijkstra’s greedy step locks in the smallest tentative distance, which becomes invalid if a subsequent negative edge could lower an already finalized node’s cost.',
    },
  ],
  'Operating Systems': [
    {
      question: 'Which of the following is NOT one of the four necessary Coffman conditions for a deadlock?',
      options: ['Mutual Exclusion', 'Hold and Wait', 'Circular Wait', 'Preemptive Scheduling'],
      correctIndex: 3,
      explanation: 'The four Coffman conditions are Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait.',
    },
    {
      question: 'In Round-Robin CPU scheduling, what happens if the time quantum is made extremely large?',
      options: [
        'It behaves like First-Come, First-Served (FCFS)',
        'Context-switch overhead approaches 100%',
        'Starvation becomes guaranteed for short jobs',
        'It behaves like Shortest Remaining Time First',
      ],
      correctIndex: 0,
      explanation: 'When the time quantum exceeds the burst times of most processes, each process finishes in one turn just like FCFS.',
    },
    {
      question: 'What hardware structure accelerates virtual-to-physical page address translation?',
      options: ['Program Counter', 'Translation Lookaside Buffer (TLB)', 'Arithmetic Logic Unit', 'Interrupt Vector Table'],
      correctIndex: 1,
      explanation: 'The TLB is a fast associative cache inside the MMU that stores recent page table entries to avoid repeated RAM lookups.',
    },
    {
      question: 'What is "thrashing" in a virtual memory system?',
      options: [
        'CPU overheating due to infinite loops',
        'Spending more time swapping pages between disk and RAM than executing instructions',
        'Allocating contiguous blocks larger than requested',
        'Running multiple threads on a single CPU core',
      ],
      correctIndex: 1,
      explanation: 'Thrashing occurs when active processes lack enough physical frames for their working sets, triggering constant page faults.',
    },
    {
      question: 'Unlike processes, threads within the same process typically share which resource?',
      options: ['Register set', 'Call stack', 'Heap and global address space', 'Program counter'],
      correctIndex: 2,
      explanation: 'Threads share code, open files, and heap memory while maintaining their own separate stack, registers, and program counter.',
    },
  ],
  'Database Management Systems': [
    {
      question: 'Which normal form specifically eliminates transitive dependencies between non-key attributes?',
      options: ['First Normal Form (1NF)', 'Second Normal Form (2NF)', 'Third Normal Form (3NF)', 'Unnormalized Form'],
      correctIndex: 2,
      explanation: '3NF ensures that every non-prime attribute depends directly on a candidate key and not through another non-key attribute.',
    },
    {
      question: 'In ACID transactions, what does the "I" (Isolation) property guarantee?',
      options: [
        'Committed data survives power failure',
        'Concurrent transactions do not expose intermediate uncommitted states to each other',
        'Every column enforces a data type constraint',
        'Primary keys are automatically indexed',
      ],
      correctIndex: 1,
      explanation: 'Isolation ensures concurrent transactions execute as if serialized, preventing dirty reads and inconsistent intermediate visibility.',
    },
    {
      question: 'Which SQL clause filters grouped aggregate results after a GROUP BY operation?',
      options: ['WHERE', 'HAVING', 'ORDER BY', 'DISTINCT'],
      correctIndex: 1,
      explanation: 'WHERE filters individual rows before grouping, whereas HAVING filters groups produced by GROUP BY using aggregate conditions.',
    },
    {
      question: 'Why are B+ Trees preferred over simple binary search trees for disk-based database indexes?',
      options: [
        'They store keys in random order',
        'Their high branching factor keeps tree height shallow and minimizes disk I/O',
        'They do not allow range queries',
        'They require zero memory caching',
      ],
      correctIndex: 1,
      explanation: 'Each B+ Tree node matches a disk page with many keys, keeping height very small and linking leaf nodes for fast range scans.',
    },
    {
      question: 'What does a Foreign Key constraint enforce between two relational tables?',
      options: ['Entity uniqueness within one table', 'Referential integrity across related tables', 'Automatic table partitioning', 'Column encryption'],
      correctIndex: 1,
      explanation: 'A foreign key guarantees that any non-null value in the referencing column matches an existing candidate key in the referenced table.',
    },
  ],
  'Linear Algebra': [
    {
      question: 'A square matrix A is invertible (non-singular) if and only if its determinant is:',
      options: ['Equal to 0', 'Non-zero', 'Strictly positive', 'Equal to 1'],
      correctIndex: 1,
      explanation: 'A determinant of zero indicates linearly dependent columns (volume collapse), so an inverse exists if and only if det(A) ≠ 0.',
    },
    {
      question: 'For a matrix A, an eigenvector v with eigenvalue λ satisfies which equation?',
      options: ['Av = v + λ', 'Av = λv (with v ≠ 0)', 'A + v = λv', 'vᵀA = 0'],
      correctIndex: 1,
      explanation: 'An eigenvector is a non-zero vector whose direction remains unchanged (only scaled by λ) when transformed by A.',
    },
    {
      question: 'What is the rank of a 3×3 identity matrix?',
      options: ['0', '1', '2', '3'],
      correctIndex: 3,
      explanation: 'All three columns of the 3×3 identity matrix are linearly independent, so its column space has dimension 3.',
    },
    {
      question: 'Two non-zero vectors u and v are orthogonal when their dot product u · v equals:',
      options: ['1', '-1', '0', '||u|| × ||v||'],
      correctIndex: 2,
      explanation: 'Since u · v = ||u|| ||v|| cos(θ), a 90° angle gives cos(90°) = 0, making the dot product zero.',
    },
    {
      question: 'According to the Rank-Nullity Theorem for an m × n matrix A, rank(A) + nullity(A) equals:',
      options: ['m (number of rows)', 'n (number of columns)', 'm + n', 'det(A)'],
      correctIndex: 1,
      explanation: 'The dimension of the column space (rank) plus the dimension of the null space (nullity) always equals the number of columns n.',
    },
  ],
  'Web Development': [
    {
      question: 'Which HTML5 element best represents the primary, unique content area of a web document?',
      options: ['<section>', '<main>', '<aside>', '<div>'],
      correctIndex: 1,
      explanation: 'The semantic <main> landmark identifies the central unique content of a page for both browsers and screen readers.',
    },
    {
      question: 'In CSS Grid, what does `grid-template-columns: repeat(3, minmax(0, 1fr))` create?',
      options: [
        'Three fixed 300px columns',
        'Three equal-width flexible columns that shrink cleanly without overflowing',
        'A single column spanning 3 rows',
        'Three stacked mobile rows',
      ],
      correctIndex: 1,
      explanation: 'Using minmax(0, 1fr) gives three equal fractional tracks while preventing long content from forcing tracks wider than their share.',
    },
    {
      question: 'Which Web Storage API persists key-value strings in the browser even after the tab is closed?',
      options: ['sessionStorage', 'localStorage', 'history.state', 'window.name'],
      correctIndex: 1,
      explanation: 'localStorage retains saved data across browser restarts until explicitly cleared, whereas sessionStorage clears when the tab closes.',
    },
    {
      question: 'Why should you prefer `textContent` over `innerHTML` when inserting user-entered text into the DOM?',
      options: [
        'textContent supports CSS animations',
        'textContent treats input as plain text and prevents XSS script injection',
        'innerHTML does not work in modern browsers',
        'textContent automatically saves to localStorage',
      ],
      correctIndex: 1,
      explanation: 'Assigning untrusted strings to innerHTML can execute malicious HTML/scripts; textContent safely renders characters literally.',
    },
    {
      question: 'Which HTTP status code indicates that a requested API endpoint or resource was not found?',
      options: ['200', '301', '404', '503'],
      correctIndex: 2,
      explanation: 'HTTP 404 Not Found signals that the server could not locate the requested resource path.',
    },
  ],
};
