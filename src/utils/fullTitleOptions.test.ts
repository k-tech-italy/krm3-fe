import { fullTitleOptions } from "./fullTitleOptions";

describe("fullTitleOptions", () => {
  it("labels with the full title, each child after its parent and siblings by title", () => {
    const options = fullTitleOptions([
      { id: 3, title: "Train", parent: 1 },
      { id: 2, title: "Lodging", parent: null },
      { id: 1, title: "Travel", parent: null },
      { id: 4, title: "Fuel", parent: 1, fullTitle: "Travel:Fuel" },
      { id: 5, title: "Travel abroad", parent: null },
    ]);

    expect(options).toEqual([
      { value: 2, label: "Lodging" },
      { value: 1, label: "Travel" },
      { value: 4, label: "Travel:Fuel" },
      { value: 3, label: "Travel:Train" },
      { value: 5, label: "Travel abroad" },
    ]);
  });

  it("accepts the parent as an object and makes children of a missing parent roots", () => {
    const options = fullTitleOptions([
      { id: 2, title: "Visa", parent: { id: 1 } },
      { id: 1, title: "Card" },
      { id: 3, title: "Orphan", parent: 99 },
    ]);

    expect(options.map((o) => o.label)).toEqual(["Card", "Card:Visa", "Orphan"]);
  });
});
