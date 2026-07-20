/* eslint-disable @next/next/no-img-element */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { useTranslations } from "next-intl";

type GalleryImage = {
  id: string;
  url: string;
  thumbnailUrl?: string;
  originalUrl?: string;
  srcSet?: string;
  alt: string | null;
  title?: string | null;
  caption?: string | null;
  description?: string | null;
  isPrimary?: boolean;
};

const mobileVisibleCount = 4;
const thumbnailSize = 80;
const thumbnailGap = 8;
const defaultDesktopVisibleCount = 5;

export function ProductImageGallery({
  images,
  title,
  priority = false
}: {
  images: GalleryImage[];
  title: string;
  priority?: boolean;
}) {
  const t = useTranslations("productDetail");
  const initialImageId = images.find((image) => image.isPrimary)?.id ?? images[0]?.id ?? "";
  const [selectedImageId, setSelectedImageId] = useState(initialImageId);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [desktopVisibleCount, setDesktopVisibleCount] = useState(defaultDesktopVisibleCount);
  const [thumbnailStartIndex, setThumbnailStartIndex] = useState(0);
  const desktopThumbnailRailRef = useRef<HTMLDivElement>(null);
  const selectedImage = images.find((image) => image.id === selectedImageId) ?? images[0];
  const visibleCount = isDesktop ? desktopVisibleCount : mobileVisibleCount;
  const maxThumbnailStartIndex = Math.max(0, images.length - visibleCount);
  const visibleImages = images.slice(
    thumbnailStartIndex,
    Math.min(images.length, thumbnailStartIndex + visibleCount)
  );
  const canScrollBackward = thumbnailStartIndex > 0;
  const canScrollForward = thumbnailStartIndex < maxThumbnailStartIndex;

  function updateSelectedImage(imageId: string) {
    setSelectedImageId(imageId);
  }

  const selectAdjacentImage = useCallback((direction: -1 | 1) => {
    if (images.length < 2) return;
    const currentIndex = Math.max(0, images.findIndex((image) => image.id === selectedImageId));
    const nextIndex = (currentIndex + direction + images.length) % images.length;
    setSelectedImageId(images[nextIndex].id);
  }, [images, selectedImageId]);

  function scrollThumbnails(direction: "backward" | "forward") {
    setThumbnailStartIndex((current) => {
      if (direction === "backward") {
        return Math.max(0, current - 1);
      }

      return Math.min(maxThumbnailStartIndex, current + 1);
    });
  }

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 640px)");
    const updateViewport = () => setIsDesktop(mediaQuery.matches);

    updateViewport();
    mediaQuery.addEventListener("change", updateViewport);
    return () => mediaQuery.removeEventListener("change", updateViewport);
  }, []);

  useEffect(() => {
    if (!isDesktop || !desktopThumbnailRailRef.current) {
      setDesktopVisibleCount(defaultDesktopVisibleCount);
      return;
    }

    const element = desktopThumbnailRailRef.current;
    const updateVisibleCount = () => {
      const height = element.clientHeight;
      const nextCount = Math.max(
        1,
        Math.floor((height + thumbnailGap) / (thumbnailSize + thumbnailGap))
      );
      setDesktopVisibleCount(nextCount);
    };

    updateVisibleCount();

    const observer = new ResizeObserver(() => {
      updateVisibleCount();
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [isDesktop]);

  useEffect(() => {
    const selectedIndex = images.findIndex((image) => image.id === selectedImageId);
    if (selectedIndex === -1) {
      setSelectedImageId(images[0]?.id ?? "");
      setThumbnailStartIndex(0);
      return;
    }

    setThumbnailStartIndex((current) => {
      const clampedCurrent = Math.min(current, Math.max(0, images.length - visibleCount));
      if (selectedIndex < clampedCurrent) {
        return selectedIndex;
      }
      if (selectedIndex >= clampedCurrent + visibleCount) {
        return selectedIndex - visibleCount + 1;
      }

      return clampedCurrent;
    });
  }, [images, selectedImageId, visibleCount]);

  useEffect(() => {
    if (!isPreviewOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsPreviewOpen(false);
      } else if (event.key === "ArrowLeft") {
        selectAdjacentImage(-1);
      } else if (event.key === "ArrowRight") {
        selectAdjacentImage(1);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPreviewOpen, selectAdjacentImage]);

  return (
    <>
      <div className="grid items-start gap-3 sm:grid-cols-[96px_minmax(0,1fr)] sm:items-stretch">
        {images.length > 1 ? (
          <div className="self-stretch">
            {isDesktop ? (
              <div className="group relative hidden h-full min-h-[320px] w-20 overflow-hidden sm:block">
                <button
                  type="button"
                  className={`absolute left-1/2 top-1 z-10 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full bg-background/75 text-muted-foreground shadow-sm backdrop-blur transition-all hover:bg-background hover:text-foreground group-hover:opacity-100 group-focus-within:opacity-100 ${
                    canScrollBackward
                      ? "opacity-0"
                      : "pointer-events-none opacity-0"
                  }`}
                  onClick={() => scrollThumbnails("backward")}
                  disabled={!canScrollBackward}
                  aria-label={t("scrollThumbnailsUp")}
                >
                  <ChevronUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className={`absolute bottom-1 left-1/2 z-10 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full bg-background/75 text-muted-foreground shadow-sm backdrop-blur transition-all hover:bg-background hover:text-foreground group-hover:opacity-100 group-focus-within:opacity-100 ${
                    canScrollForward
                      ? "opacity-0"
                      : "pointer-events-none opacity-0"
                  }`}
                  onClick={() => scrollThumbnails("forward")}
                  disabled={!canScrollForward}
                  aria-label={t("scrollThumbnailsDown")}
                >
                  <ChevronDown className="h-4 w-4" />
                </button>

                <div ref={desktopThumbnailRailRef} className="h-full overflow-hidden">
                  <div className="grid auto-rows-[80px] content-start gap-2">
                    {visibleImages.map((image) => {
                      const isSelected = image.id === selectedImage?.id;

                      return (
                        <button
                          key={image.id}
                          type="button"
                          className={`h-20 w-20 rounded-md border bg-background p-1 transition-colors ${
                            isSelected ? "border-primary ring-2 ring-primary/20" : "hover:border-primary"
                          }`}
                          onClick={() => updateSelectedImage(image.id)}
                          onFocus={() => updateSelectedImage(image.id)}
                          onMouseEnter={() => updateSelectedImage(image.id)}
                        >
                          <img
                            src={image.thumbnailUrl || image.url}
                            alt={image.alt || title}
                            className="h-full w-full object-contain"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {!isDesktop ? (
              <div className="relative sm:hidden">
                <button
                  type="button"
                  className={`absolute left-1 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-background/75 text-muted-foreground shadow-sm backdrop-blur transition-colors hover:bg-background hover:text-foreground ${
                    canScrollBackward
                      ? "opacity-100"
                      : "pointer-events-none opacity-0"
                  }`}
                  onClick={() => scrollThumbnails("backward")}
                  disabled={!canScrollBackward}
                  aria-label={t("scrollThumbnailsLeft")}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className={`absolute right-1 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-background/75 text-muted-foreground shadow-sm backdrop-blur transition-colors hover:bg-background hover:text-foreground ${
                    canScrollForward
                      ? "opacity-100"
                      : "pointer-events-none opacity-0"
                  }`}
                  onClick={() => scrollThumbnails("forward")}
                  disabled={!canScrollForward}
                  aria-label={t("scrollThumbnailsRight")}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>

                <div className="overflow-hidden">
                  <div className="grid grid-cols-4 gap-2">
                    {visibleImages.map((image) => {
                      const isSelected = image.id === selectedImage?.id;

                      return (
                        <button
                          key={image.id}
                          type="button"
                          className={`aspect-square w-full rounded-md border bg-background p-1 transition-colors ${
                            isSelected ? "border-primary ring-2 ring-primary/20" : "hover:border-primary"
                          }`}
                          onClick={() => updateSelectedImage(image.id)}
                          onFocus={() => updateSelectedImage(image.id)}
                          onMouseEnter={() => updateSelectedImage(image.id)}
                        >
                          <img
                            src={image.thumbnailUrl || image.url}
                            alt={image.alt || title}
                            className="h-full w-full object-contain"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="hidden w-20 sm:block" aria-hidden="true" />
        )}
        {selectedImage ? (
          <figure className="space-y-2">
            <button
              type="button"
              className="flex aspect-square min-h-[320px] w-full items-center justify-center rounded-md border bg-muted p-1"
              onClick={() => setIsPreviewOpen(true)}
              aria-label={t("openPreview")}
            >
              <img
                src={selectedImage.url}
                srcSet={selectedImage.srcSet}
                sizes="(min-width: 1280px) 560px, (min-width: 640px) 50vw, 100vw"
                alt={selectedImage.alt || title}
                title={selectedImage.title || undefined}
                loading={priority ? "eager" : "lazy"}
                fetchPriority={priority ? "high" : undefined}
                decoding="async"
                className="max-h-full max-w-full object-contain"
              />
            </button>
            {selectedImage.caption ? (
              <figcaption className="text-center text-xs text-muted-foreground">{selectedImage.caption}</figcaption>
            ) : null}
          </figure>
        ) : (
          <div className="flex aspect-square min-h-[320px] items-center justify-center rounded-md border bg-muted text-sm text-muted-foreground">
            {t("noImages")}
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
            {t("closePreview")}
          </button>
          <img
            src={selectedImage.originalUrl || selectedImage.url}
            alt={selectedImage.alt || title}
            title={selectedImage.title || undefined}
            className="max-h-[90vh] max-w-[90vw] object-contain"
            onClick={(event) => event.stopPropagation()}
          />
          {images.length > 1 ? <><button type="button" aria-label={t("previousImage")} className="absolute start-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 text-foreground shadow hover:bg-background" onClick={(event) => { event.stopPropagation(); selectAdjacentImage(-1); }}><ChevronLeft className="h-5 w-5" /></button><button type="button" aria-label={t("nextImage")} className="absolute end-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 text-foreground shadow hover:bg-background" onClick={(event) => { event.stopPropagation(); selectAdjacentImage(1); }}><ChevronRight className="h-5 w-5" /></button></> : null}
        </div>
      ) : null}
    </>
  );
}
