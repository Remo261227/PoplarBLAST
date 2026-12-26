#!/usr/bin/env python3
"""Build Populus trichocarpa v4.1 transcript / CDS / protein records in genes.sqlite.

Reads the NCBI GFF3 (gene / mRNA / CDS rows) and the matching genomic FASTA,
splices CDS segments, translates them with the standard code, checks whether
each CDS is complete (ATG ... stop, length multiple of 3, no internal stop and
no GFF partial flag), and marks the longest complete CDS per gene as default.

Usage:
  python build_ptr_transcripts.py --gff Populus_trichocarpa_GCA_000002775.4_genomic.gff \
      --genome Populus_trichocarpa_GCA_000002775.4_genomic.fna --db genes.sqlite
"""
import argparse
import json
import re
import sqlite3
import urllib.parse
from collections import defaultdict
from pathlib import Path

CODON = {
    "TTT": "F", "TTC": "F", "TTA": "L", "TTG": "L",
    "CTT": "L", "CTC": "L", "CTA": "L", "CTG": "L",
    "ATT": "I", "ATC": "I", "ATA": "I", "ATG": "M",
    "GTT": "V", "GTC": "V", "GTA": "V", "GTG": "V",
    "TCT": "S", "TCC": "S", "TCA": "S", "TCG": "S",
    "CCT": "P", "CCC": "P", "CCA": "P", "CCG": "P",
    "ACT": "T", "ACC": "T", "ACA": "T", "ACG": "T",
    "GCT": "A", "GCC": "A", "GCA": "A", "GCG": "A",
    "TAT": "Y", "TAC": "Y", "TAA": "*", "TAG": "*",
    "CAT": "H", "CAC": "H", "CAA": "Q", "CAG": "Q",
    "AAT": "N", "AAC": "N", "AAA": "K", "AAG": "K",
    "GAT": "D", "GAC": "D", "GAA": "E", "GAG": "E",
    "TGT": "C", "TGC": "C", "TGA": "*", "TGG": "W",
    "CGT": "R", "CGC": "R", "CGA": "R", "CGG": "R",
    "AGT": "S", "AGC": "S", "AGA": "R", "AGG": "R",
    "GGT": "G", "GGC": "G", "GGA": "G", "GGG": "G",
}
STOPS = {"TAA", "TAG", "TGA"}
COMP = str.maketrans("ACGTUNacgtun", "TGCAANtgcaan")


def rc(seq):
    return seq.translate(COMP)[::-1].upper()


def translate(seq):
    seq = seq.upper()
    aa = [CODON.get(seq[i:i + 3], "X") for i in range(0, len(seq) - 2, 3)]
    return "".join(aa)


def parse_attrs(text):
    out = {}
    for part in text.strip().split(";"):
        if "=" in part:
            key, value = part.split("=", 1)
            out[key] = urllib.parse.unquote(value)
    return out


def read_fasta(path):
    seqs = {}
    name, chunks = None, []
    with open(path, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            if line.startswith(">"):
                if name is not None:
                    seqs[name] = "".join(chunks).upper()
                name = line[1:].split()[0]
                chunks = []
            else:
                chunks.append(line)
    if name is not None:
        seqs[name] = "".join(chunks).upper()
    return seqs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gff", required=True)
    ap.add_argument("--genome", required=True)
    ap.add_argument("--db", required=True)
    ap.add_argument("--export-faa", default=None, help="optional protein FASTA for domain annotation")
    ap.add_argument("--export-map", default=None, help="optional JSON mapping for domain annotation")
    args = ap.parse_args()

    print("reading genome FASTA ...", flush=True)
    genome = read_fasta(args.genome)
    print("chromosomes:", len(genome), flush=True)

    gene_name = {}      # gene locus id -> Potri.xxx gene name
    gene_partial = set()
    transcripts = {}    # rna-Potri... -> dict
    cds_rows = defaultdict(list)  # rna id -> [(start, end, partial)]
    gene_count = 0
    with open(args.gff, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            if not line or line.startswith("#"):
                continue
            cols = line.rstrip("\n").split("\t")
            if len(cols) < 9:
                continue
            seqid, ftype, start, end, strand, attrs_s = (
                cols[0], cols[2], int(cols[3]), int(cols[4]), cols[6], cols[8]
            )
            a = parse_attrs(attrs_s)
            if ftype == "gene":
                gene_count += 1
                gid = a.get("ID", "")
                name = ""
                for item in a.get("Dbxref", "").split(","):
                    if item.startswith("Phytozome:"):
                        name = item.split(":", 1)[1]
                        break
                if not name:
                    name = a.get("Name") or gid.removeprefix("gene-")
                gene_name[gid] = name
                if a.get("partial") == "true":
                    gene_partial.add(gid)
            elif ftype == "mRNA":
                tid = a.get("ID", "").removeprefix("rna-")
                if not tid:
                    continue
                transcripts[tid] = {
                    "id": tid, "locus_gene": a.get("Parent", ""), "chr": seqid,
                    "lo": start, "hi": end, "strand": strand,
                    "product": a.get("product", ""), "partial": a.get("partial") == "true",
                }
            elif ftype == "CDS":
                for parent in a.get("Parent", "").split(","):
                    pid = parent.removeprefix("rna-")
                    if pid:
                        cds_rows[pid].append((start, end, a.get("partial") == "true", a))

    print("genes=%d transcripts=%d cds_parents=%d" % (gene_count, len(transcripts), len(cds_rows)), flush=True)

    rows = []
    exported = []
    mapping = {}
    complete_count = 0
    no_cds = 0
    missing_chr = 0
    for tid, t in transcripts.items():
        gene = gene_name.get(t["locus_gene"], t["locus_gene"])
        product = t["product"]
        cds = None
        aa = None
        cds_len = None
        aa_len = None
        complete = 0
        partial_flag = 1 if (t["partial"] or t["locus_gene"] in gene_partial) else 0
        protein_id = None
        segs = cds_rows.get(tid, [])
        if not segs:
            no_cds += 1
        elif t["chr"] not in genome:
            missing_chr += 1
        else:
            segs_sorted = sorted(segs, key=lambda x: x[0])
            if any(s[2] for s in segs_sorted):
                partial_flag = 1
            probe = None
            for s in segs_sorted:
                if s[3].get("protein_id"):
                    probe = s[3].get("protein_id")
                    break
            protein_id = probe or tid
            chr_seq = genome[t["chr"]]
            strand = t["strand"]
            raw = "".join(chr_seq[s - 1:e] for s, e, _, _ in segs_sorted)
            if strand == "-":
                raw = rc(raw)
            raw = raw.upper()
            cds = raw
            aa_full = translate(raw)
            if aa_full.endswith("*"):
                aa = aa_full[:-1]
            else:
                aa = aa_full
            cds_len = len(raw)
            aa_len = len(aa)
            if (
                not partial_flag
                and cds_len % 3 == 0
                and cds[:3] == "ATG"
                and cds[-3:] in STOPS
                and "*" not in aa
                and len(aa_full) >= 1
                and aa_full.endswith("*")
            ):
                complete = 1
                complete_count += 1
            mapping[protein_id] = {"gene": gene, "transcript": tid, "source": "ptr"}
            exported.append((protein_id, gene, tid, aa))
        rows.append((tid, gene, protein_id, product, cds, cds_len, aa, aa_len, complete, 0, t["strand"], t["chr"], t["lo"], t["hi"], partial_flag))

    # pick longest complete CDS per gene; if none complete, longest CDS overall
    by_gene = defaultdict(list)
    for r in rows:
        if r[4] is not None:
            by_gene[r[1]].append(r)
    selected = set()
    for gene, lst in by_gene.items():
        lst.sort(key=lambda r: (-r[8], -(r[5] or 0), r[0]))
        selected.add(lst[0][0])
    rows = [r[:9] + (1 if r[0] in selected else 0,) + r[10:] for r in rows]

    con = sqlite3.connect(args.db)
    cur = con.cursor()
    cur.execute("DROP TABLE IF EXISTS transcript")
    cur.execute("""
        CREATE TABLE transcript(
          id TEXT PRIMARY KEY, gene TEXT NOT NULL, protein TEXT, product TEXT,
          cds TEXT, cds_len INTEGER, aa TEXT, aa_len INTEGER,
          complete INTEGER NOT NULL DEFAULT 0, selected INTEGER NOT NULL DEFAULT 0,
          strand TEXT, chr TEXT, lo INTEGER, hi INTEGER,
          gff_partial INTEGER NOT NULL DEFAULT 0
        )
    """)
    cur.executemany(
        "INSERT INTO transcript VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", rows
    )
    cur.execute("CREATE INDEX transcript_gene ON transcript(gene)")
    cur.execute("CREATE INDEX transcript_protein ON transcript(protein)")
    cur.execute("CREATE INDEX transcript_selected ON transcript(gene, selected)")
    con.commit()
    cur.execute("ANALYZE")
    con.commit()
    integrity = cur.execute("PRAGMA integrity_check").fetchone()[0]
    n_tx = cur.execute("SELECT COUNT(*) FROM transcript").fetchone()[0]
    n_sel = cur.execute("SELECT COUNT(*) FROM transcript WHERE selected=1").fetchone()[0]
    n_complete = cur.execute("SELECT COUNT(*) FROM transcript WHERE complete=1").fetchone()[0]
    n_comp_sel = cur.execute("SELECT COUNT(*) FROM transcript WHERE selected=1 AND complete=1").fetchone()[0]
    n_genes = cur.execute("SELECT COUNT(DISTINCT gene) FROM transcript").fetchone()[0]
    con.close()
    print(
        "transcripts=%d genes=%d complete=%d selected=%d (complete-selected=%d) no_cds=%d missing_chr=%d integrity=%s"
        % (n_tx, n_genes, n_complete, n_sel, n_comp_sel, no_cds, missing_chr, integrity),
        flush=True,
    )

    if args.export_faa:
        seen = set()
        with open(args.export_faa, "w", encoding="utf-8", newline="\n") as fh:
            for protein, gene, tid, aa in exported:
                key = protein
                if key in seen or not aa:
                    continue
                seen.add(key)
                fh.write(">%s|%s|%s\n" % ("ptr", protein, gene))
                for i in range(0, len(aa), 60):
                    fh.write(aa[i:i + 60] + "\n")
        print("exported ptr proteins:", len(seen), flush=True)
    if args.export_map:
        with open(args.export_map, "w", encoding="utf-8") as fh:
            json.dump(mapping, fh, ensure_ascii=False)
        print("exported protein map:", len(mapping), flush=True)


if __name__ == "__main__":
    main()