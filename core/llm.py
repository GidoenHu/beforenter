"""
LLM client for semantic sensitivity detection (Layer 2) and expression optimization (Layer 3).
Uses OpenAI-compatible API format (works with Ollama, vLLM, any compatible endpoint).
"""

import json
import re
import httpx

from .config import LLMConfig
from .detector import DetectedEntity

_TYPE_TOKEN_RE = re.compile(r"^[A-Z][A-Z0-9_]{0,63}$")


class LLMClient:
    def __init__(self, config: LLMConfig):
        self.config = config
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
        system_prompt = (
            "你是一个数据安全分析助手。你的任务是识别文本中在以下维度可能敏感的内容片段。"
            "这些片段可能不是标准的 PII 格式（邮箱、电话等已被其他系统处理），"
            "而是语义层面的敏感信息。\n\n"
            f"敏感维度：\n{dimensions_str}\n\n"
            "要求：\n"
            "1. 只标注真正敏感的片段，不要过度标注\n"
            "2. 返回 JSON 数组，每项包含 text（原文片段）、reason（简短理由）、dimension（属于哪个维度）\n"
            "3. 如果没有发现语义敏感内容，返回空数组 []\n"
            "4. 只返回 JSON，不要其他文字"
        )

        user_prompt = f"请分析以下文本中的语义敏感信息：\n\n{text}"

        response = self._chat([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ])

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
        system_prompt = (
            "你是文本实体类型校正助手。上游 Layer1 已给出片段的精确起止位置与机器分类，"
            "但类型在全文语境下可能错误（例如短信验证码被标成 DATE、小说虚构人名被标成 PERSON）。\n\n"
            "任务：对每个片段给出 keep（保留原类型）、relabel（改用更贴切类型）或 drop（语义上非敏感、应移除该项）。\n"
            "规则：\n"
            "1. 不得改变 start/end，不得新增片段。\n"
            "2. final_type 必须为大写蛇形标识，如 DATE、PHONE_NUMBER、VERIFICATION_CODE、PERSON、LOCATION、"
            "IP_ADDRESS、EMAIL_ADDRESS、CREDIT_CARD、CRYPTO、NRP、URL 等；relabel/keep 时填写。\n"
            "3. 返回 JSON 数组；每项含 id（整数，对应输入）、action（keep|relabel|drop）、"
            "final_type（drop 时可省略）、reason（简短）。\n"
            "4. 每个输入 id 恰好输出一条；若不确定则 keep。\n"
            "5. 只返回 JSON，不要其他文字。"
        )
        user_prompt = (
            "下列为全文（用于语境）：\n<<<TEXT\n"
            f"{text}\nTEXT>>>\n\n"
            "下列为待校正的 Layer1 实体 JSON：\n"
            f"{json.dumps(payload, ensure_ascii=False)}"
        )

        try:
            response = self._chat(
                [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.0,
            )
            cleaned = response.strip()
            if cleaned.startswith("```"):
                cleaned = cleaned.split("\n", 1)[1].rsplit("```", 1)[0]
            rows = json.loads(cleaned)
        except (json.JSONDecodeError, IndexError, httpx.HTTPError):
            return list(entities)

        if not isinstance(rows, list):
            return list(entities)

        by_id: dict[int, dict] = {}
        for row in rows:
            if not isinstance(row, dict) or "id" not in row:
                continue
            try:
                rid = int(row["id"])
            except (TypeError, ValueError):
                continue
            by_id[rid] = row

        out: list[DetectedEntity] = []
        for i, e in enumerate(entities):
            row = by_id.get(i)
            if row is None:
                out.append(e)
                continue
            action = str(row.get("action", "keep")).lower().strip()
            if action == "drop":
                continue
            cat = e.category
            if action == "relabel":
                ft = str(row.get("final_type", "")).strip()
                if _TYPE_TOKEN_RE.fullmatch(ft):
                    cat = ft
            reason = str(row.get("reason", "")).strip()
            out.append(
                DetectedEntity(
                    text=e.text,
                    category=cat,
                    start=e.start,
                    end=e.end,
                    score=e.score,
                    reason=reason,
                )
            )
        return out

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
        mode_instructions = {
            "clarity": "使表达更清晰准确，消除歧义",
            "concise": "去除不必要的废话和冗余，保留核心信息",
            "professional": "使用更专业的措辞和结构",
        }

        instructions = "\n".join(
            f"- {mode_instructions[m]}" for m in modes if m in mode_instructions
        )

        system_prompt = (
            "你是一个表达优化助手。用户即将把一段内容发送给 AI 助手。"
            "请按以下要求优化这段内容，使其作为 prompt 更高效：\n\n"
            f"{instructions}\n\n"
            "要求：\n"
            "1. 保持原始意图不变\n"
            "2. 不要添加用户没表达的信息\n"
            "3. 直接输出优化后的文本，不要解释你做了什么"
        )

        user_content = text
        if context:
            user_content = f"[对话上下文]\n{context}\n\n[用户即将发送的内容]\n{text}"

        return self._chat([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ], temperature=0.3)
