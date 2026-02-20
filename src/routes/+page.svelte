<script lang="ts">
	import { goeyToast, GoeyToaster } from "$lib"

	function handleSuccess() {
		goeyToast.success("Saved successfully!", {
			description: "Your changes have been saved.",
		})
	}

	function handleError() {
		goeyToast.error("Failed to save", {
			description: "There was an issue saving your changes.",
		})
	}

	function handlePromise() {
		goeyToast.promise(new Promise((resolve) => setTimeout(resolve, 2000)), {
			loading: "Saving...",
			success: "Saved successfully!",
			error: "Failed to save.",
		})
	}

	function handleAction() {
		goeyToast("Update available", {
			description: "A new version is ready to install.",
			action: {
				label: "Install",
				onClick: () => console.log("Install clicked"),
				successLabel: "Installed",
			},
		})
	}
</script>

<svelte:head>
	<title>Goey Toast Svelte Demo</title>
</svelte:head>

<main style="padding: 2rem; font-family: sans-serif;">
	<h1>Goey Toast Svelte 5</h1>
	<p>Test the toasts below:</p>

	<div style="display: flex; gap: 1rem; flex-wrap: wrap;">
		<button onclick={() => goeyToast("This is a basic toast!")}>Basic</button>
		<button onclick={handleSuccess}>Success with description</button>
		<button onclick={handleError}>Error with description</button>
		<button onclick={handlePromise}>Promise Toast</button>
		<button onclick={handleAction}>Toast with Action</button>
	</div>
</main>

<GoeyToaster position="top-right" />
