/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";

type GalleryImage = {
  id: string;
  url: string;
  alt: string | null;
};

export function ProductImageGallery({
  images,
  title
}: {
  images: GalleryImage[];
  title: string;
}) {
  const [selectedImageId, setSelectedImageId] = useState(images[0]?.id ?? "");
  const selectedImage = images.find((image) => image.id === selectedImageId) ?? images[0];

  return (
    <div className="space-y-3">
      {selectedImage ? (
        <div className="flex aspect-square items-center justify-center rounded-md border bg-muted">
          <img
            src={selectedImage.url}
            alt={selectedImage.alt ?? title}
            className="max-h-full max-w-full object-contain"
          />
        </div>
      ) : (
        <div className="flex aspect-square items-center justify-center rounded-md border bg-muted text-sm text-muted-foreground">
          No image
        </div>
      )}
      {images.length > 1 ? (
        <div className="grid grid-cols-5 gap-2">
          {images.map((image) => {
            const isSelected = image.id === selectedImage?.id;

            return (
              <button
                key={image.id}
                type="button"
                className={`aspect-square rounded-md border bg-background p-1 ${isSelected ? "border-primary ring-2 ring-primary/20" : "hover:border-primary"}`}
                onClick={() => setSelectedImageId(image.id)}
                onFocus={() => setSelectedImageId(image.id)}
                onMouseEnter={() => setSelectedImageId(image.id)}
              >
                <img
                  src={image.url}
                  alt={image.alt ?? title}
                  className="h-full w-full object-contain"
                />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
