#!/usr/bin/env python3
"""Collect precomputed NCBI CDD 'Region' annotations for Populus trichocarpa v4.1 proteins.

The NCBI GenBank protein records for the v4.1 annotation (PNT*/KAI* accessions)
carry Region features computed from CDD/Pfam. Fetching those records in batches
avoids bundling a multi-GB HMM database in the desktop app.

Usage:
  python build_domains_ncbi.py --db genes.sqlite --cache cache/ptr_gb --source ptr
  python build_domains_ncbi.py --db genes.sqlite --cache cache/ptr_gb --source ptr --load-only
"""
import argparse
import gzip
import hashlib
import json
import os
import re
import sqlite3
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

UA = {"User-Agent": "PoplarBLAST/1.3 annotation builder"}
REGION_RE = re.compile(r"^     Region          ([^\n]+)\n((?:                     [^\n]*\n)+)", re.M)


def parse_location(loc):
    m = re.search(r"(\d+)\.\.(\d+)", loc)
    if m:
        return int(m.group(1)), int(m.group(2))
    m = re.search(r"(\d+)", loc)
    if m:
        return int(m.group(1)), int(m.group(1))
    return None


def parse_gb_record(rec):
    vid = None
    m = re.search(r"^VERSION\s+(\S+)", rec, re.M)
    if m:
        vid = m.group(1)
    else:
        m = re.search(r"^ACCESSION\s+(\S+)", rec, re.M)
        if m:
            vid = m.group(1)
    if not vid:
        return None, []
    domains = []
    for m in REGION_RE.finditer(rec):
        loc = m.group(1).strip()
        se = parse_location(loc)
        if not se:
            continue
        block = m.group(2)
        # unfold qualifier lines
        q = defaultdict(list)
        cur = None
        for line in block.splitlines():
            line = line.strip()
            if not line:
                continue
            if line.startswith("/"):
                if "=" in line:
                    k, v = line[1:].split("=", 1)
                    cur = k
                    q[cur].append(v.strip('"'))
                else:
                    cur = line[1:]
                    q[cur].append("")
            elif cur:
                q[cur].append(line)
        name = " ".join(q.get("region_name", [])).strip('"')
        note = " ".join(q.get("note", [])).strip('"')
        xrefs = " ".join(q.get("db_xref", []))
        pm = re.search(r"pfam\d+", note, re.I)
        if pm:
            num = re.search(r"\d+", pm.group(0)).group(0)
            acc = "PF" + num
        else:
            xm = re.search(r"(CDD:\d+|SM\d+|COG\d+|TIGR\d+|PRK\d+)", xrefs)
            acc = xm.group(1) if xm else ""
        domains.append({
            "name": name or "未命名结构域", "acc": acc,
            "description": note, "start": se[0], "end": se[1],
        })
    return vid, domains


def fetch_batch(ids, retries=4):
    data = urllib.parse.urlencode({
        "db": "protein", "id": ",".join(ids), "rettype": "gb", "retmode": "text",
    }).encode()
    req = urllib.request.Request(
        "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi",
        data=data, headers=UA,
    )
    last = None
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError("NCBI efetch failed: %s" % last)


def load_cache(cache_dir):
    cache_dir = Path(cache_dir)
    cache_dir.mkdir(parents=True, exist_ok=True)
    domains = defaultdict(list)
    records_seen = set()
    for f in sorted(cache_dir.glob("*.gb.txt")):
        txt = f.read_text(encoding="utf-8", errors="replace")
        for rec in txt.split("\n//"):
            vid, dlist = parse_gb_record(rec)
            if not vid:
                continue
            records_seen.add(vid)
            if dlist:
                domains[vid] = dlist
    return domains, records_seen


def load_gpff(gz_path):
    """Parse NCBI protein.gpff.gz (GenBank flat file) without network calls."""
    domains = defaultdict(list)
    records_seen = set()
    opener = gzip.open if str(gz_path).lower().endswith(".gz") else open
    buf = []
    with opener(gz_path, "rt", encoding="utf-8", errors="replace") as fh:
        for line in fh:
            if line.startswith("//"):
                rec = "".join(buf)
                buf = []
                vid, dlist = parse_gb_record(rec)
                if vid:
                    records_seen.add(vid)
                    if dlist:
                        domains[vid] = dlist
                        base = vid.split(".")[0]
                        if base != vid:
                            domains.setdefault(base, dlist)
            else:
                buf.append(line)
    return domains, records_seen


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", required=True)
    ap.add_argument("--cache", default="")
    ap.add_argument("--gpff", default="", help="NCBI protein.gpff.gz; parsed locally, no efetch")
    ap.add_argument("--source", default="ptr")
    ap.add_argument("--batch", type=int, default=250)
    ap.add_argument("--delay", type=float, default=0.4)
    ap.add_argument("--load-only", action="store_true")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--write-table", action="store_true", default=True)
    args = ap.parse_args()

    con = sqlite3.connect(args.db)
    con.row_factory = sqlite3.Row
    if args.source == "ptr":
        rows = con.execute(
            "SELECT id, gene, protein, aa FROM transcript WHERE protein IS NOT NULL AND aa IS NOT NULL"
        ).fetchall()
    else:
        raise SystemExit("unsupported source for this script")
    ids = sorted({r["protein"] for r in rows})
    if args.limit:
        ids = ids[:args.limit]
    print("unique proteins:", len(ids), flush=True)

    if args.gpff:
        domains_by_protein, seen = load_gpff(args.gpff)
        print("gpff records=%d proteins_with_domains=%d" % (len(seen), len(domains_by_protein)), flush=True)
    else:
        if not args.cache:
            raise SystemExit("--cache or --gpff is required")
        cache_dir = Path(args.cache)
        cache_dir.mkdir(parents=True, exist_ok=True)
        if not args.load_only:
            for bi in range(0, len(ids), args.batch):
                chunk = ids[bi:bi + args.batch]
                key = hashlib.sha1(("\n".join(chunk)).encode()).hexdigest()[:16]
                out = cache_dir / ("%04d_%s.gb.txt" % (bi // args.batch, key))
                if out.exists() and out.stat().st_size > 0:
                    continue
                txt = fetch_batch(chunk)
                out.write_text(txt, encoding="utf-8")
                nrec = txt.count("\n//")
                print("fetched %d/%d (%d records, %.1f KB)" % (bi + len(chunk), len(ids), nrec, len(txt) / 1024), flush=True)
                time.sleep(args.delay)
        domains_by_protein, seen = load_cache(cache_dir)
        print("cache records=%d proteins_with_domains=%d" % (len(seen), len(domains_by_protein)), flush=True)

    # Build hash -> (protein, gene) lookup for all source proteins; store protein_seq table.
    seq_rows = []
    hash_to_protein = {}
    protein_to_gene = {}
    for r in rows:
        aa = (r["aa"] or "").upper()
        h = hashlib.sha256(aa.encode()).hexdigest()
        protein_to_gene[r["protein"]] = r["gene"]
        seq_rows.append((args.source, r["protein"], r["gene"], h, len(aa)))
        if h not in hash_to_protein:
            hash_to_protein[h] = (r["protein"], r["gene"])

    cur = con.cursor()
    cur.execute("DROP TABLE IF EXISTS domains")
    cur.execute("""
        CREATE TABLE domains(
          source TEXT NOT NULL, protein TEXT NOT NULL, gene TEXT, seq_hash TEXT,
          name TEXT, acc TEXT, description TEXT,
          start INTEGER, end INTEGER, hmm_from INTEGER, hmm_to INTEGER,
          i_evalue REAL, score REAL,
          PRIMARY KEY (source, protein, name, start, end)
        )
    """)
    cur.execute("CREATE INDEX domains_gene ON domains(gene)")
    cur.execute("CREATE INDEX domains_protein ON domains(protein)")
    cur.execute("CREATE INDEX domains_hash ON domains(seq_hash)")
    cur.execute("DROP TABLE IF EXISTS protein_seq")
    cur.execute("""
        CREATE TABLE protein_seq(
          source TEXT NOT NULL, protein TEXT NOT NULL, gene TEXT,
          seq_hash TEXT, aa_len INTEGER,
          PRIMARY KEY (source, protein)
        )
    """)
    cur.execute("CREATE INDEX protein_seq_hash ON protein_seq(seq_hash)")

    d_rows = []
    by_protein = defaultdict(list)
    for r in rows:
        aa = (r["aa"] or "").upper()
        h = hashlib.sha256(aa.encode()).hexdigest()
        for d in domains_by_protein.get(r["protein"], []):
            by_protein[r["protein"]].append(d)
            d_rows.append((
                args.source, r["protein"], r["gene"], h, d["name"], d["acc"], d["description"],
                d["start"], d["end"], None, None, None, None,
            ))
    # dedupe exact same region entries
    dedup = {}
    for d in d_rows:
        dedup[(d[0], d[1], d[4], d[7], d[8])] = d
    d_rows = list(dedup.values())
    cur.executemany("INSERT OR REPLACE INTO protein_seq VALUES(?,?,?,?,?)", seq_rows)
    cur.executemany("INSERT OR REPLACE INTO domains VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)", d_rows)
    con.commit()
    cur.execute("ANALYZE")
    con.commit()
    integrity = cur.execute("PRAGMA integrity_check").fetchone()[0]
    print("protein_seq=%d domains=%d proteins_with_domains=%d integrity=%s" % (
        len(seq_rows), len(d_rows), len({d[1] for d in d_rows}), integrity), flush=True)
    con.close()


if __name__ == "__main__":
    main()