"""Build the checked-in DSA sequence from the roadmap Markdown and crosswalk CSV."""

import argparse
import csv
import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
TOPIC_TYPES = {"concept", "pattern"}


def leaves(node):
    if node.get("topics"):
        for child in node["topics"]:
            yield from leaves(child)
    else:
        yield node


def build_sequence(markdown, rows, topics):
    roadmap_units = {}
    for order, title, required in re.findall(
        r"^\| (\d+) \| \*\*(.+?)\*\*.*? \| (.*?) \|", markdown, re.MULTILINE
    ):
        unit = int(order)
        if unit in roadmap_units:
            raise ValueError(f"Duplicate roadmap unit {order}")
        roadmap_units[unit] = (title, [int(dependency) for dependency in re.findall(r"\d+", required)])

    units = {}
    seen = set()
    for row in rows:
        order = int(row["Order"])
        title = row["Practice unit"]
        required = [
            int(value.split(maxsplit=1)[0])
            for value in row["Complete these units first"].split(" / ") if value
        ]
        if len(set(required)) != len(required) or any(
            dependency >= order or dependency not in roadmap_units for dependency in required
        ):
            raise ValueError(f"Invalid prerequisites for unit {order}: {required}")
        if roadmap_units.get(order) != (title, required):
            raise ValueError(f"Crosswalk and roadmap disagree on unit {order}")

        topic_id = row["Topic ID"]
        if topic_id in seen:
            raise ValueError(f"Duplicate crosswalk topic {topic_id}")
        if topic_id not in topics:
            raise ValueError(f"Missing concept or pattern in All topics: {topic_id}")
        topic = topics[topic_id]
        if (topic["type"], topic["title"]) != (row["Topic type"], row["LOCK IN topic"]):
            raise ValueError(f"Crosswalk and All topics disagree on {topic_id}")
        seen.add(topic_id)
        unit = units.setdefault(order, {"order": order, "prerequisites": required, "topicIds": []})
        unit["topicIds"].append(topic_id)

    if units.keys() != roadmap_units.keys():
        raise ValueError(f"Missing crosswalk units: {sorted(roadmap_units.keys() - units.keys())}")
    if seen != topics.keys():
        raise ValueError(f"Missing crosswalk topics: {sorted(topics.keys() - seen)}")
    return [units[order] for order in sorted(units)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("roadmap", type=Path)
    parser.add_argument("crosswalk", type=Path)
    args = parser.parse_args()

    subjects = json.loads((ROOT / "data/subjects.json").read_text(encoding="utf-8"))
    dsa = next(subject for subject in subjects if subject["id"] == "dsa")
    topics = {topic["id"]: topic for topic in leaves(dsa) if topic["type"] in TOPIC_TYPES}
    with args.crosswalk.open(encoding="utf-8-sig", newline="") as source:
        units = build_sequence(args.roadmap.read_text(encoding="utf-8"), csv.DictReader(source), topics)

    # Keep a unit on each line so changes to topic order are easy to review.
    lines = [json.dumps(unit, ensure_ascii=False) for unit in units]
    (ROOT / "data/dsa-practice-roadmap.json").write_text(
        "[\n  " + ",\n  ".join(lines) + "\n]\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
