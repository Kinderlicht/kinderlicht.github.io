import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";

const require = createRequire(import.meta.url);

test("glob honors absolute ignore rules when the root contains braces", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "kinderlicht-glob-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const { glob, globSync } = require("glob");

  for (const name of ["root", "root{7,8}"]) {
    const root = path.join(directory, name);
    await mkdir(root);
    await writeFile(path.join(root, "keep.txt"), "public");
    await writeFile(path.join(root, "skip.log"), "private");
    const options = { cwd: root, root, ignore: ["/skip.log"] };
    assert.deepEqual(await glob("*", options), ["keep.txt"]);
    assert.deepEqual(globSync("*", options), ["keep.txt"]);
  }
});

test("Gatsby hashes plugin files in order and finds local ESLint configuration", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "kinderlicht-plugin-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await writeFile(path.join(directory, "b.js"), "second");
  await writeFile(path.join(directory, "a.js"), "first");
  await writeFile(path.join(directory, "package.json"), "{}");
  const {
    createFileContentHash,
  } = require("gatsby/dist/bootstrap/load-plugins/utils/create-hash");
  assert.equal(
    createFileContentHash(directory, "*.js"),
    createHash("md5").update("firstsecond").digest("hex"),
  );
  const {
    hasLocalEslint,
  } = require("gatsby/dist/utils/local-eslint-config-finder");
  assert.equal(hasLocalEslint(directory), false);
  await writeFile(path.join(directory, ".eslintrc.json"), "{}");
  assert.equal(hasLocalEslint(directory), true);
});

test("Gatsby's Babel plugin still resolves individual Lodash modules", () => {
  const { transformSync } = require("@babel/core");
  const result = transformSync(
    'import { map } from "lodash"; map([1], String);',
    {
      plugins: ["@sigmacomputing/babel-plugin-lodash"],
      configFile: false,
      babelrc: false,
    },
  );
  assert.match(result.code, /lodash\/map/);
});

test(
  "the webpack ESLint reporter discovers files with the promise-based glob API",
  { timeout: 5000 },
  async (t) => {
    const directory = await mkdtemp(path.join(tmpdir(), "kinderlicht-eslint-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const file = path.join(directory, "example.js");
    await writeFile(file, "const example = 1;");
    const {
      createEsLintReporter,
    } = require("fork-ts-checker-webpack-plugin/lib/eslint-reporter/reporter/EsLintReporter");
    const reporter = createEsLintReporter({
      files: [path.join(directory, "*.js")],
      options: { cwd: directory, useEslintrc: false, ignore: false },
    });
    const report = await reporter.getReport({});
    t.after(() => report.close());
    assert.deepEqual((await report.getDependencies()).files, [file]);
  },
);

test(
  "rimraf removes wildcard and brace matches and preserves unrelated files",
  { timeout: 5000 },
  async (t) => {
    const rimraf = require("rimraf");
    for (const remove of [promisify(rimraf), rimraf.sync]) {
      for (const pattern of ["*.tmp", "{remove,nested}.tmp"]) {
        const directory = await mkdtemp(
          path.join(tmpdir(), "kinderlicht-rimraf-"),
        );
        t.after(() => rm(directory, { recursive: true, force: true }));
        await writeFile(path.join(directory, "remove.tmp"), "temporary");
        await mkdir(path.join(directory, "nested.tmp"));
        await writeFile(
          path.join(directory, "nested.tmp", "child"),
          "temporary",
        );
        await writeFile(path.join(directory, "keep.txt"), "keep");
        await remove(path.join(directory, pattern));
        assert.deepEqual(await readdir(directory), ["keep.txt"]);
      }
    }
  },
);
