import { useRef, useCallback, useEffect, useState } from 'react'

interface HSLColorPickerProps {
  h: number
  s: number
  l: number
  onHChange: (h: number) => void
  onSChange: (s: number) => void
  onLChange: (l: number) => void
}

/**
 * Photoshop-style HSL color picker.
 * - Left: 2D saturation×lightness field (current hue)
 * - Middle: vertical hue spectrum bar
 * - Right: color preview swatch
 */
export function HSLColorPicker({ h, s, l, onHChange, onSChange, onLChange }: HSLColorPickerProps) {
  const fieldRef = useRef<HTMLDivElement>(null)
  const hueRef = useRef<HTMLDivElement>(null)
  const [draggingField, setDraggingField] = useState(false)
  const [draggingHue, setDraggingHue] = useState(false)

  // ── Color field (S×L) ──
  const updateFromField = useCallback((clientX: number, clientY: number) => {
    const el = fieldRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height))
    onSChange(Math.round(x * 100))
    onLChange(Math.round((1 - y) * 100)) // y=0 (top) = lightness 100%
  }, [onSChange, onLChange])

  const onFieldMouseDown = useCallback((e: React.MouseEvent) => {
    setDraggingField(true)
    updateFromField(e.clientX, e.clientY)
  }, [updateFromField])

  // ── Hue bar ──
  const updateFromHue = useCallback((clientY: number) => {
    const el = hueRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height))
    onHChange(Math.round(y * 360))
  }, [onHChange])

  const onHueMouseDown = useCallback((e: React.MouseEvent) => {
    setDraggingHue(true)
    updateFromHue(e.clientY)
  }, [updateFromHue])

  // ── Global mouse move/up for drag ──
  useEffect(() => {
    if (!draggingField && !draggingHue) return

    const onMove = (e: MouseEvent) => {
      if (draggingField) updateFromField(e.clientX, e.clientY)
      if (draggingHue) updateFromHue(e.clientY)
    }
    const onUp = () => {
      setDraggingField(false)
      setDraggingHue(false)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [draggingField, draggingHue, updateFromField, updateFromHue])

  const currentColor = `hsl(${h}, ${s}%, ${l}%)`

  // Hue indicator position (0 at top = hue 0)
  const hueIndicatorY = `${(h / 360) * 100}%`

  // Field indicator position (x=saturation, y=inverted lightness)
  const fieldIndicatorX = `${s}%`
  const fieldIndicatorY = `${100 - l}%`

  return (
    <div className="flex gap-3 select-none">
      {/* Color field (S×L) */}
      <div
        ref={fieldRef}
        onMouseDown={onFieldMouseDown}
        className="relative flex-1 aspect-square min-w-0 rounded-md border border-[var(--color-border)] cursor-crosshair"
        style={{
          background: `
            linear-gradient(to top, #000 0%, transparent 100%),
            linear-gradient(to right, #fff 0%, hsl(${h}, 100%, 50%) 100%)
          `,
        }}
      >
        {/* Field indicator */}
        <div
          className="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-md pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{
            left: fieldIndicatorX,
            top: fieldIndicatorY,
            backgroundColor: currentColor,
            boxShadow: `0 0 0 1px rgba(0,0,0,0.3), 0 2px 6px rgba(0,0,0,0.3)`,
          }}
        />
      </div>

      {/* Hue bar */}
      <div
        ref={hueRef}
        onMouseDown={onHueMouseDown}
        className="relative w-3.5 rounded-full cursor-pointer shrink-0 border border-[var(--color-border)] self-stretch"
        style={{
          background: `linear-gradient(to bottom,
            hsl(0, 100%, 50%),
            hsl(60, 100%, 50%),
            hsl(120, 100%, 50%),
            hsl(180, 100%, 50%),
            hsl(240, 100%, 50%),
            hsl(300, 100%, 50%),
            hsl(360, 100%, 50%)
          )`,
        }}
      >
        {/* Hue indicator */}
        <div
          className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-2 rounded-full border-2 border-white shadow pointer-events-none"
          style={{
            top: hueIndicatorY,
            backgroundColor: `hsl(${h}, 100%, 50%)`,
            boxShadow: `0 0 0 1px rgba(0,0,0,0.3), 0 1px 4px rgba(0,0,0,0.3)`,
          }}
        />
      </div>

      {/* Preview swatch */}
      <div className="flex flex-col items-center gap-1 shrink-0">
        <div
          className="w-8 h-8 rounded-md border border-[var(--color-border)]"
          style={{ backgroundColor: currentColor }}
        />
        <span className="text-[9px] font-mono text-[var(--color-text-tertiary)]">
          {h}°
        </span>
        <span className="text-[9px] font-mono text-[var(--color-text-tertiary)]">
          {s}%
        </span>
        <span className="text-[9px] font-mono text-[var(--color-text-tertiary)]">
          {l}%
        </span>
      </div>
    </div>
  )
}
