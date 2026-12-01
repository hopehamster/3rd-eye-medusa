import LocalizedClientLink from "@modules/common/components/localized-client-link"

export type BreadcrumbItem = {
  label: string
  /** Omit on the current page — it renders as the trail's end. */
  href?: string
}

/**
 * Breadcrumb trail (issue #357) — one line at the top of the store,
 * shelf, and product pages saying where the shopper is: Store, then
 * Shelf, then Product.
 *
 * Pattern follows the standard breadcrumb shape: a nav landmark
 * labelled "Breadcrumbs", an ordered list (order is the hierarchy),
 * the current page marked aria-current="page", and separators drawn
 * by CSS (the li::before below) so they stay out of the accessibility
 * tree. Plain text links on the paper system; the current page is set
 * in the text colour and a medium weight so it does not rely on
 * colour alone.
 */
const Breadcrumbs = ({ items }: { items: BreadcrumbItem[] }) => {
  return (
    <nav aria-label="Breadcrumbs" className="font-humanist">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-paper-muted">
        {items.map((item, i) => {
          const isCurrent = i === items.length - 1
          return (
            <li
              key={`${item.label}-${i}`}
              className="flex items-center gap-x-2 [&:not(:first-child)]:before:text-paper-faint [&:not(:first-child)]:before:content-['/']"
            >
              {item.href ? (
                <LocalizedClientLink
                  href={item.href}
                  aria-current={isCurrent ? "page" : undefined}
                  className={
                    isCurrent
                      ? "font-medium text-paper-text"
                      : "underline decoration-paper-border underline-offset-4 transition-colors hover:text-paper-accent hover:decoration-paper-accent"
                  }
                >
                  {item.label}
                </LocalizedClientLink>
              ) : (
                <span
                  aria-current={isCurrent ? "page" : undefined}
                  className={isCurrent ? "font-medium text-paper-text" : undefined}
                >
                  {item.label}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export default Breadcrumbs
