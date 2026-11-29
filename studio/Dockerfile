FROM node:22-bookworm AS js
WORKDIR /bundle
RUN npm pack tus-js-client@4.3.1 --silent && tar xzf tus-js-client-4.3.1.tgz
FROM python:3.11-slim-bookworm AS runtimebase
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg fonts-dejavu-core curl rclone && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
FROM runtimebase
COPY *.py ./
COPY web ./web
COPY --from=js /bundle/package/dist/tus.min.js /app/web/tus.min.js
COPY --from=js /bundle/package/LICENSE /app/web/tus-LICENSE.md
ENV PYTHONUNBUFFERED=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
CMD ["uvicorn","api:app","--host","0.0.0.0","--port","8080","--no-access-log"]
