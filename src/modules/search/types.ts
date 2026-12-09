export type SearchKind = "customer" | "lead" | "quote" | "invoice";

export type SearchResult = {
  kind: SearchKind;
  id: string;
  title: string;
  subtitle: string | null;
  number: number | null;
  status: string | null;
  totalMinor: number | null;
  currencyCode: string | null;
};
