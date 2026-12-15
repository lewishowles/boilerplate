import { getXanoQueryParameters } from "./get-xano-query-parameters";
import { describe, expect, test } from "vite-plus/test";

describe("getXanoQueryParameters", () => {
	test("Translates supported table settings to Xano parameters", () => {
		const queryParameters = {
			filter: {
				status: "pending",
				unsupported: "ignored",
			},
			page: 2,
			perPage: 25,
			search: "AB12",
			sort: {
				direction: "descending",
				field: "registration",
			},
		};

		const xanoParameters = getXanoQueryParameters(queryParameters, {
			filter: { status: "statuses" },
			sort: { registration: "registration_text" },
		});

		expect(xanoParameters).toEqual({
			page: 2,
			per_page: 25,
			search: "AB12",
			sort_by: "registration_text",
			sort_order: "desc",
			statuses: "pending",
		});
	});

	test("Returns no settings for empty table state", () => {
		expect(getXanoQueryParameters({})).toBeUndefined();
	});

	test("Omits sort settings when no column is sorted", () => {
		expect(
			getXanoQueryParameters(
				{ page: 3, perPage: 10 },
				{ sort: { registration: "registration_text" } },
			),
		).toEqual({ page: 3, per_page: 10 });
	});

	test("Omits sort settings when the direction is unrecognised", () => {
		expect(
			getXanoQueryParameters(
				{ page: 3, sort: { direction: "sideways", field: "registration" } },
				{ sort: { registration: "registration_text" } },
			),
		).toEqual({ page: 3 });
	});

	test("Maps filter and sort fields to Xano names in ascending order", () => {
		// The table state uses names from the domain model.
		const queryParameters = {
			filter: { status: "pending" },
			sort: { direction: "ascending", field: "registration" },
		};

		expect(
			getXanoQueryParameters(queryParameters, {
				filter: { status: "statuses" },
				sort: { registration: "registration_text" },
			}),
		).toEqual({
			sort_by: "registration_text",
			sort_order: "asc",
			statuses: "pending",
		});
	});

	test("Omits unsupported and empty options", () => {
		expect(
			getXanoQueryParameters(
				{
					filter: { unsupported: "ignored" },
					sort: { direction: "descending", field: "unsupported" },
				},
				{},
			),
		).toBeUndefined();

		expect(getXanoQueryParameters()).toBeUndefined();
	});
});
