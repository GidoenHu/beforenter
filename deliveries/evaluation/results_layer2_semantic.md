# Layer 2 semantic detection evaluation

Fixtures: `tests/fixtures/evaluation/semantic_cases.jsonl` (10 cases)

Target-span hit rate: 4/10 (40%)
Latency: mean 7419 ms, max 14232 ms

| Case | Lang | Expected dimension | Hit | Spans flagged (reason) |
|---|---|---|---|---|
| sem-01 | en | undisclosed plans | yes | "Project Bluefin" (It is likely referring to an i) |
| sem-02 | en | business/financial data | no | "internal floor of 35%" (This indicates a confidential ) |
| sem-03 | en | trade secret | yes | "secret 40% partner discount" (This fragment contains a finan) |
| sem-04 | en | undisclosed plans | no | - |
| sem-05 | en | credentials | yes | "the database password rotation policy is" (internal project names/codenam); "current admin passphrase is written in t" (credentials / keys / access to) |
| sem-06 | zh | internal project name | yes | "内部代号"苍穹"" (这是一个内部项目名称/ codename) |
| sem-07 | zh | undisclosed strategy | no | - |
| sem-08 | zh | business/financial data | no | - |
| sem-09 | zh | undisclosed plans | no | - |
| sem-10 | en | customer information | no | - |
