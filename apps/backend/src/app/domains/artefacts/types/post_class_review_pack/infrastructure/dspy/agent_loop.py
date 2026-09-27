"""Invoke asynchronous and synchronous DSPy agent loops through one seam."""

import asyncio

import dspy


async def run_agent_loop(
    agent: dspy.Module,
    lm: dspy.BaseLM,
    inputs: dict,
) -> dspy.Prediction:
    """Await an agent loop, threading DSPy's synchronous-only implementations."""
    with dspy.settings.context(lm=lm):
        if hasattr(agent, "aforward"):
            return await agent.acall(**inputs)
        return await asyncio.to_thread(agent, **inputs)
