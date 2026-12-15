import { createMount } from "@lewishowles/testing/vue";
import { describe, expect, test } from "vite-plus/test";

import PublicLayout from "./public-layout.vue";

// Mounts the frame with the page content supplied through the default slot.
const mount = createMount(PublicLayout);

describe("public-layout", () => {
	test("Renders the public header and a single main landmark with a skip link", () => {
		// Render the frame with content from a signed-out page.
		const wrapper = mount({ slots: { default: "Page content" } });

		expect(wrapper.get("header").text()).toContain("{{SITE_TITLE}}");
		expect(wrapper.findAll("main")).toHaveLength(1);
		expect(wrapper.get("main#main").text()).toBe("Page content");
		expect(wrapper.findAll('a[href="#main"]')).toHaveLength(1);
	});
});
