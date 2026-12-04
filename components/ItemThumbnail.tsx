"use client";

import { useState } from "react";
import { Utensils } from "lucide-react";

const ITEM_IMAGES: Array<{ keywords: string[]; src: string }> = [
  { keywords: ["milk"], src: "/items/milk.jpg" },
  { keywords: ["chicken"], src: "/items/chicken.jpg" },
  { keywords: ["yogurt", "yoghurt"], src: "/items/yogurt.jpg" },
  { keywords: ["spinach", "lettuce", "salad"], src: "/items/spinach.jpg" },
  { keywords: ["egg"], src: "/items/eggs.jpg" },
  { keywords: ["bread", "toast", "bun"], src: "/items/bread.jpg" },
  { keywords: ["beef", "steak"], src: "/items/beef.jpg" },
  { keywords: ["fish", "salmon", "tuna"], src: "/items/fish.jpg" },
  { keywords: ["cheese"], src: "/items/cheese.jpg" },
  { keywords: ["apple", "banana", "berry", "fruit"], src: "/items/fruit.jpg" },
];

function getImageSrc(name: string): string | null {
  const lower = name.toLowerCase();
  const match = ITEM_IMAGES.find((entry) =>
    entry.keywords.some((kw) => lower.includes(kw))
  );
  return match ? match.src : null;
}

export function ItemThumbnail({ name }: { name: string }) {
  const [imgError, setImgError] = useState(false);
  const src = getImageSrc(name);

  if (!src || imgError) {
    return (
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-400 dark:bg-neutral-800 dark:text-neutral-500">
        <Utensils className="h-5 w-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      onError={() => setImgError(true)}
      className="h-11 w-11 shrink-0 rounded-lg border border-neutral-200 object-cover dark:border-neutral-800"
    />
  );
}