import { mountComposable } from "@lewishowles/testing/vue";
import { describe, expect, test } from "vite-plus/test";

import {{NAME | camel}} from "./{{NAME | kebab}}.js";

describe("{{NAME | kebab}}", () => {
	test("The composable returns an object when mounted", () => {
		// The value the composable returned while its test component was being
		// set up.
		const { result } = mountComposable({{NAME | camel}});

		expect(result).toBeTypeOf("object");
	});
});
