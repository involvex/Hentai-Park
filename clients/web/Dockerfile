ARG BASE_IMAGE=node:24.22.3-bookworm-slim
FROM rust:1.97.1-bookworm AS daemon
ARG TARGETARCH
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY native ./native
COPY clients/linux ./clients/linux
COPY tools/park-bindgen ./tools/park-bindgen
COPY assets/public-contract.json ./assets/
COPY assets/i18n ./assets/i18n
COPY assets/search/TSCharacters.txt ./assets/search/
COPY assets/sources/index.json ./assets/sources/
COPY clients/web/packages/domain-model/src/block-vocabulary.json ./clients/web/packages/domain-model/src/block-vocabulary.json
# BuildKit checks content, but Cargo can treat older source timestamps as unchanged.
# Rebuild workspace crates on a layer miss while retaining third-party dependencies.
RUN --mount=type=cache,id=hpweb-cargo-reg-${TARGETARCH},target=/usr/local/cargo/registry,sharing=locked \
    --mount=type=cache,id=hpweb-cargo-target-${TARGETARCH},target=/app/target,sharing=locked \
    cargo clean --locked --release --workspace && \
    cargo build --release --locked -p park-daemon && \
    mkdir -p /out && cp /app/target/release/park-daemon /out/park-daemon

FROM oven/bun:1.4.5 AS bun

FROM --platform=$BUILDPLATFORM ${BASE_IMAGE} AS build
WORKDIR /app/clients/web
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY clients/web/.nvmrc clients/web/package.json clients/web/bun.lock clients/web/tsconfig.json clients/web/tsconfig.base.json ./
COPY clients/web/packages/design-system/package.json ./packages/design-system/package.json
COPY clients/web/packages/domain-model/package.json ./packages/domain-model/package.json
COPY clients/web/packages/source-contract/package.json ./packages/source-contract/package.json
COPY clients/web/packages/source-host/package.json ./packages/source-host/package.json
COPY clients/web/packages/source-runtime/package.json ./packages/source-runtime/package.json
COPY clients/web/apps/api/package.json ./apps/api/package.json
COPY clients/web/apps/browser-worker/package.json ./apps/browser-worker/package.json
COPY clients/web/apps/source-runner/package.json ./apps/source-runner/package.json
COPY clients/web/apps/task-worker/package.json ./apps/task-worker/package.json
COPY clients/web/apps/web/package.json ./apps/web/package.json
RUN --mount=type=cache,id=hpweb-bun-cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile
COPY clients/web/packages ./packages
COPY clients/web/apps ./apps
COPY clients/web/scripts ./scripts
COPY assets /app/assets
COPY pubspec.yaml /app/pubspec.yaml
RUN node scripts/build.mjs --external-daemon
RUN --mount=type=cache,id=hpweb-bun-cache,target=/root/.bun/install/cache \
    CI=true bun install --frozen-lockfile --production && \
    find packages apps -name 'src' -type d -prune -exec rm -rf '{}' +

FROM ${BASE_IMAGE} AS runtime
ARG TARGETARCH
ARG APT_MIRROR=""
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 DATA_DIR=/data DOWNLOAD_DIR=/data/downloads WEB_SESSION_MODE=server PLAYWRIGHT_BROWSERS_PATH=/opt/browsers
WORKDIR /app/clients/web
COPY --from=build --chown=node:node /app/pubspec.yaml /app/pubspec.yaml
COPY --from=build --chown=node:node /app/clients/web/.nvmrc /app/clients/web/package.json ./
COPY --from=build --chown=node:node /app/clients/web/node_modules ./node_modules
COPY --from=build --chown=node:node /app/clients/web/assets ./assets
COPY --from=build --chown=node:node /app/clients/web/scripts ./scripts
COPY --from=build --chown=node:node /app/clients/web/packages ./packages
COPY --from=build --chown=node:node /app/clients/web/apps ./apps
COPY --from=daemon --chown=node:node /out/park-daemon ./apps/api/dist/park-daemon
RUN --mount=type=cache,id=hpweb-apt-${TARGETARCH},target=/var/cache/apt,sharing=locked \
    --mount=type=cache,id=hpweb-playwright-${TARGETARCH},target=/browser-cache \
    if [ -n "$APT_MIRROR" ] && [ -f /etc/apt/sources.list.d/debian.sources ]; then sed -i "s|deb.debian.org|$APT_MIRROR|g" /etc/apt/sources.list.d/debian.sources; fi && \
    apt-get update && apt-get install -y --no-install-recommends tini ca-certificates && \
    PLAYWRIGHT_BROWSERS_PATH=/browser-cache node ./apps/browser-worker/node_modules/playwright/cli.js install chromium && \
    mkdir -p /opt/browsers && cp -a /browser-cache/. /opt/browsers/ && \
    node ./apps/browser-worker/node_modules/playwright/cli.js install-deps chromium && \
    rm -rf /var/lib/apt/lists/* && \
    mkdir -p /data /var/lib/park-keys && chown -R node:node /var/lib/park-keys /data /opt/browsers /app
USER node
VOLUME ["/data"]
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "-s", "--"]
CMD ["node", "scripts/start-web.mjs"]
