# Detection evaluation report - layer1_plus_llm

Dataset: `tests/fixtures/evaluation/eval_dataset.jsonl` (69 samples, 195 gold entities)
Mode: `api`, use_llm=True, score_threshold=0.4

## Overall

| Metric set | Precision | Recall | F1 | TP | FP | FN |
|---|---|---|---|---|---|---|
| Strict (span + type) | 0.980 | 0.738 | 0.842 | 144 | 3 | 51 |
| Detection-only (span) | 0.981 | 0.785 | 0.872 | 153 | 3 | 42 |

## Per language (strict)

| Language | Precision | Recall | F1 | TP | FP | FN |
|---|---|---|---|---|---|---|
| en | 0.986 | 0.706 | 0.823 | 72 | 1 | 30 |
| zh | 0.973 | 0.774 | 0.862 | 72 | 2 | 21 |

## Per category (strict)

| Category | Precision | Recall | F1 | TP | FP | FN |
|---|---|---|---|---|---|---|
| API_CREDENTIAL | 1.000 | 0.333 | 0.500 | 3 | 0 | 6 |
| CN_ID_NUMBER | 1.000 | 0.167 | 0.286 | 1 | 0 | 5 |
| CREDIT_CARD | 1.000 | 0.778 | 0.875 | 7 | 0 | 2 |
| DATE | 0.000 | 0.000 | 0.000 | 0 | 1 | 0 |
| EMAIL_ADDRESS | 1.000 | 0.556 | 0.714 | 15 | 0 | 12 |
| IBAN_CODE | 1.000 | 0.500 | 0.667 | 3 | 0 | 3 |
| IP_ADDRESS | 1.000 | 0.792 | 0.884 | 19 | 0 | 5 |
| LOCATION | 1.000 | 0.667 | 0.800 | 14 | 0 | 7 |
| PERSON | 0.962 | 0.944 | 0.953 | 51 | 2 | 3 |
| PHONE_NUMBER | 1.000 | 0.889 | 0.941 | 24 | 0 | 3 |
| URL | 1.000 | 0.583 | 0.737 | 7 | 0 | 5 |

## Latency

mean 16005 ms, p50 15492 ms, p95 25625 ms (n=69, first call includes model warm-up)

Samples with at least one strict error: 44 (en-001, en-002, en-003, en-005, en-007, en-009, en-010, en-011, en-012, en-013, en-014, en-015, en-017, en-018, en-021, en-022, en-023, en-024, en-026, en-028...)
