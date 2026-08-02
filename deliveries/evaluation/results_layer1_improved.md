# Detection evaluation report - layer1_improved

Dataset: `tests/fixtures/evaluation/eval_dataset.jsonl` (69 samples, 195 gold entities)
Mode: `layer1`, score_threshold=0.4

## Overall

| Metric set | Precision | Recall | F1 | TP | FP | FN |
|---|---|---|---|---|---|---|
| Strict (span + type) | 0.964 | 0.949 | 0.956 | 185 | 7 | 10 |
| Detection-only (span) | 0.964 | 0.964 | 0.964 | 188 | 7 | 7 |

## Per language (strict)

| Language | Precision | Recall | F1 | TP | FP | FN |
|---|---|---|---|---|---|---|
| en | 0.969 | 0.922 | 0.945 | 94 | 3 | 8 |
| zh | 0.958 | 0.978 | 0.968 | 91 | 4 | 2 |

## Per category (strict)

| Category | Precision | Recall | F1 | TP | FP | FN |
|---|---|---|---|---|---|---|
| API_CREDENTIAL | 1.000 | 1.000 | 1.000 | 9 | 0 | 0 |
| CN_ID_NUMBER | 1.000 | 1.000 | 1.000 | 6 | 0 | 0 |
| CREDIT_CARD | 1.000 | 1.000 | 1.000 | 9 | 0 | 0 |
| EMAIL_ADDRESS | 1.000 | 1.000 | 1.000 | 27 | 0 | 0 |
| IBAN_CODE | 1.000 | 1.000 | 1.000 | 6 | 0 | 0 |
| IP_ADDRESS | 1.000 | 1.000 | 1.000 | 24 | 0 | 0 |
| LOCATION | 1.000 | 0.667 | 0.800 | 14 | 0 | 7 |
| PERSON | 0.895 | 0.944 | 0.919 | 51 | 6 | 3 |
| PHONE_NUMBER | 1.000 | 1.000 | 1.000 | 27 | 0 | 0 |
| URL | 1.000 | 1.000 | 1.000 | 12 | 0 | 0 |

## Latency

mean 31 ms, p50 7 ms, p95 13 ms (n=69, first call includes model warm-up)

Samples with at least one strict error: 15 (en-007, en-009, en-021, en-022, en-023, en-024, en-026, en-030, en-032, en-033, zh-004, zh-010, zh-011, zh-029, zh-031)
