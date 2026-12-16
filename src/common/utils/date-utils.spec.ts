import { datesOverlap, nightsBetween } from "./date-utils";

describe("booking date helpers", () => {
  it("calculates nights using checkout-exclusive dates", () => {
    expect(nightsBetween("2027-01-10", "2027-01-13")).toBe(3);
  });

  it("detects overlapping booking periods", () => {
    expect(
      datesOverlap("2027-01-10", "2027-01-13", "2027-01-12", "2027-01-15"),
    ).toBe(true);
  });

  it("allows a new guest on the previous guest checkout day", () => {
    expect(
      datesOverlap("2027-01-10", "2027-01-13", "2027-01-13", "2027-01-15"),
    ).toBe(false);
  });
});
