# Detection evaluation report - layer1_baseline

Dataset: `tests/fixtures/evaluation/eval_dataset.jsonl` (69 samples, 195 gold entities)
Mode: `layer1`, score_threshold=0.4

## Overall

| Metric set | Precision | Recall | F1 | TP | FP | FN |
|---|---|---|---|---|---|---|
| Strict (span + type) | 0.702 | 0.774 | 0.737 | 151 | 64 | 44 |
| Detection-only (span) | 0.716 | 0.826 | 0.767 | 161 | 64 | 34 |

## Per language (strict)

| Language | Precision | Recall | F1 | TP | FP | FN |
|---|---|---|---|---|---|---|
| en | 0.667 | 0.824 | 0.737 | 84 | 42 | 18 |
| zh | 0.753 | 0.720 | 0.736 | 67 | 22 | 26 |

## Per category (strict)

| Category | Precision | Recall | F1 | TP | FP | FN |
|---|---|---|---|---|---|---|
| API_CREDENTIAL | 0.000 | 0.000 | 0.000 | 0 | 0 | 9 |
| CN_ID_NUMBER | 0.000 | 0.000 | 0.000 | 0 | 0 | 6 |
| CREDIT_CARD | 1.000 | 0.667 | 0.800 | 6 | 0 | 3 |
| EMAIL_ADDRESS | 1.000 | 1.000 | 1.000 | 27 | 0 | 0 |
| IBAN_CODE | 1.000 | 1.000 | 1.000 | 6 | 0 | 0 |
| IP_ADDRESS | 1.000 | 0.500 | 0.667 | 12 | 0 | 12 |
| LOCATION | 1.000 | 0.667 | 0.800 | 14 | 0 | 7 |
| ORGANIZATION | 0.000 | 0.000 | 0.000 | 0 | 13 | 0 |
| PERSON | 0.879 | 0.944 | 0.911 | 51 | 7 | 3 |
| PHONE_NUMBER | 1.000 | 0.852 | 0.920 | 23 | 0 | 4 |
| URL | 0.226 | 1.000 | 0.369 | 12 | 41 | 0 |

## Latency

mean 26 ms, p50 6 ms, p95 8 ms (n=69, first call includes model warm-up)

Samples with at least one strict error: 55 (en-001, en-002, en-003, en-004, en-005, en-006, en-007, en-009, en-013, en-014, en-015, en-016, en-017, en-018, en-019, en-020, en-021, en-022, en-023, en-024...)
