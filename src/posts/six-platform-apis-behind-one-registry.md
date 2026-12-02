---
title: "Six platform APIs behind one registry"
short: "Six APIs, one registry"
description: "How one service registry turned adding a new social channel into config instead of a rewrite."
date: 2026-11-10
tags: ["fastapi", "architecture"]
icon: stack
tone: indigo
placeholder: true
---

At Tech Links Asia I shipped a social media management platform solo, from spec to deploy. It talks to six external platforms: Facebook, Instagram, LinkedIn, TikTok, X and YouTube. The part I'm happiest with is how little the core code knows about any of them.

## The problem

Every platform has its own auth flow, rate limits, media rules and error shapes. Written naively, each one leaks into the scheduler, the API routes and the database. Adding a seventh means touching all of it.

## One interface, many adapters

Each platform is an adapter that implements the same small interface: connect an account, publish a post, fetch its status. The core only ever sees that interface.

```py
class Channel(Protocol):
    name: str
    async def connect(self, code: str) -> Account: ...
    async def publish(self, account: Account, post: Post) -> RemoteId: ...
    async def status(self, account: Account, remote_id: RemoteId) -> PostStatus: ...
```

## The registry

Adapters register themselves by name. The scheduler asks the registry for the channel it needs and never imports a platform module directly.

- New channels plug in without touching core logic
- Platform quirks stay inside their adapter
- Each adapter can be tested on its own with recorded responses

## Conclusion

The registry is maybe forty lines. It paid for itself the first time a platform changed its API and the fix lived in exactly one file.
