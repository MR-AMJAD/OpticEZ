"""Write docs/playtest/PRE_TEST.md, POST_TEST.md and ANSWER_KEY.md from the game's own question bank:
  python tools/playtest/question_sheet.py
The choices are shuffled with a fixed seed, so the sheets are the same every time.
The sheets are separate files, so that nobody sees the second one, or that it repeats questions, too early."""
import json, random, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "tests"))
from chrome import Chrome

c = Chrome()
try:
    c.run("globalThis.AT={}")
    c.run((ROOT / "src/ui/questions.js").read_text(encoding="utf-8") + "\n;0")
    Q = {int(k): v for k, v in c.run("AT.questions").items()}
finally:
    c.close()
rng, key = random.Random(2026), ["# Answer key (facilitator only)", "",
    "Never leave this page where a participant can see it. Count right, wrong, \"I do not know\" and unanswered questions apart", "(QUESTION_SCORES_TEMPLATE.csv); an unanswered question is not a wrong one.", ""]
INTRO = ["Participant code: ________   Date: ________", "",
         "Choose one answer for each question, from what you know now. \"I do not know\" is a useful answer. The number of right", "answers is used only to test the program, not you.", ""]


def block(out, title, levels, order_seed, first=1):
    items = [(lv, i) for lv in levels for i in range(len(Q[lv]))]
    random.Random(order_seed).shuffle(items)
    key.extend([f"## {title}", ""])
    for n, (lv, i) in enumerate(items, first):
        q = Q[lv][i]; ch = list(enumerate(q["choices"])); rng.shuffle(ch)
        out.extend([f"**{n}.** {q['q']}", ""] + [f"- [ ] {'abcd'[k]}) {t}" for k, (_, t) in enumerate(ch)] + ["- [ ] I do not know", ""])
        key.append(f"{n}. **{'abcd'[[j for j, _ in ch].index(q['answer'])]}** (Level {lv}, question {i + 1}). {q['why']}")
    key.append("")


pre, post = ["# Questions, sheet 1", ""] + INTRO, ["# Questions, sheet 2", ""] + INTRO
block(pre, "Sheet 1 (PRE_TEST.md, 12 questions)", [1, 3, 7, 10], 1)
block(post, "Sheet 2 (POST_TEST.md), questions 1 to 12: the same 12 in another order", [1, 3, 7, 10], 2)
block(post, "Sheet 2, questions 13 to 18: Levels 9 and 11, not on sheet 1 and not seen in the session before", [9, 11], 3, 13)
d = ROOT / "docs" / "playtest"; d.mkdir(exist_ok=True)
for name, text in (("PRE_TEST.md", pre), ("POST_TEST.md", post), ("ANSWER_KEY.md", key)):
    (d / name).write_text("\n".join(text).rstrip() + "\n", encoding="utf-8", newline="\n")
