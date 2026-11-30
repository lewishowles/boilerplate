// The five sample rows shown when mock data is switched on. Keep `itemsTotal`
// equal to the number of rows when you change them.
export const mock{{ NAME | pascal }} = {
	items: Array.from({ length: 5 }, (_, index) => {
		// The row's number from 1, used as its ID and in its sample name.
		const number = index + 1;

		return { {{ ID_NAME }}: number, name: `Sample name ${number}` };
	}),
	itemsTotal: 5,
};

// A sample create returns the first row.
export const mock{{ SINGULAR_NAME | pascal }} = mock{{ NAME | pascal }}.items[0];
