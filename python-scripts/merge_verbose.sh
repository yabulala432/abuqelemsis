#!/usr/bin/env bash
set -euo pipefail

python3 << 'EOF'
import pandas as pd
import re
from datetime import datetime

# ----------------------------
# CONFIG
# ----------------------------

CATEGORY_FILE  = "ይዘት_የመጨረሻ.xlsx"
INVENTORY_FILE = "final_መጽሐፍት.xlsx"

timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
OUTPUT_FILE = f"merged_with_categories_{timestamp}.xlsx"

# ----------------------------
# UTILS
# ----------------------------

def normalize_code(val):
    if pd.isna(val):
        return None
    val = str(val).strip()
    val = re.sub(r"^[^\d]*", "", val)  # strip prefixes like ቅ.
    val = val.replace(" ", "")
    return val or None

def clean_headers(cols):
    return (
        cols.astype(str)
            .str.replace(r'\s+', '', regex=True)
            .str.replace('\u200f', '', regex=False)
            .str.strip()
    )

def find_column_by_keywords(columns, keywords):
    for col in columns:
        name = str(col).lower()
        for kw in keywords:
            if kw in name:
                return col
    return None

# ----------------------------
# LOAD CATEGORY FILE
# ----------------------------

print("\n📥 Loading category file:", CATEGORY_FILE)

cat_df = pd.read_excel(CATEGORY_FILE, sheet_name="Sheet1", engine="openpyxl")
cat_df.columns = clean_headers(cat_df.columns)

CATEGORY_KEYS = ["ይዘ"]
TITLE_KEYS    = ["ርዕስ"]
AUTHOR_KEYS   = ["ደራሲ"]
CODE_KEYS     = ["ኮድ"]


cat_col   = find_column_by_keywords(cat_df.columns, CATEGORY_KEYS)
title_col = find_column_by_keywords(cat_df.columns, TITLE_KEYS)
author_col= find_column_by_keywords(cat_df.columns, AUTHOR_KEYS)
code_col  = find_column_by_keywords(cat_df.columns, CODE_KEYS)

if not all([cat_col, title_col, author_col, code_col]):
    raise ValueError(
        f"❌ Category file column detection failed\n"
        f"   Category : {cat_col}\n"
        f"   Title    : {title_col}\n"
        f"   Author   : {author_col}\n"
        f"   Code     : {code_col}"
    )

cat_df[cat_col] = cat_df[cat_col].ffill()

cat_df["norm_code"]   = cat_df[code_col].apply(normalize_code)
cat_df["norm_title"]  = cat_df[title_col].astype(str).str.strip()
cat_df["norm_author"] = cat_df[author_col].astype(str).str.strip()

code_map = {}
title_author_map = {}

for _, r in cat_df.iterrows():
    cat = str(r[cat_col]).strip()

    if r["norm_code"]:
        code_map.setdefault(r["norm_code"], set()).add(cat)

    key = (r["norm_title"], r["norm_author"])
    title_author_map.setdefault(key, set()).add(cat)

print(f"   → Rows loaded         : {len(cat_df)}")
print(f"   → Unique codes        : {len(code_map)}")
print(f"   → Unique title+author : {len(title_author_map)}")

# ============================
# LOAD INVENTORY FILE
# ============================

print("\n📥 Loading inventory:", INVENTORY_FILE)

xls = pd.ExcelFile(INVENTORY_FILE, engine="openpyxl")

# detect sheets by name (0) → (8), NOT by order
sheet_regex = re.compile(r"\((\d)\)$")
target_sheets = [
    s for s in xls.sheet_names
    if sheet_regex.search(s)
    and int(sheet_regex.search(s).group(1)) <= 8
]

print(f"\n🎯 Target sheets detected ({len(target_sheets)}):")
for s in target_sheets:
    print("   -", s)

writer = pd.ExcelWriter(OUTPUT_FILE, engine="openpyxl")

# ============================
# PROCESS SHEETS
# ============================

print("\n🚀 Processing sheets...\n")

for sheet in target_sheets:
    df = pd.read_excel(xls, sheet_name=sheet, engine="openpyxl")

    print(f"📄 Sheet: {sheet}")
    print(f"   → Rows: {len(df)}")

    df.columns = clean_headers(df.columns)

    code_col = find_column_by_keywords(df.columns, ["ኮድ", "code", "የኮድ"])
    title_col = find_column_by_keywords(df.columns, ["ርዕስ", "አርዕስት", "title"])
    author_col = find_column_by_keywords(df.columns, ["ደራሲ", "author"])

    print(f"   → Code column   : {code_col}")
    print(f"   → Title column  : {title_col}")
    print(f"   → Author column : {author_col}")

    df["_norm_code"] = df[code_col].apply(normalize_code) if code_col else None

    matched_code = 0
    matched_fallback = 0
    categories = []

    for _, r in df.iterrows():
        cat = None

        # 1) CODE MATCH
        if code_col:
            code = r["_norm_code"]
            if code in code_map:
                cat = ", ".join(sorted(code_map[code]))
                matched_code += 1

        # 2) FALLBACK MATCH
        if cat is None and title_col and author_col:
            key = (str(r[title_col]).strip(), str(r[author_col]).strip())
            if key in title_author_map:
                cat = ", ".join(sorted(title_author_map[key]))
                matched_fallback += 1

        categories.append(cat)

    df["ይዘት"] = categories

    print(f"   → Matched by code     : {matched_code}")
    print(f"   → Matched by fallback : {matched_fallback}\n")

    df.drop(columns=["_norm_code"], errors="ignore", inplace=True)
    df.to_excel(writer, sheet_name=sheet, index=False)

writer.close()

print("\n✅ DONE")
print(f"📁 Output file: {OUTPUT_FILE}")
EOF
