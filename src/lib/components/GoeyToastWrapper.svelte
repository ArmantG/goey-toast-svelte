<script lang="ts">
	import { untrack } from "svelte"
	import type {
		GoeyToastAction,
		GoeyToastClassNames,
		GoeyToastOptions,
		GoeyToastPhase,
		GoeyToastTimings,
		GoeyToastType,
		SnippetOrString,
	} from "../../types"
	import GoeyToast from "./GoeyToast.svelte"
	import ToastErrorBoundary from "./ToastErrorBoundary.svelte"

	let {
		initialPhase,
		title,
		type,
		description,
		action,
		icon,
		classNames,
		fillColor,
		borderColor,
		borderWidth,
		timing,
		spring,
		bounce,
		toastId,
	}: {
		initialPhase: GoeyToastPhase
		title: string
		type: GoeyToastType
		description?: SnippetOrString
		action?: GoeyToastAction
		icon?: SnippetOrString
		classNames?: GoeyToastClassNames
		fillColor?: string
		borderColor?: string
		borderWidth?: number
		timing?: GoeyToastTimings
		spring?: boolean
		bounce?: number
		toastId?: string | number
	} = $props()
</script>

<ToastErrorBoundary>
	<GoeyToast
		{title}
		{description}
		{type}
		{action}
		{icon}
		phase="{initialPhase}"
		{classNames}
		{fillColor}
		{borderColor}
		{borderWidth}
		{timing}
		{spring}
		{bounce}
		{toastId}
	/>
</ToastErrorBoundary>
