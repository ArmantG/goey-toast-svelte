<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

<svelte:boundary onerror={(e) => console.error('[GoeyToast] Rendering error:', e)}>
	{@render children()}
</svelte:boundary>
