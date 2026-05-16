"""
LLM client for semantic sensitivity detection (Layer 2) and expression optimization (Layer 3).
Uses OpenAI-compatible API format (works with Ollama, vLLM, any compatible endpoint).
"""

import json
import httpx

from .config import LLMConfig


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
