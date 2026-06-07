# Clean DSPy: Best Practices for Production LLM Pipelines

A guide for writing DSPy code that is modular, testable, and reads like prose.
Combines DSPy's declarative LLM programming with Pydantic's validation and FastAPI's serving layer.

---

## 1. The Core Principle: Separate What the LLM Does from What Code Does

The single most important decision in any DSPy system is which steps need an LLM and which do not.
Every unnecessary LLM call introduces latency, cost, non-determinism, and a chance of hallucination.

```
RULE: If a step can be expressed as a pure function over structured data,
      it must NOT be a DSPy module. It must be a Python function or class.
```

### The Litmus Test

Before writing a DSPy Signature, ask:

1. Does this step require generating natural language?
2. Does this step require judgment that cannot be expressed as rules?
3. Does this step require reading unstructured text and extracting structure?

If the answer to all three is no, use plain Python.

```python
# BAD — using an LLM to sort items by a known ordering
class SortKCs(dspy.Signature):
    """Sort knowledge components by prerequisite order."""
    kcs: list[dict] = dspy.InputField()
    sorted_kcs: list[dict] = dspy.OutputField()

# GOOD — topological sort is an algorithm, not a judgment
def topological_sort(kcs: list[KnowledgeComponent]) -> list[KnowledgeComponent]:
    """Sort KCs by prerequisite dependencies using Kahn's algorithm."""
    # ... pure Python, deterministic, testable
```

---

## 2. Signatures: The Contract Between You and the LLM

A `dspy.Signature` is a declarative specification of what the LLM should do.
It is NOT a prompt. DSPy compiles it into a prompt. Your job is to define the interface clearly.

### 2.1 Use Class-Based Signatures for Anything Non-Trivial

String signatures (`"question -> answer"`) are fine for prototyping.
For production code, always use class-based signatures because they support:
- Docstrings that guide the LLM
- Field descriptions that constrain outputs
- Type annotations that DSPy enforces

```python
# PROTOTYPE — fine for notebooks
classify = dspy.Predict("sentence -> sentiment: bool")

# PRODUCTION — use in real systems
class ClassifySentiment(dspy.Signature):
    """Classify the sentiment of a customer review.
    
    Return True for positive, False for negative.
    Neutral reviews should be classified as positive.
    """
    review: str = dspy.InputField(desc="A customer product review")
    sentiment: bool = dspy.OutputField(desc="True if positive, False if negative")
```

### 2.2 The Docstring IS the Prompt

DSPy uses the Signature docstring as the task description in the compiled prompt.
This is the most important piece of text in your entire Signature.
Write it as instructions to a competent human assistant.

```python
# BAD — vague, no constraints
class ExtractEntities(dspy.Signature):
    """Extract entities."""
    text: str = dspy.InputField()
    entities: list[str] = dspy.OutputField()

# GOOD — specific, constrained, tells the LLM what NOT to do
class ExtractEntities(dspy.Signature):
    """Extract named entities (people, organizations, locations) from the text.
    
    Rules:
    - Only extract entities explicitly mentioned in the text.
    - Do not infer entities from context.
    - Normalize names to their most complete form found in the text.
    - If no entities are found, return an empty list.
    """
    text: str = dspy.InputField(desc="The source text to extract entities from")
    entities: list[str] = dspy.OutputField(
        desc="List of unique entity names found in the text"
    )
```

### 2.3 Field Descriptions Are Constraints, Not Decorations

The `desc` argument on `dspy.InputField` and `dspy.OutputField` becomes part of the prompt.
Use it to express constraints, formats, and edge cases.

```python
class GenerateAssessment(dspy.Signature):
    """Generate an assessment question for a specific knowledge component."""
    
    kc_name: str = dspy.InputField(desc="The knowledge component to assess")
    kc_type: str = dspy.InputField(
        desc="Type of KC: 'fact', 'concept', 'procedure', or 'principle'. "
        "This determines the question format: "
        "fact -> recall question, "
        "procedure -> 'show the steps to...' question, "
        "concept -> 'explain the difference between...' question"
    )
    bloom_level: str = dspy.InputField(
        desc="Target Bloom level: 'remember', 'understand', or 'apply'. "
        "The question must test at this cognitive level, not below."
    )
    source_content: str = dspy.InputField(
        desc="Textbook content to base the question on. "
        "The question MUST be answerable using only this content."
    )
    
    question_text: str = dspy.OutputField(
        desc="The assessment question. Must be answerable from source_content."
    )
    expected_answer: str = dspy.OutputField(
        desc="The correct answer, derived from source_content."
    )
    bloom_justification: str = dspy.OutputField(
        desc="One sentence explaining why this question tests "
        "at the specified Bloom level."
    )
```

### 2.4 Use Parallel Lists for Structured Multi-Item Outputs

When the LLM needs to produce a list of structured items, use parallel lists rather than
a single `list[dict]`. DSPy handles parallel lists more reliably across different LMs.

```python
# FRAGILE — dicts inside lists are parsed inconsistently across LMs
class ExtractKCs(dspy.Signature):
    kcs: list[dict] = dspy.OutputField()  # What keys? What types?

# ROBUST — parallel lists, each with a clear type and description
class ExtractKCs(dspy.Signature):
    """Extract knowledge components from textbook records."""
    
    # ... inputs ...
    
    kc_names: list[str] = dspy.OutputField(desc="Short name for each KC")
    kc_types: list[str] = dspy.OutputField(
        desc="Type for each KC: 'fact', 'concept', 'procedure', or 'principle'"
    )
    kc_source_ids: list[list[str]] = dspy.OutputField(
        desc="Source record IDs for each KC"
    )
    kc_prereq_indices: list[list[int]] = dspy.OutputField(
        desc="For each KC, indices of KCs it depends on"
    )
```

Then zip them together in the Module's `forward` method (see Section 3).

---

## 3. Modules: Where Intent Lives

A `dspy.Module` is a composable unit that owns one or more Signatures and orchestrates them
in its `forward` method. Think of it as a function that calls LLMs.

### 3.1 The Three Responsibilities of a Module

Every `forward` method should do exactly three things:

1. **Prepare** — transform rich domain objects into the flat inputs the Signature needs
2. **Call** — invoke the Signature(s)
3. **Assemble** — transform the flat LLM outputs back into rich domain objects

```python
class KCExtractor(dspy.Module):
    """Extracts knowledge components from an ObjectiveContext."""

    def __init__(self):
        super().__init__()
        self.extract = dspy.ChainOfThought(ExtractKCsSignature)

    def forward(self, context: ObjectiveContext) -> KCDecomposition:
        # 1. PREPARE — compress domain objects for the LLM
        record_summaries = [
            {"record_id": r.record_id, "record_type": r.record_type.value,
             "content": r.display_text[:2000]}
            for r in context.primary_records
        ]

        # 2. CALL — invoke the Signature
        result = self.extract(
            objective_text=context.atomic_objective.text,
            target_bloom_level=context.atomic_objective.bloom_level.value,
            prior_objectives=context.prior_subtopic_objectives,
            textbook_records=record_summaries,
        )

        # 3. ASSEMBLE — build domain objects from flat outputs
        return self._build_decomposition(result, context)

    def _build_decomposition(self, result, context) -> KCDecomposition:
        """Convert parallel lists from LLM into validated Pydantic models."""
        kcs = []
        for i in range(len(result.kc_names)):
            kcs.append(KnowledgeComponent(
                kc_id=f"kc-{i+1:02d}",
                name=result.kc_names[i],
                kc_type=KCType(result.kc_types[i]),
                source_record_ids=result.kc_source_ids[i],
                # ... etc
            ))
        return KCDecomposition(ao_id=context.atomic_objective.ao_id,
                              knowledge_components=kcs)
```

### 3.2 Forward Methods Must Read Like a Story

A reader should understand what a Module does by reading its `forward` method
without looking at any other code. Name your variables and helper methods
to express intent, not mechanics.

```python
# BAD — mechanical, no intent visible
def forward(self, ctx):
    r = [{"id": x.record_id, "t": x.record_type.value, "c": x.content_text}
         for x in ctx.primary_records]
    res = self.sig1(a=ctx.atomic_objective.text, b=ctx.atomic_objective.bloom_level.value,
                    c=ctx.prior_subtopic_objectives, d=r)
    return self._proc(res, ctx)

# GOOD — reads like a story
def forward(self, context: ObjectiveContext) -> KCDecomposition:
    record_summaries = self._compress_records_for_llm(context.primary_records)

    result = self.extract(
        objective_text=context.atomic_objective.text,
        target_bloom_level=context.atomic_objective.bloom_level.value,
        prior_objectives=context.prior_subtopic_objectives,
        textbook_records=record_summaries,
    )

    return self._assemble_kc_decomposition(result, context)
```

### 3.3 One Module, One Responsibility

A Module should do one thing. If the `forward` method calls two Signatures
that serve different purposes, split into two Modules.

```python
# BAD — this Module does two unrelated things
class DoEverything(dspy.Module):
    def __init__(self):
        super().__init__()
        self.atomize = dspy.Predict(AtomizeSignature)
        self.extract = dspy.ChainOfThought(ExtractKCsSignature)

    def forward(self, objective, records):
        atoms = self.atomize(objective=objective)
        kcs = self.extract(objective=atoms[0], records=records)
        return kcs

# GOOD — separate Modules composed in a Pipeline
class ObjectiveAtomizer(dspy.Module):
    def __init__(self):
        super().__init__()
        self.atomize = dspy.Predict(AtomizeSignature)

    def forward(self, objective: str) -> list[AtomicObjective]:
        result = self.atomize(objective=objective)
        return self._assemble(result)

class KCExtractor(dspy.Module):
    def __init__(self):
        super().__init__()
        self.extract = dspy.ChainOfThought(ExtractKCsSignature)

    def forward(self, context: ObjectiveContext) -> KCDecomposition:
        # ...
```

The exception is when two Signatures represent a single reasoning chain
(e.g., multi-hop retrieval where the output of one feeds the next).
In that case, a single Module with multiple Signatures is appropriate.

### 3.4 Choosing the Right Built-In Module

| Situation | Module | Why |
|---|---|---|
| Shallow pattern recognition, splitting, classifying | `dspy.Predict` | No reasoning chain needed. Demos fix quality better than CoT. |
| Multi-step judgment: classify, relate, build graph | `dspy.ChainOfThought` | LLM must reason before committing. Externalizing reasoning improves consistency. |
| Dynamic tool calling: search, query, fetch | `dspy.ReAct` | LLM must decide which tools to call and in what order. |
| Very long input that exceeds context window | `dspy.RLM` | LLM reads iteratively through large content via sandboxed Python. |
| Simple, deterministic transformation | None — pure Python | LLM would add cost and non-determinism for no benefit. |

The decision rule: **start with `dspy.Predict`. Move to `dspy.ChainOfThought` only when you see
internal consistency errors in the output (wrong types, contradictory prerequisite edges,
mismatched Bloom levels). Move to `dspy.ReAct` only when the LLM needs runtime access to
external data it cannot receive in the prompt.**

---

## 4. Pydantic: The Validation Layer

Pydantic models serve two roles in a DSPy pipeline:

1. **Domain models** — represent the structured artifacts that flow between steps
2. **Validation gates** — catch constraint violations before they propagate

### 4.1 Domain Models Own the Business Rules

Put validation logic in the model, not in the calling code.
If a KCDecomposition must have a valid prerequisite graph, the model itself should enforce that.

```python
class KCDecomposition(BaseModel):
    ao_id: str
    knowledge_components: list[KnowledgeComponent]

    @model_validator(mode="after")
    def validate_prerequisite_graph(self) -> "KCDecomposition":
        """Every prerequisite reference must point to an existing KC."""
        kc_ids = {kc.kc_id for kc in self.knowledge_components}
        for kc in self.knowledge_components:
            for prereq in kc.prerequisite_kc_ids:
                if prereq not in kc_ids:
                    raise ValueError(
                        f"KC '{kc.kc_id}' references prerequisite "
                        f"'{prereq}' which does not exist."
                    )
        return self
```

This means that constructing a `KCDecomposition` with an invalid prerequisite graph
is impossible. You cannot accidentally pass a broken decomposition downstream.

### 4.2 Use `Field` Constraints as Documentation AND Enforcement

```python
class KnowledgeComponent(BaseModel):
    kc_id: str
    name: str
    description: str
    
    source_record_ids: list[str] = Field(
        min_length=1,
        description="MUST reference at least one textbook record. "
        "This is the hallucination firewall."
    )
```

The `min_length=1` constraint means Pydantic will reject any KC with an empty
`source_record_ids` list. The LLM cannot produce a hallucinated KC without
a source — if it does, the Pydantic constructor will raise, and the pipeline
will catch the error rather than propagating it.

### 4.3 Properties for Derived Data, Not Stored Fields

If a value can be computed from existing fields, make it a `@property`.
This follows DRY and keeps the serialized model minimal.

```python
class ObjectiveContext(BaseModel):
    primary_records: list[TextbookRecord]
    # ...

    @property
    def instructional_records(self) -> list[TextbookRecord]:
        """Primary records that teach something (not exercises)."""
        return [r for r in self.primary_records if r.is_instructional_content]

    @property
    def exercise_records(self) -> list[TextbookRecord]:
        """Primary records that are exercises (for assessment design)."""
        return [r for r in self.primary_records if r.is_assessment_material]
```

### 4.4 Enums Over Strings for Categorical Fields

Never pass a raw string where the set of valid values is known.
Enums prevent typos, enable IDE autocompletion, and make invalid states unrepresentable.

```python
# BAD — any string is accepted
class KC(BaseModel):
    kc_type: str  # "fact"? "Fact"? "FACT"? "factual"?

# GOOD — exactly four valid values
class KCType(str, Enum):
    FACT = "fact"
    CONCEPT = "concept"
    PROCEDURE = "procedure"
    PRINCIPLE = "principle"

class KC(BaseModel):
    kc_type: KCType  # Only valid enum values accepted
```

---

## 5. Services: Pure Python, No LLM

Services handle data retrieval, assembly, and algorithmic verification.
They are deterministic, testable, and fast.

### 5.1 The Context Assembler Pattern

The most important service in a DSPy pipeline is the one that builds
the constrained context for the LLM. This is where you enforce the
closed-world assumption.

```python
class ContextAssembler:
    """Builds the constrained input context for LLM modules.
    
    The LLM can ONLY see what this service provides.
    Everything outside the context does not exist for the LLM.
    """

    def __init__(self, topics: list[Topic], records: list[TextbookRecord]):
        self._topics = {t.topic_key: t for t in topics}
        self._records_by_subtopic = self._index_records(records)

    def assemble(self, objective: AtomicObjective, subtopic: Subtopic,
                 topic_key: str) -> ObjectiveContext:
        topic = self._topics[topic_key]
        prior = topic.subtopics_before(subtopic.subtopic_id)
        primary_records = self._records_by_subtopic.get(subtopic.subtopic_id, [])
        
        return ObjectiveContext(
            atomic_objective=objective,
            prior_subtopic_objectives=topic.prior_objectives(subtopic.subtopic_id),
            primary_records=primary_records,
            # ... other fields assembled from structured data
        )
```

### 5.2 The Verification Service Pattern

Verification checks run AFTER the LLM produces output and BEFORE it
flows downstream. Each check returns a list of violations. Checks are
independent and composable.

```python
class DecompositionVerifier:
    def verify_all(self, decomposition: KCDecomposition,
                   context: ObjectiveContext) -> list[Violation]:
        checks = [
            self.check_source_grounding,
            self.check_bloom_coverage,
            self.check_type_consistency,
            self.check_dag_acyclic,
        ]
        violations = []
        for check in checks:
            violations.extend(check(decomposition, context))
        return violations

    def check_source_grounding(self, decomposition, context) -> list[Violation]:
        """Every KC must reference a real textbook record."""
        valid_ids = {r.record_id for r in context.primary_records}
        violations = []
        for kc in decomposition.knowledge_components:
            for rid in kc.source_record_ids:
                if rid not in valid_ids:
                    violations.append(Violation(
                        check="source_grounding", severity="error",
                        kc_id=kc.kc_id,
                        message=f"Record '{rid}' does not exist."
                    ))
        return violations
```

---

## 6. The Pipeline: Composing Everything

### 6.1 The Pipeline Is Not a DSPy Module

The pipeline orchestrator should be a plain Python class, not a `dspy.Module`.
It composes DSPy Modules with Python services. Making it a `dspy.Module` would
confuse optimization (the optimizer would try to tune the orchestration logic,
which is deterministic and should not change).

```python
class LessonPipeline:
    """Orchestrates the full flow from subtopic to KC decomposition.
    
    DSPy modules handle LLM steps.
    Python services handle data assembly and verification.
    This class connects them in the correct order.
    """

    def __init__(self, topics, scheme, records):
        # Python services
        self._assembler = ContextAssembler(topics, scheme, records)
        self._verifier = DecompositionVerifier()
        
        # DSPy modules (these are the only things that call LLMs)
        self._atomizer = ObjectiveAtomizer()
        self._extractor = KCExtractor()

    def process(self, subtopic: Subtopic, topic_key: str) -> SubtopicResult:
        result = SubtopicResult(subtopic=subtopic)
        
        for perf_obj in subtopic.performance_objectives:
            # Step 0: Atomize (LLM)
            atomic_objs = self._atomizer(performance_objective=perf_obj, ...)
            
            for ao in atomic_objs:
                # Step 2a+2b: Assemble context (Python)
                context = self._assembler.assemble(ao, subtopic, topic_key)
                
                # Step 2c: Extract KCs (LLM)
                decomposition = self._extractor(context=context)
                
                # Verify: Check constraints (Python)
                violations = self._verifier.verify_all(decomposition, context)
                
                result.objective_results.append(
                    ObjectiveResult(ao, context, decomposition, violations)
                )
        
        return result
```

### 6.2 Result Objects Over Raw Returns

Never return raw LLM output from a pipeline. Wrap results in typed containers
that include validation status, violations, and provenance.

```python
@dataclass
class ObjectiveResult:
    atomic_objective: AtomicObjective
    context: ObjectiveContext
    decomposition: KCDecomposition
    violations: list[Violation] = field(default_factory=list)

    @property
    def is_valid(self) -> bool:
        return not any(v.severity == "error" for v in self.violations)

    @property
    def errors(self) -> list[Violation]:
        return [v for v in self.violations if v.severity == "error"]
```

This makes the caller's code clean and intent-driven:

```python
result = pipeline.process(subtopic, topic_key)

if result.is_valid:
    for obj_result in result.objective_results:
        kcs = obj_result.decomposition.topological_order()
        # proceed to content generation
else:
    for violation in result.all_violations:
        logger.error(f"[{violation.severity}] {violation.message}")
```

---

## 7. FastAPI: Serving the Pipeline

### 7.1 Pydantic Models Are Your API Schema

Because you already defined Pydantic models for the pipeline, they become
your FastAPI request/response schemas with zero extra work.

```python
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

app = FastAPI(title="Lesson Planner API")


class LessonRequest(BaseModel):
    subtopic_id: str
    topic_key: str


class ViolationResponse(BaseModel):
    check: str
    severity: str
    kc_id: str | None
    message: str


class KCResponse(BaseModel):
    kc_id: str
    name: str
    description: str
    kc_type: str
    bloom_level: str
    source_record_ids: list[str]
    prerequisite_kc_ids: list[str]
    is_prior_knowledge: bool


class DecompositionResponse(BaseModel):
    ao_id: str
    objective_text: str
    bloom_level: str
    knowledge_components: list[KCResponse]
    violations: list[ViolationResponse]
    is_valid: bool


class LessonResponse(BaseModel):
    subtopic_id: str
    subtopic_title: str
    decompositions: list[DecompositionResponse]
    is_valid: bool
```

### 7.2 Thin Endpoints, Fat Pipeline

The FastAPI endpoint should be a thin wrapper that calls the pipeline
and transforms the result into the response schema.
No business logic in the endpoint.

```python
@app.post("/api/v1/decompose", response_model=LessonResponse)
async def decompose_subtopic(request: LessonRequest):
    subtopic = find_subtopic(request.subtopic_id)
    if not subtopic:
        raise HTTPException(404, f"Subtopic '{request.subtopic_id}' not found")
    
    result = pipeline.process(subtopic, request.topic_key)
    
    return LessonResponse(
        subtopic_id=request.subtopic_id,
        subtopic_title=subtopic.title,
        decompositions=[
            DecompositionResponse(
                ao_id=r.atomic_objective.ao_id,
                objective_text=r.atomic_objective.text,
                bloom_level=r.atomic_objective.bloom_level.value,
                knowledge_components=[
                    KCResponse(**kc.model_dump()) for kc in r.decomposition.knowledge_components
                ],
                violations=[
                    ViolationResponse(**v.__dict__) for v in r.violations
                ],
                is_valid=r.is_valid,
            )
            for r in result.objective_results
        ],
        is_valid=result.is_valid,
    )
```

### 7.3 Dependency Injection for the Pipeline

Initialize the pipeline once at startup, not per request.
Use FastAPI's dependency system or module-level initialization.

```python
from contextlib import asynccontextmanager
from functools import lru_cache


@lru_cache
def get_pipeline() -> LessonPipeline:
    topics = load_topics("data/jss1_topics_enriched.json")
    scheme = load_scheme("data/jss1_scheme.json")
    records = load_records("data/packets/")
    return LessonPipeline(topics, scheme, records)


@asynccontextmanager
async def lifespan(app: FastAPI):
    get_pipeline()  # warm up on startup
    yield


app = FastAPI(lifespan=lifespan)


@app.post("/api/v1/decompose")
async def decompose_subtopic(request: LessonRequest):
    pipeline = get_pipeline()
    # ...
```

---

## 8. Package Structure

```
lesson_planner/
    __init__.py              # Exports LessonPipeline
    
    models/
        __init__.py          # Enums, shared types, BLOOM_VERB_MAP
        curriculum.py        # Topic, Subtopic, SchemeEntry
        textbook.py          # TextbookRecord, HeadingPath
        knowledge.py         # AtomicObjective, ObjectiveContext,
                             # KnowledgeComponent, KCDecomposition
    
    modules/                 # DSPy modules — the ONLY things that call LLMs
        __init__.py
        atomize_objective.py # Step 0: dspy.Predict
        extract_kcs.py       # Step 2c: dspy.ChainOfThought
        generate_content.py  # Step 4: (future)
    
    services/                # Pure Python — NO LLM calls
        __init__.py
        context_assembler.py # Step 2a+2b: builds constrained context
        verification.py      # Constraint checking after LLM output
    
    pipeline/
        __init__.py
        lesson_pipeline.py   # Orchestrates modules + services
    
    api/                     # FastAPI serving layer
        __init__.py
        app.py               # FastAPI app, endpoints
        schemas.py           # Request/response models (may reuse domain models)
```

The naming convention communicates the architecture:
- `models/` — data structures (no behavior beyond validation)
- `modules/` — LLM calls (the expensive, non-deterministic parts)
- `services/` — pure functions and classes (cheap, deterministic)
- `pipeline/` — composition (connects modules and services)
- `api/` — serving (thin HTTP wrapper)

---

## 9. Code Smells to Avoid

### 9.1 The God Signature

A Signature with too many output fields is trying to do too much in one LLM call.

```python
# SMELL — 10 output fields, the LLM will get some wrong
class DoEverything(dspy.Signature):
    text: str = dspy.InputField()
    summary: str = dspy.OutputField()
    entities: list[str] = dspy.OutputField()
    sentiment: str = dspy.OutputField()
    categories: list[str] = dspy.OutputField()
    key_phrases: list[str] = dspy.OutputField()
    language: str = dspy.OutputField()
    word_count: int = dspy.OutputField()
    reading_level: str = dspy.OutputField()
    toxicity_score: float = dspy.OutputField()
    translation: str = dspy.OutputField()
```

Split into focused Signatures. Each should have 2-5 output fields.

### 9.2 The Leaky Module

A Module whose `forward` method returns raw LLM output instead of domain objects.

```python
# SMELL — caller must know the internal structure of the LLM response
class Extractor(dspy.Module):
    def forward(self, text):
        return self.predict(text=text)  # raw dspy.Prediction

# CLEAN — caller receives a typed domain object
class Extractor(dspy.Module):
    def forward(self, text: str) -> list[Entity]:
        result = self.predict(text=text)
        return [Entity(name=n, type=t)
                for n, t in zip(result.names, result.types)]
```

### 9.3 The Validation Afterthought

Checking constraints long after the LLM output was produced, mixed into unrelated code.

```python
# SMELL — validation scattered across calling code
result = extractor(context=ctx)
# ... 50 lines later ...
for kc in result.knowledge_components:
    if not kc.source_record_ids:
        print("WARNING: no sources")  # easily ignored

# CLEAN — validation is a dedicated step with typed results
violations = verifier.verify_all(decomposition, context)
if any(v.severity == "error" for v in violations):
    raise DecompositionInvalid(violations)
```

### 9.4 The String-Typed Enum

Using raw strings where a closed set of values is known.

```python
# SMELL
bloom_level: str  # "apply"? "Apply"? "APPLICATION"?

# CLEAN
bloom_level: BloomLevel  # exactly six valid values
```

### 9.5 The Prompt Smuggler

Embedding prompt engineering in the `forward` method instead of the Signature.

```python
# SMELL — prompt logic in forward, invisible to DSPy optimizer
def forward(self, text):
    enhanced_text = f"You are an expert educator. Please carefully: {text}"
    return self.predict(text=enhanced_text)

# CLEAN — all instruction goes in the Signature docstring and field descs
class EducatorSignature(dspy.Signature):
    """You are an expert educator analyzing curriculum content.
    Carefully extract the knowledge components."""
    text: str = dspy.InputField()
    # ...
```

The Signature docstring is where DSPy optimizers can improve your prompts.
If you hide instructions in `forward`, the optimizer cannot reach them.

---

## 10. Testing Strategy

### 10.1 Test Models Without LLMs

Pydantic models should have comprehensive unit tests that never touch an LLM.

```python
def test_kc_decomposition_rejects_bad_prereqs():
    with pytest.raises(ValueError, match="does not exist"):
        KCDecomposition(
            ao_id="ao-01",
            knowledge_components=[
                KnowledgeComponent(
                    kc_id="kc-01", name="test", description="test",
                    kc_type=KCType.FACT, bloom_level=BloomLevel.REMEMBER,
                    source_record_ids=["rec-01"],
                    prerequisite_kc_ids=["kc-99"],  # does not exist
                ),
            ],
        )

def test_topological_sort_respects_prerequisites():
    decomp = KCDecomposition(
        ao_id="ao-01",
        knowledge_components=[
            KnowledgeComponent(kc_id="kc-02", ..., prerequisite_kc_ids=["kc-01"]),
            KnowledgeComponent(kc_id="kc-01", ..., prerequisite_kc_ids=[]),
        ],
    )
    order = [kc.kc_id for kc in decomp.topological_order()]
    assert order == ["kc-01", "kc-02"]
```

### 10.2 Test Services Without LLMs

Context assembly and verification are pure functions. Test them with fixtures.

```python
def test_context_assembler_excludes_exercise_records_from_context():
    assembler = ContextAssembler(topics, scheme, records)
    context = assembler.assemble(ao, subtopic, topic_key)
    
    for record in context.context_records:
        assert record.record_type in (RecordType.DEFINITION, RecordType.EXPOSITION)

def test_verifier_catches_fabricated_record_id():
    violations = verifier.check_source_ids_exist(decomposition, context)
    assert any("FAKE-ID" in v.message for v in violations)
```

### 10.3 Test DSPy Modules with Small Assertion Sets

For LLM-calling modules, use DSPy's built-in evaluation patterns.
Test structural properties of the output, not exact content.

```python
def test_kc_extractor_produces_at_least_one_kc():
    result = extractor(context=test_context)
    assert len(result.knowledge_components) >= 1

def test_kc_extractor_sources_are_valid():
    result = extractor(context=test_context)
    valid_ids = {r.record_id for r in test_context.primary_records}
    for kc in result.knowledge_components:
        for rid in kc.source_record_ids:
            assert rid in valid_ids, f"Fabricated record: {rid}"

def test_kc_extractor_has_target_bloom_coverage():
    result = extractor(context=test_context)
    bloom_levels = {kc.bloom_level for kc in result.knowledge_components
                    if not kc.is_prior_knowledge}
    assert test_context.atomic_objective.bloom_level in bloom_levels
```

---

## Summary: The Decision Framework

When adding a new step to your pipeline, ask these questions in order:

1. **Can this be a Pydantic model?** If you are defining a data structure, make it a model with validators.
2. **Can this be a Python function?** If the logic is deterministic (sorting, filtering, lookups, constraint checks), write a service.
3. **Does this need an LLM?** If yes, is the reasoning shallow (`Predict`) or does internal consistency require explicit thought (`ChainOfThought`)?
4. **Does the LLM need tools?** If yes, use `ReAct`. If no, do not.
5. **Is the input too large for context?** If yes, use `RLM`. If no, do not.

The result is a system where the LLM touches as little as possible,
every LLM output is validated before use, and the pipeline reads
like a story from input to output.