import type { Component } from 'svelte'
import { DefaultIcon, ErrorIcon, InfoIcon, SpinnerIcon, SuccessIcon, WarningIcon } from '../icons'
import type { GoeyToastPhase } from '../types'
import { styles } from './goey-styles'

export const phaseIconMap: Record<Exclude<GoeyToastPhase, 'loading'>, Component<{ size?: number; class?: string }>> = {
	default: DefaultIcon,
	success: SuccessIcon,
	error: ErrorIcon,
	warning: WarningIcon,
	info: InfoIcon
}

export const titleColorMap: Record<GoeyToastPhase, string> = {
	loading: styles.titleLoading,
	default: styles.titleDefault,
	success: styles.titleSuccess,
	error: styles.titleError,
	warning: styles.titleWarning,
	info: styles.titleInfo
}

export const actionColorMap: Record<GoeyToastPhase, string> = {
	loading: styles.actionInfo,
	default: styles.actionDefault,
	success: styles.actionSuccess,
	error: styles.actionError,
	warning: styles.actionWarning,
	info: styles.actionInfo
}

export const PH = 34 // pill height constant
export const DEFAULT_DISPLAY_DURATION = 4000
export const DEFAULT_EXPAND_DUR = 0.6
export const DEFAULT_COLLAPSE_DUR = 0.9

export function squishSpring(durationSec: number, defaultDur: number, bounce = 0.4) {
	const scale = durationSec / defaultDur
	// Map bounce (0-0.8) to stiffness (200-550) and damping (24-8)
	const stiffness = 200 + bounce * 437.5
	const damping = 24 - bounce * 20
	const mass = 0.7 * scale
	return { stiffness, damping, mass } // Note: svelte-motion uses these equivalent spring config
}

/**
 * Singleton MutationObserver registry — one observer per <ol> element shared
 * across all GoeyToast instances mounted under that list. Each toast registers
 * its own callback; the shared observer batches mutations via rAF and invokes
 * every registered callback once per frame.
 */
const observerRegistry = new Map<
	Element,
	{
		observer: MutationObserver
		callbacks: Set<() => void>
	}
>()

export function registerSonnerObserver(ol: Element, callback: () => void) {
	let entry = observerRegistry.get(ol)
	if (!entry) {
		const callbacks = new Set<() => void>()
		let applying = false
		const observer = new MutationObserver(() => {
			if (applying) return
			applying = true
			requestAnimationFrame(() => {
				callbacks.forEach((cb) => cb())
				requestAnimationFrame(() => {
					applying = false
				})
			})
		})
		observer.observe(ol, {
			attributes: true,
			attributeFilter: ['style'],
			subtree: true,
			childList: true
		})
		entry = { observer, callbacks }
		observerRegistry.set(ol, entry)
	}
	entry.callbacks.add(callback)
	return () => {
		entry!.callbacks.delete(callback)
		if (entry!.callbacks.size === 0) {
			entry!.observer.disconnect()
			observerRegistry.delete(ol)
		}
	}
}

/**
 * Recalculates Sonner's --initial-height and --offset CSS variables on all
 * sibling toast <li> elements so expanded toasts are spaced correctly.
 * Sonner measures height once on mount (getting the compact pill height) and
 * never re-measures for toast.custom() content. This function corrects that.
 */
export function syncSonnerHeights(wrapperEl: HTMLElement | null) {
	if (!wrapperEl) return
	const li = wrapperEl.closest('[data-sonner-toast]') as HTMLElement | null
	if (!li?.parentElement) return

	const ol = li.parentElement
	const toasts = Array.from(ol.querySelectorAll(':scope > [data-sonner-toast]')) as HTMLElement[]

	for (const t of toasts) {
		const content = t.firstElementChild as HTMLElement | null
		const height = content ? content.getBoundingClientRect().height : 0
		if (height > 0) {
			t.style.setProperty('--initial-height', `${height}px`)
		}
	}
}

/**
 * Parametric morph path: pill lobe stays constant, body grows from underneath.
 * t=0 → pure pill, t=1 → full organic blob.
 */
export function morphPath(pw: number, bw: number, th: number, t: number): string {
	const pr = PH / 2
	const pillW = Math.min(pw, bw)

	const bodyH = PH + (th - PH) * t

	// Pure pill when t is zero or body too small for proper rounded corners
	if (t <= 0 || bodyH - PH < 8) {
		return [
			`M 0,${pr}`,
			`A ${pr},${pr} 0 0 1 ${pr},0`,
			`H ${pillW - pr}`,
			`A ${pr},${pr} 0 0 1 ${pillW},${pr}`,
			`A ${pr},${pr} 0 0 1 ${pillW - pr},${PH}`,
			`H ${pr}`,
			`A ${pr},${pr} 0 0 1 0,${pr}`,
			`Z`
		].join(' ')
	}

	const curve = 14 * t
	const cr = Math.min(16, (bodyH - PH) * 0.45)
	const bodyW = pillW + (bw - pillW) * t
	const bodyTop = PH - curve
	const qEndX = Math.min(pillW + curve, bodyW - cr)

	return [
		`M 0,${pr}`,
		`A ${pr},${pr} 0 0 1 ${pr},0`,
		`H ${pillW - pr}`,
		`A ${pr},${pr} 0 0 1 ${pillW},${pr}`,
		`L ${pillW},${bodyTop}`,
		`Q ${pillW},${bodyTop + curve} ${qEndX},${bodyTop + curve}`,
		`H ${bodyW - cr}`,
		`A ${cr},${cr} 0 0 1 ${bodyW},${bodyTop + curve + cr}`,
		`L ${bodyW},${bodyH - cr}`,
		`A ${cr},${cr} 0 0 1 ${bodyW - cr},${bodyH}`,
		`H ${cr}`,
		`A ${cr},${cr} 0 0 1 0,${bodyH - cr}`,
		`Z`
	].join(' ')
}

/**
 * Centered morph path: pill centered on top, body grows symmetrically below.
 * t=0 → pure pill (centered), t=1 → full blob with pill centered on top.
 */
export function morphPathCenter(pw: number, bw: number, th: number, t: number): string {
	const pr = PH / 2
	const pillW = Math.min(pw, bw)

	// Pill is ALWAYS centered at the final body width position
	const pillOffset = (bw - pillW) / 2

	// Pure pill when t is zero or body too small
	if (t <= 0 || PH + (th - PH) * t - PH < 8) {
		return [
			`M ${pillOffset},${pr}`,
			`A ${pr},${pr} 0 0 1 ${pillOffset + pr},0`,
			`H ${pillOffset + pillW - pr}`,
			`A ${pr},${pr} 0 0 1 ${pillOffset + pillW},${pr}`,
			`A ${pr},${pr} 0 0 1 ${pillOffset + pillW - pr},${PH}`,
			`H ${pillOffset + pr}`,
			`A ${pr},${pr} 0 0 1 ${pillOffset},${pr}`,
			`Z`
		].join(' ')
	}

	const bodyH = PH + (th - PH) * t
	const curve = 14 * t
	const cr = Math.min(16, (bodyH - PH) * 0.45)
	const bodyTop = PH - curve

	// Body grows symmetrically outward from pill center
	const bodyCenter = bw / 2
	const halfBodyW = pillW / 2 + ((bw - pillW) / 2) * t // grows from pillW/2 to bw/2
	const bodyLeft = bodyCenter - halfBodyW
	const bodyRight = bodyCenter + halfBodyW

	// Q curve endpoints: body edges meet pill edges with organic curves
	const qLeftX = Math.max(bodyLeft + cr, pillOffset - curve)
	const qRightX = Math.min(bodyRight - cr, pillOffset + pillW + curve)

	return [
		// Start at left side of pill
		`M ${pillOffset},${pr}`,
		// Pill top-left arc
		`A ${pr},${pr} 0 0 1 ${pillOffset + pr},0`,
		// Top edge of pill
		`H ${pillOffset + pillW - pr}`,
		// Pill top-right arc
		`A ${pr},${pr} 0 0 1 ${pillOffset + pillW},${pr}`,
		// Right side down to body junction
		`L ${pillOffset + pillW},${bodyTop}`,
		// Right organic curve from pill to body
		`Q ${pillOffset + pillW},${bodyTop + curve} ${qRightX},${bodyTop + curve}`,
		// Right side of body
		`H ${bodyRight - cr}`,
		// Body top-right corner
		`A ${cr},${cr} 0 0 1 ${bodyRight},${bodyTop + curve + cr}`,
		// Right edge down
		`L ${bodyRight},${bodyH - cr}`,
		// Body bottom-right corner
		`A ${cr},${cr} 0 0 1 ${bodyRight - cr},${bodyH}`,
		// Bottom edge
		`H ${bodyLeft + cr}`,
		// Body bottom-left corner
		`A ${cr},${cr} 0 0 1 ${bodyLeft},${bodyH - cr}`,
		// Left edge up
		`L ${bodyLeft},${bodyTop + curve + cr}`,
		// Body top-left corner
		`A ${cr},${cr} 0 0 1 ${bodyLeft + cr},${bodyTop + curve}`,
		// Left side of body
		`H ${qLeftX}`,
		// Left organic curve from body to pill
		`Q ${pillOffset},${bodyTop + curve} ${pillOffset},${bodyTop}`,
		// Close back to start
		`Z`
	].join(' ')
}

// Smooth easing curve for non-spring animations
export const SMOOTH_EASE = [0.4, 0, 0.2, 1] as const
