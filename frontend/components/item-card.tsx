
"use client";

import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import {
  ArrowUpRight,
  MapPin,
  PackageSearch,
  Headphones,
  Backpack,
  BookOpen,
  KeyRound,
  FileText,
  Watch,
  Shirt,
} from "lucide-react";

import { type Item, formatDate } from "../lib/items";

const icons = {
  Electronics: Headphones,
  Accessories: Watch,
  Documents: FileText,
  Bags: Backpack,
  Books: BookOpen,
  Clothing: Shirt,
  Keys: KeyRound,
  Other: PackageSearch,
};

export default function ItemCard({
  item,
  onDetails,
  onClaim,
  claimSubmitted,
}: {
  item: Item;
  onDetails: () => void;
  onClaim?: () => void;
  claimSubmitted: boolean;
}) {
  const Icon =
    icons[item.category as keyof typeof icons] ||
    PackageSearch;

  const reducedMotion = useReducedMotion();

  return (
    <motion.article
      layout={!reducedMotion}
      initial={reducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="discovery-card"
    >
      <button type="button" className="item-details-button" onClick={onDetails} aria-label={`View details for ${item.title}`}>
        <div className="item-picture">
          {item.imageUrl ? (
            <Image src={item.imageUrl} alt={item.title} fill sizes="(max-width: 640px) 100vw, (max-width: 900px) 50vw, 33vw" unoptimized />
          ) : (
            <div className="h-full grid place-items-center">
              <Icon size={64} strokeWidth={0.8} color="#8c857b" />
            </div>
          )}

          <div className="absolute top-4 left-4 right-4 flex justify-between items-center">
            <span className={`item-tag ${item.type}`}>
              {item.type.toUpperCase()}
            </span>

            <span className="bg-black/60 px-2 py-1 rounded text-xs text-white">
              {formatDate(item.createdAt)}
            </span>
          </div>
        </div>

        <div className="item-body">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-lg font-medium">
              {item.title}
            </h3>

            <div className="w-9 h-9 rounded-full bg-white/5 grid place-items-center">
              <ArrowUpRight size={18} />
            </div>
          </div>

          <p className="flex gap-2 items-center text-sm text-[#a49f96] mt-2">
            <MapPin size={14} />
            {item.location}
          </p>

          {item.description && (
            <p className="item-description mt-4">
              {item.description}
            </p>
          )}

          <div className="flex gap-2 mt-4 text-xs text-[#a49f96]">
            <span>{item.category}</span>
            <span>·</span>
            <span>{item.status}</span>
            {item.isSeed && <span>· Demo record</span>}
          </div>
        </div>
      </button>
      {(onClaim || claimSubmitted) && (
        <div className="px-[22px] pb-[22px]">
          {claimSubmitted ? (
            <p className="muted text-sm">Claim submitted</p>
          ) : (
            <button type="button" className="ivory-button w-full" onClick={onClaim} aria-label={`Claim this item: ${item.title}`}>
              Claim this item
            </button>
          )}
        </div>
      )}
    </motion.article>
  );
}
