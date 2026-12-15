import { usePageTitle, usePageTitles } from "./use-page-title";
import { siteTitle } from "@/constants/app";
import { setRoute } from "@lewishowles/testing/vue";
import { beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { effectScope, nextTick, ref } from "vue";

// Reactive document title returned by the VueUse stub.
const mockTitle = ref(null);

vi.mock("@vueuse/core", () => ({
	useTitle: vi.fn(() => mockTitle),
}));

vi.mock("vue-router", async (importOriginal) => ({
	...(await importOriginal()),
	...(await import("@lewishowles/testing/vue")).mockRouterModule,
}));

describe("usePageTitle", () => {
	beforeEach(() => {
		mockTitle.value = null;
	});

	describe("Static titles", () => {
		test("Uses the route base title with an explicit title", () => {
			setRoute({ meta: { base_title: "Website" } });

			// Scope used to dispose the title effect.
			const scope = effectScope();

			scope.run(() => {
				usePageTitle("Sample page one");
			});

			expect(mockTitle.value).toBe("Sample page one | Website");

			scope.stop();
		});

		test("Sets the document title from a plain string", () => {
			// Scope used to dispose the title effect.
			const scope = effectScope();

			scope.run(() => {
				usePageTitle("Sample page one");
			});

			expect(mockTitle.value).toBe(`Sample page one | ${siteTitle}`);

			scope.stop();
		});
	});

	describe("Dynamic titles", () => {
		test("Sets the document title from a ref", () => {
			// Reactive title supplied to the composable.
			const title = ref("Sample page one");
			// Scope used to dispose the title effect.
			const scope = effectScope();

			scope.run(() => {
				usePageTitle(title);
			});

			expect(mockTitle.value).toBe(`Sample page one | ${siteTitle}`);

			scope.stop();
		});

		test("Updates the document title when the ref changes", async () => {
			// Reactive title supplied to the composable.
			const title = ref("Sample page one");
			// Scope used to dispose the title effect.
			const scope = effectScope();

			scope.run(() => {
				usePageTitle(title);
			});

			title.value = "Sample page two";

			await nextTick();

			expect(mockTitle.value).toBe(`Sample page two | ${siteTitle}`);

			scope.stop();
		});

		test("Falls back to the route meta title when the title resolves to a falsy value", async () => {
			setRoute({ meta: { page_title: "Sample page one" } });

			// Reactive title supplied to the composable.
			const title = ref("Sample page two");
			// Scope used to dispose the title effect.
			const scope = effectScope();

			scope.run(() => {
				usePageTitle(title);
			});

			title.value = null;

			await nextTick();

			expect(mockTitle.value).toBe(`Sample page one | ${siteTitle}`);

			scope.stop();
		});

		test("Falls back to the base title when the title and route meta both resolve to falsy values", async () => {
			// Reactive title supplied to the composable.
			const title = ref("Sample page one");
			// Scope used to dispose the title effect.
			const scope = effectScope();

			scope.run(() => {
				usePageTitle(title);
			});

			title.value = null;

			await nextTick();

			expect(mockTitle.value).toBe(siteTitle);

			scope.stop();
		});
	});

	describe("Cleanup", () => {
		test("Restores the route title and its base title when the scope is disposed", () => {
			setRoute({ meta: { base_title: "Website", page_title: "Sample page one" } });

			// Scope used to dispose the title effect.
			const scope = effectScope();

			scope.run(() => {
				usePageTitle("Sample page two");
			});

			scope.stop();

			expect(mockTitle.value).toBe("Sample page one | Website");
		});

		test("Restores the route meta title when the scope is disposed", () => {
			setRoute({ meta: { page_title: "Sample page one" } });

			// Scope used to dispose the title effect.
			const scope = effectScope();

			scope.run(() => {
				usePageTitle("Sample page two");
			});

			scope.stop();

			expect(mockTitle.value).toBe(`Sample page one | ${siteTitle}`);
		});

		test("Restores the base title when the scope is disposed and no route meta title is set", () => {
			// Scope used to dispose the title effect.
			const scope = effectScope();

			scope.run(() => {
				usePageTitle("Sample page one");
			});

			scope.stop();

			expect(mockTitle.value).toBe(siteTitle);
		});
	});
});

describe("usePageTitles", () => {
	beforeEach(() => {
		mockTitle.value = null;
	});

	describe("Initialisation", () => {
		test("Uses the route base title with a page title", () => {
			setRoute({ meta: { base_title: "Website", page_title: "Sample page one" } });

			usePageTitles();

			expect(mockTitle.value).toBe("Sample page one | Website");
		});

		test("Uses the route base title without a page title", () => {
			setRoute({ meta: { base_title: "Website" } });

			usePageTitles();

			expect(mockTitle.value).toBe("Website");
		});

		test("Uses the default base title when the route base title is empty", () => {
			setRoute({ meta: { base_title: "", page_title: "Sample page one" } });

			usePageTitles();

			expect(mockTitle.value).toBe(`Sample page one | ${siteTitle}`);
		});

		test("Applies the route meta title on mount", () => {
			setRoute({ meta: { page_title: "Sample page one" } });

			usePageTitles();

			expect(mockTitle.value).toBe(`Sample page one | ${siteTitle}`);
		});

		test("Falls back to the base title when no route meta title is set", () => {
			usePageTitles();

			expect(mockTitle.value).toBe(siteTitle);
		});
	});

	describe("Route changes", () => {
		test("Restores the default base title after leaving a public route", async () => {
			setRoute({ meta: { base_title: "Website", page_title: "Sample page one" } });

			usePageTitles();

			setRoute({ meta: { page_title: "Sample page two" } });

			await nextTick();

			expect(mockTitle.value).toBe(`Sample page two | ${siteTitle}`);
		});

		test("Updates the document title when the route meta title changes", async () => {
			setRoute({ meta: { page_title: "Sample page one" } });

			usePageTitles();

			setRoute({ meta: { page_title: "Sample page two" } });

			await nextTick();

			expect(mockTitle.value).toBe(`Sample page two | ${siteTitle}`);
		});

		test("Falls back to the base title when the route meta title is removed", async () => {
			setRoute({ meta: { page_title: "Sample page one" } });

			usePageTitles();

			setRoute({ meta: {} });

			await nextTick();

			expect(mockTitle.value).toBe(siteTitle);
		});
	});
});
