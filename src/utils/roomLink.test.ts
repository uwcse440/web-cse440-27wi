import { calendarData } from "@/data/CalendarData";
import { roomLink } from "@/utils/roomLink";

describe("roomLink", () => {
  it("links the lecture room", () => {
    expect(roomLink("CSE2 G10")).toBe(
      "https://www.washington.edu/classroom/CSE2+G10",
    );
  });

  it("links the section room", () => {
    expect(roomLink("BAG 108")).toBe(
      "https://www.washington.edu/classroom/BAG+108",
    );
  });

  it("links the rooms actually in the calendar data", () => {
    expect(roomLink(calendarData.timeAndLocationLecture.location)).toBe(
      "https://www.washington.edu/classroom/CSE2+G10",
    );

    const sectionLocations = Object.values(
      calendarData.timeAndLocationSections,
    ).map((timeAndLocation) => roomLink(timeAndLocation.location));
    expect(sectionLocations.length).toBeGreaterThan(0);
    sectionLocations.forEach((link) =>
      expect(link).toBe("https://www.washington.edu/classroom/BAG+108"),
    );
  });
});
