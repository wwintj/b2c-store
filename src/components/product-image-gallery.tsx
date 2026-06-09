/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";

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
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const selectedImage = images.find((image) => image.id === selectedImageId) ?? images[0];

  useEffect(() => {
    if (!isPreviewOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsPreviewOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPreviewOpen]);

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[80px_minmax(0,1fr)]">
        {images.length > 1 ? (
          <div className="flex max-h-[520px] gap-2 overflow-x-auto sm:flex-col sm:overflow-y-auto sm:overflow-x-hidden">
            {images.map((image) => {
              const isSelected = image.id === selectedImage?.id;

              return (
                <button
                  key={image.id}
                  type="button"
                  className={`h-20 w-20 flex-none rounded-md border bg-background p-1 ${isSelected ? "border-primary ring-2 ring-primary/20" : "hover:border-primary"}`}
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
        {selectedImage ? (
          <button
            type="button"
            className="flex aspect-square min-h-[320px] items-center justify-center rounded-md border bg-muted p-3"
            onClick={() => setIsPreviewOpen(true)}
            aria-label="Open product image preview"
          >
            <img
              src={selectedImage.url}
              alt={selectedImage.alt ?? title}
              className="max-h-full max-w-full object-contain"
            />
          </button>
        ) : (
          <div className="flex aspect-square min-h-[320px] items-center justify-center rounded-md border bg-muted text-sm text-muted-foreground">
            No image
          </div>
        )}
      </div>

      {isPreviewOpen && selectedImage ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setIsPreviewOpen(false)}
        >
          <button
            type="button"
            className="absolute right-4 top-4 rounded-full bg-background px-3 py-1 text-sm font-medium text-foreground"
            onClick={(event) => {
              event.stopPropagation();
              setIsPreviewOpen(false);
            }}
          >
            Close
          </button>
          <img
            src={selectedImage.url}
            alt={selectedImage.alt ?? title}
            className="max-h-[90vh] max-w-[90vw] object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      ) : null}
    </>
  );
}
