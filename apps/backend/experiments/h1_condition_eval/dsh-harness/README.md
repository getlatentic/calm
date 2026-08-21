# Running generation through the DeepSeek Harness

An agent harness as a generator arm: the model is given a workspace and tools
rather than a single structured call. Kept here, in this repository, and loaded
into the **stock** runtime — nothing is forked, compiled, or vendored.

```
apps/backend/experiments/h1_condition_eval/dsh-harness/
├── adapters/
│   ├── bedrock-mantle.mjs   the adapter (plain JS, never built)
│   ├── package.json         its two dependencies, pinned to the runtime version
│   └── node_modules/        gitignored
├── mantle.cordis.yml        our composition; names the adapter by path
└── README.md
```

The SDK is a declared dependency, in its own group so it stays out of the API
and worker closure:

```sh
uv add --group harness deepseek-harness-sdk
```

## Why an adapter at all

`dsh-llm-deepseek`, the shipped adapter, cannot talk to Bedrock mantle. Its SSE
parser requires a literal `data: [DONE]` and raises `STREAM_CLOSED` without one.
That is deliberate, not a bug: without a terminal sentinel a connection dropped
mid-response is indistinguishable from a complete one.

Mantle never sends it. Verified on the wire — the last event carries
`finish_reason` and the socket closes:

```
data: {"choices":[{"delta":{},"finish_reason":"stop",...}],...}
<EOF>
```

So `bedrock-mantle.mjs` uses `finish_reason` as the end-of-stream marker and
**keeps the truncation check** in the weaker form the transport allows: EOF
having seen no `finish_reason` is still an error. A silently truncated
generation would score as a bad pack rather than a failed run, which is the
failure mode this study can least afford.

## Why it lives here and not in the harness repo

Three properties of the shipped runtime were tested against the pip-installed
binary before this was written, because the answer decides the whole shape:

| question | answer |
| --- | --- |
| Will the packaged exe mount a plugin named by absolute path in `cordis.yml`? | **yes** |
| Can such a plugin import the harness's own modules? | **no** — the closure is sealed, Node built-ins only |
| Can it register using its OWN copy of `@deepseek-ai/dsh-llm`? | **yes** — `registerAdapter` duck-types |

The third is what makes this work. `@deepseek-ai/dsh-llm` is published at the
exact version the bundled runtime uses, so `adapters/` installs its own copy and
registers against the runtime's `ctx.llm` without a rebuild.

**Keep those two versions equal.** If `deepseek-harness-runtime-bin` moves, move
`@deepseek-ai/dsh-llm` in `adapters/package.json` with it:

```sh
uv run python -c "import importlib.metadata as m; print(m.version('deepseek-harness-runtime-bin'))"
node -p "require('./adapters/node_modules/@deepseek-ai/dsh-llm/package.json').version"
```

The alternative — forking the adapter into the harness source and rebuilding the
runtime — was tried and rejected. It produces a compiled binary per target
platform (macOS arm64 for development, Linux x64 for the VPS), rebuilt on every
harness upgrade, version-locked to a release candidate. This route deploys as
plain files.

`repos/deepseek-harness` is a read-only clone for consulting the reference
implementation and the `StreamChunk` contract. It is gitignored and nothing here
depends on it.

## Running it

The composition takes the adapter path and endpoint from the environment, so it
does not care where the repository is checked out:

```python
os.environ["DSH_ADAPTER_PATH"] = str(HERE / "adapters" / "bedrock-mantle.mjs")
os.environ["BEDROCK_MANTLE_BASE_URL"] = conn["api_base"]
os.environ["BEDROCK_MANTLE_API_KEY"] = conn["api_key"]

with DeepSeekHarness(
    provider="bedrock-mantle",
    model="openai.gpt-oss-120b",
    cwd=str(workspace),
    session_root=str(sessions),
    cordis=str(HERE / "mantle.cordis.yml"),
) as harness:
    result = harness.run(task, session_id=...)
```

`conn` comes from `app.infra.dspy_lm.custom_endpoint("generator")`, so the
harness and the DSPy path resolve the same endpoint from the same declaration
and cannot drift.

DeepSeek's own platform needs no adapter — `provider="deepseek-official"`,
`base_url="https://api.deepseek.com/v1"` works with the shipped composition,
because that endpoint does send `[DONE]`.

## What this is for, and what it is not

It is a **generator arm**: a candidate answer to "does a stronger harness use
the lesson plan better?" (issue #180). Holding the model fixed at
`openai.gpt-oss-120b` is the point — the existing `clean-six` generation used
that model, so a harness comparison against it changes one variable rather than
two. That is the only reason this adapter exists; DeepSeek's platform would
otherwise have done.

It is **not** a fix for the treatment definition. A harness executes C1; it does
not define it. Where C1 hands a unit an objective, a position and a list of
assessment questions, no harness recovers teaching that the plan never recorded.

## Output shape, and a caveat for any comparison

DSPy returns a typed `DraftSection` per unit. This harness writes a markdown
file. Comparing them means either parsing that markdown back into sections or
accepting two different output shapes — and the difference could itself explain
a rating gap, independently of harness quality. Control for it before reading
any comparison as a harness result.
