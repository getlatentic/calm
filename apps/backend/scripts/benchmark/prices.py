"""What a million tokens of each kind costs, in US dollars, for the models the engine runs on.

OpenCode counts a call's tokens in five kinds: fresh input, cached input read, cached input
written, output, and reasoning. Reasoning is billed as output.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Price:
    input: float
    cache_read: float
    cache_write: float
    output: float
    #: Where the numbers were read, and when.
    source: str


PRICES: dict[str, Price] = {
    "openai/global.amazon.ergo-1.0": Price(
        1.00, 0.03, 1.25, 3.00, "AWS Bedrock pricing page, us-east-1, read 2026-12-10"
    ),
    "openai/openai.gpt-oss-120b": Price(
        0.15, 0.15, 0.15, 0.60, "AWS Bedrock pricing page, read 2026-11-23; no cache price listed"
    ),
    "openai/deepseek-v4-flash": Price(
        0.15, 0.003, 0.15, 0.60, "api-docs.deepseek.com/quick_start/pricing, off-peak, 2026-11-23"
    ),
}

PER_TOKEN = 1_000_000
