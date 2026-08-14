type EthiopicEquivalenceGroup = string[][];

const ETHIOPIC_EQUIVALENCE_GROUPS: EthiopicEquivalenceGroup[] = [
  [
    ["ሀ", "ሁ", "ሂ", "ሃ", "ሄ", "ህ", "ሆ"],
    ["ኀ", "ኁ", "ኂ", "ኃ", "ኄ", "ኅ", "ኆ"],
    ["ሐ", "ሑ", "ሒ", "ሓ", "ሔ", "ሕ", "ሖ"],
  ],
  [
    ["አ", "ኡ", "ኢ", "ኣ", "ኤ", "እ", "ኦ"],
    ["ዐ", "ዑ", "ዒ", "ዓ", "ዔ", "ዕ", "ዖ"],
  ],
  [
    ["ሰ", "ሱ", "ሲ", "ሳ", "ሴ", "ስ", "ሶ", "ሷ"],
    ["ሠ", "ሡ", "ሢ", "ሣ", "ሤ", "ሥ", "ሦ", "ሧ"],
  ],
  [
    ["ጸ", "ጹ", "ጺ", "ጻ", "ጼ", "ጽ", "ጾ"],
    ["ፀ", "ፁ", "ፂ", "ፃ", "ፄ", "ፅ", "ፆ"],
  ],
];

const buildEquivalenceMap = (groups: EthiopicEquivalenceGroup[]) => {
  const map = new Map<string, string>();

  groups.forEach((variants) => {
    const canonical = variants[0] || [];
    for (let index = 0; index < canonical.length; index += 1) {
      const canonicalChar = canonical[index];
      if (!canonicalChar) continue;

      variants.forEach((variant) => {
        const variantChar = variant[index];
        if (!variantChar) return;
        map.set(variantChar, canonicalChar);
      });
    }
  });

  return map;
};

const ETHIOPIC_EQUIVALENCE_MAP = buildEquivalenceMap(
  ETHIOPIC_EQUIVALENCE_GROUPS,
);

export const normalizeEthiopicEquivalents = (text: string) => {
  let out = "";
  for (const ch of text) out += ETHIOPIC_EQUIVALENCE_MAP.get(ch) ?? ch;
  return out;
};

export const normalizeEthiopicEquivalentsNullable = (
  value: string | null | undefined,
) => {
  if (value == null) return value;
  return normalizeEthiopicEquivalents(value);
};
