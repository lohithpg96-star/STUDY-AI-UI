/**
 * StudyMate AI — AI Service Layer
 * Routes requests to the real server-side Gemini API endpoints (/api/ai/*)
 * when available, and falls back transparently to a clearly labelled Demo Mode
 * when an API key or backend is unavailable (or when the user selects Demo Mode).
 */

import { DEMO_NOTES_BANK, DEMO_QUIZ_BANK } from './data.js';

let serverLiveAiAvailable = false;
let serverModelName = 'gemini-4-hydrogen';

/**
 * Queries the backend once on startup to detect if live Gemini AI is configured.
 * @returns {Promise<{liveAiAvailable: boolean, model: string}>}
 */
export async function checkServerAiStatus() {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) {
      serverLiveAiAvailable = false;
      return { liveAiAvailable: false, model: serverModelName };
    }
    const data = await res.json();
    serverLiveAiAvailable = Boolean(data.liveAiAvailable);
    serverModelName = data.model || serverModelName;
    return { liveAiAvailable: serverLiveAiAvailable, model: serverModelName };
  } catch {
    serverLiveAiAvailable = false;
    return { liveAiAvailable: false, model: serverModelName };
  }
}

/**
 * Returns current connection status for UI badges and settings.
 */
export function getAiConnectionState(userPreference = 'auto') {
  const usingLive = userPreference !== 'demo' && serverLiveAiAvailable;
  return {
    serverLiveAiAvailable,
    usingLive,
    label: usingLive
      ? 'Live AI Active (Gemini)'
      : 'Demo Mode — Predefined Study Responses',
  };
}

/**
 * Generates an honest, well-structured Demo Mode reply matched to common
 * university topics and the selected response style.
 */
function buildDemoChatReply(message, style) {
  const lower = message.toLowerCase();

  const styleHeading = {
    general: 'Structured Study Answer',
    simple: 'Plain-Language Explanation',
    examples: 'Worked Examples',
    summary: 'Exam-Ready Summary',
  }[style] || 'Structured Study Answer';

  if (lower.includes('binary search tree') || lower.includes('bst')) {
    if (style === 'simple') {
      return `**${styleHeading} (Demo Mode)**\n\nThink of a Binary Search Tree like a numbered bookshelf rule: at every fork, smaller numbers always go left and larger numbers always go right. Because you eliminate half the remaining options at each step, finding a value takes very few comparisons as long as the tree stays balanced.`;
    }
    if (style === 'examples') {
      return `**${styleHeading} (Demo Mode)**\n\nInsert **[50, 30, 70, 20, 40]** into an empty BST:\n- 50 becomes the root.\n- 30 < 50, so 30 goes to the left of 50.\n- 70 > 50, so 70 goes to the right of 50.\n- 20 < 50 and 20 < 30, so 20 attaches to the left of 30.\n- 40 < 50 and 40 > 30, so 40 attaches to the right of 30.\n\nReading Left → Root → Right (in-order traversal) produces **20, 30, 40, 50, 70**.`;
    }
    return `**${styleHeading} (Demo Mode)**\n\nA **Binary Search Tree (BST)** enforces one ordering rule at every node: all left-subtree keys are smaller and all right-subtree keys are larger.\n- **Average complexity**: Search, insert, and delete run in \`O(log n)\`.\n- **Worst-case complexity**: Skewed trees degrade to \`O(n)\`, which is why AVL or Red-Black trees are used in practice.\n- **Key property**: In-order traversal always returns sorted keys.`;
  }

  if (lower.includes('normaliz') || lower.includes('1nf') || lower.includes('3nf') || lower.includes('dbms')) {
    return `**${styleHeading} (Demo Mode)**\n\n**Database Normalization** removes redundancy and update anomalies step by step:\n- **1NF**: Every cell holds a single atomic value (no comma-separated lists).\n- **2NF**: In 1NF, and no non-key column depends on only part of a composite primary key.\n- **3NF**: In 2NF, and no non-key column depends on another non-key column (no transitive dependency).\n\n**Quick Example**: If \`Student(ID, DeptID, DeptName)\` repeats \`DeptName\` for every student, move \`(DeptID, DeptName)\` into a separate \`Department\` table to satisfy 3NF.`;
  }

  if (lower.includes('round-robin') || lower.includes('scheduling') || lower.includes('deadlock') || lower.includes('cpu')) {
    return `**${styleHeading} (Demo Mode)**\n\n**Round-Robin CPU Scheduling** gives every ready process a fixed time slice called a **time quantum (q)** in circular queue order.\n- **If q is too small**: Frequent context switches waste CPU time.\n- **If q is too large**: Round-Robin degrades into First-Come, First-Served (FCFS) with slower response times.\n- **Rule of thumb**: Choose q so roughly 80% of CPU bursts complete within one quantum while keeping interactive response snappy.`;
  }

  if (lower.includes('eigenvalue') || lower.includes('eigenvector') || lower.includes('matrix')) {
    return `**${styleHeading} (Demo Mode)**\n\nAn **eigenvector** \`v\` (non-zero) of a square matrix \`A\` keeps its direction under multiplication by \`A\`, scaled only by its **eigenvalue** \`λ\`: \`Av = λv\`.\n- **Step 1**: Form \`(A - λI)v = 0\`.\n- **Step 2**: Solve the characteristic equation \`det(A - λI) = 0\` for \`λ\`.\n- **Step 3**: Substitute each \`λ\` back to find the null-space basis vectors \`v\`.\n\n**2×2 Example**: For diagonal matrix \`diag(4, 2)\`, the eigenvalues are immediately \`4\` and \`2\` with eigenvectors \`(1, 0)\` and \`(0, 1)\`.`;
  }

  if (lower.includes('dijkstra') || lower.includes('graph') || lower.includes('shortest path')) {
    return `**${styleHeading} (Demo Mode)**\n\n**Dijkstra’s Algorithm** finds shortest paths from a source vertex to all reachable vertices in a graph with **non-negative edge weights**.\n- Initialize source distance to \`0\` and all others to \`∞\`.\n- Pop the unvisited vertex \`u\` with the smallest tentative distance from a min-priority queue.\n- Relax each outgoing edge \`(u, v)\`: if \`dist[u] + w(u, v) < dist[v]\`, update \`dist[v]\`.\n- Complexity with a binary heap: \`O((V + E) log V)\`.`;
  }

  return `**${styleHeading} (Demo Mode)**\n\nYou asked about: **"${message}"**.\n\nHere is a structured way to study this topic efficiently:\n- **Core Definition**: Write a 2-sentence textbook definition in your own words without looking at lecture slides.\n- **Key Mechanism**: Break down the inputs, governing rules, and outputs into 3–4 numbered steps.\n- **Worked Check**: Solve one small concrete example by hand to verify edge cases.\n- **Self-Test**: Open the **Quiz Generator** or **Smart Notes Generator** to reinforce recall.\n\n*Note: StudyMate AI is currently responding in Demo Mode with predefined offline study responses.*`;
}

/**
 * Sends a question to the AI Study Assistant (Live Gemini or Demo Mode).
 */
export async function askStudyAssistant({ message, style = 'general', history = [], userPreference = 'auto' }) {
  const { usingLive } = getAiConnectionState(userPreference);

  if (usingLive) {
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, style, history }),
      });

      if (res.ok) {
        const data = await res.json();
        return {
          reply: data.reply,
          source: 'live',
          model: data.model || serverModelName,
        };
      }
    } catch {
      // Fall through transparently to Demo Mode notice below
    }
  }

  // Brief realistic transition for Demo Mode
  await new Promise((resolve) => setTimeout(resolve, 260));
  return {
    reply: buildDemoChatReply(message, style),
    source: 'demo',
    model: 'Demo Mode (Predefined)',
  };
}

/**
 * Builds structured study notes in Demo Mode when live AI is unavailable.
 */
function buildDemoNotes(subject, topic, depth) {
  const normalized = topic.trim().toLowerCase();
  for (const [key, sheet] of Object.entries(DEMO_NOTES_BANK)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return { ...sheet, subject: subject || sheet.subject };
    }
  }

  const extraDetail =
    depth === 'detailed'
      ? ` In a detailed university exam context, students should connect ${topic} to foundational formulas, boundary conditions, and comparative trade-offs within ${subject}.`
      : '';

  return {
    title: topic,
    subject,
    overview: `${topic} is a core concept in ${subject} that explains how structured principles govern real-world problem solving.${extraDetail} (Generated in Demo Mode — connect Live AI for custom topic synthesis.)`,
    importantPoints: [
      `Core Principle: Understand the primary goal and problem that ${topic} solves in ${subject}.`,
      `Structure & Steps: Break ${topic} into clear sequential rules or phases for exam recall.`,
      `Constraints & Edge Cases: Note where standard assumptions break down or require special handling.`,
      `Comparison: Contrast ${topic} against closely related techniques in the same chapter.`,
      `Revision Strategy: Pair one written derivation with two short practice questions.`,
    ],
    definitions: [
      { term: `${topic} (Core Concept)`, meaning: `Primary framework within ${subject} used to model, analyze, or optimize related problems.` },
      { term: 'Boundary Condition', meaning: 'Input limits or constraints under which a theorem, algorithm, or rule remains valid.' },
      { term: 'Trade-off Analysis', meaning: 'Evaluating accuracy, time, space, or complexity costs when selecting an approach.' },
    ],
    examples: [
      {
        label: `Worked Study Outline for ${topic}`,
        detail: `Start with a minimal valid input in ${subject}, trace each step of ${topic} explicitly, and verify the final output against the governing invariant.`,
      },
      {
        label: 'Exam Application Tip',
        detail: `When answering a 5-mark question on ${topic}, open with a 2-line definition, list 3 crisp bullet properties, and close with a labeled diagram or brief numeric example.`,
      },
    ],
  };
}

/**
 * Generates structured Smart Notes (Live Gemini JSON or Demo Mode).
 */
export async function generateStudyNotes({ subject, topic, depth = 'concise', userPreference = 'auto' }) {
  const { usingLive } = getAiConnectionState(userPreference);

  if (usingLive) {
    try {
      const res = await fetch('/api/ai/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, topic, depth }),
      });

      if (res.ok) {
        const data = await res.json();
        return {
          notes: data.notes,
          source: 'live',
          model: data.model || serverModelName,
        };
      }
    } catch {
      // Fall back transparently to Demo Mode
    }
  }

  await new Promise((resolve) => setTimeout(resolve, 260));
  return {
    notes: buildDemoNotes(subject, topic, depth),
    source: 'demo',
    model: 'Demo Mode (Predefined)',
  };
}

/**
 * Generates a 5-question multiple-choice quiz (Live Gemini JSON or Demo Mode).
 */
export async function generateQuizQuestions({ subject, difficulty = 'Medium', topic = '', userPreference = 'auto' }) {
  const { usingLive } = getAiConnectionState(userPreference);

  if (usingLive) {
    try {
      const res = await fetch('/api/ai/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, difficulty, topic }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data?.quiz?.questions?.length) {
          return {
            quiz: data.quiz,
            source: 'live',
            model: data.model || serverModelName,
          };
        }
      }
    } catch {
      // Fall back transparently to Demo Mode
    }
  }

  await new Promise((resolve) => setTimeout(resolve, 240));
  const bankQuestions = DEMO_QUIZ_BANK[subject] || DEMO_QUIZ_BANK['Data Structures & Algorithms'];
  return {
    quiz: {
      subject,
      difficulty,
      questions: bankQuestions,
    },
    source: 'demo',
    model: 'Demo Mode (Predefined)',
  };
}
