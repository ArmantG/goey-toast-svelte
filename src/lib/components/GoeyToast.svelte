<script lang="ts">
	import { onMount, tick } from "svelte"
	import { fade, scale } from "svelte/transition"
	import { cubicOut } from "svelte/easing"
	import { Motion, useAnimation } from "svelte-motion"
	import SpinnerIcon from "../icons/SpinnerIcon.svelte"
	import type {
		GoeyToastAction,
		GoeyToastClassNames,
		GoeyToastPhase,
		GoeyToastTimings,
		GoeyToastType,
		SnippetOrString,
	} from "../types"
	import { reducedMotionState } from "../usePrefersReducedMotion.svelte"
	import { styles } from "./goey-styles"
	import { goeyBounce, goeyPosition, goeySpring } from "./GoeyToaster.svelte"
	import {
		actionColorMap,
		DEFAULT_COLLAPSE_DUR,
		DEFAULT_DISPLAY_DURATION,
		DEFAULT_EXPAND_DUR,
		morphPath,
		morphPathCenter,
		PH,
		phaseIconMap,
		registerSonnerObserver,
		SMOOTH_EASE,
		squishSpring,
		syncSonnerHeights,
		titleColorMap,
	} from "./utils"

	let {
		title,
		description,
		type,
		action,
		icon,
		phase,
		classNames,
		fillColor = "#ffffff",
		borderColor,
		borderWidth,
		timing,
		spring: springProp,
		bounce: bounceProp,
		toastId,
	}: {
		title: string
		description?: SnippetOrString
		type: GoeyToastType
		action?: GoeyToastAction
		icon?: SnippetOrString
		phase: GoeyToastPhase
		classNames?: GoeyToastClassNames
		fillColor?: string
		borderColor?: string
		borderWidth?: number
		timing?: GoeyToastTimings
		spring?: boolean
		bounce?: number
		toastId?: string | number
	} = $props()

	// Derived config from global stores
	let position = $derived(goeyPosition.current)
	let isRight = $derived(position?.includes("right") ?? false)
	let isCenter = $derived(position?.includes("center") ?? false)
	let prefersReducedMotion = $derived(reducedMotionState.current)
	let useSpring = $derived(springProp ?? goeySpring.current)
	let bounceVal = $derived(bounceProp ?? goeyBounce.current ?? 0.4)

	// Action override
	let actionSuccess: string | null = $state(null)
	let dismissing = $state(false)
	let hovered = $state(false)

	let effectiveTitle = $derived(actionSuccess ?? title)
	let effectivePhase: GoeyToastPhase = $derived(
		actionSuccess ? "success" : phase,
	)
	let effectiveDescription = $derived(actionSuccess ? undefined : description)
	let effectiveAction = $derived(actionSuccess ? undefined : action)

	let isLoading = $derived(effectivePhase === "loading")
	let hasDescription = $derived(Boolean(effectiveDescription))
	let hasAction = $derived(Boolean(effectiveAction))
	let isExpanded = $derived((hasDescription || hasAction) && !dismissing)

	let showBody = $state(false)

	// DOM bindings
	let wrapperRef: HTMLDivElement | null = $state(null)
	let pathRef: SVGPathElement | null = $state(null)
	let headerRef: HTMLDivElement | null = $state(null)
	let contentRef: HTMLDivElement | null = $state(null)

	// Animation logic state tracking
	let hoveredRef = { current: false }
	let collapsingRef = { current: false }
	let preDismissRef = { current: false }
	let collapseEndTime = { current: 0 }
	let expandedDimsRef = { current: { pw: 0, bw: 0, th: 0 } }

	// Animated geometry
	let morphTRef = { current: 0 }
	let aDims = { current: { pw: 0, bw: 0, th: 0 } }
	let dimsRef = { current: { pw: 0, bw: 0, th: 0 } }
	let dims = $state({ pw: 0, bw: 0, th: 0 })

	// Timer refs
	let dismissTimerRef: ReturnType<typeof setTimeout> | null = null
	let lastSquishTime = { current: 0 }

	$effect(() => {
		dimsRef.current = dims
	})

	// FLUSH function manually calculates frames and assigns to DOM
	function flush() {
		const { pw: p, bw: b, th: h } = aDims.current
		if (p <= 0 || b <= 0 || h <= 0) return

		const t = Math.max(0, Math.min(1, morphTRef.current))
		const rightSide = position?.includes("right") ?? false
		const centerPos = position?.includes("center") ?? false

		if (centerPos && pathRef) {
			const centerBw = Math.max(
				dimsRef.current.bw,
				expandedDimsRef.current.bw,
				p,
			)
			pathRef.setAttribute("d", morphPathCenter(p, centerBw, h, t))
		} else if (pathRef) {
			pathRef.setAttribute("d", morphPath(p, b, h, t))
		}

		if (t >= 1) {
			if (wrapperRef) wrapperRef.style.width = ""
			if (contentRef) {
				contentRef.style.width = ""
				contentRef.style.overflow = ""
				contentRef.style.maxHeight = ""
				contentRef.style.clipPath = ""
			}
		} else if (t > 0) {
			const targetBw = dimsRef.current.bw
			const targetTh = dimsRef.current.th
			const pillW = Math.min(p, b)
			const currentW = pillW + (b - pillW) * t
			const currentH = PH + (targetTh - PH) * t
			const centerFullW = centerPos
				? Math.max(dimsRef.current.bw, expandedDimsRef.current.bw, p)
				: 0

			if (wrapperRef) {
				wrapperRef.style.width = (centerPos ? centerFullW : currentW) + "px"
			}
			if (contentRef) {
				contentRef.style.width = (centerPos ? centerFullW : targetBw) + "px"
				contentRef.style.overflow = "hidden"
				contentRef.style.maxHeight = currentH + "px"
				if (centerPos) {
					const clip = (centerFullW - currentW) / 2
					contentRef.style.clipPath = `inset(0 ${clip}px 0 ${clip}px)`
				} else {
					const clip = targetBw - currentW
					contentRef.style.clipPath = rightSide
						? `inset(0 0 0 ${clip}px)`
						: `inset(0 ${clip}px 0 0)`
				}
			}
		} else {
			const pillW = Math.min(p, b)
			if (wrapperRef) {
				const centerBw = centerPos
					? Math.max(dimsRef.current.bw, expandedDimsRef.current.bw, p)
					: pillW
				wrapperRef.style.width = centerBw + "px"
			}
			if (contentRef) {
				if (centerPos) {
					const centerBwVal = Math.max(
						dimsRef.current.bw,
						expandedDimsRef.current.bw,
						p,
					)
					contentRef.style.width = centerBwVal + "px"
					const clip = (centerBwVal - pillW) / 2
					contentRef.style.clipPath = `inset(0 ${clip}px 0 ${clip}px)`
				} else {
					contentRef.style.width = ""
					contentRef.style.clipPath = ""
				}
				contentRef.style.overflow = "hidden"
				contentRef.style.maxHeight = PH + "px"
			}
		}
	}

	function measure() {
		if (!headerRef || !contentRef) return
		const savedW = wrapperRef?.style.width ?? ""
		const savedOv = contentRef.style.overflow
		const savedMH = contentRef.style.maxHeight
		const savedCW = contentRef.style.width

		if (wrapperRef) wrapperRef.style.width = ""
		contentRef.style.overflow = ""
		contentRef.style.maxHeight = ""
		contentRef.style.width = ""

		const cs = getComputedStyle(contentRef)
		const paddingX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
		const pw = headerRef.offsetWidth + paddingX
		const bw = contentRef.offsetWidth
		const th = contentRef.offsetHeight

		if (wrapperRef) wrapperRef.style.width = savedW
		contentRef.style.overflow = savedOv
		contentRef.style.maxHeight = savedMH
		contentRef.style.width = savedCW

		dimsRef.current = { pw, bw, th }
		dims = { pw, bw, th } // Trigger state update
		flush()
	}

	let hasDims = $derived(dims.pw > 0 && dims.bw > 0 && dims.th > 0)

	// svelte-motion logic triggers
	const blobSquishMotion = useAnimation()
	const pillResizeMotion = useAnimation()
	const morphMotion = useAnimation()
	const shakeMotion = useAnimation()
	const headerSquishMotion = useAnimation()

	function triggerLandingSquish(
		squishPhase: "expand" | "collapse" | "mount" = "mount",
	) {
		if (!wrapperRef || prefersReducedMotion || !useSpring) return
		const now = Date.now()
		if (now - lastSquishTime.current < 300) return
		lastSquishTime.current = now

		blobSquishMotion.stop()
		const el = wrapperRef

		const springConfig =
			squishPhase === "collapse"
				? squishSpring(DEFAULT_COLLAPSE_DUR, DEFAULT_COLLAPSE_DUR, bounceVal)
				: squishSpring(DEFAULT_EXPAND_DUR, DEFAULT_EXPAND_DUR, bounceVal)

		const bScale = bounceVal / 0.4
		const compressY = (squishPhase === "collapse" ? 0.07 : 0.12) * bScale
		const expandX = (squishPhase === "collapse" ? 0.035 : 0.06) * bScale

		// Uses a generic animate tracking object as state over time for purely DOM mutations
		blobSquishMotion.start({
			intensity: [0, 1, 0, 0] as any, // Need keyframes for DOM intensity.
			transition: { type: "spring", ...springConfig },
		})
	}

	// ----------------
	// MEASURE EFFECTS
	// ----------------

	$effect(() => {
		let t0 = setTimeout(measure, 0) // initial measure
		let t1 = setTimeout(measure, 100)
		// Dependency tracking from args
		effectiveTitle
		effectivePhase
		isExpanded
		showBody
		effectiveDescription
		effectiveAction

		return () => {
			clearTimeout(t0)
			clearTimeout(t1)
		}
	})

	$effect(() => {
		if (!contentRef) return
		const ro = new ResizeObserver(measure)
		ro.observe(contentRef)
		return () => ro.disconnect()
	})

	// ----------------
	// SQUISH EFFECTS
	// ----------------

	let mountSquished = { current: false }
	$effect(() => {
		if (hasDims && !mountSquished.current && !isExpanded) {
			mountSquished.current = true
			const t = setTimeout(() => triggerLandingSquish("mount"), 45)
			return () => clearTimeout(t)
		}
	})

	let prevShowBody = { current: false }
	$effect(() => {
		if (!prevShowBody.current && showBody && !hoveredRef.current) {
			const t = setTimeout(() => triggerLandingSquish("expand"), 80)
			return () => clearTimeout(t)
		}
		prevShowBody.current = showBody
	})

	// Error shake
	let prevPhaseState = phase
	$effect(() => {
		if (
			phase === "error" &&
			prevPhaseState !== "error" &&
			!dismissing &&
			wrapperRef &&
			!prefersReducedMotion
		) {
			shakeMotion.stop()
			const el = wrapperRef
			const mirror = el.style.transform?.includes("scaleX(-1)")
				? "scaleX(-1) "
				: ""

			shakeMotion.start({
				shakeV: [0, 1] as any,
				transition: { duration: 0.4, ease: "easeOut" },
			})
		}
		prevPhaseState = phase
		return () => {
			shakeMotion.stop()
		}
	})

	// ----------------
	// PILL RESIZE / MORPH EFFECTS
	// ----------------

	$effect(() => {
		if (!hasDims || collapsingRef.current) return

		const prev = { ...aDims.current }
		const target = { ...dims } // tracking pw, bw, th

		if (
			prev.bw <= 0 ||
			(morphTRef.current > 0 && morphTRef.current < 1) ||
			showBody
		) {
			aDims.current = target
			flush()
			return
		}

		if (prev.bw === target.bw && prev.pw === target.pw && prev.th === target.th)
			return

		if (prefersReducedMotion) {
			aDims.current = target
			flush()
			return
		}

		pillResizeMotion.stop()
		if (Date.now() - collapseEndTime.current > 500 && !isExpanded) {
			triggerLandingSquish("expand")
		}

		const pillResizeTransition = useSpring
			? { type: "spring" as const, duration: 0.5, bounce: bounceVal * 0.875 }
			: { duration: 0.4, ease: SMOOTH_EASE }

		pillResizeMotion.start({
			t: [0, 1],
			transition: pillResizeTransition,
		})
	})

	// Phase 1 (Expand/Collapse logic)
	$effect(() => {
		if (isExpanded) {
			const delay = prefersReducedMotion ? 0 : 330
			const t1 = setTimeout(() => {
				showBody = true
			}, delay)
			return () => clearTimeout(t1)
		}

		morphMotion.stop()
		pillResizeMotion.stop()

		if (morphTRef.current > 0) {
			const csPad = contentRef ? getComputedStyle(contentRef) : null
			const padX = csPad
				? parseFloat(csPad.paddingLeft) + parseFloat(csPad.paddingRight)
				: 20
			const targetPw = headerRef
				? headerRef.offsetWidth + padX
				: aDims.current.pw
			const targetDims = { pw: targetPw, bw: targetPw, th: PH }

			if (prefersReducedMotion) {
				morphTRef.current = 0
				collapsingRef.current = false
				preDismissRef.current = false
				showBody = false
				aDims.current = { ...targetDims }
				flush()
				return
			}

			const savedDims =
				expandedDimsRef.current.bw > 0
					? { ...expandedDimsRef.current }
					: { ...aDims.current }

			const isPreDismiss = preDismissRef.current
			const collapseDur = 0.9
			const collapseTransition =
				isPreDismiss || !useSpring
					? { duration: collapseDur, ease: SMOOTH_EASE }
					: {
							type: "spring" as const,
							duration: collapseDur,
							bounce: bounceVal * 0.875,
						}

			triggerLandingSquish("collapse")

			morphMotion.start({
				t: [morphTRef.current, 0],
				transition: collapseTransition,
			})
		} else {
			showBody = false
			morphTRef.current = 0
			flush()
		}
	})

	// Pre-dismiss collapse timer
	let remainingRef = { current: null as number | null }
	let timerStartRef = { current: 0 }

	$effect(() => {
		if (
			effectivePhase === "loading" ||
			!showBody ||
			actionSuccess ||
			dismissing
		)
			return

		const expandDelayMs = prefersReducedMotion ? 0 : 330
		const collapseMs = prefersReducedMotion ? 50 : 950

		const displayMs = timing?.displayDuration ?? 4000
		const fullDelay = Math.max(0, displayMs - expandDelayMs - collapseMs)

		if (hoveredRef.current) return

		const delay = remainingRef.current ?? fullDelay
		timerStartRef.current = Date.now()

		const timer = setTimeout(() => {
			remainingRef.current = null
			expandedDimsRef.current = { ...aDims.current }
			collapsingRef.current = true
			preDismissRef.current = true
			dismissing = true
		}, delay)
		dismissTimerRef = timer

		return () => {
			clearTimeout(timer)
			const elapsed = Date.now() - timerStartRef.current
			const remaining = delay - elapsed
			if (remaining > 0 && hoveredRef.current) {
				remainingRef.current = remaining
			}
		}
	})

	// Re-expand on hover
	let canExpand = $derived(hasDescription || hasAction)
	let reExpandingRef = { current: false }

	$effect(() => {
		if (!hovered || !canExpand || !dismissing) return

		morphMotion.stop()
		collapsingRef.current = false
		preDismissRef.current = false
		remainingRef.current = null
		reExpandingRef.current = true
		dismissing = false
		showBody = true

		const currentT = morphTRef.current
		const startDims = { ...aDims.current }
		const morphExpandTransition = useSpring
			? { type: "spring" as const, duration: 0.9, bounce: bounceVal }
			: { duration: 0.6, ease: SMOOTH_EASE }

		requestAnimationFrame(() => {
			morphMotion.start({
				t: [currentT, 1],
				transition: morphExpandTransition,
			})
		})

		return () => {
			morphMotion.stop()
		}
	})

	// Sonner controls when this component is destroyed — we just animate.

	// Phase 2 (Morph to Blob)
	$effect(() => {
		if (reExpandingRef.current) return
		if (!showBody) {
			morphTRef.current = 0
			morphMotion.stop()
			flush()
			return
		}

		if (prefersReducedMotion) {
			pillResizeMotion.stop()
			morphMotion.stop()
			morphTRef.current = 1
			aDims.current = { ...dimsRef.current }
			flush()
			syncSonnerHeights(wrapperRef)
			return
		}

		const raf = requestAnimationFrame(() => {
			pillResizeMotion.stop()
			morphMotion.stop()
			const morphExpandTransition = useSpring
				? { type: "spring" as const, duration: 0.9, bounce: bounceVal }
				: { duration: 0.6, ease: SMOOTH_EASE }

			morphMotion.start({
				t: [0, 1],
				transition: morphExpandTransition,
			})
		})

		return () => {
			cancelAnimationFrame(raf)
			morphMotion.stop()
		}
	})

	// Header squish
	let headerSquished = { current: false }
	$effect(() => {
		if (!headerRef || prefersReducedMotion) return
		headerSquishMotion.stop()
		const el = headerRef

		if (showBody && !dismissing && !actionSuccess) {
			if (!useSpring) return
			headerSquished.current = true
			headerSquishMotion.start({
				v: [0, 1] as any,
				transition: squishSpring(
					DEFAULT_EXPAND_DUR,
					DEFAULT_EXPAND_DUR,
					bounceVal,
				),
			})
		} else if (headerSquished.current) {
			headerSquished.current = false
			const isSpringCollapse = !preDismissRef.current && useSpring
			const transition = isSpringCollapse
				? squishSpring(DEFAULT_COLLAPSE_DUR, DEFAULT_COLLAPSE_DUR, bounceVal)
				: { duration: DEFAULT_COLLAPSE_DUR * 0.5, ease: SMOOTH_EASE }

			headerSquishMotion.start({
				v: [1, 0] as any,
				transition,
			})
		}

		return () => {
			headerSquishMotion.stop()
		}
	})

	// Mutation handler for syncSonnerHeights
	$effect(() => {
		if (!wrapperRef) return
		const ol = wrapperRef.closest("[data-sonner-toast]")?.parentElement
		if (!ol) return

		return registerSonnerObserver(ol, () => {
			syncSonnerHeights(wrapperRef)
		})
	})

	function handleActionClick() {
		if (!effectiveAction) return
		if (effectiveAction.successLabel) {
			expandedDimsRef.current = { ...aDims.current }
			collapsingRef.current = true
			actionSuccess = effectiveAction.successLabel
		} else {
			expandedDimsRef.current = { ...aDims.current }
			collapsingRef.current = true
			preDismissRef.current = true
			dismissing = true
		}
		try {
			effectiveAction.onClick()
		} catch {}
	}

	let renderIconComponent = $derived(
		effectivePhase !== "loading" && !actionSuccess && icon === undefined
			? phaseIconMap[effectivePhase]
			: null,
	)

	// Animate DOM transformations using useAnimation hooks via Svelte action subscriptions.
	// `svelte-motion` requires a binding or `use:motion` attribute, but since we modify these nodes manually with attributes in `flush`, we construct a custom update subscriber to feed manual flushes from the `svelte-motion` values.

	let isMotionMounted = false
	onMount(() => {
		isMotionMounted = true

		blobSquishMotion.subscribe((val: any) => {
			if (!wrapperRef) return
			const intensity = Math.sin(val.intensity * Math.PI) || 0
			const bScale = bounceVal / 0.4
			const phase = collapsingRef.current ? "collapse" : "expand"
			const compressY = (phase === "collapse" ? 0.07 : 0.12) * bScale
			const expandX = (phase === "collapse" ? 0.035 : 0.06) * bScale
			const sy = 1 - compressY * intensity
			const sx = 1 + expandX * intensity
			const mirror = wrapperRef.style.transform?.includes("scaleX(-1)")
				? "scaleX(-1) "
				: ""

			wrapperRef.style.transformOrigin = "center top"
			wrapperRef.style.transform = mirror + `scaleX(${sx}) scaleY(${sy})`
			if (val.intensity === 0) {
				const right = wrapperRef.style.transform?.includes("scaleX(-1)")
				wrapperRef.style.transform = right ? "scaleX(-1)" : ""
				wrapperRef.style.transformOrigin = ""
			}
		})

		shakeMotion.subscribe((val: any) => {
			if (!wrapperRef || !val.shakeV) return
			const v = val.shakeV
			const mirror = wrapperRef.style.transform?.includes("scaleX(-1)")
				? "scaleX(-1) "
				: ""
			const decay = 1 - v
			const shake = Math.sin(v * Math.PI * 6) * decay * 3
			wrapperRef.style.transform = mirror + `translateX(${shake}px)`
			if (v === 1) wrapperRef.style.transform = mirror.trim() || ""
		})

		headerSquishMotion.subscribe((val: any) => {
			if (!headerRef || !val.v) return
			const scale = 1 - 0.05 * val.v
			const pushY = val.v * 1
			headerRef.style.transform = `scale(${scale}) translateY(${pushY}px)`
			if (val.v === 0) headerRef.style.transform = ""
		})

		morphMotion.subscribe((val: any) => {
			if (val.t !== undefined) {
				morphTRef.current = val.t

				// Determine where we started and where we are heading
				let target = dimsRef.current
				let startDims = aDims.current
				if (collapsingRef.current || preDismissRef.current) {
					// We're collapsing, so the target is the compact pill size.
					const csPad = contentRef ? getComputedStyle(contentRef) : null
					const padX = csPad
						? parseFloat(csPad.paddingLeft) + parseFloat(csPad.paddingRight)
						: 20
					const targetPw = headerRef
						? headerRef.offsetWidth + padX
						: aDims.current.pw
					target = { pw: targetPw, bw: targetPw, th: PH }
					startDims =
						expandedDimsRef.current.bw > 0
							? expandedDimsRef.current
							: aDims.current
				} else if (reExpandingRef.current) {
					// Need to capture the original dimension from where the morph stopped in collapse
				} else {
					// Expanding: start at startDims, end at dimsRef.
					// This handles initial morph expand.
				}

				// If t happens to hit 1 and we were expanding
				if (val.t >= 1 && !collapsingRef.current && !preDismissRef.current) {
					aDims.current = { ...dimsRef.current }
					reExpandingRef.current = false
					syncSonnerHeights(wrapperRef)
				} else if (
					val.t <= 0 &&
					(collapsingRef.current || preDismissRef.current)
				) {
					// Fully collapsed
					const csPad = contentRef ? getComputedStyle(contentRef) : null
					const padX = csPad
						? parseFloat(csPad.paddingLeft) + parseFloat(csPad.paddingRight)
						: 20
					const targetPw = headerRef
						? headerRef.offsetWidth + padX
						: aDims.current.pw
					aDims.current = { pw: targetPw, bw: targetPw, th: PH }
					collapsingRef.current = false
					preDismissRef.current = false
					collapseEndTime.current = Date.now()
					showBody = false
				} else {
					aDims.current = {
						pw: startDims.pw + (target.pw - startDims.pw) * val.t,
						bw: startDims.bw + (target.bw - startDims.bw) * val.t,
						th: startDims.th + (target.th - startDims.th) * val.t,
					}
				}

				flush()
			}
		})

		pillResizeMotion.subscribe((val: any) => {
			if (val.t !== undefined && !showBody) {
				const prev = aDims.current
				const target = dimsRef.current
				aDims.current = {
					pw: prev.pw + (target.pw - prev.pw) * val.t,
					bw: prev.bw + (target.bw - prev.bw) * val.t,
					th: prev.th + (target.th - prev.th) * val.t,
				}
				flush()
			}
		})
	})
</script>

<div
	bind:this={wrapperRef}
	class={`${styles.wrapper}${classNames?.wrapper ? ` ${classNames.wrapper}` : ""}`}
	style={isCenter
		? "margin: 0 auto;"
		: isRight
			? "margin-left: auto; transform: scaleX(-1);"
			: undefined}
	role={effectivePhase === "error" ? "alert" : "status"}
	aria-live={effectivePhase === "error" ? "assertive" : "polite"}
	aria-atomic="true"
	onmouseenter={() => {
		hoveredRef.current = true
		hovered = true
	}}
	onmouseleave={() => {
		hoveredRef.current = false
		hovered = false
	}}
	data-center={isCenter || undefined}
>
	<!-- SVG background -->
	<svg class={styles.blobSvg} aria-hidden="true">
		<path
			bind:this={pathRef}
			fill={fillColor}
			stroke={borderColor || "none"}
			stroke-width={borderColor ? (borderWidth ?? 1.5) : 0}
		></path>
	</svg>

	<!-- Content -->
	<div
		bind:this={contentRef}
		class={`${styles.content} ${showBody ? styles.contentExpanded : styles.contentCompact}${classNames?.content ? ` ${classNames.content}` : ""}`}
		style={isCenter
			? "text-align: center;"
			: isRight
				? "transform: scaleX(-1); text-align: right;"
				: "text-align: left;"}
	>
		<div
			bind:this={headerRef}
			class={`${styles.header} ${titleColorMap[effectivePhase]}${classNames?.header ? ` ${classNames.header}` : ""}`}
		>
			<div
				class={`${styles.iconWrapper}${classNames?.icon ? ` ${classNames.icon}` : ""}`}
			>
				{#if isLoading}
					<div
						in:scale={{ duration: prefersReducedMotion ? 0 : 200, start: 0.5 }}
						out:scale={{ duration: prefersReducedMotion ? 0 : 200, start: 0.5 }}
					>
						<SpinnerIcon size={18} class={styles.spinnerSpin} />
					</div>
				{:else}
					<div
						in:scale={{ duration: prefersReducedMotion ? 0 : 200, start: 0.5 }}
						out:scale={{ duration: prefersReducedMotion ? 0 : 200, start: 0.5 }}
					>
						{#if icon && typeof icon === "string"}
							{@html icon}
						{:else if renderIconComponent}
							{@const Icon = renderIconComponent}
							<Icon size={18} />
						{/if}
					</div>
				{/if}
			</div>
			<span
				class={`${styles.title}${classNames?.title ? ` ${classNames.title}` : ""}`}
				>{effectiveTitle}</span
			>
		</div>

		{#if showBody && hasDescription && !dismissing}
			<div
				class={`${styles.description}${classNames?.description ? ` ${classNames.description}` : ""}`}
				style="text-align: left;"
				in:fade={{ duration: prefersReducedMotion ? 0 : 350, easing: cubicOut }}
				out:fade={{
					duration: prefersReducedMotion ? 0 : 350,
					easing: cubicOut,
				}}
			>
				{#if typeof effectiveDescription === "string"}
					{@html effectiveDescription}
				{/if}
			</div>
		{/if}

		{#if showBody && hasAction && effectiveAction && !dismissing}
			<div
				class={`${styles.actionWrapper}${classNames?.actionWrapper ? ` ${classNames.actionWrapper}` : ""}`}
				in:fade={{
					duration: prefersReducedMotion ? 0 : 350,
					delay: prefersReducedMotion ? 0 : 100,
					easing: cubicOut,
				}}
				out:fade={{
					duration: prefersReducedMotion ? 0 : 350,
					easing: cubicOut,
				}}
			>
				<button
					class={`${styles.actionButton} ${actionColorMap[effectivePhase]}${classNames?.actionButton ? ` ${classNames.actionButton}` : ""}`}
					onclick={handleActionClick}
					type="button"
					aria-label={effectiveAction.label}
				>
					{effectiveAction.label}
				</button>
			</div>
		{/if}
	</div>
</div>
