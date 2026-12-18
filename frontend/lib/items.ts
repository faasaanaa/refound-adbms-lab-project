
export type Item = {
  _id: string;
  ownerId: string;
  title: string;
  type: "lost" | "found";
  category: string;
  description?: string;
  color?: string;
  brand?: string;
  location: string;
  imageUrl?: string;
  occurredAt: string;
  createdAt: string;
  status: "open" | "resolved";
  isSeed?: boolean;
};

export type ItemResponse = {
  items: Item[];
  total: number;
  page: number;
  limit: number;
  pages: number;
};

export type ReportDraft = {
  title: string;
  type: "" | Item["type"];
  category: string;
  location: string;
  occurredAt: string;
  description: string;
  brand: string;
  color: string;
};

export const categories = [
  "Electronics",
  "Accessories",
  "Documents",
  "Bags",
  "Books",
  "Clothing",
  "Keys",
  "Other",
];

export function claimRestriction(item: Item, userId: string) {
  if (item.type !== "found") return "Claims are available for found reports.";
  if (item.isSeed) return "Demo reports cannot be claimed.";
  if (item.status !== "open") return "This report has already been resolved.";
  if (item.ownerId === userId) return "Other students can claim this item from your report.";
  return null;
}

export function formatDate(date: string) {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
