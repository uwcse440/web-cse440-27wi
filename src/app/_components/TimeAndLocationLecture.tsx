import * as React from "react";

import { RoomLink } from "@/app/_components/RoomLink";
import { calendarData } from "@/data/CalendarData";

export const TimeAndLocationLecture = (): React.ReactNode => {
  return (
    <>
      Tuesdays &amp; Thursdays, {calendarData.timeAndLocationLecture.time},{" "}
      <RoomLink room={calendarData.timeAndLocationLecture.location} />
    </>
  );
};
