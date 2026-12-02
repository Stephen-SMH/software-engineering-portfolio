---
title: "Playwright suites that don't flake"
description: "Retries, fixtures and the habits that keep an end-to-end suite green and trusted."
date: 2026-10-03
tags: ["testing", "playwright"]
icon: check
tone: green
placeholder: true
---

I wrote and maintained Playwright end-to-end tests for the Social.plus UI Kit. The hardest part was never writing a test. It was keeping the suite trusted, so a red run meant a real bug.

## Wait for state, not time

Most flaky tests sleep and hope. Playwright's locators already wait for an element to be ready, so a fixed timeout is almost always a smell.

```ts
// Wait for what the user would see, not for a number of milliseconds.
await page.getByRole("button", { name: "Post" }).click();
await expect(page.getByText("Posted")).toBeVisible();
```

## Fixtures over setup scripts

Shared state between tests is the other big source of flakes. Each test gets fresh data from a fixture and cleans up after itself.

- One fixture per kind of data, not one giant seed
- Tests never depend on the order they run in
- Retries are on in CI, but a retried pass is still reported

## Conclusion

A suite people trust is worth more than a big one. Every flaky test I fixed bought back a little of that trust.
