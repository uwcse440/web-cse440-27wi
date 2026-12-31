import {
  ProjectSampleAssignments,
  ProjectSamples,
} from "@/types/ProjectSamples";

export const CANVAS_ORIGIN = "https://canvas.uw.edu";

export type CanvasFile = {
  id: number;
  folder_id: number;
  // The name shown in Canvas, which is what renaming a file changes.
  display_name: string;
};

export type CanvasFolder = {
  id: number;
  name: string;
  // Null for the top folder of the course.
  parent_folder_id: number | null;
};

// Where a file is opened by people in the course.
const fileUrl = (id: number): string => `${CANVAS_ORIGIN}/files/${id}`;

// Describes the offering the samples came from.
export type SampleSource = {
  // Shown on the site, such as "Autumn 2024".
  offering: string;
  // The offering's folder on the course server, such as "24au".
  path: string;
  // The projects to use, with the name to show for each, by folder name.
  // Other folders of samples are skipped.
  names: Record<string, string>;
};

// Every sample file a project has, named for its file, such as m1_a12.pdf.
// Listing them here as a Record makes TypeScript require every key of
// ProjectSampleAssignments. "multiple" keys collect all matching files.
const ASSIGNMENT_KEYS: Record<
  keyof ProjectSampleAssignments,
  "single" | "multiple"
> = {
  m1_a12: "single",
  m1_a13: "single",
  m1_a14: "single",
  m1_report: "single",
  m2_a21: "single",
  m2_a22: "single",
  m2_report: "single",
  m3_a31: "single",
  m3_a32: "single",
  m3_a34: "single",
  m3_report: "single",
  m4_a41: "single",
  m4_a42: "multiple",
  m4_a43: "single",
  m4_report: "single",
  m5_a51: "single",
  m5_poster: "single",
};

// The brainstorm that is shared by all projects, kept at the top of the files.
const ROOT_FILE = "m1_a11_combined.pdf";

// A file that belongs to a project, such as m3_report.pdf or m4_a42_2.pdf.
const SAMPLE_FILE = /^m\d_[a-z0-9_]+\.pdf$/;

const QUARTERS: Record<string, string> = {
  wi: "Winter",
  sp: "Spring",
  su: "Summer",
  au: "Autumn",
};

// The offering label and path must name the same quarter, such as
// "Autumn 2024" and "24au".
function assertLabelMatchesPath(source: SampleSource): void {
  const match = /^(\d\d)(wi|sp|su|au)$/.exec(source.path);
  if (!match || `${QUARTERS[match[2]]} 20${match[1]}` !== source.offering) {
    throw new Error(
      `The offering "${source.offering}" does not match the path "${source.path}".`,
    );
  }
}

export type Organized = {
  samples: ProjectSamples;
  // Things that were skipped or look wrong, but did not stop the export.
  warnings: string[];
};

function byFilename(a: CanvasFile, b: CanvasFile): number {
  return a.display_name.localeCompare(b.display_name, "en", { numeric: true });
}

// Turn the course's files and folders into the sample data for the site.
// A folder is a project only if it has a file for every assignment.
export function organizeSamples(
  files: CanvasFile[],
  folders: CanvasFolder[],
  source: SampleSource,
): Organized {
  const warnings: string[] = [];
  assertLabelMatchesPath(source);
  // Samples are kept in a folder named for the offering they are labeled as.
  const offeringFolders = folders.filter(
    (folder) => folder.name === source.path,
  );
  if (offeringFolders.length !== 1) {
    throw new Error(
      `Expected one folder named ${source.path} but found ${offeringFolders.length}.`,
    );
  }
  const offeringFolder = offeringFolders[0];

  const roots = files.filter(
    (file) =>
      file.display_name.toLowerCase() === ROOT_FILE &&
      file.folder_id === offeringFolder.id,
  );
  if (roots.length !== 1) {
    throw new Error(
      `Expected one file named ${ROOT_FILE} in the folder ${source.path} but found ${roots.length}.`,
    );
  }

  const projects: ProjectSamples["projects"] = [];
  const foldersByName = folders
    .filter((folder) => folder.parent_folder_id === offeringFolder.id)
    .sort((a, b) => a.name.localeCompare(b.name, "en"));

  foldersByName.forEach((folder) => {
    const inFolder = files
      .filter((file) => file.folder_id === folder.id)
      .filter((file) => file.display_name.toLowerCase() !== ROOT_FILE)
      .filter((file) => SAMPLE_FILE.test(file.display_name.toLowerCase()))
      .sort(byFilename);
    if (inFolder.length === 0) return;

    const projectName = source.names[folder.name];
    if (!projectName) {
      warnings.push(`${folder.name}: skipped, not listed in the sources.`);
      return;
    }

    const single: Record<string, string> = {};
    const multiple: Record<string, string[]> = {};
    inFolder.forEach((file) => {
      const base = file.display_name.toLowerCase().replace(/\.pdf$/, "");
      const key = (
        Object.keys(ASSIGNMENT_KEYS) as Array<keyof ProjectSampleAssignments>
      ).find((candidate) =>
        ASSIGNMENT_KEYS[candidate] === "multiple"
          ? base.startsWith(candidate)
          : base === candidate,
      );
      if (!key) {
        warnings.push(`${folder.name}: ignored ${file.display_name}.`);
      } else if (ASSIGNMENT_KEYS[key] === "multiple") {
        (multiple[key] = multiple[key] ?? []).push(fileUrl(file.id));
      } else if (single[key]) {
        throw new Error(`${folder.name} has more than one file for ${key}.`);
      } else {
        single[key] = fileUrl(file.id);
      }
    });

    const missing = (
      Object.keys(ASSIGNMENT_KEYS) as Array<keyof ProjectSampleAssignments>
    ).filter((key) => !single[key] && !(multiple[key] ?? []).length);
    if (missing.length > 0) {
      warnings.push(
        `${folder.name}: skipped, no file for ${missing.join(", ")}.`,
      );
      return;
    }

    projects.push({
      folderName: folder.name,
      projectName,
      projectUrl: `https://courses.cs.washington.edu/courses/cse440/${source.path}/projects/${folder.name}/`,
      assignments: Object.keys(ASSIGNMENT_KEYS).reduce(
        (assignments, key) => ({
          ...assignments,
          [key]: single[key] ?? multiple[key],
        }),
        {},
      ) as ProjectSampleAssignments,
    });
  });

  Object.keys(source.names).forEach((folderName) => {
    if (!projects.some((project) => project.folderName === folderName)) {
      warnings.push(`${folderName}: named in the sources but not found.`);
    }
  });

  return {
    samples: {
      offering: source.offering,
      m1_a11_combined: { url: fileUrl(roots[0].id) },
      projects,
    },
    warnings,
  };
}
