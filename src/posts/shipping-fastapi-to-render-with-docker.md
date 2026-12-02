---
title: "Shipping FastAPI to Render with Docker"
short: "FastAPI to Render, with Docker"
description: "Closing the loop from code to a live, usable system instead of stopping at a local demo."
date: 2026-08-18
tags: ["devops", "docker"]
icon: server
tone: sky
placeholder: true
---

A project isn't done when it runs on my laptop. For the social media platform I deployed the full stack to production with Docker, docker-compose and Render, so the people using it had a real URL from early on.

## One image, every environment

The same Dockerfile builds the image for local development, CI and production. Configuration comes from environment variables, never from files baked into the image.

```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

## docker-compose for the rest

Locally, docker-compose starts the API next to PostgreSQL, so the stack I test is the stack I ship.

- Migrations run on deploy, before the new version takes traffic
- A health check route tells Render when the app is ready
- Secrets live in Render's environment settings, not in the repo

## Conclusion

Deploying early turned "it works for me" into "it works". Most of the bugs I found that week only existed in production.
