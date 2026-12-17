import { execFileSync } from "node:child_process";
import { copyFile, mkdir, symlink } from "node:fs/promises";
import path from "node:path";

export async function terminalScreens(source, stage) {
  const root = path.join(stage, "terminal");
  await mkdir(path.join(root, "examples"), { recursive: true });
  for (const folder of ["src", "costs"]) {
    await symlink(path.join(source, folder), path.join(root, folder), "junction");
  }
  for (const file of ["Cargo.toml", "Cargo.lock"]) {
    await copyFile(path.join(source, file), path.join(root, file));
  }
  await copyFile("scripts/media/screens.rs", path.join(root, "examples/screens.rs"));
  const target = path.resolve(".generated/terminal-target");
  execFileSync(
    "cargo",
    ["build", "--locked", "--no-default-features", "--example", "screens", "--target-dir", target],
    {
      cwd: root,
      env: { ...process.env, CARGO_PROFILE_DEV_DEBUG: "0", CARGO_INCREMENTAL: "0" },
      stdio: "inherit",
    },
  );
  // Config checks the filesystem even in sample mode. Give the renderer a
  // clean environment with no host paths, overrides or provider settings.
  const result = execFileSync(path.join(target, "debug/examples/screens"), [], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024,
    env: { HOME: root, XDG_CONFIG_HOME: root, TZ: "UTC" },
  });
  const screens = result
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  for (const screen of screens) {
    const text = screen.cells.map((cell) => cell[0]).join("");
    if (text.includes(root) || text.includes(process.env.HOME) || text.includes("/Users/"))
      throw new Error("Unexpected local path in terminal capture");
  }
  return screens;
}
