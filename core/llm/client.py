"""
LLM client for semantic sensitivity detection (Layer 2) and expression optimization (Layer 3).
Uses OpenAI-compatible API format (works with Ollama, vLLM, any compatible endpoint).
"""

import json

import httpx

from ..config import LLMConfig
from ..detection.layer1_type_refine import apply_layer1_type_refine_rows
from ..types import DetectedEntity
from .prompt_loader import LLMPrompts


class LLMClient:
    def __init__(self, config: LLMConfig, prompts: LLMPrompts):
        self.config = config
        self.prompts = prompts
        self.headers = {"Content-Type": "application/json"}
        if config.api_key:
            self.headers["Authorization"] = f"Bearer {config.api_key}"

    def _chat(self, messages: list[dict], temperature: float = 0.1) -> str:
        """Send a chat completion request."""
        url = f"{self.config.base_url}/chat/completions"
        payload = {
            "model": self.config.model,
            "messages": messages,
            "temperature": temperature,
        }
        resp = httpx.post(
            url,
            json=payload,
            headers=self.headers,
            timeout=self.config.timeout,
        )
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"]

    def detect_semantic_sensitivity(
        self,
        text: str,
        dimensions: list[str],
    ) -> list[dict]:
        """
        Layer 2: Ask LLM to identify semantically sensitive segments
        that rule-based detection would miss.

        Returns list of:
            {"text": "...", "category": "SEMANTIC_SENSITIVE", "reason": "...", "start": N, "end": N}
        """
        dimensions_str = "\n".join(f"- {d}" for d in dimensions)
        system_prompt, user_prompt, temp = self.prompts.format_layer2_semantic(
            dimensions_block=dimensions_str,
            text=text,
        )

        response = self._chat(
            [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=temp,
        )

        try:
            # Try to parse JSON from response (LLM might wrap in markdown code block)
            cleaned = response.strip()
            if cleaned.startswith("```"):
                cleaned = cleaned.split("\n", 1)[1].rsplit("```", 1)[0]
            items = json.loads(cleaned)
        except (json.JSONDecodeError, IndexError):
            return []

        # Find positions in original text
        results = []
        for item in items:
            if not isinstance(item, dict) or "text" not in item:
                continue
            fragment = item["text"]
            start = text.find(fragment)
            if start == -1:
                continue
            results.append({
                "text": fragment,
                "category": "SEMANTIC_SENSITIVE",
                "reason": item.get("reason", ""),
                "dimension": item.get("dimension", ""),
                "start": start,
                "end": start + len(fragment),
            })

        return results

    def refine_layer1_entity_types(
        self,
        text: str,
        entities: list[DetectedEntity],
        allow_drop: bool = True,
    ) -> list[DetectedEntity]:
        """
        Layer 1.5: LLM reconciles Presidio/spaCy entity_type with document semantics
        (northstar §7 path A). Does not move spans; may relabel or drop false positives.
        """
        if not entities:
            return []

        payload = [
            {
                "id": i,
                "start": e.start,
                "end": e.end,
                "text": e.text,
                "layer1_type": e.category,
            }
            for i, e in enumerate(entities)
        ]
        system_prompt, user_prompt, temp = self.prompts.format_layer1_type_refinement(
            text=text,
            entities_json=json.dumps(payload, ensure_ascii=False),
        )

        try:
            response = self._chat(
                [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=temp,
            )
            cleaned = response.strip()
            if cleaned.startswith("```"):
                cleaned = cleaned.split("\n", 1)[1].rsplit("```", 1)[0]
            rows = json.loads(cleaned)
        except (json.JSONDecodeError, IndexError, httpx.HTTPError):
            return list(entities)

        return apply_layer1_type_refine_rows(entities, rows, allow_drop=allow_drop)

    def optimize_expression(
        self,
        text: str,
        modes: list[str],
        context: str = "",
    ) -> str:
        """
        Layer 3: Optimize expression before sending to target AI.

        Modes: clarity, concise, professional
        """
        labels = self.prompts.optimize_mode_labels
        instructions = "\n".join(
            f"- {labels[m]}" for m in modes if m in labels
        )

        system_prompt, user_content, temp = self.prompts.format_optimize(
            mode_instructions=instructions,
            text=text,
            context=context,
        )

        return self._chat([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ], temperature=temp)
