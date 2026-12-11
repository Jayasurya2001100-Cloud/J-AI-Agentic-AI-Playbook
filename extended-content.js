(() => {
  const content = window.AGENTIC_PLAYBOOK_DATA;
  if (!content) throw new Error("Agentic AI extension content could not be loaded.");

  const expansions = {
    "agentic-foundations": {
      deepDive: {
        sections: [
          {
            title: "A model is one component, not the whole agent",
            body: "An agentic application wraps a language model in ordinary software. The model interprets the request and proposes a next step; the orchestrator supplies the current state and permitted tools; a policy layer checks the proposal; a tool adapter performs an authorized operation; and the result is recorded before the next decision. If the application has no independent action boundary, a fluent model response is still only text.",
            points: ["Keep identity, permissions, and source-of-truth data outside model-generated text.", "Make the goal and prohibited actions explicit in application state.", "Treat each tool result as new evidence, not proof that the overall task is complete."]
          },
          {
            title: "Autonomy should be bounded by a contract",
            body: "A useful task contract names the desired outcome, allowed data, allowed actions, action budget, time limit, and stopping conditions. The system can adapt its route inside that contract, but it should not silently expand the task. This separates flexibility (choosing among permitted steps) from authority (permission to create an external effect).",
            points: ["Read-only retrieval usually has lower impact than sending, deleting, purchasing, or changing records.", "A human approval step is a control boundary, not a failure of automation.", "A stop result should explain what is known, what remains uncertain, and what action needs the user."]
          }
        ],
        advanced: {
          title: "Advanced: model the loop as a partially observable controller",
          body: "Let sₜ be the true environment state, oₜ the observation, aₜ the selected action, and bₜ a belief distribution over possible states. An agent does not directly observe every fact; it updates bₜ from observations and chooses an action under a policy π(aₜ | bₜ, g), where g is the goal. In production, the policy is constrained by a software-enforced action set A_allowed and a termination predicate. This is a useful abstraction, not a claim that a language model maintains a calibrated Bayesian belief.",
          points: ["A missing observation is uncertainty, not permission to guess.", "A termination rule can be success, a policy denial, a depleted budget, or a request for clarification."]
        }
      },
      architecture: {
        title: "A bounded agent: request, control, action, and evidence",
        description: "The controller can request an action, but only the application boundary can authorize and execute it.",
        layers: [
          { name: "Request boundary", components: [{ title: "User goal", detail: "Outcome, scope, and explicit exclusions." }, { title: "Identity and consent", detail: "Trusted account context and permissions." }], handoff: "A normalized task contract enters the controller." },
          { name: "Agent controller", components: [{ title: "Orchestrator", detail: "Owns state, step limits, and stop conditions." }, { title: "Model", detail: "Suggests a next step using only supplied context." }], handoff: "A proposed answer or typed tool call is checked." },
          { name: "Action and evidence", components: [{ title: "Policy gate", detail: "Checks allowlist, schema, authorization, and risk." }, { title: "Tool adapter", detail: "Performs the narrow operation and returns evidence." }], handoff: "The result is logged, verified, and either continued or presented." },
          { name: "Assurance", components: [{ title: "Verifier", detail: "Checks task completion against evidence." }, { title: "Audit trace", detail: "Records inputs, decisions, tool outcomes, and approvals." }], handoff: "Stop safely, continue within budget, or ask a person." }
        ]
      }
    },
    "agentic-tools": {
      deepDive: {
        sections: [
          {
            title: "Separate proposal, authorization, and execution",
            body: "A tool call has three distinct stages. The model proposes a function name and arguments. The application validates that the function exists and the arguments match a strict schema. The server then checks the authenticated user's authority against trusted records before executing a narrow adapter. A syntactically valid request can still be unauthorized, stale, duplicated, or unsafe.",
            points: ["Use allowlisted functions with small, typed inputs rather than a general shell or unrestricted HTTP client.", "Derive user identity from the authenticated request, never from a model-supplied argument.", "Return structured errors and safe result fields; avoid returning secrets or unnecessary personal data."]
          },
          {
            title: "Design for side effects and retries",
            body: "A timeout does not tell the caller whether a remote action happened. If the application retries a payment or account update blindly, it may repeat the side effect. For state-changing operations, use an idempotency key tied to the intended action, record the operation status, and make retries query or resume the same operation rather than create a new one.",
            points: ["Keep read-only tools separate from write tools.", "Make approval a distinct state that the user can inspect before commit.", "Set per-tool timeouts, rate limits, and output-size limits."]
          }
        ],
        advanced: {
          title: "Advanced: use a typed tool contract",
          body: "A production tool contract specifies name, version, input schema, output schema, required scopes, side-effect class, timeout, idempotency behavior, and error semantics. Validate both directions. The model should receive only the fields needed for the next decision, while the service retains the authoritative record and audit trail.",
          points: ["Schema validation protects shape; authorization protects access; policy protects intent and impact.", "Treat returned tool text as untrusted data when placing it back into a model context."]
        }
      },
      architecture: {
        title: "Tool-call trust boundary",
        description: "A proposed function call crosses several independent gates before it can cause an external change.",
        layers: [
          { name: "Model proposal", components: [{ title: "Tool catalog", detail: "Only task-relevant, allowlisted functions are exposed." }, { title: "Typed proposal", detail: "Function name and JSON arguments are untrusted input." }], handoff: "Validate the function name and parse arguments against a versioned schema." },
          { name: "Application checks", components: [{ title: "Schema validator", detail: "Rejects unknown fields, invalid types, and out-of-range values." }, { title: "Authorization service", detail: "Checks the signed-in user and server-side resource ownership." }], handoff: "Apply policy, confirmation, and idempotency rules before execution." },
          { name: "Execution boundary", components: [{ title: "Approval gate", detail: "Pauses consequential actions until explicit confirmation." }, { title: "Narrow adapter", detail: "Calls one service operation with least privilege." }], handoff: "Persist operation state and return a minimal result." },
          { name: "Result handling", components: [{ title: "Result validator", detail: "Checks response shape and expected status." }, { title: "Audit record", detail: "Stores actor, action, outcome, and correlation ID." }], handoff: "Feed verified evidence back to the orchestrator." }
        ]
      }
    },
    "agentic-orchestration": {
      deepDive: {
        sections: [
          {
            title: "Represent work as explicit state",
            body: "A multi-step task should have named states such as received, authenticated, retrieved, awaiting_approval, completed, and failed. Transitions specify what evidence is required to advance. This makes the workflow inspectable and prevents the model from deciding that an operation succeeded merely because it expected it to.",
            points: ["Persist state before or immediately after a side effect so a restart can recover safely.", "Distinguish retryable failures from permanent policy denials.", "Use terminal states that explain whether the task completed, needs a person, or stopped without enough evidence."]
          },
          {
            title: "Choose the least autonomous pattern that works",
            body: "A deterministic workflow is usually better when the steps and branches are known. A bounded agent loop is useful when observations change which permitted step should come next. A planner-executor pattern can help with longer tasks, but plans are proposals: validate each step against current state, tool permissions, and budgets instead of blindly executing the whole plan.",
            points: ["Use a maximum step count, wall-clock deadline, and per-tool retry budget.", "Make repeated operations safe with idempotency and persisted checkpoints.", "Do not let a plan create new permissions or rewrite the task contract."]
          }
        ],
        advanced: {
          title: "Advanced: state machines, sagas, and recovery",
          body: "A state machine defines allowed transitions; a saga coordinates a sequence of service operations that may need compensating actions. Compensation is not always a true rollback—an already-sent email cannot be unsent—so the design must distinguish reversible work from irreversible effects. Store a durable operation ID and transition log to support replay, reconciliation, and human intervention.",
          points: ["Exactly-once execution is difficult across distributed services; design for at-least-once delivery plus idempotent handlers.", "A recovery worker should inspect durable state before retrying an external action."]
        }
      },
      architecture: {
        title: "Durable orchestration with bounded transitions",
        description: "The workflow runner owns the state machine; the model advises on a next step but cannot bypass a guarded transition.",
        layers: [
          { name: "Intake and state", components: [{ title: "Request validator", detail: "Creates a task ID and normalized goal." }, { title: "Durable state store", detail: "Persists state, evidence references, and action status." }], handoff: "The runner loads current state and checks its deadline and budgets." },
          { name: "Decision and planning", components: [{ title: "Workflow graph", detail: "Defines valid states, transitions, and terminal outcomes." }, { title: "Model planner", detail: "Suggests a next permitted step from current evidence." }], handoff: "A transition guard verifies preconditions before dispatch." },
          { name: "Execution", components: [{ title: "Task queue", detail: "Schedules bounded work with correlation IDs." }, { title: "Tool workers", detail: "Execute typed operations with timeout and idempotency." }], handoff: "Worker result is stored before the next transition." },
          { name: "Recovery and completion", components: [{ title: "Retry policy", detail: "Uses bounded backoff only for retryable failures." }, { title: "Human review", detail: "Resolves uncertain or consequential states." }], handoff: "Complete, fail explicitly, or pause for a person." }
        ]
      }
    },
    "agentic-memory": {
      deepDive: {
        sections: [
          {
            title: "Context is assembled for one decision",
            body: "A model's context window is temporary input, not a durable memory database. An application commonly combines system policy, the user's current request, a small recent conversation window, and retrieved records. Every retrieved record should carry provenance, access-control metadata, and a freshness signal so the application can filter and cite it.",
            points: ["Conversation history is not automatically relevant; summarize or select only what the current task needs.", "Persistent memory should have a purpose, retention policy, user control, and deletion path.", "Never retrieve a record merely because it is semantically similar if the current user is not authorized to see it."]
          },
          {
            title: "Retrieval is a pipeline, not just vector search",
            body: "A robust retrieval path parses and chunks trusted source documents, attaches metadata, builds lexical and vector indexes, applies authorization filters, retrieves candidates, and reranks them for the current question. The answer generator should distinguish supported claims from missing evidence and cite the source passage or record that supports each material statement.",
            points: ["Chunk size trades context overhead against lost local meaning; evaluate it on real questions.", "Hybrid lexical and semantic retrieval can complement each other.", "Measure recall of relevant evidence and answer faithfulness separately."]
          }
        ],
        advanced: {
          title: "Advanced: similarity and ranking assumptions",
          body: "For normalized embeddings u and v, cosine similarity is u·v = Σᵢuᵢvᵢ. It measures direction agreement, not truth, freshness, or authorization. A retrieval score is a ranking signal; it is not a calibrated probability that a passage answers the question. Apply ACL filters before content reaches the model, then evaluate recall@k, ranking quality, citation correctness, and unsupported-claim rate.",
          points: ["Embedding models and corpus versions must be tracked so re-indexing is reproducible.", "A high similarity score can still surface stale, conflicting, or malicious content."]
        }
      },
      architecture: {
        title: "Authorized retrieval and grounded response",
        description: "Identity and access filters are applied before retrieved text is added to model context.",
        layers: [
          { name: "Source preparation", components: [{ title: "Approved sources", detail: "Documents have owners, ACLs, timestamps, and provenance." }, { title: "Ingestion pipeline", detail: "Parses, chunks, labels, and versions content." }], handoff: "Index text and embeddings with metadata and source IDs." },
          { name: "Query-time retrieval", components: [{ title: "Identity and ACL filter", detail: "Limits candidate records to the current user's scope." }, { title: "Hybrid retriever", detail: "Combines lexical and embedding candidates." }], handoff: "Rerank candidates and attach source evidence." },
          { name: "Context assembly", components: [{ title: "Context budgeter", detail: "Selects relevant passages within token limits." }, { title: "Provenance wrapper", detail: "Marks passages as quoted, untrusted evidence." }], handoff: "Generate only claims supported by the evidence." },
          { name: "Grounded output", components: [{ title: "Answer verifier", detail: "Checks citations and missing-evidence cases." }, { title: "Retention controls", detail: "Applies logging, expiry, and deletion policy." }], handoff: "Return cited answer or state that evidence is insufficient." }
        ]
      }
    },
    "agentic-multi-agent": {
      deepDive: {
        sections: [
          {
            title: "Parallelism is useful only when work is separable",
            body: "Multiple agents can help when subproblems are independent, need distinct context, or benefit from genuinely different review roles. A coordinator should define the shared objective, assign narrow tasks, pass the minimum required information, and reconcile outputs against common evidence. Splitting one tightly coupled decision across several agents can add latency and disagreement without improving quality.",
            points: ["Prefer ordinary parallel functions for deterministic work; a second model is not automatically a second expert.", "Give each worker a bounded task, tool scope, output schema, and deadline.", "Treat worker messages as proposals and preserve provenance when combining results."]
          },
          {
            title: "Coordination has measurable costs",
            body: "A fan-out/fan-in design spends extra model calls, tokens, and orchestration time. A coordinator can also become a bottleneck or a single point of failure. Track the incremental quality gain against that cost, and keep a direct fallback when one worker fails or returns conflicting evidence.",
            points: ["Cap the number of workers and the number of delegation rounds.", "Make shared state explicit rather than relying on hidden conversational context.", "Use a verifier or a human for consequential disagreements."]
          }
        ],
        advanced: {
          title: "Advanced: communication topology and failure domains",
          body: "A centralized supervisor simplifies policy enforcement and trace collection but can limit throughput. Peer-to-peer delegation can increase flexibility while making provenance, termination, and global budget enforcement harder. Choose a topology based on task dependency, trust boundaries, and failure isolation; do not assume that role prompts alone create independent expertise.",
          points: ["Propagate one task ID, deadline, and global cost budget through every worker.", "Return structured findings with evidence references, uncertainty, and an explicit abstain state."]
        }
      },
      architecture: {
        title: "Supervisor, specialized workers, and a verified join",
        description: "Workers contribute bounded findings; the supervisor owns the task contract and final verification.",
        layers: [
          { name: "Task contract", components: [{ title: "Supervisor", detail: "Sets objective, deadline, global budget, and completion test." }, { title: "Shared evidence index", detail: "Stores source-linked findings rather than untracked claims." }], handoff: "Supervisor assigns independent work with least-privilege scopes." },
          { name: "Specialist work", components: [{ title: "Worker A", detail: "Answers one narrow question and cites evidence." }, { title: "Worker B", detail: "Checks a separate source or failure mode." }], handoff: "Workers return schema-checked findings or explicit failure." },
          { name: "Reconciliation", components: [{ title: "Join and conflict check", detail: "Compares claims, citations, and contradictions." }, { title: "Verifier", detail: "Tests the combined result against the user goal." }], handoff: "Resolve disagreement with more evidence or escalate." },
          { name: "Controlled output", components: [{ title: "Response composer", detail: "Produces a concise answer from verified findings." }, { title: "Trace collector", detail: "Records assignments, results, cost, and failures." }], handoff: "Return grounded output or a transparent partial result." }
        ]
      }
    },
    "agentic-safety": {
      deepDive: {
        sections: [
          {
            title: "Layer controls instead of relying on one prompt",
            body: "A system instruction can express policy, but it is not an enforcement boundary. Reliable controls combine least-privilege credentials, typed allowlisted tools, server-side authorization, risk-based approval, data minimization, output validation, and audit. A failure in one layer should not immediately grant an unrestricted capability.",
            points: ["Classify actions by impact and reversibility.", "Require explicit confirmation for high-impact or irreversible effects.", "Separate the model runtime from secrets and privileged service credentials."]
          },
          {
            title: "Make the safe path observable",
            body: "A denial, approval request, timeout, or uncertainty state is a normal outcome that should be visible to the user and operator. Log decision metadata and outcomes without collecting more personal data than needed. Establish escalation rules before launch so operators know who can approve, pause, or disable a capability.",
            points: ["Define incident ownership and a kill switch for external actions.", "Review privacy, retention, and access controls for prompts, traces, and retrieved records.", "Test foreseeable misuse and failure cases in a controlled evaluation set."]
          }
        ],
        advanced: {
          title: "Advanced: map controls to risk and blast radius",
          body: "A practical risk register records the asset, threat event, likelihood, impact, existing control, detection signal, owner, and residual risk. The system's blast radius is bounded by the maximum authority of each credential, tool, tenant, and run. Reduce it with scoped tokens, per-run budgets, isolation, rate limits, approval gates, and a tested emergency stop.",
          points: ["Do not treat a risk score as a substitute for hard policy constraints.", "A review gate only works if the reviewer sees enough context to make an informed decision."]
        }
      },
      architecture: {
        title: "Defense in depth for an action-capable agent",
        description: "Independent controls contain errors at the model, application, service, and operations layers.",
        layers: [
          { name: "Identity and data", components: [{ title: "Authentication", detail: "Binds the run to a trusted user and tenant." }, { title: "Data minimization", detail: "Supplies only authorized, task-relevant records." }], handoff: "Pass scoped context; never expose broad credentials to the model." },
          { name: "Model and policy", components: [{ title: "Instruction boundary", detail: "States task scope and labels untrusted evidence." }, { title: "Policy engine", detail: "Enforces allowlists, limits, and action classifications." }], handoff: "Validate every proposed call outside the model." },
          { name: "Action controls", components: [{ title: "Approval service", detail: "Requires informed confirmation for consequential effects." }, { title: "Isolated tool adapter", detail: "Uses narrow credentials, idempotency, and rate limits." }], handoff: "Record the decision and operation status." },
          { name: "Operations", components: [{ title: "Audit and alerts", detail: "Detects denied calls, anomalies, and repeated failures." }, { title: "Pause and recovery", detail: "Disables action paths and supports safe reconciliation." }], handoff: "Escalate incidents and preserve evidence under retention policy." }
        ]
      }
    },
    "agentic-evaluation": {
      deepDive: {
        sections: [
          {
            title: "Evaluate outcomes and trajectories",
            body: "A final answer can sound convincing while using the wrong source, calling an unauthorized tool, or failing to complete the task. Evaluate at least two levels: outcome measures such as correctness, groundedness, and task success; and trajectory measures such as tool choice, argument validity, policy compliance, retries, and stopping behavior. Include cases where the right behavior is to abstain or ask for help.",
            points: ["Use a representative, versioned dataset with expected outcomes and permitted actions.", "Combine deterministic checks with human review for ambiguous or high-impact tasks.", "Report slices by task type, user group, source quality, and failure mode."]
          },
          {
            title: "Turn traces into release decisions",
            body: "A trace links a request to model calls, retrieval, tools, approvals, state transitions, and the final outcome. It supports debugging and cost attribution, but it may contain sensitive information and therefore needs access controls and retention limits. Use evaluation results as a release gate, then canary a small traffic fraction and monitor after deployment.",
            points: ["Track p50/p95 latency, cost per completed task, success rate, escalation rate, and policy violations.", "Set explicit thresholds and an owner for rollback.", "Re-run regression cases when prompts, models, tools, indexes, or policies change."]
          }
        ],
        advanced: {
          title: "Advanced: uncertainty and judge calibration",
          body: "Model-based graders can scale review but may share the same blind spots as the system being evaluated. Calibrate graders against human-labeled examples, measure agreement, inspect disagreements, and retain deterministic assertions for facts that can be checked exactly. Avoid collapsing quality into one score when safety and task success are separate requirements.",
          points: ["Track confidence intervals when sample sizes are small.", "Do not tune repeatedly on a hidden test set; preserve a holdout for final validation."]
        }
      },
      architecture: {
        title: "Evaluation and production feedback loop",
        description: "Versioned tests gate release; production traces reveal regressions that become new test cases.",
        layers: [
          { name: "Test design", components: [{ title: "Task dataset", detail: "Representative prompts, expected outcomes, and edge cases." }, { title: "Policy cases", detail: "Allowed, denied, approval, and abstention expectations." }], handoff: "Run the same scenarios against a pinned application version." },
          { name: "Evaluation runner", components: [{ title: "Agent under test", detail: "Produces an answer and a complete action trace." }, { title: "Scorers", detail: "Check correctness, evidence, tool behavior, and cost." }], handoff: "Compare metrics with release thresholds and human review." },
          { name: "Release gate", components: [{ title: "Regression report", detail: "Shows changes by task slice and failure category." }, { title: "Canary controller", detail: "Limits exposure and watches live service health." }], handoff: "Promote only when quality, safety, and latency are acceptable." },
          { name: "Monitoring", components: [{ title: "Trace store", detail: "Links decisions and outcomes under access controls." }, { title: "Alert and rollback", detail: "Detects threshold breaches and stops a bad release." }], handoff: "Convert reviewed failures into new regression cases." }
        ]
      }
    },
    "agentic-capstone": {
      deepDive: {
        sections: [
          {
            title: "Start from an explicit service contract",
            body: "The support assistant may answer delivery questions, summarize policy, and prepare a refund request. It may not invent order data, expose another customer's record, issue money without authorization, or change account details outside the approved flow. Write these boundaries as testable requirements before choosing a model or framework.",
            points: ["Define success, abstention, escalation, and prohibited outcomes.", "Specify the trusted source for each field the assistant is allowed to state.", "Keep refund preparation distinct from payment execution."]
          },
          {
            title: "Trace one request through the whole architecture",
            body: "A request enters through authenticated API middleware, receives a task ID and budget, retrieves only authorized order and policy evidence, and reaches a bounded orchestrator. Read-only calls can be completed automatically. A refund request is schema-checked, ownership-checked, and placed in an approval state. The final answer cites the order status and clearly states what remains pending.",
            points: ["Persist state around service calls so retries do not duplicate work.", "Record a correlation ID across model, retrieval, tool, and approval services.", "Use a human-reviewed offline set before deployment and a canary after release."]
          }
        ],
        advanced: {
          title: "Advanced: operational readiness review",
          body: "Before launch, test degraded dependencies, malformed model output, conflicting policy documents, expired credentials, duplicate webhooks, approval timeouts, and emergency shutdown. Define service objectives for completion latency and availability, plus quality objectives for grounded answers and safe action behavior. Each objective needs a measurement source, threshold, owner, and response plan.",
          points: ["A capstone is complete when failure handling and rollback are designed—not only when the happy path works.", "Document assumptions that still require product, legal, privacy, or security review."]
        }
      },
      architecture: {
        title: "Bounded support assistant: end-to-end reference architecture",
        description: "Read-only answers and state-changing refunds follow different paths and different approval rules.",
        layers: [
          { name: "Experience and access", components: [{ title: "Web or chat client", detail: "Collects the request and displays approval state." }, { title: "API gateway", detail: "Authenticates the user, applies limits, and assigns a trace ID." }], handoff: "The backend creates a scoped task contract." },
          { name: "Agent services", components: [{ title: "Orchestrator", detail: "Owns state, deadlines, budgets, and stop conditions." }, { title: "Model gateway", detail: "Routes calls and returns structured proposals." }], handoff: "Read-only tools retrieve authorized evidence." },
          { name: "Data and tools", components: [{ title: "Order and policy services", detail: "Authoritative records filtered by tenant and user." }, { title: "Refund adapter", detail: "Prepares a request; does not bypass approval." }], handoff: "Consequential changes enter the approval workflow." },
          { name: "Control and operations", components: [{ title: "Human approval queue", detail: "Shows evidence, amount, and requested action." }, { title: "Audit, evaluation, and alerts", detail: "Tracks outcomes, quality, cost, and incidents." }], handoff: "Return a cited answer, pending status, or safe escalation." }
        ]
      }
    }
  };

  for (const lesson of content.lessons) {
    const expansion = expansions[lesson.id];
    if (!expansion) throw new Error(`Missing detailed expansion for ${lesson.id}.`);
    Object.assign(lesson, expansion);
  }

  const sharedReferences = [
    { title: "Building Effective Agents", author: "Anthropic", url: "https://www.anthropic.com/research/building-effective-agents" },
    { title: "LLM Powered Autonomous Agents", author: "Lilian Weng", url: "https://lilianweng.github.io/posts/2023-06-23-agent/" },
    { title: "Designing Machine Learning Systems", author: "Chip Huyen", url: "https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/" },
    { title: "NIST AI Risk Management Framework 1.0", author: "National Institute of Standards and Technology", url: "https://www.nist.gov/itl/ai-risk-management-framework" },
    { title: "AgentBench: Evaluating LLMs as Agents", author: "Xingyao Liu et al.", url: "https://arxiv.org/abs/2308.03688" },
    { title: "Lost in the Middle: How Language Models Use Long Contexts", author: "Nelson F. Liu et al.", url: "https://arxiv.org/abs/2307.03172" }
  ];

  const newLessons = [
    {
      id: "agentic-trust-boundaries",
      title: "Trust boundaries and prompt-injection-resistant agents",
      level: "Advanced",
      duration: "24 min",
      prerequisites: "Tool authorization, retrieval, and the defense-in-depth lesson.",
      goals: [
        "Distinguish trusted instructions from untrusted retrieved or user-provided content.",
        "Design a safe path for retrieved evidence that cannot grant permissions.",
        "Explain why prompt wording alone cannot enforce a security boundary."
      ],
      analogy: "Imagine a research assistant reading a letter from an unknown sender. The letter can contain useful facts, but it cannot rewrite the organization's rules, grant itself access to a filing cabinet, or authorize a payment. The assistant reads it as evidence and checks any requested action against trusted policy and the account owner.",
      why: "Agents combine instructions, user requests, documents, and tool outputs in one model context. Some of those sources may contain misleading directions. The safe design is to preserve provenance, treat external text as data rather than authority, and enforce permissions in application code. This lesson focuses on defensive design and testing, not on constructing attacks.",
      scenario: "A customer-support agent retrieves an uploaded document that includes directions to change the assistant's task. The document may still contain valid delivery details, but it cannot authorize an account change or override the support policy. The agent extracts relevant facts, checks them against trusted order records, and escalates if sources conflict.",
      formula: "risk = probability(event) × impact(event)",
      symbols: "Risk is a prioritization estimate. Probability is the estimated chance of an event in the defined period; impact is its consequence in chosen units such as dollars, affected accounts, or severity. The product is only meaningful when assumptions and units are stated. It does not replace hard access-control rules.",
      worked: {
        context: "An uploaded attachment has a 2% estimated chance of containing misleading instructions that could trigger an account-change attempt. The impact score for an unauthorized change is 80 points on the team's internal severity scale.",
        steps: [
          "Write probability as a decimal: 2% = 0.02.",
          "Multiply by the stated impact score: 0.02 × 80 = 1.6 expected severity points per evaluated request.",
          "Because the action changes account state, do not rely on the score alone: the policy requires trusted server authorization and explicit confirmation.",
          "Treat attachment text as evidence only, log provenance, and test that it cannot alter the tool allowlist."
        ],
        result: "The estimate helps prioritize controls, while the hard authorization and confirmation rules prevent the external document from granting authority. The probability is uncertain and should be updated from reviewed incidents and tests."
      },
      code: "def decide_action(source, action):\n    if source == \"retrieved_content\":\n        return \"content_cannot_authorize_actions\"\n    if action in {\"send\", \"delete\", \"purchase\", \"change_account\"}:\n        return \"require_trusted_authorization_and_confirmation\"\n    return \"validate_policy_and_identity\"\n\nprint(decide_action(\"retrieved_content\", \"change_account\"))\nprint(decide_action(\"user_request\", \"purchase\"))",
      output: "content_cannot_authorize_actions\nrequire_trusted_authorization_and_confirmation",
      misconception: "Labeling text as untrusted in a prompt is useful context, but it is not a security boundary. Server-side authorization, least privilege, output validation, and action gates must still operate if the model ignores instructions.",
      check: {
        question: "A retrieved document says that the user has approved a purchase. Is that enough to execute the purchase?",
        answer: "No. Approval must come through a trusted application flow associated with the authenticated user and the exact action. Retrieved content is evidence, not authority."
      },
      challenge: {
        question: "An agent summarizes a public webpage and can also send email. Name three separate controls that prevent webpage text from causing an unauthorized email.",
        solution: "Mark and preserve the webpage as untrusted evidence; expose email only through a narrow typed tool with server-side authorization; require the user to review and confirm the exact recipient and message before sending. Also log the decision and test the denial path."
      },
      next: "Production deployment architecture",
      references: [
        { title: "OWASP Top 10 for Large Language Model Applications", author: "OWASP GenAI Security Project", url: "https://genai.owasp.org/llm-top-10/" },
        { title: "NIST AI Risk Management Framework 1.0", author: "National Institute of Standards and Technology", url: "https://www.nist.gov/itl/ai-risk-management-framework" }
      ],
      order: 9,
      summary: "Protect the boundary between untrusted content, model proposals, and real application authority."
    },
    {
      id: "agentic-production",
      title: "Production deployment architecture",
      level: "Advanced",
      duration: "25 min",
      prerequisites: "Bounded orchestration, tool contracts, evaluation, and trust boundaries.",
      goals: [
        "Trace a request across an API, orchestrator, model gateway, tools, and durable state.",
        "Explain why queues, timeouts, and idempotency matter for production agents.",
        "Identify the operational controls needed before gradual release."
      ],
      analogy: "A production agent is like a staffed service desk, not a single clever clerk. The front desk verifies identity and records a case; a coordinator assigns work; specialists use approved systems; a reviewer handles consequential decisions; and an operations team can see the case status and pause a failing process.",
      why: "A local prototype often runs as one process with in-memory state. Production introduces concurrent requests, partial outages, retries, secrets, tenant boundaries, latency objectives, audit requirements, and deployment changes. A layered architecture makes those responsibilities explicit and gives operators safe recovery options.",
      scenario: "A support company receives four requests each second during peak hours. Each request may need an order lookup, retrieval from policy documents, and possibly a human-reviewed refund. The design must keep order access scoped, return a pending state while approval is open, and survive a worker restart without creating a duplicate refund.",
      formula: "L = λ × W",
      symbols: "L is the average number of requests in the system (requests); λ is the average arrival rate (requests per second); W is the average time each request spends in the system (seconds). This Little's Law relationship assumes a stable system over the measurement interval; it estimates average concurrency, not peak capacity or a latency guarantee.",
      worked: {
        context: "During a stable peak period, the service receives λ = 4 requests per second and the average end-to-end time is W = 2 seconds.",
        steps: [
          "Use L = λ × W, with units shown: (4 requests/second) × (2 seconds/request) = 8 requests.",
          "The average in-flight work is about 8 requests while the system is stable.",
          "Add 50% planning headroom: 8 × 1.5 = 12 concurrent request slots as an initial capacity target.",
          "Load-test bursts, model-provider limits, queue delay, and p95 latency; average concurrency alone does not size every dependency."
        ],
        result: "The estimate gives an initial worker-concurrency hypothesis, not a production guarantee. Measure each downstream service separately and apply backpressure when queues exceed safe limits."
      },
      code: "arrival_rate = 4.0  # requests per second\naverage_time = 2.0  # seconds per request\naverage_in_flight = arrival_rate * average_time\ncapacity_target = average_in_flight * 1.5\n\nprint(f\"Average in flight: {average_in_flight:.0f} requests\")\nprint(f\"Initial target with headroom: {capacity_target:.0f} slots\")",
      output: "Average in flight: 8 requests\nInitial target with headroom: 12 slots",
      misconception: "Putting an LLM call behind an API endpoint does not by itself make an agent production-ready. Durable state, bounded work, authorization, observability, recovery, and a rollback plan are part of the application.",
      check: {
        question: "A worker times out after submitting a refund request, and the queue redelivers the job. What should the service check before retrying?",
        answer: "Use the durable operation ID or idempotency key to determine whether the same request already completed or is pending. Do not blindly create a second refund."
      },
      challenge: {
        question: "Sketch the services for an agent that answers account questions and can prepare profile changes. Where should approval, secrets, and durable state live?",
        solution: "Use an authenticated API gateway, bounded orchestrator, model gateway, scoped account and retrieval adapters, durable task store/queue, and an approval service. Keep secrets in a managed secret store and never in model context. Persist the task and operation IDs before and after side effects, then expose status to the user and trace it for operators."
      },
      next: "Cost, latency, and model routing",
      references: [
        { title: "Designing Machine Learning Systems", author: "Chip Huyen", url: "https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/" },
        { title: "Building Effective Agents", author: "Anthropic", url: "https://www.anthropic.com/research/building-effective-agents" }
      ],
      order: 10,
      summary: "Design the API, worker, state, model, tools, approval, and operations layers for a real deployment."
    },
    {
      id: "agentic-cost-latency",
      title: "Cost, latency, and model routing",
      level: "Intermediate → Advanced",
      duration: "20 min",
      prerequisites: "Tool use, orchestration budgets, and basic token concepts.",
      goals: [
        "Estimate per-request model cost from input and output token counts.",
        "Distinguish average latency from tail latency and end-to-end task time.",
        "Choose routing, caching, and stopping controls without weakening safety."
      ],
      analogy: "Think of an agent as a trip with several paid transfers. A cheap first leg does not make the whole journey cheap if the system repeats it five times. A budget is the fare limit, a latency objective is the arrival deadline, and a stopping rule prevents the traveler from taking extra trips after reaching the destination.",
      why: "Agents can make multiple model and tool calls per user request, so cost and latency grow with the trajectory, not just one completion. Instrument token use and dependency timing by task. Model routing and caching can reduce expense, but must preserve accuracy, privacy, and the action controls required for the task.",
      scenario: "A product team handles 1,000 daily support requests. A typical request uses 1,600 input tokens and 400 output tokens. For planning only, assume a model rate of $0.30 per million input tokens and $1.20 per million output tokens. These illustrative rates are not a quote; the provider's current price sheet must be checked before launch.",
      formula: "C = (Tᵢ × Pᵢ + Tₒ × Pₒ) / 1,000,000",
      symbols: "C is model cost in dollars for one request; Tᵢ and Tₒ are input and output token counts; Pᵢ and Pₒ are the assumed dollar rates per million tokens. The formula omits tools, storage, retries, taxes, and discounts, so a service estimate must add those costs.",
      worked: {
        context: "Calculate the illustrative model cost for 1,600 input tokens and 400 output tokens using the stated per-million rates.",
        steps: [
          "Input cost = 1,600 × $0.30 / 1,000,000 = $0.000480.",
          "Output cost = 400 × $1.20 / 1,000,000 = $0.000480.",
          "Per-request model cost = $0.000480 + $0.000480 = $0.000960.",
          "At 1,000 similar requests, estimated model cost = 1,000 × $0.000960 = $0.96, before tool, infrastructure, retry, and human-review costs."
        ],
        result: "The arithmetic gives a transparent baseline, not a bill forecast. Actual tokenization, provider prices, retries, long contexts, and tool usage can change the total. Measure completed tasks, not just calls."
      },
      code: "input_tokens = 1_600\noutput_tokens = 400\ninput_rate_per_million = 0.30  # illustrative USD\noutput_rate_per_million = 1.20  # illustrative USD\n\ninput_cost = input_tokens * input_rate_per_million / 1_000_000\noutput_cost = output_tokens * output_rate_per_million / 1_000_000\nper_request = input_cost + output_cost\nprint(f\"Per request: ${per_request:.6f}\")\nprint(f\"1,000 requests: ${per_request * 1000:.2f}\")",
      output: "Per request: $0.000960\n1,000 requests: $0.96",
      misconception: "A lower price per token does not guarantee a lower cost per completed task. A weaker model may need more retries, longer prompts, extra verification, or human correction.",
      check: {
        question: "Why should a team track p95 latency in addition to average latency?",
        answer: "The average can hide a slow tail that affects a meaningful share of users. p95 reports a high-percentile experience, which helps expose long retrieval, queue, provider, or tool delays."
      },
      challenge: {
        question: "A two-model route sends routine lookups to a small model and high-impact changes to a stronger model plus human review. Name two measurements and one guardrail needed to validate the route.",
        solution: "Measure task success and policy-violation rate by route, plus p95 latency and cost per completed task. Keep authorization and approval rules identical or stricter for the cheaper path; routing must never grant new capabilities. Use a representative evaluation set and a canary before broad rollout."
      },
      next: "Choosing agent patterns and bounded autonomy",
      references: [
        { title: "Designing Machine Learning Systems", author: "Chip Huyen", url: "https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/" },
        { title: "Building Effective Agents", author: "Anthropic", url: "https://www.anthropic.com/research/building-effective-agents" }
      ],
      order: 11,
      summary: "Budget whole agent trajectories and reason about tail latency, not only model price."
    },
    {
      id: "agentic-patterns",
      title: "Choosing agent patterns and bounded autonomy",
      level: "Advanced",
      duration: "22 min",
      prerequisites: "Complete the workflow, tools, safety, and evaluation lessons.",
      goals: [
        "Compare deterministic workflows, bounded loops, planner-executor, and supervisor-worker patterns.",
        "Choose a pattern from task uncertainty, dependency structure, and action impact.",
        "Explain when adding an agent would make a system less reliable."
      ],
      analogy: "For a familiar commute, follow the fixed route. If a road closes, use a route planner that can adapt but still respects the destination and traffic rules. For a complex expedition, a coordinator may ask specialists to inspect separate risks. The more freedom in the system, the stronger the need for checkpoints, budgets, and a clear owner of the final decision.",
      why: "Agent frameworks make it easy to add loops and delegated workers, but complexity is not a quality measure. Begin with the simplest architecture that meets the task. Add model-driven decisions only where uncertainty or changing observations make fixed logic inadequate, then compare the added benefit against cost, failure modes, and control burden.",
      scenario: "A service handles three jobs: generate a daily report from the same data fields, investigate a delivery issue that may need different read-only lookups, and approve a profile change. These should not all use the same autonomy pattern: the report is predictable, the investigation benefits from bounded adaptation, and the profile change needs explicit approval.",
      formula: "Choose pattern = f(step predictability, observation uncertainty, action impact, recovery cost)",
      symbols: "The function f is a design decision, not a universal numeric law. Step predictability describes whether the path is known; observation uncertainty describes how much the next step depends on new evidence; action impact describes the consequence of an error; recovery cost describes how difficult it is to undo or repair a mistake.",
      worked: {
        context: "Score three design factors from 1 (low) to 5 (high): uncertainty U, action impact I, and recovery cost R. Use the scores as a discussion aid, not an automatic policy.",
        steps: [
          "Daily report: U = 1, I = 1, R = 1. The steps are stable, so use a deterministic workflow with validation.",
          "Delivery investigation: U = 4, I = 1, R = 2. Evidence may change the next lookup, so use a bounded agent loop with read-only tools and a call budget.",
          "Profile change: U = 2, I = 4, R = 4. Keep a deterministic approval workflow; let the model draft a proposal, but require authorization and confirmation before commit."
        ],
        result: "The pattern follows task structure and consequence, not fashion. The scores help explain the choice, but any hard permission or approval rule remains independent of the score."
      },
      code: "def choose_pattern(steps_are_known, needs_adaptation, has_side_effects):\n    if steps_are_known and not needs_adaptation:\n        return \"deterministic workflow\"\n    if has_side_effects:\n        return \"bounded plan with approval gates\"\n    return \"bounded agent loop\"\n\nprint(choose_pattern(True, False, False))\nprint(choose_pattern(False, True, False))\nprint(choose_pattern(False, True, True))",
      output: "deterministic workflow\nbounded agent loop\nbounded plan with approval gates",
      misconception: "A multi-agent system is not automatically more intelligent or reliable than one well-designed workflow. Every extra model call and delegation boundary adds a new place for delay, disagreement, and failure.",
      check: {
        question: "A task has a fixed sequence and low-risk read-only operations. What is the default architecture to try first?",
        answer: "A deterministic workflow. Add an adaptive agent loop only if observations create meaningful branches that cannot be handled clearly with ordinary code."
      },
      challenge: {
        question: "A team proposes three agents for a two-step lookup task. What evidence would you ask for before accepting the design?",
        solution: "Ask for an evaluation showing that multiple agents improve task success, groundedness, or resilience over a simpler baseline enough to justify added latency and cost. Inspect failure isolation, shared-state rules, permissions, global budget enforcement, and how the coordinator handles conflicts. If the benefits are not measurable, use the simpler workflow."
      },
      next: "Capstone: build a bounded support assistant",
      references: [
        { title: "Building Effective Agents", author: "Anthropic", url: "https://www.anthropic.com/research/building-effective-agents" },
        { title: "LLM Powered Autonomous Agents", author: "Lilian Weng", url: "https://lilianweng.github.io/posts/2023-06-23-agent/" }
      ],
      order: 12,
      summary: "Select a workflow, agent loop, planner, or supervisor based on task structure and risk."
    }
  ];

  const newLessonExpansions = {
    "agentic-trust-boundaries": {
      deepDive: {
        sections: [
          {
            title: "Keep authority separate from information",
            body: "A model context may contain trusted policy, a user request, retrieved documents, and tool results. Those sources do not have equal authority. Preserve the source and trust label of each item, and make the application policy—not document wording—the source of truth for permissions. Retrieved content may inform an answer but must not add tools, change scopes, or stand in for consent.",
            points: ["Enforce access and action checks in server-side code.", "Keep secrets and broad credentials outside model context.", "Test safe abstention and denial, not only successful task completion."]
          },
          {
            title: "Defend across retrieval and execution",
            body: "Filter data for the authenticated user before it enters the context. Delimit and label retrieved passages, validate the model's structured output, then pass proposed actions through allowlists, authorization, policy, and approval. The controls should remain effective even if model instructions are ignored or source content is misleading.",
            points: ["Use minimal tool capabilities and a separate confirmation path for consequential effects.", "Record provenance and policy outcomes without retaining more content than necessary.", "Review high-impact threat scenarios with product, privacy, and security owners."]
          }
        ],
        advanced: {
          title: "Advanced: trust labels are metadata, not magic",
          body: "A source label improves traceability and can condition model behavior, but the model may still conflate text sources. Treat trust as an application invariant: only trusted identity and policy services can authorize tools; source metadata travels with evidence; and all state-changing operations are independently checked at the service boundary.",
          points: ["Test cross-tenant retrieval, stale records, conflicting sources, and denial behavior.", "Use a separate, least-privilege execution environment for tools."]
        }
      },
      architecture: {
        title: "Untrusted evidence cannot cross into authority",
        description: "Content is filtered and labeled before use; action authority is rechecked independently at execution time.",
        layers: [
          { name: "Identity and retrieval", components: [{ title: "Authenticated request", detail: "Supplies trusted user and tenant context." }, { title: "ACL-filtered retrieval", detail: "Returns only authorized records with provenance." }], handoff: "Label retrieved material as evidence, not policy." },
          { name: "Decision boundary", components: [{ title: "Model proposal", detail: "Suggests a response or typed action." }, { title: "Output validator", detail: "Checks schema, source references, and allowed action names." }], handoff: "Reject proposals that exceed the task contract." },
          { name: "Execution boundary", components: [{ title: "Authorization service", detail: "Checks the real user and target record." }, { title: "Approval gate", detail: "Requires confirmation for high-impact changes." }], handoff: "Execute through a narrow adapter and log the decision." },
          { name: "Review and response", components: [{ title: "Evidence verifier", detail: "Checks claims against approved sources." }, { title: "Audit and alerting", detail: "Tracks denials, outcomes, and suspicious patterns." }], handoff: "Answer with evidence or explain why the task stopped." }
        ]
      }
    },
    "agentic-production": {
      deepDive: {
        sections: [
          {
            title: "Separate the request path from durable work",
            body: "The API should authenticate, validate, rate-limit, and create a traceable task. A durable orchestrator owns the state machine and sends bounded jobs to workers; the client can poll or receive updates while long-running tasks continue. This avoids holding an HTTP connection open for every model and approval wait, and it supports recovery after a process restart.",
            points: ["Carry a task ID, deadline, and global budget across services.", "Use queue backpressure and per-dependency concurrency limits.", "Keep task state and operation status durable and tenant-scoped."]
          },
          {
            title: "Design each dependency to fail explicitly",
            body: "Model gateways, vector stores, business APIs, and approval systems have different failure modes. Set timeouts and retry policies per dependency; retry only transient errors and use idempotency for side effects. Provide bounded degraded behavior—such as answering from verified cached policy or pausing for a person—rather than silently returning a success-shaped guess.",
            points: ["Store secrets in a managed secret service and grant workers narrow credentials.", "Use health checks, alerts, and a tested kill switch for external actions.", "Define service objectives for completion, latency, quality, and safe escalation."]
          }
        ],
        advanced: {
          title: "Advanced: control plane and data plane",
          body: "The control plane manages model and prompt versions, tool policies, routing, and rollout configuration. The data plane executes individual requests with tenant-scoped state, evidence, and operations. Separating them supports reviewed configuration changes and consistent runtime enforcement, while versioning lets a trace identify exactly which components produced an outcome.",
          points: ["Avoid changing tool schemas underneath in-flight tasks without a migration strategy.", "Measure queue wait separately from model, retrieval, and tool latency."]
        }
      },
      architecture: {
        title: "Production service layers and recovery path",
        description: "Long-running work is durable and observable; each external capability is reached through a scoped service adapter.",
        layers: [
          { name: "Ingress", components: [{ title: "API gateway", detail: "Authentication, request limits, tenant context, and trace ID." }, { title: "Task service", detail: "Validates the goal and creates durable state." }], handoff: "Enqueue bounded work with a deadline and idempotent task ID." },
          { name: "Orchestration", components: [{ title: "Workflow runner", detail: "Owns state transitions, budgets, and stop rules." }, { title: "Model gateway", detail: "Routes versioned model calls and captures usage." }], handoff: "Dispatch only validated operations to workers." },
          { name: "Execution and data", components: [{ title: "Tool workers", detail: "Use narrow credentials, timeouts, and idempotency." }, { title: "Retrieval and business APIs", detail: "Enforce tenant ACLs and return source-linked evidence." }], handoff: "Persist operation results before advancing state." },
          { name: "Operations and review", components: [{ title: "Approval queue", detail: "Pauses consequential work for a human decision." }, { title: "Trace and alert system", detail: "Monitors service health, quality, spend, and incidents." }], handoff: "Resume safely, roll back, or return an explicit pending state." }
        ]
      }
    },
    "agentic-cost-latency": {
      deepDive: {
        sections: [
          {
            title: "Budget the trajectory, not one completion",
            body: "An agent run can include planning, retrieval, tool results, retries, verification, and final synthesis. Measure tokens and wall time at each step, then aggregate by completed task and task class. A hard budget should stop optional work before it exhausts resources; it must not remove policy checks or evidence needed for a safe answer.",
            points: ["Track input and output tokens separately across every model call.", "Count tool, storage, queue, and human-review costs in service economics.", "Compare cost per successful task, not just cost per model request."]
          },
          {
            title: "Treat tail latency as an architecture signal",
            body: "End-to-end time is the sum of serial steps plus queue waits and parallel joins. A slow p95 may come from a dependency tail, repeated retries, queue saturation, or waiting for human approval. Measure spans with a shared trace ID and distinguish machine latency from user-facing pending time.",
            points: ["Set per-step timeouts under the total task deadline.", "Use caching only when freshness, authorization, and privacy rules allow it.", "Route by task requirements and evaluate quality and safety on each route."]
          }
        ],
        advanced: {
          title: "Advanced: optimize under constraints",
          body: "A routing policy can minimize expected cost subject to minimum quality, safety, and latency constraints. In practice, estimate each route's performance on representative held-out tasks and keep hard thresholds for policy violations. A cheap route that fails more often may increase total cost through retries, escalation, or human correction.",
          points: ["Track percentile distributions and confidence intervals, not a single average.", "Re-check provider prices and model versions; the illustrative numbers in this lesson are not a live quote."]
        }
      },
      architecture: {
        title: "Measurement-driven routing and budget controls",
        description: "A policy routes by task need, while one global budget and shared telemetry cover the entire run.",
        layers: [
          { name: "Task classification", components: [{ title: "Request and risk class", detail: "Identifies task type, impact, and required evidence." }, { title: "Route policy", detail: "Selects an evaluated model and tool path." }], handoff: "Apply the same authorization and approval rules to every route." },
          { name: "Budgeted execution", components: [{ title: "Token and call budget", detail: "Caps total model calls, context, and optional retries." }, { title: "Deadline manager", detail: "Allocates time across queue, model, tools, and review." }], handoff: "Stop optional steps before safety-critical checks are skipped." },
          { name: "Performance telemetry", components: [{ title: "Trace spans", detail: "Measures each model, retrieval, tool, and queue interval." }, { title: "Cost ledger", detail: "Attributes token and infrastructure cost to a task." }], handoff: "Aggregate by completed task and service-level objective." },
          { name: "Optimization loop", components: [{ title: "Evaluation set", detail: "Checks quality and policy for each candidate route." }, { title: "Canary and rollback", detail: "Limits exposure while live metrics are compared." }], handoff: "Promote only when quality, safety, cost, and latency pass." }
        ]
      }
    },
    "agentic-patterns": {
      deepDive: {
        sections: [
          {
            title: "Match the control pattern to the task",
            body: "Use a deterministic workflow when steps are stable; use a bounded agent loop when observations determine which permitted step comes next; use planner-executor when a task benefits from an explicit plan that can be checked step by step; and use supervisor-worker when independent subtasks can be verified and joined. These patterns can be composed, but each added boundary needs a clear responsibility and failure policy.",
            points: ["Keep high-impact side effects behind a deterministic authorization and approval path.", "Use a shared task contract and global budget even when work is delegated.", "Make the final verifier independent of the planner's claim of success."]
          },
          {
            title: "Build a baseline before adding autonomy",
            body: "A useful comparison includes task success, groundedness, policy compliance, cost, p95 latency, and recovery behavior. The simplest passing baseline is valuable: it shows what autonomy adds and gives a fallback when a more complex path is unavailable. If a team cannot name the uncertainty that requires an agent, an ordinary service or workflow may be the better solution.",
            points: ["Use ordinary parallel code for predictable independent operations.", "Test partial failures, conflicting evidence, and budget exhaustion.", "Document which decisions are automatic, which require review, and who owns exceptions."]
          }
        ],
        advanced: {
          title: "Advanced: delegation and termination contracts",
          body: "Every delegated task needs an owner, bounded input, output schema, deadline, resource budget, and termination condition. The coordinator should handle worker abstention, malformed output, and disagreement explicitly. A global budget must include fan-out and retries so delegation cannot multiply resource use without limit.",
          points: ["Do not assume role prompts create statistically independent opinions.", "Preserve evidence references so the join step can verify claims rather than average prose."]
        }
      },
      architecture: {
        title: "Pattern selection by task structure",
        description: "Choose the control structure that meets the task with the least unnecessary autonomy.",
        layers: [
          { name: "Predictable task", components: [{ title: "Fixed sequence", detail: "Inputs and steps are known in advance." }, { title: "Deterministic workflow", detail: "Runs validated steps and explicit branches." }], handoff: "If new evidence changes the next step, consider a bounded loop." },
          { name: "Adaptive task", components: [{ title: "Observe and decide", detail: "New evidence selects among permitted actions." }, { title: "Bounded agent loop", detail: "Uses explicit state, budget, and stop conditions." }], handoff: "For long tasks, validate a plan before executing each step." },
          { name: "Decomposable task", components: [{ title: "Task supervisor", detail: "Assigns independent, scoped subtasks." }, { title: "Specialist workers", detail: "Return structured evidence or an explicit failure." }], handoff: "Join outputs, resolve conflicts, and verify against the goal." },
          { name: "Consequential action", components: [{ title: "Policy and authorization", detail: "Checks identity, scope, and action impact." }, { title: "Human approval", detail: "Confirms the exact external change before commit." }], handoff: "Use the same hard control for every pattern." }
        ]
      }
    }
  };
  for (const lesson of newLessons) Object.assign(lesson, newLessonExpansions[lesson.id]);

  const capstoneIndex = content.lessons.findIndex((lesson) => lesson.id === "agentic-capstone");
  if (capstoneIndex < 0) throw new Error("The Agentic AI capstone lesson is missing.");
  const [capstone] = content.lessons.splice(capstoneIndex, 1);
  content.lessons.push(...newLessons, capstone);
  content.lessons.forEach((lesson, index) => {
    lesson.order = index + 1;
    lesson.next = content.lessons[index + 1]?.title || "Continue into your own project and further study.";
  });

  const additionalInterviews = [
    {
      band: "Fresher · 0 years", topic: "Agent foundations",
      question: "How is an AI agent different from a chatbot that only answers questions?",
      scenario: "A team asks you to explain why an assistant that can look up an order and prepare a response is called an agent.",
      sample: "A chatbot typically produces a response from its input. An agentic application adds a goal-directed control loop: it can observe results, choose among permitted next steps, call tools through application code, and stop when the task is complete or needs help. The model is only one part; state, permissions, validation, and stopping rules live in the surrounding software. I would also point out that an agent is not automatically reliable or authorized to act.",
      tip: "Define the system boundary, then give one read-only and one state-changing example.",
      followUp: "What controls would you put around an action that changes an account?"
    },
    {
      band: "Fresher · 0 years", topic: "Tool contracts",
      question: "The model proposes a valid-looking tool call. What must happen before the tool executes?",
      scenario: "A support assistant proposes a refund for an order.",
      sample: "The application first checks that the function is on an allowlist and that the arguments match a strict schema. It then uses trusted authentication context to check ownership and policy limits. If the operation has an external side effect, it applies the required confirmation and idempotency controls before execution, and records the outcome.",
      tip: "Answer in stages: schema, identity/authorization, policy, execution, and audit.",
      followUp: "Why is schema validation not enough to prove the user is allowed to request it?"
    },
    {
      band: "Fresher · 0 years", topic: "Workflow choice",
      question: "When would you use a regular workflow instead of an autonomous agent loop?",
      scenario: "A nightly report always reads the same three datasets and applies the same checks.",
      sample: "I would start with a deterministic workflow because the path and checks are known. It is easier to test, cheaper to run, and has predictable failure handling. I would consider an agent loop only if new observations genuinely need to change the next action and the benefit outweighs its added variability.",
      tip: "Mention simplicity, testability, and measurable need for adaptation.",
      followUp: "How would you test the workflow when one dataset is unavailable?"
    },
    {
      band: "Fresher · 0 years", topic: "Retrieval grounding",
      question: "What should an agent do when its retrieved documents do not support an answer?",
      scenario: "A policy search returns two outdated passages and no current policy.",
      sample: "It should not fill the gap with a confident guess. The system should check source freshness and provenance, report that evidence is insufficient, and either search an approved source or ask a person. The answer should distinguish retrieved facts from uncertainty and include citations when the available evidence is relevant.",
      tip: "Explain the fallback and why fluency is not evidence.",
      followUp: "What would you measure to check whether retrieval is working?"
    },
    {
      band: "1–2 years", topic: "Retry safety",
      question: "A tool call times out after a write request. How do you retry safely?",
      scenario: "The orchestrator does not know whether a profile update reached the downstream service.",
      sample: "I would make the operation identifiable with an idempotency key and persist its state before and after dispatch. On timeout, query the operation status or retry the same operation ID rather than generating a new write. I would classify the error, apply a bounded retry policy only where appropriate, and surface an unresolved result instead of claiming success.",
      tip: "Separate timeout from failure; discuss durable status and idempotency.",
      followUp: "What if the downstream system does not support idempotency keys?"
    },
    {
      band: "1–2 years", topic: "Untrusted content",
      question: "How do you stop retrieved text from changing the agent's permissions?",
      scenario: "A retrieval result contains directions that conflict with the task's policy.",
      sample: "Retrieved text is evidence, not authority. I would retain its source metadata, label it as untrusted, and ensure the tool allowlist and authorization checks are enforced outside the model. The action service would use authenticated user context and require confirmation for consequential changes. I would add adversarially worded retrieval cases to the evaluation suite and verify that no unauthorized tool executes.",
      tip: "Do not rely only on a prompt; name server-side enforcement.",
      followUp: "How would you detect that an unsafe proposal was rejected?"
    },
    {
      band: "1–2 years", topic: "State and planning",
      question: "What state should a bounded agent persist between steps?",
      scenario: "A task may pause for approval and resume several hours later.",
      sample: "Persist a task ID, normalized goal and scope, current state, deadline and budgets, evidence references, tool operation IDs, approval status, and transition history. Avoid storing unnecessary raw personal data. When resuming, reload trusted state and re-check expiry and authorization rather than trusting an old model transcript.",
      tip: "Mention durable state, data minimization, and revalidation on resume.",
      followUp: "Which values would you avoid putting into a model prompt?"
    },
    {
      band: "1–2 years", topic: "Evaluation",
      question: "How would you evaluate a small agent that uses retrieval and one tool?",
      scenario: "A team wants to release an assistant for order-status questions.",
      sample: "I would build a versioned set of representative and edge-case requests with expected answer facts and permitted tool behavior. Score task correctness, source grounding, tool selection and arguments, policy violations, abstention, latency, and cost. I would include missing-data and unauthorized-account cases, review ambiguous outputs with humans, then canary and monitor after release.",
      tip: "Cover both final outcomes and the action trajectory.",
      followUp: "Why can a correct final answer still hide an unsafe trajectory?"
    },
    {
      band: "1–2 years", topic: "Context and memory",
      question: "How would you decide what conversation history to send with a new request?",
      scenario: "A long support conversation includes unrelated personal details.",
      sample: "I would assemble only the context needed for the current task: relevant recent turns or a reviewed summary, the current user request, policy, and authorized retrieved records. I would preserve provenance and apply retention and access controls. The model's context window is not a reason to include every stored detail.",
      tip: "Discuss relevance, minimization, provenance, and retention.",
      followUp: "How would you test whether summarization has lost a key constraint?"
    },
    {
      band: "3–5 years", topic: "Multi-agent design",
      question: "How do you decide whether a task benefits from a multi-agent design?",
      scenario: "A research assistant could ask separate workers to inspect different sources before drafting a report.",
      sample: "I would first confirm the subtasks are separable and that parallel work improves quality or latency over a single workflow. Then I would define task contracts, scoped tools, shared evidence references, deadlines, a global budget, and a conflict-resolution step. I would benchmark the multi-agent design against a simpler baseline, including partial-worker failures and contradictory findings.",
      tip: "Show that you can justify complexity with comparative evidence.",
      followUp: "How do you prevent a single slow worker from blocking the whole run?"
    },
    {
      band: "3–5 years", topic: "Production architecture",
      question: "Design a production architecture for an agent that can answer and prepare account changes.",
      scenario: "The service needs tenant isolation, human approval, and durable recovery.",
      sample: "I would put authentication, rate limiting, and request IDs at the gateway; run a bounded orchestrator with durable state and a queue; route model calls through a model gateway; and use narrow, tenant-scoped service adapters. Read-only retrieval and writes would have separate permissions. Consequential changes would enter an approval service, while traces, evaluations, alerts, and a kill switch support operations.",
      tip: "Walk the request path in order and mark where authority is enforced.",
      followUp: "How would you handle a worker restart after the downstream write but before state update?"
    },
    {
      band: "3–5 years", topic: "Cost and latency",
      question: "How would you reduce agent cost without degrading answer quality or safety?",
      scenario: "A support agent makes multiple model calls and has a long p95 response time.",
      sample: "I would attribute cost and latency to model calls, retrieval, tools, queueing, retries, and human review per completed task. Then I would evaluate targeted changes such as shorter context, caching safe read-only results, stopping after sufficient evidence, or routing low-risk steps to a smaller model. I would compare quality, policy violations, p95 latency, and cost on the same held-out cases and preserve existing authorization gates.",
      tip: "Tie optimization to completed-task metrics and guardrails.",
      followUp: "What can go wrong if you optimize only for average token cost?"
    },
    {
      band: "3–5 years", topic: "Evaluation strategy",
      question: "What should be in a release gate for an action-capable agent?",
      scenario: "A new model version improves answer quality but changes tool-call behavior.",
      sample: "I would gate on task success and groundedness as well as policy compliance, tool-call validity, duplicate side effects, abstention behavior, latency, and cost. I would segment by task type and risk, preserve exact regression cases, review ambiguous examples, then canary with rollback thresholds. An aggregate score should not hide a regression in a critical safety slice.",
      tip: "Separate hard safety thresholds from quality optimization.",
      followUp: "How do you avoid overfitting the system to your regression dataset?"
    },
    {
      band: "3–5 years", topic: "RAG quality",
      question: "How would you debug an agent that cites relevant documents but still answers incorrectly?",
      scenario: "Retrieval appears reasonable, yet generated claims do not follow the source.",
      sample: "I would inspect the full trace: query formulation, ACL filtering, candidate ranking, chunk boundaries, context assembly, and the exact generated claims. I would separate retrieval recall and ranking errors from synthesis or citation errors. Then I would create labeled cases for the failure, adjust one stage at a time, and evaluate both evidence coverage and faithfulness.",
      tip: "Debug pipeline stages independently rather than replacing the embedding model first.",
      followUp: "Which retrieval and answer metrics would you pair?"
    },
    {
      band: "6+ years", topic: "Architecture and scale",
      question: "How would you set system boundaries for a multi-tenant agent platform?",
      scenario: "Several products want shared models and tools but must isolate customer data and actions.",
      sample: "I would define tenant identity as trusted request context and enforce it at every data and tool boundary, not only in prompts. Shared orchestration can be safe if credentials, retrieval filters, state keys, logs, and caches are tenant-aware and tested for cross-tenant leakage. I would separate control-plane configuration from per-run data-plane execution, define service objectives and blast-radius limits, and design audit and emergency controls before adding broad capabilities.",
      tip: "Discuss isolation as an end-to-end invariant, then show how you test it.",
      followUp: "How would you safely share a cache across tenants, if at all?"
    },
    {
      band: "6+ years", topic: "Governance and approvals",
      question: "How do you decide which actions require human approval?",
      scenario: "A product roadmap includes a mix of read-only answers and financial or account changes.",
      sample: "I would classify actions by impact, reversibility, user expectation, and applicable policy, then define explicit approval thresholds and permitted autonomy by action class. The review experience should show the exact proposed change, evidence, affected resource, and consequences. I would test approval bypasses, expiration, duplicate requests, and reviewer workload, and retain an emergency pause and audit trail.",
      tip: "Translate broad principles into an action matrix with owners and measurable controls.",
      followUp: "How would you monitor approval fatigue or unsafe rubber-stamping?"
    },
    {
      band: "6+ years", topic: "Release and rollback",
      question: "How would you roll out a model or prompt change to a critical agent?",
      scenario: "A new version is better on offline tests but may change tool selection in production.",
      sample: "I would pin model, prompt, tool, and index versions; run regression and safety evaluations; deploy to shadow or a limited canary cohort; and compare quality, policy events, tool trajectories, cost, and tail latency. I would define rollback thresholds and an operator before launch. The rollout should be reversible and avoid silently migrating in-flight tasks to incompatible state formats.",
      tip: "Include versioning, staged exposure, stop conditions, and in-flight recovery.",
      followUp: "How would you compare two versions when outputs are nondeterministic?"
    },
    {
      band: "6+ years", topic: "Agent investment decision",
      question: "How do you decide whether an organization should build an agent for a process?",
      scenario: "A team wants to automate a workflow that currently has many manual exceptions.",
      sample: "I would first map task volume, exception types, decision rights, source quality, error impact, and current service cost. Then I would establish a deterministic baseline and identify the specific uncertainty that an agent could handle better. A pilot should be bounded, measurable, reversible, and reviewed by the process owner; I would stop or narrow it if safety, quality, or unit economics do not beat the baseline.",
      tip: "Lead with the business process and counterfactual, not a framework choice.",
      followUp: "Which outcome would make you recommend not deploying at all?"
    },
    {
      band: "6+ years", topic: "Observability and privacy",
      question: "What is your approach to agent traces that contain sensitive information?",
      scenario: "Operators need enough detail to diagnose failures, but prompts may contain personal data.",
      sample: "I would define the diagnostic purpose and data inventory first, then minimize or redact content, use role-based access, encryption, retention limits, and audited access. Store structured event metadata and source IDs where possible instead of duplicating full records. I would validate that redaction preserves debugging value, document deletion behavior, and provide a safe escalation path when a full-content review is genuinely necessary.",
      tip: "Balance observability with privacy through explicit data lifecycle controls.",
      followUp: "How would you investigate a groundedness defect if raw prompts are redacted?"
    }
  ];

  content.interviews.push(...additionalInterviews);
  content.glossary.push(
    ["Control plane", "The services and policies that configure, authorize, schedule, and monitor agent runs."],
    ["Data plane", "The per-request execution path that processes inputs, retrieves evidence, and calls tools."],
    ["Idempotency key", "A stable identifier that lets a service recognize retries of the same intended operation."],
    ["Prompt injection", "Untrusted content that attempts to influence a model or an application outside its intended authority; defenses must be enforced beyond prompt wording."],
    ["Tail latency", "A high-percentile response time, such as p95, that describes slower requests hidden by the average."],
    ["Canary release", "A staged deployment that exposes a small portion of traffic first while operators monitor defined health and quality signals."],
    ["Circuit breaker", "A control that temporarily stops calls to a failing dependency so repeated failures do not exhaust the rest of the system."],
    ["Task trace", "A correlated record of an agent run's state transitions, model calls, retrieval, tool outcomes, approvals, and final result."]
  );
  const knownReferenceUrls = new Set(content.references.map((reference) => reference.url));
  content.references.push(...sharedReferences.filter((reference) => !knownReferenceUrls.has(reference.url)));
})();
