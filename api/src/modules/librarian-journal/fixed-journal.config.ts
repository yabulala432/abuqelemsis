import { JournalFieldType } from "./journal-field.model";

export type FixedJournalFieldDefinition = {
  key: string;
  label: string;
  field_type: JournalFieldType;
  options?: string[] | null;
  required: boolean;
  sort_order: number;
};

export const FIXED_JOURNAL_TEMPLATE_NAME = "Daily Librarian Service Journal";
export const FIXED_JOURNAL_TEMPLATE_DESCRIPTION =
  "System-managed fixed journal schema for librarian service entries.";

export const FIXED_JOURNAL_FIELDS: FixedJournalFieldDefinition[] = [
  {
    key: "newness",
    label: "Newness",
    field_type: "CHOICE",
    options: ["New", "Not New"],
    required: true,
    sort_order: 0,
  },
  {
    key: "age",
    label: "Age",
    field_type: "CHOICE",
    options: ["Child", "Adult"],
    required: true,
    sort_order: 1,
  },
  {
    key: "purpose",
    label: "Purpose",
    field_type: "CHOICE",
    options: ["Own Book", "Library Book"],
    required: true,
    sort_order: 2,
  },
];
