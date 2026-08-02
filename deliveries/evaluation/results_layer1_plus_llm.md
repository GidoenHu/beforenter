# Detection evaluation report - layer1_plus_llm

Dataset: `tests/fixtures/evaluation/eval_dataset.jsonl` (69 samples, 195 gold entities)
Mode: `api`, use_llm=True, score_threshold=0.4

## Overall

| Metric set | Precision | Recall | F1 | TP | FP | FN |
|---|---|---|---|---|---|---|
| Strict (span + type) | 0.942 | 0.918 | 0.930 | 179 | 11 | 16 |
| Detection-only (span) | 0.945 | 0.964 | 0.954 | 188 | 11 | 7 |

## Per language (strict)

| Language | Precision | Recall | F1 | TP | FP | FN |
|---|---|---|---|---|---|---|
| en | 0.959 | 0.922 | 0.940 | 94 | 4 | 8 |
| zh | 0.924 | 0.914 | 0.919 | 85 | 7 | 8 |

## Per category (strict)

| Category | Precision | Recall | F1 | TP | FP | FN |
|---|---|---|---|---|---|---|
| API_CREDENTIAL | 1.000 | 1.000 | 1.000 | 9 | 0 | 0 |
| CN_ID_NUMBER | 1.000 | 0.500 | 0.667 | 3 | 0 | 3 |
| CREDIT_CARD | 1.000 | 0.778 | 0.875 | 7 | 0 | 2 |
| DATE | 0.000 | 0.000 | 0.000 | 0 | 1 | 0 |
| DURATION | 0.000 | 0.000 | 0.000 | 0 | 3 | 0 |
| EMAIL_ADDRESS | 1.000 | 1.000 | 1.000 | 27 | 0 | 0 |
| IBAN_CODE | 1.000 | 1.000 | 1.000 | 6 | 0 | 0 |
| IP_ADDRESS | 1.000 | 0.958 | 0.979 | 23 | 0 | 1 |
| LOCATION | 1.000 | 0.667 | 0.800 | 14 | 0 | 7 |
| PERSON | 0.895 | 0.944 | 0.919 | 51 | 6 | 3 |
| PHONE_NUMBER | 1.000 | 1.000 | 1.000 | 27 | 0 | 0 |
| URL | 1.000 | 1.000 | 1.000 | 12 | 0 | 0 |

## Latency

mean 17115 ms, p50 17076 ms, p95 27897 ms (n=69, first call includes model warm-up)

Samples with at least one strict error: 24 (en-007, en-009, en-021, en-022, en-023, en-024, en-026, en-030, en-032, en-033, zh-004, zh-005, zh-006, zh-007, zh-008, zh-009, zh-010, zh-011, zh-016, zh-017...)
