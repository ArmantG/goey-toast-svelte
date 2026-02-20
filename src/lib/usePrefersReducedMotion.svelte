<script module lang="ts">
	import { browser } from '$app/environment';

	// Svelte 5 module state to track prefers-reduced-motion globally
	export const reducedMotionState = { current: false };

	if (browser) {
		const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
		reducedMotionState.current = mediaQuery.matches;

		const handleChange = (event: MediaQueryListEvent) => {
			reducedMotionState.current = event.matches;
		};

		// Modern browsers
		if (mediaQuery.addEventListener) {
			mediaQuery.addEventListener('change', handleChange);
		} else {
			// Fallback for older browsers (e.g., Safari < 14)
			mediaQuery.addListener(handleChange);
		}
	}
</script>

<script lang="ts">
	// We export the derived state so components can react to it
	// For actual components we'll just read `reducedMotionState.current` directly
	// as runes track the nested object properties.
</script>
