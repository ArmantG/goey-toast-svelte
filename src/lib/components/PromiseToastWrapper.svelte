<script lang="ts">
	import { onMount } from "svelte"
	import { toast } from "svelte-sonner"
	import type {
		GoeyPromiseData,
		GoeyToastPhase,
		GoeyToastType,
		GoeyToastAction,
		SnippetOrString,
	} from "../../types"
	import ToastErrorBoundary from "./ToastErrorBoundary.svelte"
	import GoeyToast from "./GoeyToast.svelte"
	import PromiseToastWrapperComponent from "./PromiseToastWrapper.svelte" // Self-reference for recursive update

	let {
		promise,
		data,
		toastId,
	}: {
		promise: Promise<any>
		data: GoeyPromiseData<any>
		toastId: string | number
	} = $props()

	let phase: GoeyToastPhase = $state("loading")
	let title: string = $state(data.loading)
	let description: SnippetOrString | undefined = $state(
		data.description?.loading,
	)
	let action: GoeyToastAction | undefined = $state(undefined)

	const DEFAULT_EXPANDED_DURATION = 4000

	onMount(() => {
		const resetDuration = (hasExpandedContent: boolean) => {
			const baseDuration =
				data.timing?.displayDuration ??
				(hasExpandedContent ? DEFAULT_EXPANDED_DURATION : undefined)
			const collapseDurMs = 0.9 * 1000
			const duration =
				baseDuration != null && hasExpandedContent
					? baseDuration + collapseDurMs
					: baseDuration

			if (duration != null) {
				// Svelte Sonner doesn't support updating components inline like React yet.
				// We handle the update inside this same component via state reactivity.
				// However, Sonner needs duration reset, we can't easily change sonner's duration after spawn,
				// but since expanded toasts have duration=Infinity for the Sonner layer, this is controlled inside GoeyToast via its own timeout.
			}
		}

		promise
			.then((result) => {
				const desc =
					typeof data.description?.success === "function"
						? data.description.success(result)
						: data.description?.success
				title =
					typeof data.success === "function"
						? data.success(result)
						: data.success
				description = desc
				action = data.action?.success
				phase = "success"
				resetDuration(Boolean(desc || data.action?.success))
			})
			.catch((err) => {
				const desc =
					typeof data.description?.error === "function"
						? data.description.error(err)
						: data.description?.error
				title = typeof data.error === "function" ? data.error(err) : data.error
				description = desc
				action = data.action?.error
				phase = "error"
				resetDuration(Boolean(desc || data.action?.error))
			})
	})
</script>

<ToastErrorBoundary>
	<GoeyToast
		{title}
		{description}
		type={phase === "loading" ? "info" : (phase as GoeyToastType)}
		{action}
		{phase}
		classNames={data.classNames}
		fillColor={data.fillColor}
		borderColor={data.borderColor}
		borderWidth={data.borderWidth}
		timing={data.timing}
		spring={data.spring}
		bounce={data.bounce}
		{toastId}
	/>
</ToastErrorBoundary>
