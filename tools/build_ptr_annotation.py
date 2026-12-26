#!/usr/bin/env python3
"""Add Populus trichocarpa v4.1 (GCA_000002775.4) genes/contigs to PoplarBLAST.

Reads the NCBI GFF3 gene rows and region rows, then replaces/inserts the 'ptr'
records in a copy of PoplarBLAST's genes.sqlite. Safe to rerun: rows whose id is
one of the GFF region seqids are deleted before inserting.
"""
import argparse
import json
import sqlite3
from pathlib import Path


def parse_attrs(text):
    out = {}
    for part in text.strip().split(";"):
        if "=" in part:
            key, value = part.split("=", 1)
            out[key] = value
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gff", required=True)
    ap.add_argument("--db", required=True, help="PoplarBLAST genes.sqlite")
    ap.add_argument("--lengths-js", default=None, help="optional ui/lengths.js to patch")
    args = ap.parse_args()

    regions = {}
    genes = []
    with open(args.gff, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            if not line or line.startswith("#"):
                continue
            cols = line.rstrip("\n").split("\t")
            if len(cols) < 9:
                continue
            seqid, ftype, start, end, strand, attrs_s = cols[0], cols[2], int(cols[3]), int(cols[4]), cols[6], cols[8]
            if ftype == "region":
                attrs = parse_attrs(attrs_s)
                regions[seqid] = {"start": start, "end": end, "name": attrs.get("Name", "")}
            elif ftype == "gene":
                attrs = parse_attrs(attrs_s)
                name = ""
                for item in attrs.get("Dbxref", "").split(","):
                    if item.startswith("Phytozome:"):
                        name = item.split(":", 1)[1]
                        break
                acc = attrs.get("Name") or attrs.get("locus_tag") or attrs.get("ID", "").removeprefix("gene-")
                if not name:
                    name = acc
                genes.append((seqid, start, end, strand, name, acc))

    if not regions or not genes:
        raise SystemExit("No region/gene rows found in GFF")

    seqids = sorted(regions)
    con = sqlite3.connect(args.db)
    cur = con.cursor()
    cur.executemany("DELETE FROM gene WHERE id=?", [(s,) for s in seqids])
    cur.executemany("DELETE FROM contig WHERE id=?", [(s,) for s in seqids])
    cur.executemany(
        "INSERT INTO gene(id, lo, hi, strand, name, acc) VALUES(?,?,?,?,?,?)",
        genes,
    )
    contigs = []
    for seqid, info in regions.items():
        if info["name"].isdigit():
            contigs.append((seqid, "Chr%02d" % int(info["name"])))
    cur.executemany("INSERT INTO contig(id, alias) VALUES(?,?)", contigs)
    con.commit()

    cur.execute("VACUUM")
    cur.execute("ANALYZE")
    total_genes = cur.execute("SELECT COUNT(*) FROM gene").fetchone()[0]
    ptr_genes = cur.execute(
        "SELECT COUNT(*) FROM gene WHERE id IN (%s)" % ",".join("?" * len(seqids)), seqids
    ).fetchone()[0]
    total_contigs = cur.execute("SELECT COUNT(*) FROM contig").fetchone()[0]
    ptr_contigs = cur.execute(
        "SELECT COUNT(*) FROM contig WHERE id IN (%s)" % ",".join("?" * len(seqids)), seqids
    ).fetchone()[0]
    integrity = cur.execute("PRAGMA integrity_check").fetchone()[0]
    con.close()
    print(
        "genes total=%d ptr=%d | contigs total=%d ptr=%d | integrity=%s"
        % (total_genes, ptr_genes, total_contigs, ptr_contigs, integrity)
    )

    if args.lengths_js:
        path = Path(args.lengths_js)
        text = path.read_text(encoding="utf-8")
        prefix = "const chromosomes="
        if not text.startswith(prefix) or not text.rstrip().endswith(";"):
            raise SystemExit("Unexpected lengths.js format")
        payload = text[len(prefix):].rstrip()[:-1]
        data = json.loads(payload)
        chr_rows = []
        for seqid, info in regions.items():
            if info["name"].isdigit():
                n = int(info["name"])
                chr_rows.append([n, str(n), info["end"] - info["start"] + 1, "Chr%02d" % n, seqid])
        chr_rows.sort(key=lambda r: r[0])
        data["ptr"] = chr_rows
        path.write_text(prefix + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8", newline="\n")
        print("lengths.js ptr chromosomes=%d" % len(chr_rows))


if __name__ == "__main__":
    main()