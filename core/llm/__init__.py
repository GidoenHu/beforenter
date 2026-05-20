"""LLM prompt loading and OpenAI-compatible chat client (see ``client`` submodule)."""

from .prompt_loader import LLMPrompts, load_llm_prompts

__all__ = ["LLMPrompts", "load_llm_prompts"]
