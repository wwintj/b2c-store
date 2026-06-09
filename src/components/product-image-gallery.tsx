/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState } from "react";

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
  const thumbnailListRef = useRef<HTMLDivElement>(null);
  const [selectedImageId, setSelectedImageId] = useState(images[0]?.id ?? "");
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);
  const selectedImage = images.find((image) => image.id === selectedImageId) ?? images[0];

  function updateScrollState() {
    const element = thumbnailListRef.current;
    if (!element) {
      setCanScrollUp(false);
      setCanScrollDown(false);
      return;
    }

    setCanScrollUp(element.scrollTop > 0);
    setCanScrollDown(element.scrollTop + element.clientHeight < element.scrollHeight - 1);
  }

  function scrollThumbnails(direction: "up" | "down") {
    thumbnailListRef.current?.scrollBy({
      top: direction === "up" ? -96 : 96,
      behavior: "smooth"
    });
  }

  useEffect(() => {
    updateScrollState();
  }, [images.length]);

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
      <div className="grid items-start gap-3 sm:grid-cols-[80px_minmax(0,1fr)]">
        {images.length > 1 ? (
          <div className="group relative h-full min-h-[320px] self-stretch">
            <button
              type="button"
              className="absolute left-0 right-0 top-0 z-10 hidden h-8 rounded-md border bg-background/90 text-xs opacity-0 shadow-sm transition-opacity disabled:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 disabled:group-hover:opacity-30 disabled:group-focus-within:opacity-30 sm:block"
              onClick={() => scrollThumbnails("up")}
              disabled={!canScrollUp}
              aria-label="向上捲動縮略圖"
            >
              ▲
            </button>
            <div
              ref={thumbnailListRef}
              className="flex h-full max-h-[520px] gap-2 overflow-x-auto [scrollbar-width:none] sm:flex-col sm:overflow-y-auto sm:overflow-x-hidden sm:py-9 [&::-webkit-scrollbar]:hidden"
              onScroll={updateScrollState}
            >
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
            <button
              type="button"
              className="absolute bottom-0 left-0 right-0 z-10 hidden h-8 rounded-md border bg-background/90 text-xs opacity-0 shadow-sm transition-opacity disabled:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 disabled:group-hover:opacity-30 disabled:group-focus-within:opacity-30 sm:block"
              onClick={() => scrollThumbnails("down")}
              disabled={!canScrollDown}
              aria-label="向下捲動縮略圖"
            >
              ▼
            </button>
          </div>
        ) : null}
        {selectedImage ? (
          <button
            type="button"
            className="flex aspect-square min-h-[320px] items-center justify-center rounded-md border bg-muted p-1"
            onClick={() => setIsPreviewOpen(true)}
            aria-label="開啟產品圖片預覽"
          >
            <img
              src={selectedImage.url}
              alt={selectedImage.alt ?? title}
              className="max-h-full max-w-full object-contain"
            />
          </button>
        ) : (
          <div className="flex aspect-square min-h-[320px] items-center justify-center rounded-md border bg-muted text-sm text-muted-foreground">
            暫無圖片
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
            關閉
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
