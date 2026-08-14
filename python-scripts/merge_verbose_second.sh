#!/usr/bin/env bash
set -euo pipefail

python3 << 'PY'
import pandas as pd
import re
import unicodedata
from datetime import datetime
from collections import defaultdict
from difflib import SequenceMatcher

# ----------------------------
# CONFIG
# ----------------------------

CATEGORY_FILE  = "ይዘት.xlsx"
INVENTORY_FILE = "final_መጻሕፍት.xlsx"

timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
OUTPUT_FILE = f"second_merged_FINAL_{timestamp}.xlsx"

FUZZY_TITLE_THRESHOLD = 0.85
MAX_UNMATCHED_SAMPLE = 300

# ----------------------------
# NORMALIZATION
# ----------------------------

def norm_unicode(s):
    if s is None:
        return ""
    return unicodedata.normalize("NFKC", str(s))

def normalize_code(val):
    if isinstance(val, pd.Series):
        val = val.iloc[0]

    if pd.isna(val):
        return []

    raw = norm_unicode(val)
    parts = re.split(r"[,\s/|\\;\n]+", raw)

    out = []
    for p in parts:
        digits = re.sub(r"\D", "", p)
        if digits:
            digits = digits.lstrip("0") or "0"
            out.append(digits)

    return out

def normalize_text(s):
    if isinstance(s, pd.Series):
        s = s.iloc[0]

    if pd.isna(s):
        return ""

    s = norm_unicode(s).lower()
    s = re.sub(r'[^\w\s\u1200-\u137f]', ' ', s)
    s = re.sub(r'\s+', ' ', s).strip()
    return s

def clean_headers(cols):
    return (
        cols.astype(str)
            .str.replace(r'\s+', ' ', regex=True)
            .str.replace('\u200f', '', regex=False)
            .str.strip()
    )

def dedup_columns(df):
    df = df.copy()
    df.columns = clean_headers(df.columns)
    return df.loc[:, ~df.columns.duplicated()]

def find_column_by_keywords(columns, keywords):
    cols = list(columns)
    low = [str(c).lower() for c in cols]

    for kw in keywords:
        kw = kw.lower()
        for i, c in enumerate(low):
            if kw in c:
                return cols[i]

    for kw in keywords:
        for i, c in enumerate(low):
            if SequenceMatcher(None, kw.lower(), c).ratio() > 0.85:
                return cols[i]

    return None

# ----------------------------
# LOAD CATEGORY FILE
# ----------------------------

print(f"\n📥 Loading category file: {CATEGORY_FILE}")
xls_cat = pd.ExcelFile(CATEGORY_FILE, engine="openpyxl")
print(f"   → Sheets: {xls_cat.sheet_names}")

cat_frames = []
for s in xls_cat.sheet_names:
    df = pd.read_excel(xls_cat, sheet_name=s, engine="openpyxl")
    df = dedup_columns(df)
    df["__sheet"] = s
    cat_frames.append(df)

cat_df = pd.concat(cat_frames, ignore_index=True)

CATEGORY_KEYS = ["ይዘ", "ይዘት", "category"]
TITLE_KEYS    = ["ርዕስ", "title"]
AUTHOR_KEYS   = ["ደራሲ", "author"]
CODE_KEYS     = ["ኮድ", "code"]

cat_col    = find_column_by_keywords(cat_df.columns, CATEGORY_KEYS)
title_col  = find_column_by_keywords(cat_df.columns, TITLE_KEYS)
author_col = find_column_by_keywords(cat_df.columns, AUTHOR_KEYS)
code_col   = find_column_by_keywords(cat_df.columns, CODE_KEYS)

print("\n   → Detected columns:")
print(f"      category : {cat_col}")
print(f"      title    : {title_col}")
print(f"      author   : {author_col}")
print(f"      code     : {code_col}")

if not cat_col:
    raise SystemExit("❌ Category column not detected")

cat_df[cat_col] = cat_df[cat_col].ffill()

code_map = defaultdict(set)
title_author_map = defaultdict(set)
category_set = set()

for _, r in cat_df.iterrows():
    cat = str(r[cat_col]).strip()
    if not cat or cat.lower() in ("nan","none"):
        continue

    category_set.add(cat)

    if code_col:
        for c in normalize_code(r[code_col]):
            code_map[c].add(cat)

    if title_col or author_col:
        t = normalize_text(r[title_col]) if title_col else ""
        a = normalize_text(r[author_col]) if author_col else ""
        if t or a:
            title_author_map[(t,a)].add(cat)

print(f"\n   → Total rows: {len(cat_df)}")
print(f"   → Categories: {len(category_set)}")
print(f"   → Codes: {len(code_map)}")
print(f"   → Title+Author pairs: {len(title_author_map)}")

# ----------------------------
# LOAD INVENTORY FILE
# ----------------------------

print(f"\n📥 Loading inventory: {INVENTORY_FILE}")
xls_inv = pd.ExcelFile(INVENTORY_FILE, engine="openpyxl")

sheet_regex = re.compile(r"\((\d+)\)$")
target_sheets = [s for s in xls_inv.sheet_names if sheet_regex.search(s) and int(sheet_regex.search(s).group(1)) <= 8]

if not target_sheets:
    print("   → No (0)-(8) sheets detected → Using ALL")
    target_sheets = xls_inv.sheet_names

print("\n🎯 Target sheets:")
for s in target_sheets:
    print("   -", s)

writer = pd.ExcelWriter(OUTPUT_FILE, engine="openpyxl")

stats_all = []
unmatched_samples = []
total_rows = 0
total_matched = 0

# ----------------------------
# PROCESS INVENTORY
# ----------------------------

print("\n🚀 Processing inventory...\n")

for sheet in target_sheets:
    df = pd.read_excel(xls_inv, sheet_name=sheet, engine="openpyxl")
    df = dedup_columns(df)

    code_col_i   = find_column_by_keywords(df.columns, ["ኮድ","code"])
    title_col_i  = find_column_by_keywords(df.columns, ["ርዕስ","title"])
    author_col_i = find_column_by_keywords(df.columns, ["ደራሲ","author"])

    print(f"📄 Sheet: {sheet}")
    print(f"   → Code:{code_col_i}, Title:{title_col_i}, Author:{author_col_i}")
    print(f"   → Rows:{len(df)}")

    matched_code = matched_title = matched_fuzzy = unmatched = 0
    categories = []

    for _, r in df.iterrows():
        found = None

        # 1) Code match
        if code_col_i:
            for code in normalize_code(r[code_col_i]):
                if code in code_map:
                    found = ", ".join(sorted(code_map[code]))
                    matched_code += 1
                    break

        # 2) Title+Author match
        if not found:
            key = (
                normalize_text(r[title_col_i]) if title_col_i else "",
                normalize_text(r[author_col_i]) if author_col_i else ""
            )
            if key in title_author_map:
                found = ", ".join(sorted(title_author_map[key]))
                matched_title += 1

        # 3) Fuzzy fallback
        if not found and FUZZY_TITLE_THRESHOLD:
            best = 0
            best_cat = None
            target = " ".join(key)

            for (t,a), cats in title_author_map.items():
                score = SequenceMatcher(None, target, f"{t} {a}").ratio()
                if score > best:
                    best = score
                    best_cat = cats

            if best >= FUZZY_TITLE_THRESHOLD:
                found = ", ".join(sorted(best_cat))
                matched_fuzzy += 1

        if not found:
            unmatched += 1
            if len(unmatched_samples) < MAX_UNMATCHED_SAMPLE:
                unmatched_samples.append({
                    "sheet": sheet,
                    "code": r.get(code_col_i),
                    "title": r.get(title_col_i),
                    "author": r.get(author_col_i),
                })
        else:
            total_matched += 1

        categories.append(found)

    df["ይዘት"] = categories
    df.to_excel(writer, sheet_name=str(sheet)[:31], index=False)

    stats = {
        "sheet": sheet,
        "rows": len(df),
        "matched_by_code": matched_code,
        "matched_by_title": matched_title,
        "matched_by_fuzzy": matched_fuzzy,
        "unmatched": unmatched,
        "match_%": round(100*(len(df)-unmatched)/max(1,len(df)),2)
    }

    stats_all.append(stats)
    total_rows += len(df)

    print(f"   → Code:{matched_code}, Title:{matched_title}, Fuzzy:{matched_fuzzy}, Unmatched:{unmatched}, %:{stats['match_%']}")

# ----------------------------
# WRITE OUTPUT
# ----------------------------

pd.DataFrame(stats_all).to_excel(writer, sheet_name="DIAGNOSTICS", index=False)

summary = {
    "total_rows": total_rows,
    "total_matched": total_matched,
    "total_unmatched": total_rows - total_matched,
    "distinct_categories": len(category_set),
    "unique_codes": len(code_map),
    "unique_title_author": len(title_author_map)
}

pd.DataFrame([summary]).to_excel(writer, sheet_name="SUMMARY", index=False)
pd.DataFrame(unmatched_samples).to_excel(writer, sheet_name="UNMATCHED_SAMPLES", index=False)

writer.close()

print("\n🔥 DONE")
print(summary)
print(f"\n📁 Output: {OUTPUT_FILE}")
PY
