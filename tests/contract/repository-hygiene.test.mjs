// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const readText = (relativePath) => fs.readFileSync(path.join(rootDir, relativePath), "utf8");
const readJson = (relativePath) => JSON.parse(readText(relativePath));

const EXPECTED_LABELS = [
  "type/bug",
  "type/feature",
  "type/docs",
  "type/chore",
  "type/release",
  "area/macro",
  "area/build",
  "area/installer",
  "area/ci",
  "area/docs",
  "area/release",
  "priority/p0",
  "priority/p1",
  "priority/p2",
  "priority/p3",
  "status/needs-triage",
  "status/needs-info",
  "status/blocked",
  "status/e2e-required",
  "dependencies",
  "skip-changelog",
];

const workflowFiles = fs
  .readdirSync(path.join(rootDir, ".github", "workflows"))
  .filter((name) => name.endsWith(".yml"))
  .sort()
  .map((name) => `.github/workflows/${name}`);

describe("GitHub workflow supply-chain hygiene", () => {
  it("pins every action reference to a full commit SHA", () => {
    assert.ok(workflowFiles.length >= 4);
    for (const workflowFile of workflowFiles) {
      const content = readText(workflowFile);
      const uses = [...content.matchAll(/^\s*(?:-\s+)?uses:\s+([^\s#]+)/gm)].map(
        (match) => match[1],
      );
      assert.ok(uses.length > 0, `${workflowFile} should use at least one action`);
      for (const reference of uses) {
        assert.match(
          reference,
          /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*@[0-9a-f]{40}$/,
          `${workflowFile}: ${reference}`,
        );
      }
    }
  });

  it("keeps top-level token permissions read-only and avoids pull_request_target", () => {
    for (const workflowFile of workflowFiles) {
      const content = readText(workflowFile);
      assert.match(
        content,
        /^permissions:\s*\{\}\s*$/m,
        `${workflowFile} should declare top-level permissions: {}`,
      );
      assert.equal(
        /pull_request_target/.test(content),
        false,
        `${workflowFile} must not use pull_request_target`,
      );
      assert.equal(/write-all/.test(content), false, `${workflowFile} must not request write-all`);
    }
  });

  it("maps the ruleset required checks to actual named workflow jobs", () => {
    const mainRuleset = readJson(".github/rulesets/main.json");
    const requiredChecks = mainRuleset.rules
      .find((rule) => rule.type === "required_status_checks")
      .parameters.required_status_checks.map((check) => check.context);
    const jobNames = new Set();
    for (const workflowFile of workflowFiles) {
      const content = readText(workflowFile);
      for (const match of content.matchAll(/^ {4}name:\s+(\S+)\s*$/gm)) {
        jobNames.add(match[1]);
      }
    }
    for (const context of requiredChecks) {
      assert.equal(jobNames.has(context), true, `no workflow job is named ${context}`);
    }
  });
});

describe("repository rulesets", () => {
  it("protects main with required checks, linear history, and squash-only merges", () => {
    const ruleset = readJson(".github/rulesets/main.json");
    assert.equal(ruleset.name, "Protect main");
    assert.equal(ruleset.target, "branch");
    assert.equal(ruleset.enforcement, "active");
    assert.deepEqual(ruleset.conditions.ref_name.include, ["~DEFAULT_BRANCH"]);
    assert.deepEqual(ruleset.conditions.ref_name.exclude, []);
    assert.deepEqual(ruleset.bypass_actors, []);

    const rulesByType = new Map(ruleset.rules.map((rule) => [rule.type, rule]));
    assert.deepEqual(
      [...rulesByType.keys()].sort(),
      [
        "deletion",
        "non_fast_forward",
        "pull_request",
        "required_linear_history",
        "required_status_checks",
      ].sort(),
    );

    const pullRequest = rulesByType.get("pull_request").parameters;
    assert.equal(pullRequest.required_approving_review_count, 0);
    assert.equal(pullRequest.dismiss_stale_reviews_on_push, true);
    assert.equal(pullRequest.required_review_thread_resolution, true);
    assert.deepEqual(pullRequest.allowed_merge_methods, ["squash"]);

    const statusChecks = rulesByType.get("required_status_checks").parameters;
    assert.equal(statusChecks.strict_required_status_checks_policy, true);
    assert.deepEqual(
      statusChecks.required_status_checks.map((check) => check.context),
      ["verify", "installer", "dependency-review", "CodeQL"],
    );
  });

  it("protects version tags from deletion, force pushes, and updates", () => {
    const ruleset = readJson(".github/rulesets/tags.json");
    assert.equal(ruleset.name, "Protect version tags");
    assert.equal(ruleset.target, "tag");
    assert.equal(ruleset.enforcement, "active");
    assert.deepEqual(ruleset.conditions.ref_name.include, ["refs/tags/v*"]);
    assert.deepEqual(ruleset.conditions.ref_name.exclude, []);
    assert.deepEqual(ruleset.bypass_actors, []);
    assert.deepEqual(ruleset.rules.map((rule) => rule.type).sort(), [
      "deletion",
      "non_fast_forward",
      "update",
    ]);
  });
});

describe("repository automation configuration", () => {
  it("configures weekly grouped Dependabot updates for npm and Actions", () => {
    const content = readText(".github/dependabot.yml");
    assert.match(content, /package-ecosystem: npm/);
    assert.match(content, /package-ecosystem: github-actions/);
    assert.equal((content.match(/interval: weekly/g) ?? []).length, 2);
    assert.match(content, /dependencies/);
    assert.match(content, /area\/ci/);
    assert.match(content, /groups:/);
  });

  it("keeps issue-form, release-note, and documentation labels aligned", () => {
    const englishContributing = readText("CONTRIBUTING.md");
    const chineseContributing = readText("CONTRIBUTING.zh-CN.md");
    for (const label of EXPECTED_LABELS) {
      assert.ok(englishContributing.includes(label), `CONTRIBUTING.md missing ${label}`);
      assert.ok(chineseContributing.includes(label), `CONTRIBUTING.zh-CN.md missing ${label}`);
    }

    const allowed = new Set(EXPECTED_LABELS);
    for (const template of ["bug_report.yml", "feature_request.yml", "release_checklist.yml"]) {
      const content = readText(`.github/ISSUE_TEMPLATE/${template}`);
      const labelsBlock = content.match(/^labels:\n((?: {2}- .+\n)+)/m);
      assert.ok(labelsBlock, `${template} should declare labels`);
      const labels = labelsBlock[1]
        .split("\n")
        .filter(Boolean)
        .map((line) => line.replace(/^\s+-\s+/, "").trim());
      for (const label of labels) {
        assert.equal(allowed.has(label), true, `${template} uses unknown label ${label}`);
      }
    }

    const releaseConfig = readText(".github/release.yml");
    const releaseLabels = [
      ...releaseConfig.matchAll(/\b(?:type|area)\/[a-z-]+|\b(?:dependencies|skip-changelog)\b/g),
    ].map((match) => match[0]);
    assert.ok(releaseLabels.length > 0, "release.yml should reference labels");
    for (const label of new Set(releaseLabels)) {
      assert.equal(allowed.has(label), true, `release.yml uses unknown label ${label}`);
    }
  });

  it("exposes private vulnerability reporting in the issue chooser", () => {
    const config = readText(".github/ISSUE_TEMPLATE/config.yml");
    assert.match(config, /blank_issues_enabled:\s*false/);
    assert.match(config, /security\/advisories\/new/);
  });

  it("keeps the changelog aligned with the package version", () => {
    const packageVersion = readJson("package.json").version;
    const changelog = readText("CHANGELOG.md");
    assert.match(changelog, /^## \[Unreleased\]$/m);
    assert.ok(changelog.includes(`## [${packageVersion}] - `));
  });
});
