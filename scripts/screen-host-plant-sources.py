"""List host names and relationships that need comparison with the printed source."""
import argparse
import csv
import io
import json
import re
import subprocess
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
KANA = re.compile(r"[ァ-ヺー]+")
RANK = re.compile(r"(?:[科属類群種]|の仲間)$")


def file_text(name, revision):
    path = f"normalized_data/{name}"
    if revision:
        return subprocess.check_output(
            ["git", "show", f"{revision}:{path}"], cwd=ROOT, encoding="utf-8-sig"
        )
    return (ROOT / path).read_text(encoding="utf-8-sig")


def csv_rows(name, revision):
    return list(csv.DictReader(io.StringIO(file_text(name, revision))))


def without_one_character(word):
    return {word[:i] + word[i + 1:] for i in range(len(word))}


def write_csv(path, header, rows):
    with path.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.writer(stream)
        writer.writerow(header)
        writer.writerows(rows)


def note_group(row):
    note = unicodedata.normalize("NFKC", row["notes"]).strip()
    return row["insect_id"], row["reference"], note


def screen_fragments(out, tables):
    # Incomplete sentences and closing brackets can also originate in book columns.
    findings = []
    trailing = re.compile(r"(?:に対して|[、・〜～~–－-]|について|では|[一-龥][がをのはへ])$")
    for table, (rows, key, fields) in tables.items():
        for row in rows:
            for field in fields:
                value = row[field].rstrip()
                if not value:
                    continue
                normalized = unicodedata.normalize("NFKC", value)
                reasons = []
                if trailing.search(value):
                    reasons.append("文末の断片")
                if normalized.count("(") != normalized.count(")"):
                    reasons.append("対応しない括弧")
                if reasons:
                    findings.append([table, row[key], field, row.get("reference") or row.get("source"),
                                     value, " / ".join(reasons)])
    write_csv(out / "text-fragments.csv", ["table", "id", "field", "reference", "value", "signal"], findings)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--revision", help="Git revision of the input CSVs. Default: working tree")
    parser.add_argument("--out", type=Path, required=True, help="directory for screening reports")
    args = parser.parse_args()
    hosts = csv_rows("hostplants.csv", args.revision)
    profiles = csv_rows("plant_profiles.csv", args.revision)
    ylist = json.loads(file_text("ylist-lite.json", args.revision))
    families = defaultdict(set)
    for name, detail in ylist["plants"].items():
        for label in [name, *detail.get("aliases", [])]:
            families[label].add(detail["familyJp"])
    for alias, target in ylist["aliasToCanonical"].items():
        if target in ylist["plants"]:
            families[alias].add(ylist["plants"][target]["familyJp"])
    for row in profiles:
        families[row["plant_name"]].add(row["family"])
    names_by_deletion = defaultdict(set)
    for name in families:
        if KANA.fullmatch(name):
            for short in without_one_character(name):
                names_by_deletion[short].add(name)
    by_insect = defaultdict(set)
    same_note = defaultdict(set)
    for row in hosts:
        name = row["plant_name"]
        by_insect[row["insect_id"]].add(name)
        group = note_group(row)
        if len(group[-1]) >= 10:
            same_note[group].add(name)

    source_counts = Counter()
    source_names = defaultdict(set)
    flagged_counts = Counter()
    findings = []
    for row in hosts:
        name, family = row["plant_name"], row["plant_family"]
        sources = {s.strip() for s in re.split(r"[;；]", row["reference"]) if s.strip()}
        if not sources:
            sources = {"（出典空欄）"}
        issues, alternatives = [], set()
        if name not in families and KANA.fullmatch(name) and len(name) >= 2:
            # Index insertions/deletions and a substitution at the same position.
            shorter = without_one_character(name)
            alternatives.update(shorter.intersection(families))
            alternatives.update(names_by_deletion[name])
            for s in shorter:
                alternatives.update(n for n in names_by_deletion[s]
                                    if len(n) == len(name)
                                    and sum(a != b for a, b in zip(n, name)) == 1)
            alternatives = {n for n in alternatives if not family or family in families[n]}
            if alternatives:
                issues.append("未収録名と辞書名が一字違い")
                if alternatives.intersection(by_insect[row["insect_id"]]):
                    issues.append("同じ昆虫に近似名あり")
        known_families = families.get(name, set()) - {""}
        if family and known_families and family not in known_families:
            issues.append("植物名と辞書の科が不一致")
        if re.search(r"[・、，/／;；]|[ァ-ヺー].*[A-Za-z]|[A-Za-z].*[ァ-ヺー]", name):
            issues.append("複数名・和名と学名・説明の併記候補")
        if re.search(r"ほか|など|多数|巣材|に付|で飼|に生|異質|[?？]|[新]$", name):
            issues.append("注記・基質・断片の混入候補")
        if re.search(r"(?:食べ|摂食し|食さ|食いつか|利用し|寄生し|吸汁し|確認でき|認められ|食痕.{0,5})な[いかく]|拒否|誤認|誤同定", row["notes"]):
            issues.append("摂食等を否定する注記あり")
        if RANK.search(name) and re.search(r"[A-Z][a-z]+ [a-z]{3,}", row["notes"]):
            issues.append("科・属・類と学名の範囲を要確認")
        if name.isascii() and ' ' in name and any(
                other != name and other.startswith(name + '-') for other in by_insect[row['insect_id']]):
            issues.append("同昆虫に学名の長短両表記あり")
        group = same_note.get(note_group(row), set())
        if len(group) > 1 and any(re.search(r"[ァ-ヺ]", n) for n in group) and any(
                re.fullmatch(r"[A-Z][a-z]+ [a-z][a-z-]+(?: .*)?", n) for n in group):
            issues.append("同じ昆虫・出典・注記に和名行と学名行が併存")
        for source in sources:
            source_counts[source] += 1
            source_names[source].add(name)
            if issues:
                flagged_counts[source] += 1
        if issues:
            findings.append([row["record_id"], row["insect_id"], name, family, row["reference"],
                             " / ".join(issues), " / ".join(sorted(alternatives))])
    args.out.mkdir(parents=True, exist_ok=True)
    screen_fragments(args.out, {
        "hostplants": (hosts, "record_id", ["notes"]),
        "general_notes": (csv_rows("general_notes.csv", args.revision), "record_id", ["content"]),
        "plant_profiles": (profiles, "profile_id", ["flower_period", "similar_taxa", "distinguishing_features"]),
    })
    write_csv(args.out / "screening.csv", ["record_id","insect_id","plant_name","plant_family",
              "reference","screening_signals","comparison_names"], findings)
    write_csv(args.out / "source-coverage.csv", ["reference_token","host_rows",
              "distinct_host_labels","flagged_rows"], (
              [s, n, len(source_names[s]), flagged_counts[s]]
              for s, n in sorted(source_counts.items(), key=lambda item: (-item[1], item[0]))))
    print(f"{len(hosts)} rows, {len({r['plant_name'] for r in hosts})} names, "
          f"{len(source_counts)} reference tokens, {len(findings)} flagged rows")


if __name__ == "__main__":
    main()
