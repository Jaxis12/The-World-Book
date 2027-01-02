#!/usr/bin/env python3
"""Build docs/worlds/dnd/monsters/creatures.json (full stat blocks) from a clone of
https://github.com/5e-bits/5e-database

    git clone --depth 1 https://github.com/5e-bits/5e-database /tmp/5e-database
    python3 build_data.py /tmp/5e-database

SRD 5.2 (2024 rules) is the main source; classic SRD 5.1 creatures that 5.2 dropped
(orc, kobold, gnoll...) are added and tagged 5.1. Both are CC-BY-4.0 (see Credits).
"""
from __future__ import annotations

import json
import sys
from fractions import Fraction
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wb_common import slugify, world_file  # noqa: E402

ABIL = ["strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"]


def cr_label(cr):
    f = Fraction(cr).limit_denominator(8)
    return str(f.numerator) if f.denominator == 1 else f"{f.numerator}/{f.denominator}"


def usage(u):
    if not u:
        return ""
    t = u.get("type")
    if t == "recharge on roll":
        mv = u.get("min_value", 6)
        return f"Recharge {mv}–6" if mv < 6 else "Recharge 6"
    if t == "per day":
        return f"{u.get('times')}/Day"
    if t == "recharge after rest":
        return "Recharges after a " + " or ".join(f"{r} rest" for r in u.get("rest_types", []))
    return ""


def entries(lst):
    out = []
    for a in lst or []:
        name = a.get("name", "")
        u = usage(a.get("usage"))
        if u and "(" not in name:
            name = f"{name} ({u})"
        desc = a.get("desc", "")
        if isinstance(desc, list):
            desc = "\n".join(desc)
        sc = a.get("spellcasting") or {}
        if sc.get("spells") and "\n-" not in desc:   # 5.2 keeps the spell list separately
            groups = {}
            for sp in sc["spells"]:
                u = sp.get("usage") or {}
                key = "At will" if u.get("type") == "at will" else (
                    f"{u.get('times')}/Day each" if u.get("type") == "per day" else "Other")
                groups.setdefault(key, []).append(sp["name"])
            # spells with no usage limit are already named in the text ("casts Fear, ...")
            other = groups.pop("Other", [])
            missing = [n for n in other if n.lower() not in desc.lower()]
            if missing:
                groups["Also"] = missing
            desc += "".join(f"\n- {k}: {', '.join(v)}" for k, v in groups.items())
        out.append({"name": name, "desc": desc})
    return out


def names(lst):
    out = []
    for x in lst or []:
        out.append(x["name"] if isinstance(x, dict) else str(x))
    return out


def convert(m, srd, npc):
    size = m["size"].strip()
    parts = size.replace(" or ", "/").split("/")
    saves, skills = {}, {}
    for p in m.get("proficiencies", []):
        n = p["proficiency"]["name"]
        if n.startswith("Saving Throw: "):
            saves[n.split(": ")[1]] = p["value"]
        elif n.startswith("Skill: "):
            skills[n.split(": ")[1]] = p["value"]
    ac = []
    for a in m.get("armor_class", []):
        bits = [str(a.get("value"))]
        if a.get("type") and a["type"] != "dex":
            bits.append(f"({a['type']}" + (f": {', '.join(x['name'] for x in a.get('armor', []))}" if a.get("armor") else "") + ")")
        if a.get("desc"):
            bits.append(f"({a['desc']})")
        ac.append(" ".join(bits))
    senses = []
    for k, v in (m.get("senses") or {}).items():
        if k == "passive_perception":
            continue
        senses.append(f"{k.replace('_', ' ').capitalize()} {v}")
    pp = (m.get("senses") or {}).get("passive_perception")
    return {
        "slug": slugify(m["name"]), "name": m["name"], "srd": srd, "npc": npc,
        "size": parts[0].capitalize(), "sizeAlt": parts[1].capitalize() if len(parts) > 1 else None,
        "type": m["type"], "subtype": m.get("subtype"), "alignment": m.get("alignment"),
        "cr": float(m["challenge_rating"]), "crLabel": cr_label(m["challenge_rating"]),
        "xp": m.get("xp"), "xpLair": m.get("xp_in_lair"), "pb": m.get("proficiency_bonus"),
        "ac": ac, "hp": m.get("hit_points"), "hpRoll": m.get("hit_points_roll") or m.get("hit_dice"),
        "speed": {k: v for k, v in (m.get("speed") or {}).items()},
        "abilities": [m.get(a) for a in ABIL], "saves": saves, "skills": skills,
        "vulnerable": names(m.get("damage_vulnerabilities")), "resist": names(m.get("damage_resistances")),
        "immune": names(m.get("damage_immunities")), "condImmune": names(m.get("condition_immunities")),
        "senses": senses, "passive": pp, "languages": m.get("languages") or "—",
        "gear": [g.strip() for g in m["gear"].split(",")] if isinstance(m.get("gear"), str) else names(m.get("gear")),
        "traits": entries(m.get("special_abilities")), "actions": entries(m.get("actions")),
        "bonus": entries(m.get("bonus_actions")), "reactions": entries(m.get("reactions")),
        "legendary": entries(m.get("legendary_actions")),
    }


def fixed(c):
    """Slips in the open data, put right after the official SRD 5.1 text."""
    if c["condImmune"].count("Blinded") > 1:  # the second one is Deafened
        c["condImmune"] = sorted({*c["condImmune"], "Deafened"})
    if c["slug"] == "giant-rat-diseased":  # 1d4 + 2 is 4 on average
        c["actions"][0]["desc"] = c["actions"][0]["desc"].replace("3 (1d4 + 2)", "4 (1d4 + 2)")
    if c["slug"] == "deep-gnome-svirfneblin":  # Challenge 1/2 is 100 XP
        c["xp"] = 100
    if c["slug"] == "mule":  # the data has the octopus's traits and attacks here (SRD 5.2)
        c["traits"] = [{"name": "Beast of Burden", "desc": "The mule counts as one size larger for the purpose of determining its carrying capacity."}]
        c["actions"] = [{"name": "Hooves", "desc": "Melee Attack Roll: +4, reach 5 ft. Hit: 4 (1d4 + 2) Bludgeoning damage."}]
        c["reactions"] = []
    return c


def main():
    root = Path(sys.argv[1])
    m52 = json.loads((root / "src/2024/en/5e-SRD-Monsters.json").read_text())
    m51 = json.loads((root / "src/2014/en/5e-SRD-Monsters.json").read_text())
    rows = [convert(m, "5.2", m["type"].lower() == "humanoid") for m in m52]
    have = {m["name"] for m in m52}
    for m in m51:
        if m["name"] in have or m.get("subtype") == "any race":
            continue  # 5.2 has a newer version / its own NPC stat blocks
        rows.append(fixed(convert(m, "5.1", False)))
    seen = set()
    for r in rows:  # slugs must be unique: they are permanent links (NFC tags)
        base, n = r["slug"], 2
        while r["slug"] in seen:
            r["slug"] = f"{base}-{n}"
            n += 1
        seen.add(r["slug"])
    rows.sort(key=lambda r: (r["cr"], r["name"]))
    out = world_file("creatures")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"source": "SRD 5.2 / 5.1 (CC-BY-4.0)", "creatures": rows}, separators=(",", ":")))
    print(f"wrote {len(rows)} creatures ({sum(r['npc'] for r in rows)} NPCs) to {out} ({out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
