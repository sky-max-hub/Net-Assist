import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react'

export type PanelPlacement = 'below' | 'above'

interface Options {
  open: boolean
  /** 锚点选择器，例如 '.conn-switch'；用选择器而不是函数，避免每次渲染换引用导致定位 effect 反复触发 */
  anchorSelector: string
  panelRef: RefObject<HTMLElement>
  placement: PanelPlacement
  /** start = 左缘对齐锚点左缘；end = 右缘对齐锚点右缘 */
  align?: 'start' | 'end'
  offset?: number
}

const HIDDEN: CSSProperties = { visibility: 'hidden' }

/**
 * 浮层定位：fixed 定位 + 空间不足翻转，窗口 resize 时重算。
 * 原型里是硬编码 left/top，这里统一收口，避免缩放后漂移。
 */
export function useAnchoredPanel({ open, anchorSelector, panelRef, placement, align = 'start', offset = 8 }: Options): CSSProperties {
  const [style, setStyle] = useState<CSSProperties>(HIDDEN)

  useLayoutEffect(() => {
    if (!open) {
      setStyle(HIDDEN)
      return
    }

    const place = (): void => {
      const anchorEl = document.querySelector<HTMLElement>(anchorSelector)
      const panel = panelRef.current
      if (!anchorEl || !panel) return
      const r = anchorEl.getBoundingClientRect()
      const w = panel.offsetWidth
      const h = panel.offsetHeight
      const vw = document.documentElement.clientWidth || window.innerWidth
      const vh = window.innerHeight

      let left = align === 'end' ? r.right - w : r.left
      left = Math.max(8, Math.min(left, vw - w - 8))

      let top = placement === 'below' ? r.bottom + offset : r.top - h - offset
      if (placement === 'below' && top + h > vh - 8) {
        top = Math.max(8, r.top - h - offset)
      } else if (placement === 'above' && top < 8) {
        top = Math.min(vh - h - 8, r.bottom + offset)
      }

      setStyle((prev) =>
        prev.left === left && prev.top === top && prev.visibility === 'visible'
          ? prev
          : { left, top, visibility: 'visible' }
      )
    }

    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [open, anchorSelector, panelRef, placement, align, offset])

  return style
}