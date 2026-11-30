import { useCallback, useEffect, useMemo, useState, type UIEvent } from 'react'

export function useVirtualRows(itemCount: number, rowHeight: number, overscan = 5) {
  const [scrollTop, setScrollTop] = useState(0)
  const [viewportHeight, setViewportHeight] = useState(480)
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  const setViewportRef = useCallback((element: HTMLDivElement | null) => setViewport(element), [])

  useEffect(() => {
    if (!viewport) return

    const updateHeight = () => setViewportHeight(Math.max(viewport.clientHeight, 480))
    updateHeight()

    if (typeof ResizeObserver === 'undefined') return

    const observer = new ResizeObserver(updateHeight)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [viewport])

  const range = useMemo(() => {
    const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan)
    const visibleCount = Math.ceil(viewportHeight / rowHeight)
    const end = Math.min(itemCount, start + visibleCount + overscan * 2)
    return { start, end }
  }, [itemCount, overscan, rowHeight, scrollTop, viewportHeight])

  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    setScrollTop(event.currentTarget.scrollTop)
  }

  return {
    setViewportRef,
    range,
    onScroll,
    topSpacerHeight: range.start * rowHeight,
    bottomSpacerHeight: Math.max(0, (itemCount - range.end) * rowHeight),
  }
}
