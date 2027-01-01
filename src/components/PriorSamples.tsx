import * as React from "react";

import { projectSamples } from "@/data/ProjectSamplesData";

// Show the Prior Samples section of a page only once there are samples.
// Samples are listed in ProjectSamplesData.
export const PriorSamples: React.FunctionComponent<React.PropsWithChildren> = ({
  children,
}) => {
  return projectSamples.some((offering) => offering.projects.length > 0) ? (
    <>{children}</>
  ) : null;
};
