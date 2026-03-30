from __future__ import annotations

import re
from copy import deepcopy
from typing import Any


def clean_latex(text: str) -> str:
    if not text:
        return text

    array_env_pattern = re.compile(
        r"\\begin\{(array|matrix|pmatrix|bmatrix|Bmatrix|vmatrix|Vmatrix|aligned|cases)\}.*?\\end\{\1\}",
        flags=re.DOTALL,
    )

    def repair_array_environment(match: re.Match[str]) -> str:
        environment = match.group(0)
        environment = re.sub(r"(?<!\\)\\(?!\\)\s*(?=\\hline)", r"\\\\ ", environment)
        environment = re.sub(
            r"(?<!\\)\\(?!\\)\s*(?=\\end\{(?:array|matrix|pmatrix|bmatrix|Bmatrix|vmatrix|Vmatrix|aligned|cases)\})",
            r"\\\\ ",
            environment,
        )
        return environment

    text = text.replace(r"\n", "\n")
    text = re.sub(r"\\\\(?=[A-Za-z()[\]])", r"\\", text)
    text = text.replace(r"\[", "$$")
    text = text.replace(r"\]", "$$")
    text = text.replace(r"\(", "$")
    text = text.replace(r"\)", "$")
    text = array_env_pattern.sub(repair_array_environment, text)
    text = re.sub(
        r"\$\$\s*(\\begin\{(?:array|matrix|pmatrix|bmatrix|Bmatrix|vmatrix|Vmatrix|aligned|cases)\}.*?\\end\{(?:array|matrix|pmatrix|bmatrix|Bmatrix|vmatrix|Vmatrix|aligned|cases)\})\s*\$\$",
        lambda match: match.group(1).strip(),
        text,
        flags=re.DOTALL,
    )
    text = re.sub(
        r"(\\begin\{(?:array|matrix|pmatrix|bmatrix|Bmatrix|vmatrix|Vmatrix|aligned|cases)\}.*?\\end\{(?:array|matrix|pmatrix|bmatrix|Bmatrix|vmatrix|Vmatrix|aligned|cases)\})",
        lambda match: f"\n$$\n{match.group(1).strip()}\n$$\n",
        text,
        flags=re.DOTALL,
    )
    text = re.sub(r"\n{3,}(?=\$\$)", "\n\n", text)
    return text


def collect_grounded_image_assets(evidence_bundle: list[dict[str, Any]]) -> list[dict[str, str]]:
    grounded_assets: list[dict[str, str]] = []
    seen: set[tuple[str, str]] = set()

    for record in evidence_bundle:
        record_id = str(record.get("section_ref") or "").strip()
        source_html_path = str(record.get("source_html_path") or "").strip()
        source_anchor_id = str(record.get("source_anchor_id") or "").strip()
        for asset in record.get("asset_refs") or []:
            if not isinstance(asset, dict):
                continue
            if str(asset.get("asset_type") or "").strip() != "image":
                continue
            src = str(asset.get("src") or "").strip()
            if not src or not record_id:
                continue
            key = (record_id, src)
            if key in seen:
                continue
            seen.add(key)
            grounded_assets.append(
                {
                    "url": src,
                    "source_record_id": record_id,
                    "source_html_path": source_html_path,
                    "source_anchor_id": source_anchor_id,
                }
            )

    return grounded_assets


def normalize_content_block(
    block: dict[str, Any],
    *,
    grounded_images: list[dict[str, str]] | None,
) -> dict[str, Any] | None:
    block_type = str(block.get("type") or "").strip()

    if block_type == "explanation":
        if isinstance(block.get("content"), str):
            block["content"] = clean_latex(block["content"])
        return block

    if block_type == "worked_example":
        if isinstance(block.get("problem"), str):
            block["problem"] = clean_latex(block["problem"])
        if isinstance(block.get("final_answer"), str):
            block["final_answer"] = clean_latex(block["final_answer"])
        if isinstance(block.get("steps"), list):
            for step in block["steps"]:
                if isinstance(step, dict) and isinstance(step.get("content"), str):
                    step["content"] = clean_latex(step["content"])
        return block

    if block_type == "practice":
        if isinstance(block.get("question"), str):
            block["question"] = clean_latex(block["question"])
        if isinstance(block.get("answer"), str):
            block["answer"] = clean_latex(block["answer"])
        if isinstance(block.get("hints"), list):
            block["hints"] = [
                clean_latex(hint) if isinstance(hint, str) else hint
                for hint in block["hints"]
            ]
        return block

    if block_type == "visual":
        if isinstance(block.get("caption"), str):
            block["caption"] = clean_latex(block["caption"])
        variant = str(block.get("variant") or "").strip()
        if variant != "image":
            return block
        if grounded_images is None:
            return block
        current_url = str(block.get("url") or "").strip()
        matched_asset = next(
            (asset for asset in grounded_images if asset["url"] == current_url),
            None,
        )
        if matched_asset is None and grounded_images:
            matched_asset = grounded_images[0]
        if matched_asset is None:
            return None
        block["url"] = matched_asset["url"]
        block["source_record_id"] = matched_asset["source_record_id"]
        block["source_html_path"] = matched_asset["source_html_path"] or None
        block["source_anchor_id"] = matched_asset["source_anchor_id"] or None
        return block

    return block


def normalize_step_content(
    step: dict[str, Any],
    *,
    grounded_images: list[dict[str, str]] | None,
) -> dict[str, Any]:
    if isinstance(step.get("content"), str):
        step["content"] = clean_latex(step["content"])

    blocks = step.get("blocks")
    if not isinstance(blocks, list):
        return step

    normalized_blocks: list[dict[str, Any]] = []
    for block in blocks:
        if not isinstance(block, dict):
            continue
        normalized = normalize_content_block(block, grounded_images=grounded_images)
        if normalized is not None:
            normalized_blocks.append(normalized)
    step["blocks"] = normalized_blocks

    step_kind = str(step.get("step_kind") or "").strip()
    if step_kind == "core":
        block_types = {
            str(block.get("type") or "").strip()
            for block in normalized_blocks
            if isinstance(block, dict)
        }
        if "worked_example" in block_types:
            step["instructional_type"] = "explain_example_practice"
        elif "practice" in block_types:
            step["instructional_type"] = "explain_practice"
        else:
            step["instructional_type"] = "explain_only"
    elif step_kind == "evaluation":
        step["instructional_type"] = "check"
    elif step_kind == "intro":
        step["instructional_type"] = None

    return step


def normalize_session_plan_payload(session_plan: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(session_plan, dict):
        return session_plan

    normalized = deepcopy(session_plan)

    steps = normalized.get("steps")
    if isinstance(steps, list):
        normalized["steps"] = [
            normalize_step_content(step, grounded_images=None)
            if isinstance(step, dict)
            else step
            for step in steps
        ]

    return normalized
