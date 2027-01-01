import * as React from "react";

import { RoomLink } from "@/app/_components/RoomLink";
import { calendarData } from "@/data/CalendarData";

export const TimeAndLocationSection = (): React.ReactNode => {
  return (
    <ul>
      {Object.entries(calendarData.timeAndLocationSections).map(
        ([sectionId, timeAndLocation]) => (
          <li key={sectionId}>
            Section {sectionId}: Fridays, {timeAndLocation.time},{" "}
            <RoomLink room={timeAndLocation.location} />
          </li>
        ),
      )}
    </ul>
  );
};
