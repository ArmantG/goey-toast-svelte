<script lang="ts" module>
	export const goeyPosition = { current: "bottom-right" }
	export const goeySpring = { current: true }
	export const goeyBounce = { current: 0.4 }
</script>

<script lang="ts">
	import { Toaster } from "svelte-sonner"
	import type { ComponentProps } from "svelte"
	import "./GoeyToast.css"

	let {
		position = "top-right",
		duration = 4000,
		gap = 14,
		offset = "24px",
		theme = "light",
		toastOptions,
		expand,
		closeButton,
		richColors,
		visibleToasts,
		dir,
		spring = true,
		bounce = 0.4,
	}: {
		position?: string
		duration?: number
		gap?: number
		offset?: string | number
		theme?: "light" | "dark" | "system"
		toastOptions?: Record<string, any>
		expand?: boolean
		closeButton?: boolean
		richColors?: boolean
		visibleToasts?: number
		dir?: "rtl" | "ltr" | "auto"
		spring?: boolean
		bounce?: number
	} = $props()

	// Update module-level store manually for global context without React Context
	$effect(() => {
		goeyPosition.current = position
	})

	$effect(() => {
		goeySpring.current = spring
	})

	$effect(() => {
		goeyBounce.current = bounce
	})
</script>

<Toaster
	{position}
	{duration}
	{gap}
	{offset}
	{theme}
	toastOptions={{ unstyled: true, ...toastOptions }}
	{expand}
	{closeButton}
	{richColors}
	{visibleToasts}
	{dir}
/>
