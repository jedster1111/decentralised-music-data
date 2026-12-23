FROM caddy:2.11.9-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0 AS server

FROM scratch
COPY --from=server /usr/bin/caddy /caddy
COPY Caddyfile /Caddyfile
COPY --from=site / /site/
USER 10001:10001
ENTRYPOINT ["/caddy", "run", "--config", "/Caddyfile"]
