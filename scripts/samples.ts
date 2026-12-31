import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { Command } from "commander";
import parseLinkHeader from "parse-link-header";
import { format, resolveConfig } from "prettier";

import { courseData } from "../src/data/CourseData";
import { ProjectSamples } from "../src/types/ProjectSamples";
import {
  CANVAS_ORIGIN,
  CanvasFile,
  CanvasFolder,
  organizeSamples,
  SampleSource,
} from "./lib/samples/organize";

// Write the sample data for the site from files in the Canvas course.
// Run `yarn samples --help` for the options.

const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(ROOT, "secrets", "canvas.json");
const SOURCE_PATH = path.join(ROOT, "scripts", "data", "sample-projects.json");
const OUTPUT_PATH = path.join(ROOT, "src", "data", "ProjectSamplesData.ts");

// Read every page of a list from the Canvas API. The token is only ever sent
// to the Canvas origin, even if a response points somewhere else.
async function fetchAll<T>(apiPath: string, token: string): Promise<T[]> {
  const items: T[] = [];
  let url: string | undefined = `${CANVAS_ORIGIN}/api/v1${apiPath}`;
  while (url) {
    if (new URL(url).origin !== CANVAS_ORIGIN) {
      throw new Error(
        "Canvas pointed to another site, so it was not followed.",
      );
    }
    const response: Response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      throw new Error(`Canvas answered ${response.status} for ${apiPath}.`);
    }
    items.push(...((await response.json()) as T[]));
    url = parseLinkHeader(response.headers.get("link"))?.next?.url;
  }
  return items;
}

function readToken(): string {
  let token: unknown;
  try {
    token = (
      JSON.parse(readFileSync(CONFIG_PATH, "utf8")) as { token?: unknown }
    ).token;
  } catch {
    throw new Error(
      "secrets/canvas.json is missing or not valid JSON. Copy secrets/canvas.example.json and fill it in.",
    );
  }
  if (typeof token !== "string" || token.trim() === "") {
    throw new Error("secrets/canvas.json needs a token.");
  }
  return token.trim();
}

async function samples(): Promise<void> {
  const program = new Command()
    .name("yarn samples")
    .description(
      "Read the sample files from the Canvas course and write src/data/ProjectSamplesData.ts.",
    )
    .option(
      "--dry-run",
      "show the projects found and any problems, write nothing",
    )
    .allowExcessArguments(false)
    .addHelpText(
      "after",
      `
The Canvas access token is read from secrets/canvas.json, which is not
committed (copy secrets/canvas.example.json). The offerings, and the projects
to use from each with their names, are read from scripts/data/sample-projects.json.
`,
    )
    .parse();

  // The Canvas course is the one in the course's own link.
  const course = /^https:\/\/canvas\.uw\.edu\/courses\/(\d+)\/?$/.exec(
    courseData.linkCanvas.href,
  )?.[1];
  if (!course) {
    throw new Error(`No Canvas course in ${courseData.linkCanvas.href}.`);
  }
  const token = readToken();
  const sources = JSON.parse(
    readFileSync(SOURCE_PATH, "utf8"),
  ) as SampleSource[];

  console.log(`Reading files from Canvas course ${course}`);
  const [files, folders] = await Promise.all([
    fetchAll<CanvasFile>(`/courses/${course}/files?per_page=100`, token),
    fetchAll<CanvasFolder>(`/courses/${course}/folders?per_page=100`, token),
  ]);

  const found: ProjectSamples[] = sources.map((source) => {
    const { samples: offering, warnings } = organizeSamples(
      files,
      folders,
      source,
    );
    console.log(
      `\nFound ${offering.projects.length} projects from ${source.offering}:`,
    );
    offering.projects.forEach((project) =>
      console.log(`  ${project.projectName} (${project.folderName})`),
    );
    warnings.forEach((warning) => console.log(`  Problem: ${warning}`));
    return offering;
  });

  if (program.opts<{ dryRun?: boolean }>().dryRun) {
    console.log("\nDry run, nothing written.");
    return;
  }
  const content =
    'import { ProjectSamples } from "@/types/ProjectSamples";\n\n' +
    `export const projectSamples: ProjectSamples[] = ${JSON.stringify(found)};\n`;
  const options = (await resolveConfig(OUTPUT_PATH)) ?? {};
  writeFileSync(
    OUTPUT_PATH,
    await format(content, { ...options, filepath: OUTPUT_PATH }),
  );
  console.log(`\nWrote ${path.relative(ROOT, OUTPUT_PATH)}.`);
}

samples().catch((error) => {
  console.error(
    `\nSamples stopped: ${error instanceof Error ? error.message : error}`,
  );
  process.exit(1);
});
