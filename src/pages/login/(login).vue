<template>
	<main class="flex min-h-screen flex-col items-center justify-center p-8">
		<form-wrapper
			v-model="formData"
			v-bind="{ fields, unsavedChangesGuard: false }"
			compact
			class="w-full max-lg:[&_.button--primary]:w-full"
			@submit="performLogin"
		>
			<form-field type="email" name="email">Email</form-field>

			<form-field type="password" name="password">Password</form-field>

			<template #submit-button-label>Log in</template>

			<template #submit-errors>
				{{ errorMessage }}
			</template>
		</form-wrapper>
	</main>
</template>

<script setup>
/**
 * Displays the sign-in form and redirects after a successful login.
 */
import { useAuth } from "@/queries/auth";
import { isNonEmptyString } from "@lewishowles/helpers/string";
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { definePage } from "vue-router/experimental";

// Authentication state and sign-in action used by the form.
const { errorMessage, login } = useAuth();
// Current route, including any redirect query value.
const route = useRoute();
// Router used after a successful sign-in.
const router = useRouter();
// Our form data.
const formData = ref({});

// Settings for the sign-in fields, both of which must be filled in.
const fields = {
	email: {
		inputAttributes: { autocomplete: "username" },
		rules: [{ rule: "required", message: "Enter your email address" }],
	},
	password: {
		inputAttributes: { autocomplete: "current-password" },
		rules: [{ rule: "required", message: "Enter your password" }],
	},
};

/**
 * Return a safe internal redirect, or null when the value is not usable.
 *
 * @param  {unknown}  redirect
 *     The candidate redirect value from the login route query.
 *
 * @returns  {string|null}
 *     The internal redirect path, or null when the value is unsafe.
 */
function getSafeRedirect(redirect) {
	if (!isNonEmptyString(redirect) || !redirect.startsWith("/") || redirect.startsWith("//")) {
		return null;
	}

	return redirect;
}

/**
 * Attempt login for the user. If successful, redirect to the intended internal
 * route.
 */
async function performLogin() {
	try {
		await login(formData.value);

		// Valid same-origin destination requested before sign-in.
		const redirect = getSafeRedirect(route.query?.redirect);

		await router.push(redirect ?? { name: "sample-pages" });
	} catch (error) {
		console.error("login[performLogin]: Could not log in.", error);
	}
}

definePage({
	name: "login",
	meta: { page_title: "Login" },
});
</script>
