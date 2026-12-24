import { Container, clx } from "@modules/common/components/ui"
import Image from "next/image"
import React from "react"

import PlaceholderImage from "@modules/common/icons/placeholder-image"

type ThumbnailProps = {
  thumbnail?: string | null
  images?: { url?: string }[] | null
  size?: "small" | "medium" | "large" | "full" | "square"
  isFeatured?: boolean
  className?: string
  imageClassName?: string
  /** Real alt text for the product photo — the product's title, passed by
   * product-rendering callers. Callers that render a line item next to its
   * own visible title (cart, orders) may omit it. */
  alt?: string
  "data-testid"?: string
}

const Thumbnail: React.FC<ThumbnailProps> = ({
  thumbnail,
  images,
  size = "small",
  isFeatured,
  className,
  imageClassName,
  alt,
  "data-testid": dataTestid,
}) => {
  const initialImage = thumbnail || images?.[0]?.url

  return (
    <Container
      className={clx(
        "relative w-full overflow-hidden p-4 bg-paper-surface border border-paper-borderSoft rounded-specimen group-hover:border-paper-border transition-colors ease-in-out duration-150",
        className,
        {
          "aspect-[11/14]": isFeatured,
          "aspect-square": !isFeatured,
          "w-[180px]": size === "small",
          "w-[290px]": size === "medium",
          "w-[440px]": size === "large",
          "w-full": size === "full",
        }
      )}
      data-testid={dataTestid}
    >
      <ImageOrPlaceholder
        image={initialImage}
        size={size}
        imageClassName={imageClassName}
        alt={alt}
      />
    </Container>
  )
}

const ImageOrPlaceholder = ({
  image,
  size,
  imageClassName,
  alt,
}: Pick<ThumbnailProps, "size" | "imageClassName" | "alt"> & {
  image?: string
}) => {
  return image ? (
    <Image
      src={image}
      alt={alt ?? "Thumbnail"}
      className={clx(
        imageClassName
          ? "absolute inset-0 object-center"
          : "absolute inset-0 object-cover object-center",
        imageClassName
      )}
      draggable={false}
      quality={50}
      sizes="(max-width: 576px) 280px, (max-width: 768px) 360px, (max-width: 992px) 480px, 800px"
      fill
    />
  ) : (
    <div className="w-full h-full absolute inset-0 flex items-center justify-center">
      <PlaceholderImage size={size === "small" ? 16 : 24} />
    </div>
  )
}

export default Thumbnail
