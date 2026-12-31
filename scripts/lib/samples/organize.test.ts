import {
  CanvasFile,
  CanvasFolder,
  organizeSamples,
  SampleSource,
} from "./organize";

const SOURCE: SampleSource = {
  offering: "Autumn 2024",
  path: "24au",
  names: { tiltd: "Tiltd" },
};

const KEYS = [
  "m1_a12",
  "m1_a13",
  "m1_a14",
  "m1_report",
  "m2_a21",
  "m2_a22",
  "m2_report",
  "m3_a31",
  "m3_a32",
  "m3_a34",
  "m3_report",
  "m4_a41",
  "m4_a42_1",
  "m4_a42_10",
  "m4_a42_2",
  "m4_a43",
  "m4_report",
  "m5_a51",
  "m5_poster",
];

// A full set of files for a project in a folder, with ids from first.
function projectFiles(folder: number, first: number): CanvasFile[] {
  return KEYS.map((key, index) => ({
    id: first + index,
    folder_id: folder,
    display_name: `${key}.pdf`,
  }));
}

// The folder for the offering, which holds the combined file and the projects.
const OFFERING: CanvasFolder = { id: 1, name: "24au", parent_folder_id: null };

function folder(id: number, name: string): CanvasFolder {
  return { id, name, parent_folder_id: 1 };
}

const ROOT_FILE: CanvasFile = {
  id: 1,
  folder_id: 1,
  display_name: "m1_a11_combined.pdf",
};

describe("organizeSamples", () => {
  it("builds a project from a folder with every file", () => {
    const { samples, warnings } = organizeSamples(
      [ROOT_FILE, ...projectFiles(10, 100)],
      [OFFERING, folder(10, "tiltd")],
      SOURCE,
    );

    expect(warnings).toEqual([]);
    expect(samples.offering).toBe("Autumn 2024");
    expect(samples.m1_a11_combined).toEqual({
      url: "https://canvas.uw.edu/files/1",
    });
    expect(samples.projects).toHaveLength(1);
    expect(samples.projects[0]).toMatchObject({
      folderName: "tiltd",
      projectName: "Tiltd",
      projectUrl:
        "https://courses.cs.washington.edu/courses/cse440/24au/projects/tiltd/",
    });
    expect(samples.projects[0].assignments.m1_a12).toBe(
      "https://canvas.uw.edu/files/100",
    );
  });

  it("collects the multiple files for m4_a42 in numeric order", () => {
    const { samples } = organizeSamples(
      [ROOT_FILE, ...projectFiles(10, 100)],
      [OFFERING, folder(10, "tiltd")],
      SOURCE,
    );

    expect(samples.projects[0].assignments.m4_a42).toEqual([
      "https://canvas.uw.edu/files/112",
      "https://canvas.uw.edu/files/114",
      "https://canvas.uw.edu/files/113",
    ]);
  });

  it("orders projects by folder name", () => {
    const { samples } = organizeSamples(
      [ROOT_FILE, ...projectFiles(10, 100), ...projectFiles(20, 200)],
      [OFFERING, folder(10, "tiltd"), folder(20, "gemhunter")],
      { ...SOURCE, names: { tiltd: "Tiltd", gemhunter: "Gem Hunter" } },
    );

    expect(samples.projects.map((p) => p.folderName)).toEqual([
      "gemhunter",
      "tiltd",
    ]);
  });

  it("skips a folder missing a file and says which", () => {
    const files = projectFiles(10, 100).filter(
      (file) => file.display_name !== "m3_report.pdf",
    );
    const { samples, warnings } = organizeSamples(
      [ROOT_FILE, ...files],
      [OFFERING, folder(10, "tiltd")],
      SOURCE,
    );

    expect(samples.projects).toEqual([]);
    expect(warnings).toContain("tiltd: skipped, no file for m3_report.");
  });

  it("ignores folders without sample files", () => {
    const { samples, warnings } = organizeSamples(
      [ROOT_FILE, { id: 5, folder_id: 7, display_name: "notes.pdf" }],
      [OFFERING, folder(7, "misc")],
      { ...SOURCE, names: {} },
    );

    expect(samples.projects).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it("warns about unrecognized sample files", () => {
    const { warnings } = organizeSamples(
      [
        ROOT_FILE,
        ...projectFiles(10, 100),
        { id: 300, folder_id: 10, display_name: "m9_extra.pdf" },
      ],
      [OFFERING, folder(10, "tiltd")],
      SOURCE,
    );

    expect(warnings).toContain("tiltd: ignored m9_extra.pdf.");
  });

  it("skips a folder of samples that is not listed in the sources", () => {
    const { samples, warnings } = organizeSamples(
      [ROOT_FILE, ...projectFiles(10, 100)],
      [OFFERING, folder(10, "wanderlust")],
      { ...SOURCE, names: {} },
    );

    expect(samples.projects).toEqual([]);
    expect(warnings).toEqual([
      "wanderlust: skipped, not listed in the sources.",
    ]);
  });

  it("warns about a named project that was not found", () => {
    const { warnings } = organizeSamples([ROOT_FILE], [OFFERING], SOURCE);

    expect(warnings).toEqual(["tiltd: named in the sources but not found."]);
  });

  it("stops without exactly one folder for the offering", () => {
    expect(() => organizeSamples([], [], SOURCE)).toThrow(
      "Expected one folder named 24au but found 0.",
    );
  });

  it("stops without exactly one m1_a11_combined.pdf in it", () => {
    expect(() => organizeSamples([], [OFFERING], SOURCE)).toThrow(Error);
    expect(() =>
      organizeSamples([ROOT_FILE, { ...ROOT_FILE, id: 2 }], [OFFERING], SOURCE),
    ).toThrow("found 2");
  });

  it("stops when a folder has two files for one assignment", () => {
    expect(() =>
      organizeSamples(
        [
          ROOT_FILE,
          ...projectFiles(10, 100),
          { id: 400, folder_id: 10, display_name: "m1_a12.pdf" },
        ],
        [OFFERING, folder(10, "tiltd")],
        SOURCE,
      ),
    ).toThrow("tiltd has more than one file for m1_a12");
  });

  it("ignores projects in another offering's folder", () => {
    const { samples, warnings } = organizeSamples(
      [ROOT_FILE, ...projectFiles(10, 100)],
      [
        OFFERING,
        { id: 2, name: "25au", parent_folder_id: null },
        { id: 10, name: "tiltd", parent_folder_id: 2 },
      ],
      SOURCE,
    );

    expect(samples.projects).toEqual([]);
    expect(warnings).toEqual(["tiltd: named in the sources but not found."]);
  });

  it("stops when the combined file is not in the offering's folder", () => {
    expect(() =>
      organizeSamples(
        [{ ...ROOT_FILE, folder_id: 2 }],
        [OFFERING, { id: 2, name: "other", parent_folder_id: null }],
        SOURCE,
      ),
    ).toThrow(
      "Expected one file named m1_a11_combined.pdf in the folder 24au but found 0.",
    );
  });

  it("uses the combined file of its own offering", () => {
    const { samples } = organizeSamples(
      [ROOT_FILE, { ...ROOT_FILE, id: 2, folder_id: 2 }],
      [OFFERING, { id: 2, name: "25au", parent_folder_id: null }],
      SOURCE,
    );

    expect(samples.m1_a11_combined.url).toBe("https://canvas.uw.edu/files/1");
  });

  it("stops when the offering does not match the path", () => {
    expect(() =>
      organizeSamples([ROOT_FILE], [OFFERING], {
        ...SOURCE,
        offering: "Winter 2025",
      }),
    ).toThrow('The offering "Winter 2025" does not match the path "24au".');
    expect(() =>
      organizeSamples([ROOT_FILE], [OFFERING], { ...SOURCE, path: "autumn" }),
    ).toThrow("does not match the path");
  });
});
