---
title: "Agents that draft, not decide"
description: "Why every agent in BluePrint+ stops at a draft, and how a human approval gate keeps AI output safe to ship."
date: 2026-11-22
tags: ["agentic-ai", "copilotkit", "agno"]
icon: sparkle
tone: pink
cover: ["agent", "draft", "human review", "ship"]
coverFocus: 2
placeholder: true
---

Every agent in BluePrint+ ends its run with a draft. Nothing it produces is saved until a person reads it and says yes. That one rule ended up shaping the whole architecture.

## Why agents should draft

Agents are good at producing a first version quickly. They are less good at knowing when they are wrong. A draft gives you the speed without handing over the final call.

The agents run on CopilotKit and Agno, and both return **structured output**: a typed object, not a paragraph of prose.

> **Note:** Structured output is what makes review fast. The reviewer compares fields, not paragraphs.

```ts
// approve.ts
export async function approve(draft: Draft) {
  const result = schema.safeParse(draft);
  if (!result.success) return "rejected";
  return await queue.forReview(result.data);
}
```

## The approval gate

The gate is small on purpose. A draft is validated against a schema, then lands in a review queue. A person approves it, edits it or throws it away.

- Invalid drafts never reach a reviewer
- Every approval is logged with who approved it and when
- Rejected drafts go back to the agent with the reason

### Batching small edits

Lots of tiny approvals get tiring fast, so small edits from the same run are grouped into one review.

## Results

<div class="post-stats">
  <div><b>0</b><span>unreviewed writes</span></div>
  <div><b>1</b><span>approval gate for every agent</span></div>
  <div><b>2</b><span>agent engines, one gate</span></div>
</div>

## Conclusion

Let agents do the fast, boring part and keep the decision with a person. It's slower on paper and much faster in practice, because nothing has to be undone.
