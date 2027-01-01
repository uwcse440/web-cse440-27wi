import * as React from "react";

import { AppLink } from "@/components/links/AppLink";
import { roomLink } from "@/utils/roomLink";

/**
 * Link a room (e.g., "BAG 108") to its page in the UW classroom directory.
 */
export const RoomLink: React.FunctionComponent<{ room: string }> = ({
  room,
}) => {
  return <AppLink href={roomLink(room)}>{room}</AppLink>;
};
