/**
 * Page content wrapper (issue #251, changed in #343).
 *
 * Previously this wrapped every page in a Framer Motion div with
 * initial={{ opacity: 0 }}. Framer Motion bakes that hidden state into
 * the server-rendered output, so no page content could paint until
 * JavaScript loaded and hydration ran — pages rendered invisible
 * until then.
 *
 * Now the content renders in its final, visible state in the server
 * output with no opacity-0 start and no wrapper element at all, so
 * first paint does not depend on hydration. The component is kept as
 * a plain pass-through so the layout keeps a single place to wrap
 * page content if a later client-side-only route-change animation
 * (one that never hides first paint) is added.
 */
const PageFade = ({ children }: { children: React.ReactNode }) => {
  return <>{children}</>
}

export default PageFade
