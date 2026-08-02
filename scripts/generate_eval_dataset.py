"""
Generate the synthetic bilingual evaluation dataset used by evaluate_detection.py.

Design goals:
  * No real personal data. Every identifier comes from documented reserved or
    fictional ranges: RFC 5737 TEST-NET IP blocks, Ofcom drama phone numbers
    (+44 7700 900xxx), 555 numbers for the US, example.com/example.org domains,
    test credit-card numbers that pass the Luhn check, and invented names.
  * Deterministic output: a fixed seed produces the same corpus every run, so
    results in the report can be reproduced exactly.
  * Character-accurate gold spans: texts are assembled segment by segment and
    entity offsets are recorded during assembly, never re-derived by search.

Output: tests/fixtures/evaluation/eval_dataset.jsonl (one JSON object per line).

Usage:
    .venv/bin/python scripts/generate_eval_dataset.py
"""

from __future__ import annotations

import json
import random
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = REPO_ROOT / "tests" / "fixtures" / "evaluation" / "eval_dataset.jsonl"

SEED = 20260802

# ---------------------------------------------------------------------------
# Synthetic value pools (all fictional / reserved-range values)
# ---------------------------------------------------------------------------

EN_PERSONS = [
    "Oliver Hartley", "Priya Ramanathan", "Daniel Okafor", "Sofia Lindqvist",
    "Marcus Whitfield", "Amelia Chen", "Tomasz Kowalski", "Grace Adeyemi",
    "Henry Ashworth", "Isabella Moreau", "Jacob Thornbury", "Naomi Castellanos",
]

ZH_PERSONS = [
    "王志远", "李美琪", "张浩然", "陈雅婷", "刘思聪", "赵晓菲",
    "孙建国", "周文静", "吴俊杰", "郑淑华",
]

EMAILS = [
    "o.hartley@example.com", "priya.r@example.org", "d.okafor@mail.example.com",
    "sofia.lindqvist@example.net", "support-team@example.org", "hr.desk@example.com",
    "billing@example.net", "zhiyuan.wang@example.com", "meiqi.li@example.org",
    "ops-alerts@example.net", "finance.review@example.com", "it-helpdesk@example.org",
]

# Ofcom drama range (+44 7700 900000-900999), US 555 range, CN 199 test-style numbers
PHONES_GB = ["+44 7700 900123", "+44 7700 900456", "+44 7700 900789", "07700 900321"]
PHONES_US = ["+1 202-555-0142", "+1 202-555-0173", "(202) 555-0119"]
PHONES_CN = ["+86 199 9999 0101", "+86 199 9999 0202", "19999990303"]

# RFC 5737 TEST-NET blocks and RFC 3849 documentation prefix
IPS = [
    "192.0.2.10", "192.0.2.44", "198.51.100.7", "198.51.100.23",
    "203.0.113.5", "203.0.113.88", "10.0.0.5", "172.16.4.21",
]

URLS = [
    "https://portal.example.com/tickets/8841", "https://wiki.example.org/hr/policies",
    "https://staging.example.net/api/v2/orders", "https://dash.example.com/costs",
]

# Standard industry test PANs (Luhn-valid, non-issuable)
CREDIT_CARDS = ["4111 1111 1111 1111", "5555 5555 5555 4444", "4012-8888-8888-1881"]

# Fictional IBAN examples built on the GB29 NWBK sample from the IBAN registry
IBANS = ["GB29 NWBK 6016 1331 9268 19", "GB94 BARC 1020 1530 0934 59"]

# Synthetic credentials: recognisable vendor prefixes + obviously fake bodies
API_KEYS = [
    "sk-test-4eC39HqLyjWDarjtT1zdp7dc",
    "ghp_x7K2mQ9fL3vT8nR5wY1cA6bD4eS0hJ2kP9mZ",
    "AKIAIOSFODNN7EXAMPLE",
    "xoxb-fake-slack-style-token-for-testing-only",
]

# 18-digit Chinese resident ID numbers with valid check digits, using the
# non-existent 990000 region prefix so they can never collide with real IDs.
CN_IDS = ["990000199001011239", "990000198512154529", "990000200003083614"]

EN_LOCATIONS = ["Manchester", "Canary Wharf", "Singapore", "Leeds", "Docklands Campus"]
ZH_LOCATIONS = ["上海", "深圳", "杭州", "南京西路", "浦东新区"]


POOLS = {
    "PERSON": EN_PERSONS,
    "PERSON_ZH": ZH_PERSONS,
    "EMAIL_ADDRESS": EMAILS,
    "PHONE_GB": PHONES_GB,
    "PHONE_US": PHONES_US,
    "PHONE_CN": PHONES_CN,
    "IP_ADDRESS": IPS,
    "URL": URLS,
    "CREDIT_CARD": CREDIT_CARDS,
    "IBAN_CODE": IBANS,
    "API_CREDENTIAL": API_KEYS,
    "CN_ID": CN_IDS,
    "LOCATION": EN_LOCATIONS,
    "LOCATION_ZH": ZH_LOCATIONS,
}

# Slot name -> gold category recorded in the dataset
SLOT_CATEGORY = {
    "PERSON": "PERSON",
    "PERSON_ZH": "PERSON",
    "EMAIL_ADDRESS": "EMAIL_ADDRESS",
    "PHONE_GB": "PHONE_NUMBER",
    "PHONE_US": "PHONE_NUMBER",
    "PHONE_CN": "PHONE_NUMBER",
    "IP_ADDRESS": "IP_ADDRESS",
    "URL": "URL",
    "CREDIT_CARD": "CREDIT_CARD",
    "IBAN_CODE": "IBAN_CODE",
    "API_CREDENTIAL": "API_CREDENTIAL",
    "CN_ID": "CN_ID_NUMBER",
    "LOCATION": "LOCATION",
    "LOCATION_ZH": "LOCATION",
}

# ---------------------------------------------------------------------------
# Templates. Each template is a list of segments; plain strings are literals,
# ("SLOT",) tuples are filled from the pools above.
# ---------------------------------------------------------------------------

EN_TEMPLATES = [
    # customer support
    ["Hi team, customer ", ("PERSON",), " (account email ", ("EMAIL_ADDRESS",),
     ") reported that checkout fails. Callback number is ", ("PHONE_GB",),
     ". Can someone rewrite my reply below so it sounds friendlier?"],
    ["Ticket update: ", ("PERSON",), " could not reset the password. Their registered email is ",
     ("EMAIL_ADDRESS",), " and the request came from IP ", ("IP_ADDRESS",),
     ". Please summarise this thread for the weekly report."],
    ["Refund request from ", ("PERSON",), ". Card used: ", ("CREDIT_CARD",),
     ", contact: ", ("PHONE_US",), ". Draft a polite refusal citing the 30-day policy."],
    # developer / ops
    ["Getting a 502 from ", ("URL",), " when the health check runs on ", ("IP_ADDRESS",),
     ". Logs attached. Explain what might be wrong."],
    ["Deploy fails with auth error. I set OPENAI_KEY=", ("API_CREDENTIAL",),
     " in the CI variables. The runner box is ", ("IP_ADDRESS",),
     ". What did I misconfigure?"],
    ["Please review this snippet before I share it: server ", ("IP_ADDRESS",),
     " still exposes the staging endpoint ", ("URL",), " and the fallback token ",
     ("API_CREDENTIAL",), " is hard-coded."],
    # HR / office
    ["Draft an onboarding note for ", ("PERSON",), " who joins the ", ("LOCATION",),
     " office next Monday. Personal mobile: ", ("PHONE_GB",),
     ", personal email: ", ("EMAIL_ADDRESS",), "."],
    ["Translate this for our ", ("LOCATION",), " branch: employee ", ("PERSON",),
     " has updated their bank details to ", ("IBAN_CODE",), " effective immediately."],
    ["Summarise: ", ("PERSON",), " and ", ("PERSON",),
     " disagreed about the shift rota. ", ("PERSON",),
     " can be reached on ", ("PHONE_US",), " if HR wants direct feedback."],
    # sales / finance
    ["Shorten this reminder: invoice 2214 for ", ("PERSON",),
     " remains unpaid. Registered card ", ("CREDIT_CARD",),
     " was declined twice; account contact is ", ("EMAIL_ADDRESS",), "."],
    ["Prepare a follow-up email to ", ("PERSON",), " (", ("EMAIL_ADDRESS",),
     ") about the ", ("LOCATION",), " expansion budget hosted at ", ("URL",), "."],
    # no-PII negatives
    ["Rewrite this paragraph to be more concise: our quarterly review process has "
     "three stages, drafting, peer feedback, and final sign-off, and each stage "
     "currently takes about a week."],
    ["Explain the difference between optimistic and pessimistic database locking "
     "with a short example schema."],
    ["Suggest five team-building activities that work for a remote engineering team "
     "spread across three time zones."],
]

ZH_TEMPLATES = [
    # customer support / operations, Chinese with mixed English identifiers
    ["帮我润色这条回复：用户", ("PERSON_ZH",), "反馈无法登录，注册邮箱是",
     ("EMAIL_ADDRESS",), "，请他先重置密码，再不行回电", ("PHONE_CN",), "。"],
    ["总结工单：客户", ("PERSON_ZH",), "投诉扣款异常，绑定卡号", ("CREDIT_CARD",),
     "，来电号码", ("PHONE_CN",), "，要求今天回复。"],
    ["把这段翻译成英文：", ("PERSON_ZH",), "的入职材料已收到，身份证号",
     ("CN_ID",), "，联系电话", ("PHONE_CN",), "，下周一到", ("LOCATION_ZH",), "办公室报到。"],
    ["帮我把这个故障描述改得更清楚：跳板机", ("IP_ADDRESS",),
     "到网关", ("IP_ADDRESS",), "之间丢包，监控面板在", ("URL",), "。"],
    ["检查一下这段配置说明有没有泄密风险：数据库连接串里写死了密钥",
     ("API_CREDENTIAL",), "，主机是", ("IP_ADDRESS",), "。"],
    ["写一封催款邮件：", ("PERSON_ZH",), "的发票逾期两周，对公账户",
     ("IBAN_CODE",), "，财务联系邮箱", ("EMAIL_ADDRESS",), "。"],
    ["帮我扩写会议纪要：", ("PERSON_ZH",), "和", ("PERSON_ZH",),
     "负责", ("LOCATION_ZH",), "项目验收，现场联系人电话", ("PHONE_CN",), "。"],
    ["优化这段公告：因系统升级，", ("LOCATION_ZH",), "机房", ("IP_ADDRESS",),
     "段服务器周六停机维护，问题请发", ("EMAIL_ADDRESS",), "。"],
    ["把这条消息改成正式语气：", ("PERSON_ZH",), "你好，报销单缺少你的身份证号（",
     ("CN_ID",), "）对应的银行流水，麻烦补一下。"],
    ["帮我起草回复：候选人", ("PERSON_ZH",), "已通过二面，手机号", ("PHONE_CN",),
     "，简历里的邮箱是", ("EMAIL_ADDRESS",), "，安排下周三在", ("LOCATION_ZH",), "终面。"],
    # no-PII negatives
    ["把下面的段落压缩到一半长度：我们目前的发布流程包括代码评审、预发布验证和灰度发布三个阶段，每个阶段都有对应的检查清单和负责人。"],
    ["解释一下消息队列的削峰填谷是什么意思，举一个电商场景的例子。"],
    ["帮我列出五个适合跨时区远程团队的每日站会改进建议。"],
]

# ---------------------------------------------------------------------------


def build_record(rec_id: str, language: str, template: list) -> dict:
    rng = random.Random(f"{SEED}:{rec_id}")
    text_parts: list[str] = []
    entities: list[dict] = []
    cursor = 0
    used: dict[str, list[str]] = {}

    for seg in template:
        if isinstance(seg, str):
            text_parts.append(seg)
            cursor += len(seg)
            continue
        slot = seg[0]
        pool = POOLS[slot]
        # avoid repeating the same value within one record
        taken = used.setdefault(slot, [])
        candidates = [v for v in pool if v not in taken] or list(pool)
        value = rng.choice(candidates)
        taken.append(value)
        text_parts.append(value)
        entities.append({
            "start": cursor,
            "end": cursor + len(value),
            "category": SLOT_CATEGORY[slot],
            "text": value,
        })
        cursor += len(value)

    return {
        "id": rec_id,
        "language": language,
        "text": "".join(text_parts),
        "entities": entities,
    }


VARIANTS_PER_TEMPLATE = 3


def main() -> int:
    records: list[dict] = []
    for lang, templates in (("en", EN_TEMPLATES), ("zh", ZH_TEMPLATES)):
        counter = 0
        for tpl in templates:
            has_slots = any(not isinstance(seg, str) for seg in tpl)
            n_variants = VARIANTS_PER_TEMPLATE if has_slots else 1
            for _ in range(n_variants):
                counter += 1
                records.append(build_record(f"{lang}-{counter:03d}", lang, tpl))

    # sanity check: recorded spans must match the assembled text
    for rec in records:
        for ent in rec["entities"]:
            assert rec["text"][ent["start"]:ent["end"]] == ent["text"], (
                rec["id"], ent)

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUT_PATH.open("w", encoding="utf-8") as f:
        for rec in records:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    n_entities = sum(len(r["entities"]) for r in records)
    n_negative = sum(1 for r in records if not r["entities"])
    print(f"Wrote {len(records)} records ({n_entities} gold entities, "
          f"{n_negative} negative samples) to {OUT_PATH.relative_to(REPO_ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
